import type { MealCategory } from '../types/nutrition';

const SLOVAK_DAYS_SHORT = ['Ne', 'Po', 'Ut', 'St', 'Št', 'Pi', 'So'];
const SLOVAK_DAYS_FULL = [
  'Nedeľa',
  'Pondelok',
  'Utorok',
  'Streda',
  'Štvrtok',
  'Piatok',
  'Sobota',
];
const SLOVAK_MONTHS_NOMINATIVE = [
  'Január',
  'Február',
  'Marec',
  'Apríl',
  'Máj',
  'Jún',
  'Júl',
  'August',
  'September',
  'Október',
  'November',
  'December',
];
const SLOVAK_MONTHS_GENITIVE = [
  'januára',
  'februára',
  'marca',
  'apríla',
  'mája',
  'júna',
  'júla',
  'augusta',
  'septembra',
  'októbra',
  'novembra',
  'decembra',
];

export function toDateKey(date: Date): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function getTodayKey(): string {
  return toDateKey(new Date());
}

export function parseDateKey(dateKey: string): Date {
  const [y, m, d] = dateKey.split('-').map(Number);
  return new Date(y, (m || 1) - 1, d || 1);
}

export function addDays(dateKey: string, delta: number): string {
  const dt = parseDateKey(dateKey);
  dt.setDate(dt.getDate() + delta);
  return toDateKey(dt);
}

export function getCurrentTimeHHMM(): string {
  const now = new Date();
  return `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`;
}

export function getDefaultCategoryByTime(): MealCategory {
  const hour = new Date().getHours();
  if (hour >= 5 && hour < 11) return 'breakfast';
  if (hour >= 11 && hour < 15) return 'lunch';
  if (hour >= 17 && hour < 22) return 'dinner';
  return 'snack';
}

export function formatSlovakDateHeading(dateKey: string): {
  primary: string;
  secondary: string;
} {
  const today = getTodayKey();
  const yesterday = addDays(today, -1);
  const tomorrow = addDays(today, 1);
  const dt = parseDateKey(dateKey);
  const dayName = SLOVAK_DAYS_FULL[dt.getDay()];
  const fullDate = `${dt.getDate()}. ${SLOVAK_MONTHS_GENITIVE[dt.getMonth()]} ${dt.getFullYear()}`;

  if (dateKey === today) {
    return { primary: 'Dnes', secondary: `${dayName}, ${dt.getDate()}. ${SLOVAK_MONTHS_GENITIVE[dt.getMonth()]}` };
  }
  if (dateKey === yesterday) {
    return { primary: 'Včera', secondary: `${dayName}, ${dt.getDate()}. ${SLOVAK_MONTHS_GENITIVE[dt.getMonth()]}` };
  }
  if (dateKey === tomorrow) {
    return { primary: 'Zajtra', secondary: `${dayName}, ${dt.getDate()}. ${SLOVAK_MONTHS_GENITIVE[dt.getMonth()]}` };
  }
  return { primary: dayName, secondary: fullDate };
}

export function formatShortDay(dateKey: string): { dayShort: string; dayNum: number } {
  const dt = parseDateKey(dateKey);
  return {
    dayShort: SLOVAK_DAYS_SHORT[dt.getDay()],
    dayNum: dt.getDate(),
  };
}

export function formatMonthYear(year: number, monthIndex: number): string {
  return `${SLOVAK_MONTHS_NOMINATIVE[monthIndex]} ${year}`;
}

/**
 * Returns 7 days (Monday..Sunday) for the week containing `anchorDateKey`.
 */
export function getWeekDates(anchorDateKey: string): string[] {
  const dt = parseDateKey(anchorDateKey);
  const day = dt.getDay(); // 0 = Sun, 1 = Mon...
  const diffToMonday = day === 0 ? -6 : 1 - day;
  dt.setDate(dt.getDate() + diffToMonday);

  const days: string[] = [];
  for (let i = 0; i < 7; i++) {
    const d = new Date(dt);
    d.setDate(dt.getDate() + i);
    days.push(toDateKey(d));
  }
  return days;
}

/**
 * Returns calendar grid cells for a given month (Monday-first, padded to full weeks).
 */
export function getMonthCalendarGrid(
  year: number,
  monthIndex: number
): { dateKey: string; inCurrentMonth: boolean; dayNum: number }[] {
  const firstOfMonth = new Date(year, monthIndex, 1);
  const lastOfMonth = new Date(year, monthIndex + 1, 0);

  const startDow = firstOfMonth.getDay(); // 0 Sun..6 Sat
  const leadingEmpty = startDow === 0 ? 6 : startDow - 1;

  const cells: { dateKey: string; inCurrentMonth: boolean; dayNum: number }[] = [];

  for (let i = leadingEmpty; i > 0; i--) {
    const d = new Date(year, monthIndex, 1 - i);
    cells.push({ dateKey: toDateKey(d), inCurrentMonth: false, dayNum: d.getDate() });
  }

  for (let day = 1; day <= lastOfMonth.getDate(); day++) {
    const d = new Date(year, monthIndex, day);
    cells.push({ dateKey: toDateKey(d), inCurrentMonth: true, dayNum: day });
  }

  while (cells.length % 7 !== 0) {
    const nextIdx = cells.length - leadingEmpty - lastOfMonth.getDate() + 1;
    const d = new Date(year, monthIndex + 1, nextIdx);
    cells.push({ dateKey: toDateKey(d), inCurrentMonth: false, dayNum: d.getDate() });
  }

  return cells;
}

export const CALENDAR_WEEKDAYS_SK = ['Po', 'Ut', 'St', 'Št', 'Pi', 'So', 'Ne'];
