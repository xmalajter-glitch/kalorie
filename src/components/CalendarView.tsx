import { useMemo, useState } from 'react';
import {
  ArrowRight,
  Calendar as CalendarIcon,
  ChevronLeft,
  ChevronRight,
  Flame,
  Plus,
  TrendingUp,
} from 'lucide-react';
import type { DailyTotals, Meal, UserSettings } from '../types/nutrition';
import { MEAL_CATEGORIES } from '../types/nutrition';
import {
  addDays,
  CALENDAR_WEEKDAYS_SK,
  formatMonthYear,
  formatShortDay,
  formatSlovakDateHeading,
  getMonthCalendarGrid,
  getTodayKey,
  parseDateKey,
} from '../utils/date';
import { formatKcal } from '../utils/nutrition';

interface CalendarViewProps {
  selectedDate: string;
  onSelectDate: (dateKey: string) => void;
  onOpenDateInToday: (dateKey: string) => void;
  onAddMealForDate: (dateKey: string) => void;
  meals: Meal[];
  dailyTotalsMap: Record<string, DailyTotals>;
  settings: UserSettings;
}

export function CalendarView({
  selectedDate,
  onSelectDate,
  onOpenDateInToday,
  onAddMealForDate,
  meals,
  dailyTotalsMap,
  settings,
}: CalendarViewProps) {
  const initialDate = parseDateKey(selectedDate);
  const [viewYear, setViewYear] = useState(initialDate.getFullYear());
  const [viewMonth, setViewMonth] = useState(initialDate.getMonth());
  const todayKey = getTodayKey();

  const cells = useMemo(
    () => getMonthCalendarGrid(viewYear, viewMonth),
    [viewYear, viewMonth]
  );

  const monthPrefix = `${viewYear}-${String(viewMonth + 1).padStart(2, '0')}`;

  const monthStats = useMemo(() => {
    const entries = Object.values(dailyTotalsMap).filter(
      (d) => d.date.startsWith(monthPrefix) && d.calories > 0
    );
    const loggedDays = entries.length;
    const avgCalories =
      loggedDays > 0
        ? Math.round(entries.reduce((s, e) => s + e.calories, 0) / loggedDays)
        : 0;
    const onTargetDays = entries.filter((e) => {
      const ratio = e.calories / Math.max(1, settings.dailyCalorieGoal);
      return ratio >= 0.85 && ratio <= 1.1;
    }).length;
    return { loggedDays, avgCalories, onTargetDays };
  }, [dailyTotalsMap, monthPrefix, settings.dailyCalorieGoal]);

  // Last 7 days bar chart ending at today
  const last7Days = useMemo(() => {
    const arr: { dateKey: string; label: string; calories: number }[] = [];
    for (let i = 6; i >= 0; i--) {
      const dk = addDays(todayKey, -i);
      const { dayShort } = formatShortDay(dk);
      arr.push({
        dateKey: dk,
        label: dayShort,
        calories: dailyTotalsMap[dk]?.calories || 0,
      });
    }
    return arr;
  }, [todayKey, dailyTotalsMap]);

  const maxChartKcal = Math.max(
    settings.dailyCalorieGoal * 1.15,
    ...last7Days.map((d) => d.calories),
    1000
  );

  const selectedTotals = dailyTotalsMap[selectedDate] || {
    date: selectedDate,
    calories: 0,
    proteinG: 0,
    carbsG: 0,
    fatG: 0,
    weightG: 0,
    mealCount: 0,
  };

  const selectedMeals = useMemo(
    () =>
      meals
        .filter((m) => m.date === selectedDate)
        .sort((a, b) => a.time.localeCompare(b.time)),
    [meals, selectedDate]
  );

  const goPrevMonth = () => {
    if (viewMonth === 0) {
      setViewMonth(11);
      setViewYear((y) => y - 1);
    } else {
      setViewMonth((m) => m - 1);
    }
  };

  const goNextMonth = () => {
    if (viewMonth === 11) {
      setViewMonth(0);
      setViewYear((y) => y + 1);
    } else {
      setViewMonth((m) => m + 1);
    }
  };

  const heading = formatSlovakDateHeading(selectedDate);

  return (
    <div className="space-y-4">
      {/* Monthly Calendar Card */}
      <div className="bg-white dark:bg-[#171A21] rounded-3xl p-4 shadow-xs border border-slate-200/70 dark:border-slate-800/80">
        <div className="flex items-center justify-between mb-4">
          <button
            type="button"
            onClick={goPrevMonth}
            aria-label="Predchádzajúci mesiac"
            className="w-9 h-9 rounded-xl bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 flex items-center justify-center active:scale-95 transition"
          >
            <ChevronLeft className="w-5 h-5" />
          </button>

          <div className="text-center">
            <h2 className="font-bold text-base text-slate-900 dark:text-white">
              {formatMonthYear(viewYear, viewMonth)}
            </h2>
            <button
              type="button"
              onClick={() => {
                const t = parseDateKey(todayKey);
                setViewYear(t.getFullYear());
                setViewMonth(t.getMonth());
                onSelectDate(todayKey);
              }}
              className="text-[11px] font-semibold text-emerald-600 dark:text-emerald-400"
            >
              Prejsť na dnes
            </button>
          </div>

          <button
            type="button"
            onClick={goNextMonth}
            aria-label="Nasledujúci mesiac"
            className="w-9 h-9 rounded-xl bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 flex items-center justify-center active:scale-95 transition"
          >
            <ChevronRight className="w-5 h-5" />
          </button>
        </div>

        {/* Weekday Headers */}
        <div className="grid grid-cols-7 gap-1 mb-1.5 text-center">
          {CALENDAR_WEEKDAYS_SK.map((d) => (
            <div
              key={d}
              className="text-[11px] font-semibold text-slate-400 dark:text-slate-500 py-1"
            >
              {d}
            </div>
          ))}
        </div>

        {/* Days Grid */}
        <div className="grid grid-cols-7 gap-1">
          {cells.map((cell) => {
            const totals = dailyTotalsMap[cell.dateKey];
            const kcal = totals?.calories || 0;
            const isSelected = cell.dateKey === selectedDate;
            const isToday = cell.dateKey === todayKey;
            const ratio = kcal / Math.max(1, settings.dailyCalorieGoal);

            let badgeColor = 'text-slate-400';
            let ringClass = '';
            if (kcal > 0) {
              if (ratio > 1.1) {
                badgeColor = 'text-rose-500';
                ringClass = 'ring-1 ring-rose-400/50 bg-rose-50/70 dark:bg-rose-950/30';
              } else if (ratio >= 0.8) {
                badgeColor = 'text-emerald-600 dark:text-emerald-400';
                ringClass = 'ring-1 ring-emerald-400/50 bg-emerald-50/70 dark:bg-emerald-950/30';
              } else {
                badgeColor = 'text-amber-600 dark:text-amber-400';
                ringClass = 'ring-1 ring-amber-400/50 bg-amber-50/60 dark:bg-amber-950/25';
              }
            }

            return (
              <button
                key={cell.dateKey}
                type="button"
                onClick={() => onSelectDate(cell.dateKey)}
                className={`h-13 rounded-2xl flex flex-col items-center justify-center transition active:scale-95 ${
                  !cell.inCurrentMonth ? 'opacity-30' : ''
                } ${
                  isSelected
                    ? 'bg-emerald-600 text-white shadow-sm shadow-emerald-600/30'
                    : isToday
                      ? `bg-slate-100 dark:bg-slate-800 text-slate-900 dark:text-white font-bold ${ringClass}`
                      : `hover:bg-slate-50 dark:hover:bg-slate-800/60 text-slate-800 dark:text-slate-200 ${ringClass}`
                }`}
              >
                <span className="text-xs font-semibold tabular-nums leading-none">
                  {cell.dayNum}
                </span>
                {kcal > 0 ? (
                  <span
                    className={`text-[9px] font-bold tabular-nums mt-1 leading-none ${
                      isSelected ? 'text-emerald-100' : badgeColor
                    }`}
                  >
                    {kcal >= 1000 ? `${(kcal / 1000).toFixed(1)}k` : kcal}
                  </span>
                ) : (
                  <span className="h-2.5" />
                )}
              </button>
            );
          })}
        </div>

        {/* Legend */}
        <div className="flex items-center justify-center gap-4 mt-4 pt-3 border-t border-slate-100 dark:border-slate-800 text-[11px] text-slate-500 dark:text-slate-400">
          <span className="flex items-center gap-1.5">
            <span className="w-2.5 h-2.5 rounded-full bg-emerald-500" />V cieli
          </span>
          <span className="flex items-center gap-1.5">
            <span className="w-2.5 h-2.5 rounded-full bg-amber-400" />
            Pod cieľom
          </span>
          <span className="flex items-center gap-1.5">
            <span className="w-2.5 h-2.5 rounded-full bg-rose-500" />
            Nad cieľom
          </span>
        </div>
      </div>

      {/* Selected Day Preview Card */}
      <div className="bg-white dark:bg-[#171A21] rounded-3xl p-4 shadow-xs border border-slate-200/70 dark:border-slate-800/80 space-y-3.5">
        <div className="flex items-center justify-between gap-2">
          <div>
            <div className="text-xs font-medium text-slate-400">Vybraný deň</div>
            <h3 className="font-bold text-base text-slate-900 dark:text-white">
              {heading.primary} ·{' '}
              <span className="font-medium text-slate-500 dark:text-slate-400 text-sm">
                {heading.secondary}
              </span>
            </h3>
          </div>
          <button
            type="button"
            onClick={() => onOpenDateInToday(selectedDate)}
            className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-emerald-50 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-400 text-xs font-semibold active:scale-95 transition shrink-0"
          >
            Otvoriť
            <ArrowRight className="w-3.5 h-3.5" />
          </button>
        </div>

        <div className="grid grid-cols-4 gap-2 text-center tabular-nums">
          <div className="rounded-2xl bg-slate-50 dark:bg-slate-800/60 p-2.5">
            <div className="text-sm font-bold text-slate-900 dark:text-white">
              {formatKcal(selectedTotals.calories)}
            </div>
            <div className="text-[10px] text-slate-400">
              z {formatKcal(settings.dailyCalorieGoal)}
            </div>
          </div>
          <div className="rounded-2xl bg-slate-50 dark:bg-slate-800/60 p-2.5">
            <div className="text-sm font-bold text-blue-600 dark:text-blue-400">
              {Math.round(selectedTotals.proteinG)}g
            </div>
            <div className="text-[10px] text-slate-400">Bielkoviny</div>
          </div>
          <div className="rounded-2xl bg-slate-50 dark:bg-slate-800/60 p-2.5">
            <div className="text-sm font-bold text-amber-600 dark:text-amber-400">
              {Math.round(selectedTotals.carbsG)}g
            </div>
            <div className="text-[10px] text-slate-400">Sacharidy</div>
          </div>
          <div className="rounded-2xl bg-slate-50 dark:bg-slate-800/60 p-2.5">
            <div className="text-sm font-bold text-rose-600 dark:text-rose-400">
              {Math.round(selectedTotals.fatG)}g
            </div>
            <div className="text-[10px] text-slate-400">Tuky</div>
          </div>
        </div>

        {selectedMeals.length > 0 ? (
          <div className="space-y-1.5 pt-1">
            {selectedMeals.map((meal) => {
              const cat = MEAL_CATEGORIES.find((c) => c.id === meal.category);
              return (
                <div
                  key={meal.id}
                  className="flex items-center justify-between gap-2 px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-800/40 text-xs"
                >
                  <div className="flex items-center gap-2 min-w-0">
                    <span>{cat?.emoji || '🍽️'}</span>
                    <span className="font-medium text-slate-800 dark:text-slate-200 truncate">
                      {meal.title}
                    </span>
                  </div>
                  <span className="font-bold tabular-nums text-slate-900 dark:text-white shrink-0">
                    {formatKcal(meal.totalCalories)} kcal
                  </span>
                </div>
              );
            })}
          </div>
        ) : (
          <div className="text-center py-3 text-xs text-slate-400">
            Na tento deň zatiaľ nie sú zapísané žiadne jedlá.
          </div>
        )}

        <button
          type="button"
          onClick={() => onAddMealForDate(selectedDate)}
          className="w-full py-2.5 rounded-2xl border border-dashed border-emerald-500/40 text-emerald-700 dark:text-emerald-400 text-xs font-semibold flex items-center justify-center gap-1.5 hover:bg-emerald-50/50 dark:hover:bg-emerald-950/30 active:scale-[0.99] transition"
        >
          <Plus className="w-4 h-4" />
          Pridať jedlo na tento deň
        </button>
      </div>

      {/* Monthly Stats & 7-Day Bar Chart */}
      <div className="grid grid-cols-3 gap-2.5">
        <div className="bg-white dark:bg-[#171A21] rounded-2xl p-3.5 border border-slate-200/70 dark:border-slate-800/80 text-center">
          <Flame className="w-4 h-4 text-emerald-500 mx-auto mb-1" />
          <div className="text-base font-bold tabular-nums text-slate-900 dark:text-white">
            {formatKcal(monthStats.avgCalories)}
          </div>
          <div className="text-[10px] text-slate-400">Ø kcal / deň</div>
        </div>
        <div className="bg-white dark:bg-[#171A21] rounded-2xl p-3.5 border border-slate-200/70 dark:border-slate-800/80 text-center">
          <CalendarIcon className="w-4 h-4 text-blue-500 mx-auto mb-1" />
          <div className="text-base font-bold tabular-nums text-slate-900 dark:text-white">
            {monthStats.loggedDays}
          </div>
          <div className="text-[10px] text-slate-400">Zapísaných dní</div>
        </div>
        <div className="bg-white dark:bg-[#171A21] rounded-2xl p-3.5 border border-slate-200/70 dark:border-slate-800/80 text-center">
          <TrendingUp className="w-4 h-4 text-amber-500 mx-auto mb-1" />
          <div className="text-base font-bold tabular-nums text-slate-900 dark:text-white">
            {monthStats.onTargetDays}
          </div>
          <div className="text-[10px] text-slate-400">Dní v cieli</div>
        </div>
      </div>

      {/* 7-day Calorie Trend */}
      <div className="bg-white dark:bg-[#171A21] rounded-3xl p-4 shadow-xs border border-slate-200/70 dark:border-slate-800/80">
        <div className="flex items-center justify-between mb-3">
          <h3 className="font-semibold text-sm text-slate-900 dark:text-white">
            Posledných 7 dní
          </h3>
          <span className="text-[11px] text-slate-400 tabular-nums">
            Cieľ: {formatKcal(settings.dailyCalorieGoal)} kcal
          </span>
        </div>

        <div className="relative h-32 flex items-end justify-between gap-2 pt-4">
          {/* Dashed Target Line */}
          <div
            className="absolute inset-x-0 border-t border-dashed border-emerald-500/50 pointer-events-none"
            style={{
              bottom: `${Math.min(95, (settings.dailyCalorieGoal / maxChartKcal) * 100)}%`,
            }}
          />

          {last7Days.map((d) => {
            const pct = Math.min(100, (d.calories / maxChartKcal) * 100);
            const isOver = d.calories > settings.dailyCalorieGoal * 1.1;
            const isSel = d.dateKey === selectedDate;
            return (
              <button
                key={d.dateKey}
                type="button"
                onClick={() => onSelectDate(d.dateKey)}
                className="flex-1 h-full flex flex-col items-center justify-end gap-1.5 group"
              >
                <div className="w-full flex-1 flex items-end justify-center">
                  <div
                    className={`w-full max-w-[28px] rounded-t-xl transition-all duration-300 ${
                      d.calories === 0
                        ? 'bg-slate-100 dark:bg-slate-800 h-1.5'
                        : isOver
                          ? 'bg-rose-500'
                          : isSel
                            ? 'bg-emerald-600'
                            : 'bg-emerald-400/85 dark:bg-emerald-500/80'
                    }`}
                    style={d.calories > 0 ? { height: `${Math.max(8, pct)}%` } : undefined}
                  />
                </div>
                <span
                  className={`text-[11px] font-semibold ${
                    isSel
                      ? 'text-emerald-600 dark:text-emerald-400'
                      : 'text-slate-400 dark:text-slate-500'
                  }`}
                >
                  {d.label}
                </span>
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
}
