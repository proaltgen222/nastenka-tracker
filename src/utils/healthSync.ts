import type { DailyLog, DayNutritionOverride, TrackerData } from '../types/tracker';
import { getLocalDateStr } from './dateAndStats';

function parseDecimal(raw: string | null): number | undefined {
  if (!raw) return undefined;
  const n = Number(raw.replace(',', '.').trim());
  return Number.isFinite(n) ? n : undefined;
}

export interface HealthSyncResult {
  nextData: TrackerData;
  updatedItems: string[];
  targetDate: string;
}

export function applyHealthSyncFromSearch(
  data: TrackerData,
  search: string,
): HealthSyncResult | null {
  const params = new URLSearchParams(search);
  if (params.get('sync') !== '1') return null;

  const rawDate = params.get('date');
  const targetDate =
    rawDate && /^\d{4}-\d{2}-\d{2}$/.test(rawDate) ? rawDate : getLocalDateStr();

  const steps = parseDecimal(params.get('steps'));
  const weight = parseDecimal(params.get('weight'));
  const sleep = parseDecimal(params.get('sleep'));
  const water = parseDecimal(params.get('water'));
  const kcal = parseDecimal(params.get('kcal'));
  const protein = parseDecimal(params.get('p'));
  const fat = parseDecimal(params.get('f'));
  const carbs = parseDecimal(params.get('c'));

  const updatedItems: string[] = [];
  const currentLog: DailyLog = data.dailyLogs[targetDate] ?? { date: targetDate };
  const logPatch: Partial<DailyLog> = {};

  if (steps !== undefined && steps >= 0) {
    logPatch.steps = Math.round(steps);
    updatedItems.push(`шаги: ${Math.round(steps).toLocaleString('ru-RU')}`);
  }
  if (weight !== undefined && weight >= 30 && weight <= 250) {
    logPatch.weight = Number(weight.toFixed(1));
    updatedItems.push(`вес: ${weight.toFixed(1)} кг`);
  }
  if (sleep !== undefined && sleep >= 0 && sleep <= 24) {
    logPatch.sleepHours = Number(sleep.toFixed(1));
    updatedItems.push(`сон: ${sleep.toFixed(1)} ч`);
  }
  if (water !== undefined && water >= 0) {
    logPatch.waterMl = Math.round(water);
    updatedItems.push(`вода: ${Math.round(water)} мл`);
  }

  const nextOverride: DayNutritionOverride = {
    ...(currentLog.dayNutritionOverride ?? {}),
  };
  let hasNutritionUpdate = false;

  if (kcal !== undefined && kcal > 0) {
    nextOverride.calories = Math.round(kcal);
    hasNutritionUpdate = true;
    updatedItems.push(`еда: ${Math.round(kcal)} ккал`);
  }
  if (protein !== undefined && protein >= 0) {
    nextOverride.protein = Math.round(protein * 10) / 10;
    hasNutritionUpdate = true;
  }
  if (fat !== undefined && fat >= 0) {
    nextOverride.fat = Math.round(fat * 10) / 10;
    hasNutritionUpdate = true;
  }
  if (carbs !== undefined && carbs >= 0) {
    nextOverride.carbs = Math.round(carbs * 10) / 10;
    hasNutritionUpdate = true;
  }

  if (hasNutritionUpdate) {
    logPatch.dayNutritionOverride = nextOverride;
  }

  if (updatedItems.length === 0) return null;

  return {
    nextData: {
      ...data,
      isDemo: false,
      dailyLogs: {
        ...data.dailyLogs,
        [targetDate]: {
          ...currentLog,
          ...logPatch,
          date: targetDate,
        },
      },
    },
    updatedItems,
    targetDate,
  };
}
