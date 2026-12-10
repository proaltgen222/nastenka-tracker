export type TabId = 'today' | 'food' | 'activity' | 'body' | 'settings';

export type MealCategory = 'breakfast' | 'lunch' | 'dinner' | 'snack' | 'drink';

export type MoodType = 'calm' | 'happy' | 'tired' | 'anxious';

export type CravingType = 'none' | 'sweet' | 'hungry';

export interface FoodEntry {
  id: string;
  date: string; // YYYY-MM-DD
  category: MealCategory;
  name: string;
  calories: number;
  protein?: number;
  fat?: number;
  carbs?: number;
  createdAt: number;
}

export interface FoodTemplate {
  id: string;
  name: string;
  calories: number;
  protein?: number;
  fat?: number;
  carbs?: number;
  category: MealCategory;
}

export interface BikeWorkout {
  id: string;
  date: string; // YYYY-MM-DD
  type?: string;
  durationMin: number;
  pace: 'calm' | 'moderate';
  note?: string;
  createdAt: number;
}

export interface DayNutritionOverride {
  calories?: number;
  protein?: number;
  fat?: number;
  carbs?: number;
}

export interface DailyLog {
  date: string; // YYYY-MM-DD
  steps?: number;
  waterMl?: number;
  weight?: number;
  sleepHours?: number;
  energy?: number; // 1..5
  mood?: MoodType;
  craving?: CravingType;
  cycleDay?: boolean;
  cyclePhase?: 'none' | 'pms' | 'period';
  tastyDay?: boolean;
  dayNutritionOverride?: DayNutritionOverride;
}

export interface MeasurementEntry {
  id: string;
  date: string; // YYYY-MM-DD
  waistCm?: number;
  hipsCm?: number;
}

export interface BiaEntry {
  id: string;
  date: string; // YYYY-MM-DD
  bodyFatPct?: number;
  skeletalMuscleKg?: number;
  waterPct?: number;
}

export interface PersonalizationSettings {
  herNames: string[];
  hisNames: string[];
  customNotes: string[];
}

export interface TelegramShareSettings {
  enabled: boolean;
  botToken: string;
  chatId: string;
  autoSendOnSave: boolean;
  lastSentAt?: number;
  dailyJsonBackup?: boolean;
  lastJsonBackupDate?: string;
}

export interface CycleSettings {
  lastPeriodStart?: string; // YYYY-MM-DD
  cycleLength: number;
  periodLength: number;
  pmsDaysBefore: number;
}

export interface TrackerSettings {
  calorieGoalMin?: number;
  calorieGoal: number;
  stepGoal: number;
  waterGoalMl: number;
  bikeWorkoutsGoal: number;
  theme: 'dark' | 'light';
  showTodayWeightOnHome: boolean;
  personalization: PersonalizationSettings;
  telegramShare: TelegramShareSettings;
  cycle: CycleSettings;
}

export interface TrackerData {
  version: number;
  settings: TrackerSettings;
  dailyLogs: Record<string, DailyLog>;
  foodEntries: FoodEntry[];
  foodTemplates: FoodTemplate[];
  bikeWorkouts: BikeWorkout[];
  measurements: MeasurementEntry[];
  biaEntries: BiaEntry[];
  isDemo?: boolean;
}

export interface BikeTimerState {
  mode: 'countdown' | 'stopwatch';
  targetMinutes: number;
  isRunning: boolean;
  startedAt: number | null; // epoch ms when current running interval began
  accumulatedMs: number;
}
