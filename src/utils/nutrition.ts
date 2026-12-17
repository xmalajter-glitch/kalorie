import type { DailyTotals, FoodItem, Meal } from '../types/nutrition';

export function round1(n: number): number {
  return Math.round(n * 10) / 10;
}

export function generateId(prefix = 'id'): string {
  if (typeof crypto !== 'undefined' && 'randomUUID' in crypto) {
    return `${prefix}_${crypto.randomUUID()}`;
  }
  return `${prefix}_${Date.now()}_${Math.random().toString(36).slice(2, 9)}`;
}

export function calculateItemsTotals(items: FoodItem[]) {
  return items.reduce(
    (acc, item) => ({
      totalCalories: acc.totalCalories + Math.max(0, Math.round(item.calories)),
      totalProteinG: round1(acc.totalProteinG + Math.max(0, item.proteinG)),
      totalCarbsG: round1(acc.totalCarbsG + Math.max(0, item.carbsG)),
      totalFatG: round1(acc.totalFatG + Math.max(0, item.fatG)),
      totalWeightG: acc.totalWeightG + Math.max(0, Math.round(item.weightG)),
    }),
    {
      totalCalories: 0,
      totalProteinG: 0,
      totalCarbsG: 0,
      totalFatG: 0,
      totalWeightG: 0,
    }
  );
}

/**
 * Scales a food item's calories and macros proportionally when the user edits its weight in grams.
 */
export function scaleFoodItemByWeight(item: FoodItem, newWeightG: number): FoodItem {
  const safeNewWeight = Math.max(1, Math.round(newWeightG));
  const oldWeight = item.weightG > 0 ? item.weightG : 100;
  const factor = safeNewWeight / oldWeight;

  return {
    ...item,
    weightG: safeNewWeight,
    calories: Math.round(item.calories * factor),
    proteinG: round1(item.proteinG * factor),
    carbsG: round1(item.carbsG * factor),
    fatG: round1(item.fatG * factor),
  };
}

export function computeDailyTotalsMap(meals: Meal[]): Record<string, DailyTotals> {
  const map: Record<string, DailyTotals> = {};
  for (const meal of meals) {
    if (!map[meal.date]) {
      map[meal.date] = {
        date: meal.date,
        calories: 0,
        proteinG: 0,
        carbsG: 0,
        fatG: 0,
        weightG: 0,
        mealCount: 0,
      };
    }
    const entry = map[meal.date];
    entry.calories += meal.totalCalories;
    entry.proteinG = round1(entry.proteinG + meal.totalProteinG);
    entry.carbsG = round1(entry.carbsG + meal.totalCarbsG);
    entry.fatG = round1(entry.fatG + meal.totalFatG);
    entry.weightG += meal.totalWeightG;
    entry.mealCount += 1;
  }
  return map;
}

export function calculateMacroGoalsFromCalories(
  calories: number,
  preset: 'balanced' | 'high-protein' | 'low-carb' = 'balanced'
): { proteinGoalG: number; carbsGoalG: number; fatGoalG: number } {
  const ratios =
    preset === 'high-protein'
      ? { p: 0.35, c: 0.38, f: 0.27 }
      : preset === 'low-carb'
        ? { p: 0.32, c: 0.23, f: 0.45 }
        : { p: 0.28, c: 0.44, f: 0.28 };

  return {
    proteinGoalG: Math.round((calories * ratios.p) / 4),
    carbsGoalG: Math.round((calories * ratios.c) / 4),
    fatGoalG: Math.round((calories * ratios.f) / 9),
  };
}

export interface BmrInput {
  gender: 'male' | 'female';
  age: number;
  heightCm: number;
  weightKg: number;
  targetWeightKg?: number;
  activity: 'sedentary' | 'light' | 'moderate' | 'active';
  goal?: 'lose' | 'maintain' | 'gain';
}

export function inferWeightGoal(
  weightKg?: number,
  targetWeightKg?: number
): 'lose' | 'maintain' | 'gain' {
  if (!weightKg || !targetWeightKg) return 'maintain';
  const diff = targetWeightKg - weightKg;
  if (diff <= -0.5) return 'lose';
  if (diff >= 0.5) return 'gain';
  return 'maintain';
}

export function calculateRecommendedCalories(input: BmrInput): number {
  // Mifflin-St Jeor equation
  const bmr =
    10 * input.weightKg +
    6.25 * input.heightCm -
    5 * input.age +
    (input.gender === 'male' ? 5 : -161);

  const multiplier = {
    sedentary: 1.2,
    light: 1.375,
    moderate: 1.55,
    active: 1.725,
  }[input.activity];

  const tdee = bmr * multiplier;
  const resolvedGoal =
    input.goal ?? inferWeightGoal(input.weightKg, input.targetWeightKg);

  const adjusted =
    resolvedGoal === 'lose'
      ? tdee - 400
      : resolvedGoal === 'gain'
        ? tdee + 300
        : tdee;

  return Math.max(1200, Math.round(adjusted / 50) * 50);
}

/**
 * Computes daily calorie & macro goals using Mifflin-St Jeor + body-weight-based
 * protein/fat recommendations (ISSN / clinical nutrition guidelines).
 */
export function calculateRecommendedPlan(input: BmrInput): {
  dailyCalorieGoal: number;
  proteinGoalG: number;
  carbsGoalG: number;
  fatGoalG: number;
  goal: 'lose' | 'maintain' | 'gain';
} {
  const goal = input.goal ?? inferWeightGoal(input.weightKg, input.targetWeightKg);
  const dailyCalorieGoal = calculateRecommendedCalories({ ...input, goal });

  // Reference weight for protein (prevent extreme overestimation at very high BMI)
  const refWeight =
    input.targetWeightKg && goal === 'lose'
      ? Math.min(input.weightKg, input.targetWeightKg + (input.weightKg - input.targetWeightKg) * 0.4)
      : input.weightKg;

  const proteinPerKg = goal === 'maintain' ? 1.6 : 1.8;
  const proteinGoalG = Math.max(
    60,
    Math.min(Math.round(refWeight * proteinPerKg), Math.round((dailyCalorieGoal * 0.4) / 4))
  );

  // Healthy fats: ~28% of calories, minimum ~0.75 g/kg
  const fatGoalG = Math.max(
    Math.round(refWeight * 0.75),
    Math.round((dailyCalorieGoal * 0.28) / 9)
  );

  // Remaining calories go to carbohydrates
  const remainingKcal = Math.max(
    200,
    dailyCalorieGoal - proteinGoalG * 4 - fatGoalG * 9
  );
  const carbsGoalG = Math.round(remainingKcal / 4);

  return {
    dailyCalorieGoal,
    proteinGoalG,
    carbsGoalG,
    fatGoalG,
    goal,
  };
}

export function formatKcal(n: number): string {
  return Math.round(n).toLocaleString('sk-SK');
}
