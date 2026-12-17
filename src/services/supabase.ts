import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import type { CloudUser, FoodItem, Meal, MealCategory, UserSettings } from '../types/nutrition';

let cachedClient: SupabaseClient | null = null;
let cachedConfigKey = '';

export function isSupabaseConfigured(url?: string, anonKey?: string): boolean {
  return Boolean(url?.trim().startsWith('http') && anonKey?.trim().length && anonKey.trim().length > 20);
}

export function getSupabaseClient(url?: string, anonKey?: string): SupabaseClient | null {
  if (!isSupabaseConfigured(url, anonKey)) return null;
  const cleanUrl = url!
    .trim()
    .replace(/\/rest\/v1\/?$/i, '')
    .replace(/\/+$/, '');
  const cleanKey = anonKey!.trim();
  const key = `${cleanUrl}::${cleanKey}`;

  if (cachedClient && cachedConfigKey === key) {
    return cachedClient;
  }

  cachedClient = createClient(cleanUrl, cleanKey, {
    auth: {
      persistSession: true,
      autoRefreshToken: true,
    },
  });
  cachedConfigKey = key;
  return cachedClient;
}

interface MealRow {
  id: string;
  user_id: string;
  date: string;
  time: string;
  category: MealCategory;
  custom_label: string | null;
  title: string;
  items: FoodItem[];
  total_calories: number;
  total_protein_g: number;
  total_carbs_g: number;
  total_fat_g: number;
  total_weight_g: number;
  photo_thumb: string | null;
  ai_note: string | null;
  created_at: string;
  updated_at: string;
}

function rowToMeal(row: MealRow): Meal {
  return {
    id: row.id,
    date: row.date,
    time: row.time,
    category: row.category,
    customLabel: row.custom_label || undefined,
    title: row.title,
    items: Array.isArray(row.items) ? row.items : [],
    totalCalories: Number(row.total_calories) || 0,
    totalProteinG: Number(row.total_protein_g) || 0,
    totalCarbsG: Number(row.total_carbs_g) || 0,
    totalFatG: Number(row.total_fat_g) || 0,
    totalWeightG: Number(row.total_weight_g) || 0,
    photoThumb: row.photo_thumb || undefined,
    aiNote: row.ai_note || undefined,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

function mealToRow(meal: Meal, userId: string): MealRow {
  return {
    id: meal.id,
    user_id: userId,
    date: meal.date,
    time: meal.time,
    category: meal.category,
    custom_label: meal.customLabel || null,
    title: meal.title,
    items: meal.items,
    total_calories: Math.round(meal.totalCalories),
    total_protein_g: meal.totalProteinG,
    total_carbs_g: meal.totalCarbsG,
    total_fat_g: meal.totalFatG,
    total_weight_g: Math.round(meal.totalWeightG),
    photo_thumb: meal.photoThumb || null,
    ai_note: meal.aiNote || null,
    created_at: meal.createdAt,
    updated_at: meal.updatedAt,
  };
}

function mapSupabaseUser(user: {
  id: string;
  email?: string;
  user_metadata?: Record<string, unknown>;
}): CloudUser {
  const meta = user.user_metadata || {};
  return {
    id: user.id,
    email: user.email || '',
    firstName: typeof meta.first_name === 'string' ? meta.first_name : undefined,
    lastName: typeof meta.last_name === 'string' ? meta.last_name : undefined,
  };
}

export async function getCloudAccessToken(
  client: SupabaseClient | null
): Promise<string | null> {
  if (!client) return null;
  const { data } = await client.auth.getSession();
  return data.session?.access_token || null;
}

export async function getCloudSessionUser(client: SupabaseClient): Promise<CloudUser | null> {
  const { data, error } = await client.auth.getUser();
  if (error || !data.user) return null;
  return mapSupabaseUser(data.user);
}

export async function signInCloud(
  client: SupabaseClient,
  email: string,
  password: string
): Promise<CloudUser> {
  const { data, error } = await client.auth.signInWithPassword({
    email: email.trim(),
    password,
  });
  if (error) {
    throw new Error(translateAuthError(error.message));
  }
  if (!data.user) {
    throw new Error('Prihlásenie sa nepodarilo.');
  }
  return mapSupabaseUser(data.user);
}

export async function signUpCloud(
  client: SupabaseClient,
  params: {
    firstName: string;
    lastName: string;
    email: string;
    password: string;
  }
): Promise<{ user: CloudUser | null; needsEmailConfirm: boolean }> {
  const firstName = params.firstName.trim();
  const lastName = params.lastName.trim();
  const fullName = `${firstName} ${lastName}`.trim();

  const { data, error } = await client.auth.signUp({
    email: params.email.trim(),
    password: params.password,
    options: {
      data: {
        first_name: firstName,
        last_name: lastName,
        full_name: fullName,
      },
      emailRedirectTo:
        typeof window !== 'undefined' ? window.location.origin : undefined,
    },
  });
  if (error) {
    throw new Error(translateAuthError(error.message));
  }
  const hasSession = Boolean(data.session && data.user);
  return {
    user: hasSession && data.user ? mapSupabaseUser(data.user) : null,
    needsEmailConfirm: !hasSession,
  };
}

export async function resendConfirmationEmail(
  client: SupabaseClient,
  email: string
): Promise<void> {
  const { error } = await client.auth.resend({
    type: 'signup',
    email: email.trim(),
    options: {
      emailRedirectTo:
        typeof window !== 'undefined' ? window.location.origin : undefined,
    },
  });
  if (error) {
    throw new Error(translateAuthError(error.message));
  }
}

export async function signOutCloud(client: SupabaseClient): Promise<void> {
  await client.auth.signOut();
}

function translateAuthError(message: string): string {
  const lower = message.toLowerCase();
  if (lower.includes('invalid login credentials')) {
    return 'Nesprávny e-mail alebo heslo.';
  }
  if (lower.includes('user already registered')) {
    return 'Tento e-mail je už zaregistrovaný. Skús sa prihlásiť.';
  }
  if (lower.includes('password should be at least')) {
    return 'Heslo musí mať aspoň 6 znakov.';
  }
  if (lower.includes('email not confirmed')) {
    return 'Najprv potvrď svoj e-mail cez odkaz v doručenej pošte.';
  }
  return message;
}

export async function fetchCloudMeals(client: SupabaseClient, userId: string): Promise<Meal[]> {
  const { data, error } = await client
    .from('meals')
    .select('*')
    .eq('user_id', userId)
    .order('date', { ascending: false })
    .order('time', { ascending: true });

  if (error) throw new Error(`Chyba načítania jedál z cloudu: ${error.message}`);
  return ((data || []) as MealRow[]).map(rowToMeal);
}

export async function upsertCloudMeal(
  client: SupabaseClient,
  userId: string,
  meal: Meal
): Promise<void> {
  const { error } = await client
    .from('meals')
    .upsert(mealToRow(meal, userId), { onConflict: 'id' });
  if (error) throw new Error(`Chyba ukladania do cloudu: ${error.message}`);
}

export async function upsertCloudMealsBatch(
  client: SupabaseClient,
  userId: string,
  meals: Meal[]
): Promise<void> {
  if (meals.length === 0) return;
  const rows = meals.map((m) => mealToRow(m, userId));
  const { error } = await client.from('meals').upsert(rows, { onConflict: 'id' });
  if (error) throw new Error(`Chyba synchronizácie jedál: ${error.message}`);
}

export async function deleteCloudMeal(
  client: SupabaseClient,
  userId: string,
  mealId: string
): Promise<void> {
  const { error } = await client
    .from('meals')
    .delete()
    .eq('id', mealId)
    .eq('user_id', userId);
  if (error) throw new Error(`Chyba mazania z cloudu: ${error.message}`);
}

export async function fetchCloudProfile(
  client: SupabaseClient,
  userId: string
): Promise<Partial<UserSettings> | null> {
  const { data, error } = await client
    .from('profiles')
    .select('*')
    .eq('id', userId)
    .maybeSingle();

  if (error || !data) return null;
  const row = data as Record<string, unknown>;
  return {
    dailyCalorieGoal: Number(row.daily_calorie_goal) || 2100,
    proteinGoalG: Number(row.protein_goal_g) || 140,
    carbsGoalG: Number(row.carbs_goal_g) || 220,
    fatGoalG: Number(row.fat_goal_g) || 70,
    gender:
      row.gender === 'male' || row.gender === 'female' ? row.gender : undefined,
    age: row.age != null ? Number(row.age) : undefined,
    heightCm: row.height_cm != null ? Number(row.height_cm) : undefined,
    weightKg: row.weight_kg != null ? Number(row.weight_kg) : undefined,
    targetWeightKg:
      row.target_weight_kg != null ? Number(row.target_weight_kg) : undefined,
    activityLevel:
      row.activity_level === 'sedentary' ||
      row.activity_level === 'light' ||
      row.activity_level === 'moderate' ||
      row.activity_level === 'active'
        ? row.activity_level
        : undefined,
    theme: (row.theme as UserSettings['theme']) || 'system',
  };
}

export async function upsertCloudProfile(
  client: SupabaseClient,
  userId: string,
  settings: UserSettings
): Promise<void> {
  const basePayload = {
    id: userId,
    daily_calorie_goal: settings.dailyCalorieGoal,
    protein_goal_g: settings.proteinGoalG,
    carbs_goal_g: settings.carbsGoalG,
    fat_goal_g: settings.fatGoalG,
    theme: settings.theme,
    updated_at: new Date().toISOString(),
  };

  const fullPayload = {
    ...basePayload,
    gender: settings.gender ?? null,
    age: settings.age ?? null,
    height_cm: settings.heightCm ?? null,
    weight_kg: settings.weightKg ?? null,
    target_weight_kg: settings.targetWeightKg ?? null,
    activity_level: settings.activityLevel ?? null,
  };

  const { error } = await client
    .from('profiles')
    .upsert(fullPayload, { onConflict: 'id' });

  if (error) {
    // Graceful fallback if body-profile columns have not been migrated in Supabase yet
    if (error.message.toLowerCase().includes('column')) {
      const { error: fallbackErr } = await client
        .from('profiles')
        .upsert(basePayload, { onConflict: 'id' });
      if (!fallbackErr) return;
    }
    throw new Error(`Chyba ukladania cieľov do cloudu: ${error.message}`);
  }
}
