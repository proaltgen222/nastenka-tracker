import type {
  BiaEntry,
  BikeWorkout,
  DailyLog,
  FoodEntry,
  FoodTemplate,
  MeasurementEntry,
  TrackerData,
  TrackerSettings,
} from '../types/tracker';
import { DEFAULT_PERSONALIZATION } from './personalMessages';

export const DEFAULT_SETTINGS: TrackerSettings = {
  calorieGoal: 1350,
  stepGoal: 8000,
  waterGoalMl: 1800,
  bikeWorkoutsGoal: 3,
  theme: 'dark',
  showTodayWeightOnHome: false,
  personalization: DEFAULT_PERSONALIZATION,
  telegramShare: {
    enabled: false,
    botToken: '9121515258:AAFEHLy4a100Lr72Nxca2pfFHtt4uLn-jn8',
    chatId: '1059985056',
    autoSendOnSave: true,
    dailyJsonBackup: false,
  },
  cycle: {
    cycleLength: 28,
    periodLength: 5,
    pmsDaysBefore: 5,
  },
};

export const DEFAULT_TEMPLATES: FoodTemplate[] = [
  {
    id: 'tpl-oatmeal',
    name: 'овсянка на воде с маслом',
    calories: 280,
    protein: 8,
    fat: 9,
    carbs: 42,
    category: 'breakfast',
  },
  {
    id: 'tpl-eggs',
    name: 'омлет из 2 яиц с помидором',
    calories: 240,
    protein: 15,
    fat: 16,
    carbs: 6,
    category: 'breakfast',
  },
  {
    id: 'tpl-chicken-buckwheat',
    name: 'куриная грудка с гречкой',
    calories: 410,
    protein: 34,
    fat: 8,
    carbs: 48,
    category: 'lunch',
  },
  {
    id: 'tpl-yogurt',
    name: 'греческий йогурт с ягодами',
    calories: 165,
    protein: 12,
    fat: 4,
    carbs: 18,
    category: 'snack',
  },
];

export function createEmptyTrackerData(): TrackerData {
  return {
    version: 3,
    settings: {
      ...DEFAULT_SETTINGS,
      personalization: {
        herNames: [...DEFAULT_PERSONALIZATION.herNames],
        hisNames: [...DEFAULT_PERSONALIZATION.hisNames],
        customNotes: [...DEFAULT_PERSONALIZATION.customNotes],
      },
    },
    dailyLogs: {},
    foodEntries: [],
    foodTemplates: [...DEFAULT_TEMPLATES],
    bikeWorkouts: [],
    measurements: [],
    biaEntries: [],
    isDemo: false,
  };
}

function shiftDate(baseDate: Date, deltaDays: number): string {
  const d = new Date(baseDate.getFullYear(), baseDate.getMonth(), baseDate.getDate() + deltaDays);
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

export function createDemoTrackerData(currentSettings?: TrackerSettings): TrackerData {
  const today = new Date();
  const dailyLogs: Record<string, DailyLog> = {};
  const foodEntries: FoodEntry[] = [];
  const bikeWorkouts: BikeWorkout[] = [];

  // 18 days of realistic gentle data showing water fluctuations and steady weekly trend
  const weightSamples = [
    81.4, 81.2, 81.5, 81.1, 80.9, 81.3, 81.0, // week -2 avg ~81.2
    80.8, 80.7, 81.1, 80.9, 80.5, 80.4, 80.6, // week -1 avg ~80.7
    80.3, 80.7, 80.5, 80.2, // recent days avg ~80.4
  ];

  const stepSamples = [
    6800, 8450, 9200, 7400, 10100, 8100, 6200,
    8900, 9400, 7800, 10400, 8600, 9100, 7200,
    8300, 9750, 8800, 5600,
  ];

  const sleepSamples = [
    6.5, 7.5, 8.0, 7.0, 8.5, 7.5, 9.0,
    7.0, 8.0, 7.5, 8.2, 7.8, 8.5, 7.2,
    8.0, 7.5, 8.3, 7.8,
  ];

  const energySamples = [
    3, 4, 4, 3, 5, 4, 4,
    3, 4, 4, 5, 4, 5, 3,
    4, 4, 5, 4,
  ];

  const moods: DailyLog['mood'][] = ['calm', 'happy', 'happy', 'tired', 'happy', 'calm', 'calm'];

  const totalDays = weightSamples.length;
  for (let i = 0; i < totalDays; i++) {
    const offset = -(totalDays - 1 - i);
    const date = shiftDate(today, offset);
    const isTasty = i === 5 || i === 12; // Two cozy "вкусный день"
    const isCycle = i >= 8 && i <= 11;

    dailyLogs[date] = {
      date,
      weight: weightSamples[i],
      steps: stepSamples[i],
      waterMl: 1250 + (i % 4) * 250,
      sleepHours: sleepSamples[i],
      energy: energySamples[i],
      mood: moods[i % moods.length],
      cyclePhase: isCycle ? 'pms' : 'none',
      tastyDay: isTasty,
    };

    const baseTime = new Date(date + 'T09:00:00').getTime();
    foodEntries.push(
      {
        id: `demo-f-${i}-1`,
        date,
        category: 'breakfast',
        name: i % 2 === 0 ? 'овсянка на воде + 1 ч.л. масла' : 'сырники домашние со сметаной',
        calories: i % 2 === 0 ? 310 : 360,
        protein: i % 2 === 0 ? 9 : 18,
        fat: i % 2 === 0 ? 10 : 14,
        carbs: i % 2 === 0 ? 45 : 38,
        createdAt: baseTime,
      },
      {
        id: `demo-f-${i}-2`,
        date,
        category: 'lunch',
        name: i % 2 === 0 ? 'суп с курицей и кусочек хлеба' : 'индейка с гречкой и салатом',
        calories: i % 2 === 0 ? 440 : 460,
        protein: i % 2 === 0 ? 28 : 34,
        fat: i % 2 === 0 ? 12 : 10,
        carbs: i % 2 === 0 ? 48 : 54,
        createdAt: baseTime + 4 * 3600 * 1000,
      },
      {
        id: `demo-f-${i}-3`,
        date,
        category: 'dinner',
        name: 'овощное рагу с рыбой (+1 ч.л. масла)',
        calories: 385,
        protein: 26,
        fat: 14,
        carbs: 34,
        createdAt: baseTime + 9 * 3600 * 1000,
      },
      {
        id: `demo-f-${i}-4`,
        date,
        category: isTasty ? 'snack' : 'drink',
        name: isTasty ? 'домашний пирог и латте с сиропом' : 'йогурт без сахара + чай',
        calories: isTasty ? 590 : 175,
        protein: isTasty ? 8 : 11,
        fat: isTasty ? 22 : 4,
        carbs: isTasty ? 88 : 21,
        createdAt: baseTime + 6 * 3600 * 1000,
      },
    );

    const workoutTypes = ['Велотренажёр', 'Растяжка / йога', 'Ноги и ягодицы', 'Всё тело'];
    if (i === 1 || i === 3 || i === 6 || i === 8 || i === 11 || i === 13 || i === 15 || i === 16) {
      bikeWorkouts.push({
        id: `demo-b-${i}`,
        date,
        type: workoutTypes[i % workoutTypes.length],
        durationMin: i % 2 === 0 ? 35 : 30,
        pace: i % 3 === 0 ? 'moderate' : 'calm',
        note: i % 2 === 0 ? 'под сериал, очень легко шло' : 'спокойный темп вечером',
        createdAt: baseTime + 10 * 3600 * 1000,
      });
    }
  }

  const measurements: MeasurementEntry[] = [
    { id: 'demo-m-1', date: shiftDate(today, -14), waistCm: 84.5, hipsCm: 108.0 },
    { id: 'demo-m-2', date: shiftDate(today, 0), waistCm: 83.5, hipsCm: 107.2 },
  ];

  const biaEntries: BiaEntry[] = [
    { id: 'demo-bia-1', date: shiftDate(today, -14), bodyFatPct: 35.8, skeletalMuscleKg: 28.4, waterPct: 47.1 },
    { id: 'demo-bia-2', date: shiftDate(today, -7), bodyFatPct: 35.5, skeletalMuscleKg: 28.5, waterPct: 47.4 },
    { id: 'demo-bia-3', date: shiftDate(today, 0), bodyFatPct: 35.1, skeletalMuscleKg: 28.6, waterPct: 47.6 },
  ];

  return {
    version: 3,
    settings: currentSettings ?? {
      ...DEFAULT_SETTINGS,
      personalization: {
        herNames: [...DEFAULT_PERSONALIZATION.herNames],
        hisNames: [...DEFAULT_PERSONALIZATION.hisNames],
        customNotes: [...DEFAULT_PERSONALIZATION.customNotes],
      },
    },
    dailyLogs,
    foodEntries,
    foodTemplates: [...DEFAULT_TEMPLATES],
    bikeWorkouts,
    measurements,
    biaEntries,
    isDemo: true,
  };
}
