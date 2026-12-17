import { useState } from 'react';
import { ChevronDown, ChevronUp, Minus, Plus, Trash2 } from 'lucide-react';
import type { FoodItem } from '../types/nutrition';
import { generateId, round1, scaleFoodItemByWeight } from '../utils/nutrition';

interface FoodItemsEditorProps {
  items: FoodItem[];
  onChange: (items: FoodItem[]) => void;
}

export function FoodItemsEditor({ items, onChange }: FoodItemsEditorProps) {
  const [expandedId, setExpandedId] = useState<string | null>(null);

  const handleWeightChange = (id: string, newWeight: number) => {
    onChange(
      items.map((item) =>
        item.id === id ? scaleFoodItemByWeight(item, newWeight) : item
      )
    );
  };

  const handleFieldChange = (
    id: string,
    field: keyof FoodItem,
    value: string | number
  ) => {
    onChange(
      items.map((item) => {
        if (item.id !== id) return item;
        if (field === 'name') return { ...item, name: String(value) };
        const num = Math.max(0, Number(value) || 0);
        if (field === 'calories' || field === 'weightG') {
          return { ...item, [field]: Math.round(num) };
        }
        return { ...item, [field]: round1(num) };
      })
    );
  };

  const handleRemove = (id: string) => {
    onChange(items.filter((item) => item.id !== id));
  };

  const handleAddItem = () => {
    const newItem: FoodItem = {
      id: generateId('food'),
      name: '',
      weightG: 100,
      calories: 150,
      proteinG: 10,
      carbsG: 15,
      fatG: 5,
    };
    onChange([...items, newItem]);
    setExpandedId(newItem.id);
  };

  return (
    <div className="space-y-2.5">
      <div className="flex items-center justify-between">
        <span className="text-xs font-semibold uppercase tracking-wider text-slate-400 dark:text-slate-500">
          Rozpoznané produkty ({items.length})
        </span>
        <span className="text-[11px] text-slate-400">
          Zmena váhy prepočíta kcal
        </span>
      </div>

      {items.map((item) => {
        const isExpanded = expandedId === item.id;
        return (
          <div
            key={item.id}
            className="rounded-2xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200/70 dark:border-slate-700/70 p-3 transition"
          >
            <div className="flex items-start gap-2">
              <div className="flex-1 min-w-0">
                <input
                  type="text"
                  value={item.name}
                  placeholder="Názov produktu (napr. Banán)"
                  onChange={(e) => handleFieldChange(item.id, 'name', e.target.value)}
                  className="w-full bg-transparent font-semibold text-sm text-slate-900 dark:text-white placeholder:text-slate-400 focus:outline-none"
                />
                <div className="flex items-center flex-wrap gap-x-2.5 gap-y-1 mt-1 text-xs text-slate-500 dark:text-slate-400 tabular-nums">
                  <span className="font-semibold text-emerald-600 dark:text-emerald-400">
                    {item.calories} kcal
                  </span>
                  <span>B {item.proteinG}g</span>
                  <span>S {item.carbsG}g</span>
                  <span>T {item.fatG}g</span>
                </div>
              </div>

              <button
                type="button"
                onClick={() => setExpandedId(isExpanded ? null : item.id)}
                aria-label="Upraviť makrá"
                className="p-1.5 rounded-lg text-slate-400 hover:bg-slate-200/70 dark:hover:bg-slate-700 transition"
              >
                {isExpanded ? (
                  <ChevronUp className="w-4 h-4" />
                ) : (
                  <ChevronDown className="w-4 h-4" />
                )}
              </button>

              <button
                type="button"
                onClick={() => handleRemove(item.id)}
                aria-label="Odstrániť položku"
                className="p-1.5 rounded-lg text-slate-400 hover:text-rose-500 hover:bg-rose-50 dark:hover:bg-rose-950/50 transition"
              >
                <Trash2 className="w-4 h-4" />
              </button>
            </div>

            {/* Weight stepper row */}
            <div className="flex items-center justify-between gap-2 mt-2.5 pt-2.5 border-t border-slate-200/60 dark:border-slate-700/60">
              <span className="text-xs text-slate-500 dark:text-slate-400 font-medium">
                Hmotnosť porcie
              </span>
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => handleWeightChange(item.id, Math.max(5, item.weightG - 10))}
                  className="w-8 h-8 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 flex items-center justify-center text-slate-700 dark:text-slate-200 active:scale-95 transition"
                >
                  <Minus className="w-3.5 h-3.5" />
                </button>
                <div className="relative flex items-center">
                  <input
                    type="number"
                    inputMode="numeric"
                    min={1}
                    value={item.weightG}
                    onChange={(e) => {
                      const val = parseInt(e.target.value, 10);
                      if (!Number.isNaN(val) && val > 0) {
                        handleWeightChange(item.id, val);
                      }
                    }}
                    className="w-18 text-center py-1 pr-5 pl-2 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-sm font-semibold tabular-nums text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-emerald-500/40"
                  />
                  <span className="absolute right-2 text-xs text-slate-400 pointer-events-none">
                    g
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() => handleWeightChange(item.id, item.weightG + 10)}
                  className="w-8 h-8 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 flex items-center justify-center text-slate-700 dark:text-slate-200 active:scale-95 transition"
                >
                  <Plus className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>

            {/* Direct kcal & macro editing drawer */}
            {isExpanded && (
              <div className="grid grid-cols-4 gap-2 mt-2.5 pt-2.5 border-t border-slate-200/60 dark:border-slate-700/60">
                <label className="block">
                  <span className="text-[10px] font-medium text-slate-400 block mb-1">
                    Kalórie
                  </span>
                  <input
                    type="number"
                    inputMode="numeric"
                    min={0}
                    value={item.calories}
                    onChange={(e) =>
                      handleFieldChange(item.id, 'calories', e.target.value)
                    }
                    className="w-full px-2 py-1.5 rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-xs font-semibold tabular-nums"
                  />
                </label>
                <label className="block">
                  <span className="text-[10px] font-medium text-blue-500 block mb-1">
                    Bielk. (g)
                  </span>
                  <input
                    type="number"
                    inputMode="decimal"
                    step="0.5"
                    min={0}
                    value={item.proteinG}
                    onChange={(e) =>
                      handleFieldChange(item.id, 'proteinG', e.target.value)
                    }
                    className="w-full px-2 py-1.5 rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-xs font-semibold tabular-nums"
                  />
                </label>
                <label className="block">
                  <span className="text-[10px] font-medium text-amber-500 block mb-1">
                    Sach. (g)
                  </span>
                  <input
                    type="number"
                    inputMode="decimal"
                    step="0.5"
                    min={0}
                    value={item.carbsG}
                    onChange={(e) =>
                      handleFieldChange(item.id, 'carbsG', e.target.value)
                    }
                    className="w-full px-2 py-1.5 rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-xs font-semibold tabular-nums"
                  />
                </label>
                <label className="block">
                  <span className="text-[10px] font-medium text-rose-500 block mb-1">
                    Tuky (g)
                  </span>
                  <input
                    type="number"
                    inputMode="decimal"
                    step="0.5"
                    min={0}
                    value={item.fatG}
                    onChange={(e) =>
                      handleFieldChange(item.id, 'fatG', e.target.value)
                    }
                    className="w-full px-2 py-1.5 rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-xs font-semibold tabular-nums"
                  />
                </label>
              </div>
            )}
          </div>
        );
      })}

      <button
        type="button"
        onClick={handleAddItem}
        className="w-full py-2.5 rounded-2xl border border-dashed border-slate-300 dark:border-slate-700 text-xs font-semibold text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800/50 flex items-center justify-center gap-1.5 active:scale-[0.99] transition"
      >
        <Plus className="w-4 h-4" />
        Pridať ďalší produkt ručne
      </button>
    </div>
  );
}
