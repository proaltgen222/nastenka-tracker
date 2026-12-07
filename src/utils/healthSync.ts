import type { DailyLog, FoodEntry, TrackerData } from '../types/tracker';
import { generateId, getLocalDateStr } from './dateAndStats';

export const HEALTH_SYNC_FOOD_NAME = 'итог из Здоровья / FatSecret';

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

  let nextFoodEntries = data.foodEntries;
  if (kcal !== undefined && kcal > 0) {
    const roundedKcal = Math.round(kcal);
    const existingIdx = data.foodEntries.findIndex(
      (e) => e.date === targetDate && e.name === HEALTH_SYNC_FOOD_NAME,
    );
    const nextEntry: FoodEntry = {
      id: existingIdx !== -1 ? data.foodEntries[existingIdx].id : generateId('hs'),
      date: targetDate,
      category: 'lunch',
      name: HEALTH_SYNC_FOOD_NAME,
      calories: roundedKcal,
      protein: protein !== undefined && protein >= 0 ? Math.round(protein) : undefined,
      fat: fat !== undefined && fat >= 0 ? Math.round(fat) : undefined,
      carbs: carbs !== undefined && carbs >= 0 ? Math.round(carbs) : undefined,
      createdAt:
        existingIdx !== -1 ? data.foodEntries[existingIdx].createdAt : Date.now(),
    };

    if (existingIdx !== -1) {
      nextFoodEntries = data.foodEntries.map((item, idx) =>
        idx === existingIdx ? nextEntry : item,
      );
    } else {
      nextFoodEntries = [...data.foodEntries, nextEntry];
    }
    updatedItems.push(`еда: ${roundedKcal} ккал`);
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
      foodEntries: nextFoodEntries,
    },
    updatedItems,
    targetDate,
  };
}
