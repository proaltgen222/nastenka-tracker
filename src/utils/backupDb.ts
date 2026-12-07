import type { TrackerData } from '../types/tracker';
import { getLocalDateStr } from './dateAndStats';

const DB_NAME = 'carely_nastenka_backup_db';
const DB_VERSION = 1;
const STORE_NAME = 'snapshots';
const MAX_DAILY_SNAPSHOTS = 14;

export interface BackupSnapshot {
  id: string; // 'latest' or 'day-YYYY-MM-DD'
  savedAt: number;
  dateLabel: string; // YYYY-MM-DD
  daysCount: number;
  mealsCount: number;
  data: TrackerData;
}

export function hasMeaningfulData(data: TrackerData): boolean {
  if (data.isDemo) return false;
  return (
    Object.keys(data.dailyLogs).length > 0 ||
    data.foodEntries.length > 0 ||
    data.bikeWorkouts.length > 0 ||
    data.measurements.length > 0 ||
    data.biaEntries.length > 0
  );
}

export async function requestPersistentStorage(): Promise<boolean> {
  try {
    if (typeof navigator !== 'undefined' && navigator.storage?.persist) {
      return await navigator.storage.persist();
    }
  } catch {
    // Ignore unsupported environments
  }
  return false;
}

function openBackupDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    if (typeof indexedDB === 'undefined') {
      reject(new Error('IndexedDB unavailable'));
      return;
    }
    const req = indexedDB.open(DB_NAME, DB_VERSION);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(STORE_NAME)) {
        db.createObjectStore(STORE_NAME, { keyPath: 'id' });
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error ?? new Error('IndexedDB open error'));
  });
}

function countStats(data: TrackerData): { daysCount: number; mealsCount: number } {
  const days = new Set<string>(Object.keys(data.dailyLogs));
  for (const f of data.foodEntries) days.add(f.date);
  for (const w of data.bikeWorkouts) days.add(w.date);
  return {
    daysCount: days.size,
    mealsCount: data.foodEntries.length,
  };
}

export async function saveBackupToIndexedDb(data: TrackerData): Promise<void> {
  if (!hasMeaningfulData(data)) return;
  try {
    const db = await openBackupDb();
    const now = Date.now();
    const today = getLocalDateStr();
    const { daysCount, mealsCount } = countStats(data);

    const latestSnap: BackupSnapshot = {
      id: 'latest',
      savedAt: now,
      dateLabel: today,
      daysCount,
      mealsCount,
      data,
    };

    const dailySnap: BackupSnapshot = {
      id: `day-${today}`,
      savedAt: now,
      dateLabel: today,
      daysCount,
      mealsCount,
      data,
    };

    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readwrite');
      const store = tx.objectStore(STORE_NAME);
      store.put(latestSnap);
      store.put(dailySnap);

      const getAllReq = store.getAllKeys();
      getAllReq.onsuccess = () => {
        const keys = (getAllReq.result as string[])
          .filter((k) => typeof k === 'string' && k.startsWith('day-'))
          .sort();
        if (keys.length > MAX_DAILY_SNAPSHOTS) {
          const toDelete = keys.slice(0, keys.length - MAX_DAILY_SNAPSHOTS);
          for (const oldKey of toDelete) {
            store.delete(oldKey);
          }
        }
      };

      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });

    db.close();
  } catch {
    // Ignore IndexedDB errors gracefully
  }
}

export async function loadLatestSnapshotRaw(): Promise<BackupSnapshot | null> {
  try {
    const db = await openBackupDb();
    const snap = await new Promise<BackupSnapshot | null>((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readonly');
      const req = tx.objectStore(STORE_NAME).get('latest');
      req.onsuccess = () => resolve((req.result as BackupSnapshot | undefined) ?? null);
      req.onerror = () => reject(req.error);
    });
    db.close();
    return snap;
  } catch {
    return null;
  }
}

export async function listDailySnapshotsFromIndexedDb(): Promise<BackupSnapshot[]> {
  try {
    const db = await openBackupDb();
    const all = await new Promise<BackupSnapshot[]>((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readonly');
      const req = tx.objectStore(STORE_NAME).getAll();
      req.onsuccess = () => resolve((req.result as BackupSnapshot[] | undefined) ?? []);
      req.onerror = () => reject(req.error);
    });
    db.close();
    return all
      .filter((s) => s.id.startsWith('day-'))
      .sort((a, b) => b.dateLabel.localeCompare(a.dateLabel));
  } catch {
    return [];
  }
}

export async function clearIndexedDbBackups(): Promise<void> {
  try {
    const db = await openBackupDb();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readwrite');
      tx.objectStore(STORE_NAME).clear();
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
    db.close();
  } catch {
    // Ignore
  }
}
