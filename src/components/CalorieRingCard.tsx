import { Flame, Pencil } from 'lucide-react';
import type { DailyTotals, UserSettings } from '../types/nutrition';
import { formatKcal } from '../utils/nutrition';

interface CalorieRingCardProps {
  totals: DailyTotals;
  settings: UserSettings;
  onEditGoal: () => void;
}

export function CalorieRingCard({
  totals,
  settings,
  onEditGoal,
}: CalorieRingCardProps) {
  const goal = Math.max(1, settings.dailyCalorieGoal);
  const consumed = totals.calories;
  const remaining = goal - consumed;
  const isOver = remaining < 0;
  const progress = Math.min(1, consumed / goal);

  const size = 148;
  const strokeWidth = 13;
  const radius = (size - strokeWidth) / 2;
  const circumference = 2 * Math.PI * radius;
  const dashOffset = circumference * (1 - progress);

  const ringColor = isOver
    ? '#F43F5E'
    : progress >= 0.85
      ? '#10B981'
      : '#10B981';

  const macros = [
    {
      label: 'Bielkoviny',
      value: totals.proteinG,
      goal: settings.proteinGoalG,
      barClass: 'bg-blue-500',
      trackClass: 'bg-blue-500/15',
      textClass: 'text-blue-600 dark:text-blue-400',
    },
    {
      label: 'Sacharidy',
      value: totals.carbsG,
      goal: settings.carbsGoalG,
      barClass: 'bg-amber-500',
      trackClass: 'bg-amber-500/15',
      textClass: 'text-amber-600 dark:text-amber-400',
    },
    {
      label: 'Tuky',
      value: totals.fatG,
      goal: settings.fatGoalG,
      barClass: 'bg-rose-500',
      trackClass: 'bg-rose-500/15',
      textClass: 'text-rose-600 dark:text-rose-400',
    },
  ];

  return (
    <div className="bg-white dark:bg-[#171A21] rounded-3xl p-5 shadow-xs border border-slate-200/70 dark:border-slate-800/80">
      <div className="flex items-center justify-between gap-4">
        {/* Left: Progress Ring */}
        <div className="relative flex items-center justify-center shrink-0">
          <svg width={size} height={size} className="-rotate-90">
            <circle
              cx={size / 2}
              cy={size / 2}
              r={radius}
              fill="none"
              stroke="currentColor"
              strokeWidth={strokeWidth}
              className="text-slate-100 dark:text-slate-800"
            />
            <circle
              cx={size / 2}
              cy={size / 2}
              r={radius}
              fill="none"
              stroke={ringColor}
              strokeWidth={strokeWidth}
              strokeLinecap="round"
              strokeDasharray={circumference}
              strokeDashoffset={dashOffset}
              className="transition-all duration-500 ease-out"
            />
          </svg>

          <div className="absolute inset-0 flex flex-col items-center justify-center text-center px-2">
            <span
              className={`text-[11px] font-medium uppercase tracking-wide ${
                isOver
                  ? 'text-rose-500'
                  : 'text-slate-400 dark:text-slate-500'
              }`}
            >
              {isOver ? 'Nad cieľ' : 'Zostáva'}
            </span>
            <span
              className={`text-2xl font-bold tabular-nums tracking-tight leading-tight mt-0.5 ${
                isOver
                  ? 'text-rose-600 dark:text-rose-400'
                  : 'text-slate-900 dark:text-white'
              }`}
            >
              {formatKcal(Math.abs(remaining))}
            </span>
            <span className="text-xs text-slate-400 dark:text-slate-500 font-medium">
              kcal
            </span>
          </div>
        </div>

        {/* Right: Stats */}
        <div className="flex-1 min-w-0 space-y-3">
          <div className="flex items-start justify-between">
            <div>
              <div className="flex items-center gap-1.5 text-xs font-medium text-slate-500 dark:text-slate-400">
                <Flame className="w-3.5 h-3.5 text-emerald-500" />
                Prijaté dnes
              </div>
              <div className="text-2xl font-bold tabular-nums text-slate-900 dark:text-white mt-0.5">
                {formatKcal(consumed)}{' '}
                <span className="text-sm font-medium text-slate-400">kcal</span>
              </div>
            </div>
          </div>

          <div className="pt-2 border-t border-slate-100 dark:border-slate-800/90 flex items-center justify-between gap-2">
            <div>
              <div className="text-xs text-slate-500 dark:text-slate-400">
                Denný cieľ
              </div>
              <div className="text-base font-semibold tabular-nums text-slate-800 dark:text-slate-200">
                {formatKcal(goal)} kcal
              </div>
            </div>
            <button
              type="button"
              onClick={onEditGoal}
              className="inline-flex items-center gap-1 text-xs font-medium px-2.5 py-1.5 rounded-xl bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-700 active:scale-95 transition"
            >
              <Pencil className="w-3 h-3" />
              Cieľ
            </button>
          </div>

          <div className="text-xs text-slate-400 dark:text-slate-500 tabular-nums">
            {totals.mealCount === 0
              ? 'Zatiaľ žiadne jedlá'
              : `${totals.mealCount} ${
                  totals.mealCount === 1
                    ? 'jedlo'
                    : totals.mealCount < 5
                      ? 'jedlá'
                      : 'jedál'
                } · spolu ${formatKcal(totals.weightG)} g`}
          </div>
        </div>
      </div>

      {/* Macros */}
      <div className="grid grid-cols-3 gap-3 mt-5 pt-4 border-t border-slate-100 dark:border-slate-800/90">
        {macros.map((m) => {
          const pct = Math.min(100, Math.round((m.value / Math.max(1, m.goal)) * 100));
          return (
            <div key={m.label}>
              <div className="flex items-baseline justify-between gap-1 mb-1.5">
                <span className="text-[11px] font-medium text-slate-500 dark:text-slate-400 truncate">
                  {m.label}
                </span>
                <span className={`text-[11px] font-semibold tabular-nums ${m.textClass}`}>
                  {Math.round(m.value)}g
                </span>
              </div>
              <div className={`h-2 rounded-full overflow-hidden ${m.trackClass}`}>
                <div
                  className={`h-full rounded-full transition-all duration-500 ${m.barClass}`}
                  style={{ width: `${pct}%` }}
                />
              </div>
              <div className="text-[10px] text-slate-400 dark:text-slate-500 mt-1 tabular-nums">
                cieľ {m.goal} g
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
