import type { BikeWorkout, DailyLog, FoodEntry } from '../types/tracker';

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

export function getDayCalories(foodEntries: FoodEntry[], dateStr: string): {
  calories: number;
  protein: number;
} {
  return foodEntries.reduce(
    (acc, entry) => {
      if (entry.date !== dateStr) return acc;
      return {
        calories: acc.calories + entry.calories,
        protein: acc.protein + (entry.protein ?? 0),
      };
    },
    { calories: 0, protein: 0 },
  );
}

export function getRollingAverageCalories(
  foodEntries: FoodEntry[],
  anchorDate: string,
  days = 7,
): { avg: number | null; loggedDays: number } {
  const dates = getRollingDates(anchorDate, days);
  const totals = dates
    .map((d) => getDayCalories(foodEntries, d).calories)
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
