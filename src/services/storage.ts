import type { Meal, UserSettings } from '../types/nutrition';
import { calculateMacroGoalsFromCalories } from '../utils/nutrition';

const MEALS_KEY = 'kalorik_meals_v1';
const SETTINGS_KEY = 'kalorik_settings_v1';

export function getDefaultSettings(): UserSettings {
  const defaultCalories = 2100;
  const macros = calculateMacroGoalsFromCalories(defaultCalories, 'balanced');

  return {
    dailyCalorieGoal: defaultCalories,
    proteinGoalG: macros.proteinGoalG,
    carbsGoalG: macros.carbsGoalG,
    fatGoalG: macros.fatGoalG,
    supabaseUrl: import.meta.env.VITE_SUPABASE_URL || '',
    supabaseAnonKey: import.meta.env.VITE_SUPABASE_ANON_KEY || '',
    theme: 'system',
    installPromptDismissed: false,
  };
}

export function loadLocalSettings(): UserSettings {
  const defaults = getDefaultSettings();
  try {
    const raw = localStorage.getItem(SETTINGS_KEY);
    if (!raw) return defaults;
    const parsed = JSON.parse(raw) as Partial<UserSettings> & {
      geminiApiKey?: string;
      geminiModel?: string;
    };

    const cleaned: UserSettings = {
      dailyCalorieGoal: parsed.dailyCalorieGoal ?? defaults.dailyCalorieGoal,
      proteinGoalG: parsed.proteinGoalG ?? defaults.proteinGoalG,
      carbsGoalG: parsed.carbsGoalG ?? defaults.carbsGoalG,
      fatGoalG: parsed.fatGoalG ?? defaults.fatGoalG,
      gender: parsed.gender,
      age: parsed.age,
      heightCm: parsed.heightCm,
      weightKg: parsed.weightKg,
      targetWeightKg: parsed.targetWeightKg,
      activityLevel: parsed.activityLevel,
      theme: parsed.theme ?? defaults.theme,
      installPromptDismissed:
        parsed.installPromptDismissed ?? defaults.installPromptDismissed,
      supabaseUrl: defaults.supabaseUrl || parsed.supabaseUrl || '',
      supabaseAnonKey: defaults.supabaseAnonKey || parsed.supabaseAnonKey || '',
    };

    // Strip any legacy geminiApiKey from localStorage immediately
    if ('geminiApiKey' in parsed || 'geminiModel' in parsed) {
      saveLocalSettings(cleaned);
    }

    return cleaned;
  } catch {
    return defaults;
  }
}

export function saveLocalSettings(settings: UserSettings): void {
  try {
    // Only persist non-secret user preferences locally
    const toPersist = {
      dailyCalorieGoal: settings.dailyCalorieGoal,
      proteinGoalG: settings.proteinGoalG,
      carbsGoalG: settings.carbsGoalG,
      fatGoalG: settings.fatGoalG,
      gender: settings.gender,
      age: settings.age,
      heightCm: settings.heightCm,
      weightKg: settings.weightKg,
      targetWeightKg: settings.targetWeightKg,
      activityLevel: settings.activityLevel,
      theme: settings.theme,
      installPromptDismissed: settings.installPromptDismissed,
    };
    localStorage.setItem(SETTINGS_KEY, JSON.stringify(toPersist));
  } catch (err) {
    console.warn('Nepodarilo sa uložiť nastavenia lokálne:', err);
  }
}

export function loadLocalMeals(): Meal[] {
  try {
    const raw = localStorage.getItem(MEALS_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as Meal[]) : [];
  } catch {
    return [];
  }
}

export function saveLocalMeals(meals: Meal[]): void {
  try {
    localStorage.setItem(MEALS_KEY, JSON.stringify(meals));
  } catch {
    try {
      const trimmed = meals.map((m, idx) =>
        idx >= 40 ? { ...m, photoThumb: undefined } : m
      );
      localStorage.setItem(MEALS_KEY, JSON.stringify(trimmed));
    } catch (err) {
      console.warn('Nepodarilo sa uložiť jedlá lokálne (plná pamäť):', err);
    }
  }
}
