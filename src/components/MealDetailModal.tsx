import { useEffect, useState } from 'react';
import { Check, Copy, Trash2, X } from 'lucide-react';
import type { FoodItem, Meal, MealCategory } from '../types/nutrition';
import { MEAL_CATEGORIES } from '../types/nutrition';
import { getCurrentTimeHHMM, getTodayKey } from '../utils/date';
import { calculateItemsTotals, formatKcal, generateId } from '../utils/nutrition';
import { FoodItemsEditor } from './FoodItemsEditor';

interface MealDetailModalProps {
  meal: Meal | null;
  onClose: () => void;
  onUpdate: (meal: Meal) => void;
  onDuplicate: (meal: Meal) => void;
  onDelete: (mealId: string) => void;
}

export function MealDetailModal({
  meal,
  onClose,
  onUpdate,
  onDuplicate,
  onDelete,
}: MealDetailModalProps) {
  const [title, setTitle] = useState('');
  const [category, setCategory] = useState<MealCategory>('lunch');
  const [customLabel, setCustomLabel] = useState('');
  const [date, setDate] = useState('');
  const [time, setTime] = useState('');
  const [items, setItems] = useState<FoodItem[]>([]);
  const [confirmDelete, setConfirmDelete] = useState(false);

  useEffect(() => {
    if (!meal) return;
    setTitle(meal.title);
    setCategory(meal.category);
    setCustomLabel(meal.customLabel || '');
    setDate(meal.date);
    setTime(meal.time);
    setItems(meal.items);
    setConfirmDelete(false);
  }, [meal]);

  if (!meal) return null;

  const totals = calculateItemsTotals(items);

  const handleSave = () => {
    const validItems = items.filter((it) => it.name.trim().length > 0);
    if (validItems.length === 0) return;
    const finalTotals = calculateItemsTotals(validItems);

    onUpdate({
      ...meal,
      title: title.trim() || validItems[0].name,
      category,
      customLabel: customLabel.trim() || undefined,
      date,
      time,
      items: validItems,
      totalCalories: finalTotals.totalCalories,
      totalProteinG: finalTotals.totalProteinG,
      totalCarbsG: finalTotals.totalCarbsG,
      totalFatG: finalTotals.totalFatG,
      totalWeightG: finalTotals.totalWeightG,
    });
    onClose();
  };

  const handleDuplicateToday = () => {
    const nowIso = new Date().toISOString();
    const copy: Meal = {
      ...meal,
      id: generateId('meal'),
      date: getTodayKey(),
      time: getCurrentTimeHHMM(),
      items: items.map((it) => ({ ...it, id: generateId('food') })),
      createdAt: nowIso,
      updatedAt: nowIso,
    };
    onDuplicate(copy);
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 flex flex-col justify-end sm:justify-center sm:items-center bg-black/55 backdrop-blur-xs">
      <div className="w-full sm:max-w-lg max-h-[92dvh] flex flex-col bg-[#F5F6F8] dark:bg-[#11141B] rounded-t-[28px] sm:rounded-[28px] overflow-hidden shadow-2xl animate-sheet-up">
        {/* Header */}
        <div className="flex items-center justify-between px-5 py-4 bg-white dark:bg-[#171A21] border-b border-slate-200/70 dark:border-slate-800 shrink-0">
          <h2 className="font-bold text-base text-slate-900 dark:text-white">
            Detail a úprava jedla
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Zavrieť"
            className="w-9 h-9 rounded-full bg-slate-100 dark:bg-slate-800 text-slate-500 flex items-center justify-center active:scale-95 transition"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto px-5 py-4 space-y-4">
          {meal.photoThumb && (
            <div className="rounded-3xl overflow-hidden bg-slate-900 max-h-56">
              <img
                src={meal.photoThumb}
                alt={meal.title}
                className="w-full h-full max-h-56 object-cover"
              />
            </div>
          )}

          {/* Title & Live Totals */}
          <div className="bg-white dark:bg-[#171A21] rounded-3xl p-4 border border-slate-200/70 dark:border-slate-800 space-y-3">
            <div>
              <label className="text-[11px] font-medium text-slate-400 block">
                Názov jedla
              </label>
              <input
                type="text"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                className="w-full font-bold text-base text-slate-900 dark:text-white bg-transparent focus:outline-none border-b border-slate-100 dark:border-slate-800 focus:border-emerald-500 pb-1"
              />
            </div>

            <div className="grid grid-cols-4 gap-2 text-center tabular-nums">
              <div className="rounded-xl bg-emerald-50 dark:bg-emerald-950/50 py-2">
                <div className="text-base font-bold text-emerald-700 dark:text-emerald-400">
                  {formatKcal(totals.totalCalories)}
                </div>
                <div className="text-[10px] text-emerald-600/80">kcal</div>
              </div>
              <div className="rounded-xl bg-slate-50 dark:bg-slate-800/70 py-2">
                <div className="text-sm font-bold text-blue-600 dark:text-blue-400">
                  {totals.totalProteinG}g
                </div>
                <div className="text-[10px] text-slate-500">Bielk.</div>
              </div>
              <div className="rounded-xl bg-slate-50 dark:bg-slate-800/70 py-2">
                <div className="text-sm font-bold text-amber-600 dark:text-amber-400">
                  {totals.totalCarbsG}g
                </div>
                <div className="text-[10px] text-slate-500">Sach.</div>
              </div>
              <div className="rounded-xl bg-slate-50 dark:bg-slate-800/70 py-2">
                <div className="text-sm font-bold text-rose-600 dark:text-rose-400">
                  {totals.totalFatG}g
                </div>
                <div className="text-[10px] text-slate-500">Tuky</div>
              </div>
            </div>
          </div>

          {/* Category / Date / Time */}
          <div className="bg-white dark:bg-[#171A21] rounded-3xl p-4 border border-slate-200/70 dark:border-slate-800 space-y-3">
            <div className="grid grid-cols-4 gap-1.5">
              {MEAL_CATEGORIES.map((cat) => (
                <button
                  key={cat.id}
                  type="button"
                  onClick={() => setCategory(cat.id)}
                  className={`py-2 px-1 rounded-xl text-xs font-semibold flex flex-col items-center gap-0.5 border transition ${
                    category === cat.id
                      ? 'bg-emerald-600 text-white border-emerald-600'
                      : 'bg-slate-50 dark:bg-slate-800/70 text-slate-700 dark:text-slate-300 border-slate-200/70 dark:border-slate-700'
                  }`}
                >
                  <span>{cat.emoji}</span>
                  <span>{cat.shortLabel}</span>
                </button>
              ))}
            </div>

            {category === 'snack' && (
              <input
                type="text"
                value={customLabel}
                onChange={(e) => setCustomLabel(e.target.value)}
                placeholder="Štítok (napr. Desiata, Olovrant…)"
                className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-sm"
              />
            )}

            <div className="grid grid-cols-2 gap-2.5">
              <input
                type="date"
                value={date}
                onChange={(e) => setDate(e.target.value)}
                className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-sm font-medium tabular-nums"
              />
              <input
                type="time"
                value={time}
                onChange={(e) => setTime(e.target.value)}
                className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-sm font-medium tabular-nums"
              />
            </div>
          </div>

          {/* Items Editor */}
          <div className="bg-white dark:bg-[#171A21] rounded-3xl p-4 border border-slate-200/70 dark:border-slate-800">
            <FoodItemsEditor items={items} onChange={setItems} />
          </div>

          {/* Quick Actions */}
          <div className="grid grid-cols-2 gap-2.5 pb-2">
            <button
              type="button"
              onClick={handleDuplicateToday}
              className="py-3 px-3 rounded-2xl bg-white dark:bg-[#171A21] border border-slate-200 dark:border-slate-800 text-xs font-semibold text-slate-700 dark:text-slate-200 flex items-center justify-center gap-1.5 active:scale-95 transition"
            >
              <Copy className="w-3.5 h-3.5" />
              Pridať znova na dnes
            </button>

            {confirmDelete ? (
              <button
                type="button"
                onClick={() => {
                  onDelete(meal.id);
                  onClose();
                }}
                className="py-3 px-3 rounded-2xl bg-rose-600 text-white text-xs font-bold flex items-center justify-center gap-1.5 active:scale-95 transition"
              >
                <Trash2 className="w-3.5 h-3.5" />
                Potvrdiť zmazanie
              </button>
            ) : (
              <button
                type="button"
                onClick={() => setConfirmDelete(true)}
                className="py-3 px-3 rounded-2xl bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-800/60 text-xs font-semibold text-rose-600 dark:text-rose-400 flex items-center justify-center gap-1.5 active:scale-95 transition"
              >
                <Trash2 className="w-3.5 h-3.5" />
                Zmazať jedlo
              </button>
            )}
          </div>
        </div>

        {/* Save Footer */}
        <div className="px-5 py-3.5 bg-white dark:bg-[#171A21] border-t border-slate-200/70 dark:border-slate-800 safe-bottom shrink-0">
          <button
            type="button"
            onClick={handleSave}
            className="w-full py-3.5 rounded-2xl bg-emerald-600 hover:bg-emerald-500 text-white font-bold text-sm flex items-center justify-center gap-2 shadow-md shadow-emerald-600/25 active:scale-[0.98] transition"
          >
            <Check className="w-4 h-4" strokeWidth={2.6} />
            Uložiť zmeny ({formatKcal(totals.totalCalories)} kcal)
          </button>
        </div>
      </div>
    </div>
  );
}
