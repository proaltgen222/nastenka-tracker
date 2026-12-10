import { createEmptyTrackerData, DEFAULT_SETTINGS, DEFAULT_TEMPLATES } from '../data/demoData';
import { DEFAULT_LOVE_NOTES, DEFAULT_PERSONALIZATION } from '../data/personalMessages';
import type { BikeTimerState, TrackerData } from '../types/tracker';
import {
  clearIndexedDbBackups,
  hasMeaningfulData,
  loadLatestSnapshotRaw,
  saveBackupToIndexedDb,
} from './backupDb';

const STORAGE_KEY = 'carely_nastenka_tracker_v1';
const BACKUP_PREV_KEY = 'carely_nastenka_backup_prev_v1';
const LAST_MANUAL_BACKUP_KEY = 'carely_last_manual_backup_v1';
const TIMER_KEY = 'carely_nastenka_bike_timer_v1';

export function loadTrackerData(): TrackerData {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return createEmptyTrackerData();
    const parsed = JSON.parse(raw) as Partial<TrackerData>;
    return normalizeTrackerData(parsed);
  } catch {
    return createEmptyTrackerData();
  }
}

export function loadFallbackLocalBackup(): TrackerData | null {
  try {
    const raw = localStorage.getItem(BACKUP_PREV_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<TrackerData>;
    const normalized = normalizeTrackerData(parsed);
    return hasMeaningfulData(normalized) ? normalized : null;
  } catch {
    return null;
  }
}

export async function loadLatestBackupFromIndexedDb(): Promise<TrackerData | null> {
  const snap = await loadLatestSnapshotRaw();
  if (!snap?.data) return null;
  const normalized = normalizeTrackerData(snap.data);
  return hasMeaningfulData(normalized) ? normalized : null;
}

export function saveTrackerData(data: TrackerData, allowClear = false): void {
  try {
    const prevRaw = localStorage.getItem(STORAGE_KEY);
    if (prevRaw && !allowClear && !hasMeaningfulData(data)) {
      try {
        const prevParsed = normalizeTrackerData(JSON.parse(prevRaw) as Partial<TrackerData>);
        if (hasMeaningfulData(prevParsed)) {
          localStorage.setItem(BACKUP_PREV_KEY, prevRaw);
        }
      } catch {
        // Ignore malformed prev
      }
    }

    const serialized = JSON.stringify(data);
    localStorage.setItem(STORAGE_KEY, serialized);

    if (hasMeaningfulData(data)) {
      localStorage.setItem(BACKUP_PREV_KEY, serialized);
      void saveBackupToIndexedDb(data);
    }
  } catch {
    // Ignore storage quota errors gracefully
  }
}

export async function clearAllStoredBackups(): Promise<void> {
  try {
    localStorage.removeItem(BACKUP_PREV_KEY);
  } catch {
    // Ignore
  }
  await clearIndexedDbBackups();
}

export function markManualBackupDone(): void {
  try {
    localStorage.setItem(LAST_MANUAL_BACKUP_KEY, String(Date.now()));
  } catch {
    // Ignore
  }
}

export function getLastManualBackupAt(): number | null {
  try {
    const raw = localStorage.getItem(LAST_MANUAL_BACKUP_KEY);
    if (!raw) return null;
    const num = Number(raw);
    return Number.isFinite(num) ? num : null;
  } catch {
    return null;
  }
}

export function normalizeTrackerData(parsed: Partial<TrackerData>): TrackerData {
  const base = createEmptyTrackerData();
  const settings = parsed.settings ?? DEFAULT_SETTINGS;
  const personalization = settings.personalization ?? DEFAULT_PERSONALIZATION;

  const existingNotes =
    Array.isArray(personalization.customNotes) && personalization.customNotes.length > 0
      ? personalization.customNotes.map((s) => String(s).trim()).filter(Boolean)
      : [...DEFAULT_PERSONALIZATION.customNotes];

  // Migrate v1/v2 -> v3: append new default love notes without duplicating or losing custom ones
  const mergedNotes = [...existingNotes];
  if ((parsed.version ?? 1) < 3) {
    const seen = new Set(existingNotes.map((n) => n.toLowerCase()));
    for (const note of DEFAULT_LOVE_NOTES) {
      if (!seen.has(note.toLowerCase())) {
        mergedNotes.push(note);
        seen.add(note.toLowerCase());
      }
    }
  }

  const rawCycle = settings.cycle;
  const lastPeriodStart =
    typeof rawCycle?.lastPeriodStart === 'string' &&
    /^\d{4}-\d{2}-\d{2}$/.test(rawCycle.lastPeriodStart)
      ? rawCycle.lastPeriodStart
      : undefined;

  const rawTgToken =
    typeof settings.telegramShare?.botToken === 'string'
      ? settings.telegramShare.botToken.trim()
      : '';
  const safeTgToken = rawTgToken.startsWith('9121515258:') ? '' : rawTgToken;
  const rawTgChatId =
    typeof settings.telegramShare?.chatId === 'string'
      ? settings.telegramShare.chatId.trim()
      : '';

  const normalizedCalorieGoal =
    Number(settings.calorieGoal) > 0 ? Number(settings.calorieGoal) : DEFAULT_SETTINGS.calorieGoal;
  const rawCalorieGoalMin = Number(settings.calorieGoalMin);
  const normalizedCalorieGoalMin =
    rawCalorieGoalMin > 0 && rawCalorieGoalMin < normalizedCalorieGoal
      ? rawCalorieGoalMin
      : Math.max(1000, normalizedCalorieGoal - 150);

  return {
    version: 3,
    settings: {
      calorieGoalMin: normalizedCalorieGoalMin,
      calorieGoal: normalizedCalorieGoal,
      stepGoal: Number(settings.stepGoal) > 0 ? Number(settings.stepGoal) : DEFAULT_SETTINGS.stepGoal,
      waterGoalMl:
        Number(settings.waterGoalMl) > 0 ? Number(settings.waterGoalMl) : DEFAULT_SETTINGS.waterGoalMl,
      bikeWorkoutsGoal:
        Number(settings.bikeWorkoutsGoal) > 0
          ? Number(settings.bikeWorkoutsGoal)
          : DEFAULT_SETTINGS.bikeWorkoutsGoal,
      theme: settings.theme === 'light' ? 'light' : 'dark',
      showTodayWeightOnHome: Boolean(settings.showTodayWeightOnHome),
      personalization: {
        herNames:
          Array.isArray(personalization.herNames) && personalization.herNames.length > 0
            ? personalization.herNames.map((s) => String(s).trim().toLowerCase()).filter(Boolean)
            : [...DEFAULT_PERSONALIZATION.herNames],
        hisNames:
          Array.isArray(personalization.hisNames) && personalization.hisNames.length > 0
            ? personalization.hisNames.map((s) => String(s).trim().toLowerCase()).filter(Boolean)
            : [...DEFAULT_PERSONALIZATION.hisNames],
        customNotes: mergedNotes,
      },
      telegramShare: {
        enabled: Boolean(settings.telegramShare?.enabled),
        botToken: safeTgToken,
        chatId: rawTgChatId,
        autoSendOnSave:
          settings.telegramShare?.autoSendOnSave !== undefined
            ? Boolean(settings.telegramShare.autoSendOnSave)
            : true,
        lastSentAt:
          typeof settings.telegramShare?.lastSentAt === 'number'
            ? settings.telegramShare.lastSentAt
            : undefined,
        dailyJsonBackup: Boolean(settings.telegramShare?.dailyJsonBackup),
        lastJsonBackupDate:
          typeof settings.telegramShare?.lastJsonBackupDate === 'string'
            ? settings.telegramShare.lastJsonBackupDate
            : undefined,
      },
      cycle: {
        lastPeriodStart,
        cycleLength:
          Number(rawCycle?.cycleLength) >= 18 && Number(rawCycle?.cycleLength) <= 45
            ? Number(rawCycle.cycleLength)
            : DEFAULT_SETTINGS.cycle.cycleLength,
        periodLength:
          Number(rawCycle?.periodLength) >= 2 && Number(rawCycle?.periodLength) <= 12
            ? Number(rawCycle.periodLength)
            : DEFAULT_SETTINGS.cycle.periodLength,
        pmsDaysBefore:
          Number(rawCycle?.pmsDaysBefore) >= 1 && Number(rawCycle?.pmsDaysBefore) <= 14
            ? Number(rawCycle.pmsDaysBefore)
            : DEFAULT_SETTINGS.cycle.pmsDaysBefore,
      },
    },
    dailyLogs: parsed.dailyLogs && typeof parsed.dailyLogs === 'object' ? parsed.dailyLogs : base.dailyLogs,
    foodEntries: Array.isArray(parsed.foodEntries) ? parsed.foodEntries : [],
    foodTemplates: Array.isArray(parsed.foodTemplates) ? parsed.foodTemplates : [...DEFAULT_TEMPLATES],
    bikeWorkouts: Array.isArray(parsed.bikeWorkouts) ? parsed.bikeWorkouts : [],
    measurements: Array.isArray(parsed.measurements) ? parsed.measurements : [],
    biaEntries: Array.isArray(parsed.biaEntries) ? parsed.biaEntries : [],
    isDemo: Boolean(parsed.isDemo),
  };
}

export function loadBikeTimer(): BikeTimerState {
  const fallback: BikeTimerState = {
    mode: 'countdown',
    targetMinutes: 30,
    isRunning: false,
    startedAt: null,
    accumulatedMs: 0,
  };
  try {
    const raw = localStorage.getItem(TIMER_KEY);
    if (!raw) return fallback;
    const parsed = JSON.parse(raw) as Partial<BikeTimerState>;
    return {
      mode: parsed.mode === 'stopwatch' ? 'stopwatch' : 'countdown',
      targetMinutes: Number(parsed.targetMinutes) > 0 ? Number(parsed.targetMinutes) : 30,
      isRunning: Boolean(parsed.isRunning),
      startedAt: typeof parsed.startedAt === 'number' ? parsed.startedAt : null,
      accumulatedMs: typeof parsed.accumulatedMs === 'number' ? parsed.accumulatedMs : 0,
    };
  } catch {
    return fallback;
  }
}

export function saveBikeTimer(timer: BikeTimerState): void {
  try {
    localStorage.setItem(TIMER_KEY, JSON.stringify(timer));
  } catch {
    // Ignore storage errors
  }
}
