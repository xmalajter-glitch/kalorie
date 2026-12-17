export type MealCategory = 'breakfast' | 'lunch' | 'dinner' | 'snack';

export interface FoodItem {
  id: string;
  name: string;
  weightG: number;
  calories: number;
  proteinG: number;
  carbsG: number;
  fatG: number;
  confidence?: 'high' | 'medium' | 'low';
}

export interface Meal {
  id: string;
  date: string; // YYYY-MM-DD local date
  time: string; // HH:MM
  category: MealCategory;
  customLabel?: string; // Optional custom label e.g. "Desiata", "Po tréningu"
  title: string;
  items: FoodItem[];
  totalCalories: number;
  totalProteinG: number;
  totalCarbsG: number;
  totalFatG: number;
  totalWeightG: number;
  photoThumb?: string; // Compressed JPEG data URL
  aiNote?: string;
  createdAt: string;
  updatedAt: string;
}

export type ThemeMode = 'system' | 'light' | 'dark';
export type Gender = 'male' | 'female';
export type ActivityLevel = 'sedentary' | 'light' | 'moderate' | 'active';

export interface UserSettings {
  dailyCalorieGoal: number;
  proteinGoalG: number;
  carbsGoalG: number;
  fatGoalG: number;
  gender?: Gender;
  age?: number;
  heightCm?: number;
  weightKg?: number;
  targetWeightKg?: number;
  activityLevel?: ActivityLevel;
  supabaseUrl: string;
  supabaseAnonKey: string;
  theme: ThemeMode;
  installPromptDismissed?: boolean;
}

export interface DailyTotals {
  date: string;
  calories: number;
  proteinG: number;
  carbsG: number;
  fatG: number;
  weightG: number;
  mealCount: number;
}

export interface AIAnalysisResult {
  title: string;
  items: FoodItem[];
  aiNote?: string;
  isDemo?: boolean;
}

export type SyncState = 'local' | 'syncing' | 'synced' | 'offline' | 'error';

export interface CloudUser {
  id: string;
  email: string;
  firstName?: string;
  lastName?: string;
}

export const MEAL_CATEGORIES: {
  id: MealCategory;
  label: string;
  shortLabel: string;
  emoji: string;
  description: string;
}[] = [
  {
    id: 'breakfast',
    label: 'Raňajky',
    shortLabel: 'Raňajky',
    emoji: '☀️',
    description: 'Ranné jedlo',
  },
  {
    id: 'lunch',
    label: 'Obed',
    shortLabel: 'Obed',
    emoji: '🍽️',
    description: 'Hlavné poludňajšie jedlo',
  },
  {
    id: 'dinner',
    label: 'Večera',
    shortLabel: 'Večera',
    emoji: '🌙',
    description: 'Večerné jedlo',
  },
  {
    id: 'snack',
    label: 'Desiata / Iné jedlá',
    shortLabel: 'Iné',
    emoji: '🍎',
    description: 'Desiata, olovrant, káva, po tréningu…',
  },
];
