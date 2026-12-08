import type { BikeWorkout, CycleSettings, DailyLog, FoodEntry } from '../types/tracker';

export function getLocalDateStr(date: Date = new Date()): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function addDays(dateStr: string, delta: number): string {
  const [y, m, d] = dateStr.split('-').map(Number);
  const next = new Date(y, m - 1, d + delta);
  return getLocalDateStr(next);
}

export function formatReadableDate(dateStr: string): string {
  const today = getLocalDateStr();
  const yesterday = addDays(today, -1);
  if (dateStr === today) return 'Сегодня';
  if (dateStr === yesterday) return 'Вчера';
  const [y, m, d] = dateStr.split('-').map(Number);
  const dt = new Date(y, m - 1, d);
  return dt.toLocaleDateString('ru-RU', {
    day: 'numeric',
    month: 'short',
    weekday: 'short',
  });
}

export function formatShortDate(dateStr: string): string {
  const [y, m, d] = dateStr.split('-').map(Number);
  const dt = new Date(y, m - 1, d);
  return dt.toLocaleDateString('ru-RU', {
    day: '2-digit',
    month: '2-digit',
  });
}

export function getRollingDates(anchorDate: string, count: number): string[] {
  const dates: string[] = [];
  for (let i = count - 1; i >= 0; i--) {
    dates.push(addDays(anchorDate, -i));
  }
  return dates;
}

export function getWeekBounds(dateStr: string): { start: string; end: string } {
  const [y, m, d] = dateStr.split('-').map(Number);
  const dt = new Date(y, m - 1, d);
  const dayOfWeek = dt.getDay(); // 0=Sun..6=Sat
  const diffToMonday = dayOfWeek === 0 ? -6 : 1 - dayOfWeek;
  const start = addDays(dateStr, diffToMonday);
  const end = addDays(start, 6);
  return { start, end };
}

export interface WeeklyWeightSummary {
  currentAvg: number | null;
  prevAvg: number | null;
  diff: number | null;
  currentCount: number;
  prevCount: number;
}

export function getWeeklyWeightSummary(
  dailyLogs: Record<string, DailyLog>,
  anchorDate: string,
): WeeklyWeightSummary {
  const currentDates = getRollingDates(anchorDate, 7);
  const prevAnchor = addDays(anchorDate, -7);
  const prevDates = getRollingDates(prevAnchor, 7);

  const currentWeights = currentDates
    .map((d) => dailyLogs[d]?.weight)
    .filter((w): w is number => typeof w === 'number' && w > 0);
  const prevWeights = prevDates
    .map((d) => dailyLogs[d]?.weight)
    .filter((w): w is number => typeof w === 'number' && w > 0);

  const currentAvg =
    currentWeights.length > 0
      ? currentWeights.reduce((acc, v) => acc + v, 0) / currentWeights.length
      : null;
  const prevAvg =
    prevWeights.length > 0
      ? prevWeights.reduce((acc, v) => acc + v, 0) / prevWeights.length
      : null;

  const diff = currentAvg !== null && prevAvg !== null ? currentAvg - prevAvg : null;

  return {
    currentAvg,
    prevAvg,
    diff,
    currentCount: currentWeights.length,
    prevCount: prevWeights.length,
  };
}

export function getDayCalories(
  foodEntries: FoodEntry[],
  dateStr: string,
  dailyLog?: DailyLog,
): {
  calories: number;
  protein: number;
  fat: number;
  carbs: number;
} {
  const totals = foodEntries.reduce(
    (acc, entry) => {
      if (entry.date !== dateStr) return acc;
      return {
        calories: acc.calories + entry.calories,
        protein: acc.protein + (entry.protein ?? 0),
        fat: acc.fat + (entry.fat ?? 0),
        carbs: acc.carbs + (entry.carbs ?? 0),
      };
    },
    { calories: 0, protein: 0, fat: 0, carbs: 0 },
  );

  const ov = dailyLog?.dayNutritionOverride;
  const finalCal = ov?.calories !== undefined ? ov.calories : totals.calories;
  const finalProt = ov?.protein !== undefined ? ov.protein : totals.protein;
  const finalFat = ov?.fat !== undefined ? ov.fat : totals.fat;
  const finalCarbs = ov?.carbs !== undefined ? ov.carbs : totals.carbs;

  return {
    calories: Math.round(finalCal),
    protein: Number(finalProt.toFixed(1)),
    fat: Number(finalFat.toFixed(1)),
    carbs: Number(finalCarbs.toFixed(1)),
  };
}

export interface CycleDayStatus {
  phase: 'none' | 'pms' | 'period';
  isManual: boolean;
  dayInCycle?: number;
  daysUntilPeriod?: number;
  label?: string;
}

export function getCycleStatusForDate(
  dateStr: string,
  log: DailyLog | undefined,
  cycle: CycleSettings,
): CycleDayStatus {
  if (log?.cyclePhase === 'none') {
    return { phase: 'none', isManual: true };
  }
  if (log?.cyclePhase === 'period') {
    return { phase: 'period', isManual: true, label: 'Месячные (отмечено)' };
  }
  if (log?.cyclePhase === 'pms') {
    return { phase: 'pms', isManual: true, label: 'ПМС (отмечено)' };
  }
  if (log?.cycleDay) {
    return { phase: 'pms', isManual: true, label: 'День цикла / ПМС' };
  }

  if (!cycle.lastPeriodStart) {
    return { phase: 'none', isManual: false };
  }

  const [y1, m1, d1] = cycle.lastPeriodStart.split('-').map(Number);
  const [y2, m2, d2] = dateStr.split('-').map(Number);
  const startUtc = Date.UTC(y1, m1 - 1, d1);
  const targetUtc = Date.UTC(y2, m2 - 1, d2);
  const diffDays = Math.round((targetUtc - startUtc) / 86400000);
  const len = Math.max(18, cycle.cycleLength || 28);
  const dayInCycle = (((diffDays % len) + len) % len) + 1;

  if (dayInCycle <= cycle.periodLength) {
    return {
      phase: 'period',
      isManual: false,
      dayInCycle,
      label: `Месячные · день ${dayInCycle}`,
    };
  }

  if (dayInCycle > len - cycle.pmsDaysBefore) {
    const daysUntilPeriod = len - dayInCycle + 1;
    return {
      phase: 'pms',
      isManual: false,
      dayInCycle,
      daysUntilPeriod,
      label: `ПМС · до цикла ${daysUntilPeriod} дн.`,
    };
  }

  return {
    phase: 'none',
    isManual: false,
    dayInCycle,
  };
}

export function getRollingAverageCalories(
  foodEntries: FoodEntry[],
  anchorDate: string,
  days = 7,
  dailyLogs?: Record<string, DailyLog>,
): { avg: number | null; loggedDays: number } {
  const dates = getRollingDates(anchorDate, days);
  const totals = dates
    .map((d) => getDayCalories(foodEntries, d, dailyLogs?.[d]).calories)
    .filter((kcal) => kcal > 0);

  if (totals.length === 0) return { avg: null, loggedDays: 0 };
  const sum = totals.reduce((a, b) => a + b, 0);
  return { avg: Math.round(sum / totals.length), loggedDays: totals.length };
}

export function getWeekBikeCount(bikeWorkouts: BikeWorkout[], anchorDate: string): number {
  const { start, end } = getWeekBounds(anchorDate);
  return bikeWorkouts.filter((w) => w.date >= start && w.date <= end).length;
}

export function generateId(prefix = 'id'): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return `${prefix}-${crypto.randomUUID()}`;
  }
  return `${prefix}-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
}
