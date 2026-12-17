import { ChevronLeft, ChevronRight } from 'lucide-react';
import type { DailyTotals } from '../types/nutrition';
import { addDays, formatShortDay, getTodayKey, getWeekDates } from '../utils/date';

interface WeekStripProps {
  selectedDate: string;
  onSelectDate: (dateKey: string) => void;
  dailyTotalsMap: Record<string, DailyTotals>;
  dailyCalorieGoal: number;
}

export function WeekStrip({
  selectedDate,
  onSelectDate,
  dailyTotalsMap,
  dailyCalorieGoal,
}: WeekStripProps) {
  const todayKey = getTodayKey();
  const weekDays = getWeekDates(selectedDate);

  return (
    <div className="bg-white dark:bg-[#171A21] rounded-2xl p-3 shadow-xs border border-slate-200/70 dark:border-slate-800/80">
      <div className="flex items-center justify-between gap-1">
        <button
          type="button"
          onClick={() => onSelectDate(addDays(selectedDate, -7))}
          aria-label="Predchádzajúci týždeň"
          className="p-2 rounded-xl text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800 active:scale-95 transition"
        >
          <ChevronLeft className="w-4 h-4" />
        </button>

        <div className="grid grid-cols-7 gap-1 flex-1">
          {weekDays.map((dateKey) => {
            const { dayShort, dayNum } = formatShortDay(dateKey);
            const isSelected = dateKey === selectedDate;
            const isToday = dateKey === todayKey;
            const totals = dailyTotalsMap[dateKey];
            const calories = totals?.calories || 0;

            let dotColor = 'bg-transparent';
            if (calories > 0) {
              const ratio = calories / Math.max(1, dailyCalorieGoal);
              if (ratio > 1.1) dotColor = 'bg-rose-500';
              else if (ratio >= 0.8) dotColor = 'bg-emerald-500';
              else dotColor = 'bg-amber-400';
            }

            return (
              <button
                key={dateKey}
                type="button"
                onClick={() => onSelectDate(dateKey)}
                className={`flex flex-col items-center py-2 px-1 rounded-xl transition active:scale-95 ${
                  isSelected
                    ? 'bg-emerald-600 text-white shadow-sm shadow-emerald-600/25'
                    : isToday
                      ? 'bg-emerald-50 dark:bg-emerald-950/50 text-emerald-700 dark:text-emerald-300'
                      : 'text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800/70'
                }`}
              >
                <span
                  className={`text-[11px] font-medium leading-none mb-1.5 ${
                    isSelected ? 'text-emerald-100' : 'text-slate-400 dark:text-slate-500'
                  }`}
                >
                  {dayShort}
                </span>
                <span className="text-sm font-semibold tabular-nums leading-none">
                  {dayNum}
                </span>
                <span
                  className={`w-1.5 h-1.5 rounded-full mt-1.5 ${
                    isSelected && calories > 0 ? 'bg-white' : dotColor
                  }`}
                />
              </button>
            );
          })}
        </div>

        <button
          type="button"
          onClick={() => onSelectDate(addDays(selectedDate, 7))}
          aria-label="Nasledujúci týždeň"
          className="p-2 rounded-xl text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800 active:scale-95 transition"
        >
          <ChevronRight className="w-4 h-4" />
        </button>
      </div>
    </div>
  );
}
