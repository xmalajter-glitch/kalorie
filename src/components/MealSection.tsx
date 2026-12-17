import { ChevronRight, Plus, Utensils } from 'lucide-react';
import type { Meal, MealCategory } from '../types/nutrition';
import { MEAL_CATEGORIES } from '../types/nutrition';
import { formatKcal } from '../utils/nutrition';

interface MealSectionProps {
  category: MealCategory;
  meals: Meal[];
  onAddMeal: (category: MealCategory) => void;
  onSelectMeal: (meal: Meal) => void;
}

export function MealSection({
  category,
  meals,
  onAddMeal,
  onSelectMeal,
}: MealSectionProps) {
  const meta = MEAL_CATEGORIES.find((c) => c.id === category)!;
  const sectionCalories = meals.reduce((sum, m) => sum + m.totalCalories, 0);

  return (
    <section className="bg-white dark:bg-[#171A21] rounded-3xl p-4 shadow-xs border border-slate-200/70 dark:border-slate-800/80">
      <div className="flex items-center justify-between gap-3">
        <div className="flex items-center gap-3 min-w-0">
          <div className="w-10 h-10 rounded-2xl bg-slate-100 dark:bg-slate-800/90 flex items-center justify-center text-lg shrink-0">
            {meta.emoji}
          </div>
          <div className="min-w-0">
            <h3 className="font-semibold text-[15px] text-slate-900 dark:text-white leading-tight truncate">
              {meta.label}
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5 tabular-nums">
              {meals.length === 0
                ? meta.description
                : `${formatKcal(sectionCalories)} kcal · ${meals.length} ${
                    meals.length === 1 ? 'záznam' : meals.length < 5 ? 'záznamy' : 'záznamov'
                  }`}
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={() => onAddMeal(category)}
          aria-label={`Pridať jedlo do kategórie ${meta.label}`}
          className="w-9 h-9 rounded-full bg-emerald-50 dark:bg-emerald-950/60 text-emerald-600 dark:text-emerald-400 flex items-center justify-center hover:bg-emerald-100 dark:hover:bg-emerald-900/60 active:scale-95 transition shrink-0"
        >
          <Plus className="w-5 h-5" />
        </button>
      </div>

      {meals.length > 0 && (
        <div className="mt-3.5 space-y-2.5">
          {meals.map((meal) => {
            const itemsSummary = meal.items
              .slice(0, 3)
              .map((it) => `${it.name} (${it.weightG}g)`)
              .join(' · ');
            const extraCount = Math.max(0, meal.items.length - 3);

            return (
              <button
                key={meal.id}
                type="button"
                onClick={() => onSelectMeal(meal)}
                className="w-full text-left flex items-center gap-3 p-2.5 rounded-2xl bg-slate-50/90 dark:bg-slate-800/50 hover:bg-slate-100 dark:hover:bg-slate-800 active:scale-[0.99] transition border border-slate-100 dark:border-slate-800"
              >
                {meal.photoThumb ? (
                  <img
                    src={meal.photoThumb}
                    alt={meal.title}
                    className="w-14 h-14 rounded-xl object-cover shrink-0 bg-slate-200 dark:bg-slate-700"
                  />
                ) : (
                  <div className="w-14 h-14 rounded-xl bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 flex items-center justify-center shrink-0">
                    <Utensils className="w-5 h-5" />
                  </div>
                )}

                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-1.5">
                    <span className="font-semibold text-sm text-slate-900 dark:text-white truncate">
                      {meal.title}
                    </span>
                    {meal.customLabel && (
                      <span className="text-[10px] font-medium px-1.5 py-0.5 rounded-md bg-emerald-100 dark:bg-emerald-950 text-emerald-700 dark:text-emerald-300 shrink-0">
                        {meal.customLabel}
                      </span>
                    )}
                  </div>
                  <p className="text-xs text-slate-500 dark:text-slate-400 truncate mt-0.5">
                    {itemsSummary}
                    {extraCount > 0 ? ` +${extraCount} ďalšie` : ''}
                  </p>
                  <div className="flex items-center gap-2 mt-1 text-[11px] text-slate-400 dark:text-slate-500 tabular-nums">
                    <span>{meal.time}</span>
                    <span>•</span>
                    <span>{meal.totalWeightG} g</span>
                    <span>•</span>
                    <span>
                      B {Math.round(meal.totalProteinG)}g · S {Math.round(meal.totalCarbsG)}g · T{' '}
                      {Math.round(meal.totalFatG)}g
                    </span>
                  </div>
                </div>

                <div className="flex items-center gap-1 shrink-0 pl-1">
                  <div className="text-right">
                    <div className="text-sm font-bold tabular-nums text-slate-900 dark:text-white">
                      {formatKcal(meal.totalCalories)}
                    </div>
                    <div className="text-[10px] text-slate-400 font-medium">kcal</div>
                  </div>
                  <ChevronRight className="w-4 h-4 text-slate-300 dark:text-slate-600" />
                </div>
              </button>
            );
          })}
        </div>
      )}
    </section>
  );
}
