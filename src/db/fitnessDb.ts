import { openDB, type DBSchema, type IDBPDatabase } from 'idb';
import type {
  AppSettings,
  DailyActivityRecord,
  DailyMetricRecord,
  FitnessBackupPayload,
  PersonalGoal,
  SleepEntry,
  StepEntry,
  WaterEntry,
  WorkoutRecord,
} from '../types/fitness';

const DB_NAME = 'my-fitness-tracker-idb';
const DB_VERSION = 1;

interface FitnessDBSchema extends DBSchema {
  workouts: {
    key: string;
    value: WorkoutRecord;
    indexes: { 'by-date': string };
  };
  dailyMetrics: {
    key: string;
    value: DailyMetricRecord;
  };
  activities: {
    key: string;
    value: DailyActivityRecord;
    indexes: { 'by-date': string };
  };
  goals: {
    key: string;
    value: PersonalGoal;
  };
  settings: {
    key: string;
    value: AppSettings;
  };
}

export const DEFAULT_SETTINGS: AppSettings = {
  id: 'user-settings',
  theme: 'dark',
  athleteName: 'Athlete',
  strideLengthMeters: 0.762,
  dailyTargets: {
    steps: 10000,
    distanceKm: 7.5,
    exerciseMin: 45,
    waterMl: 2500,
    sleepHrs: 8,
    dailyActivitiesCount: 3,
    weeklyWorkouts: 5,
  },
  updatedAt: new Date().toISOString(),
};

let dbPromise: Promise<IDBPDatabase<FitnessDBSchema>> | null = null;

export function formatLocalDate(date: Date = new Date()): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function formatCurrentTime(): string {
  const now = new Date();
  return `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`;
}

export function generateId(prefix: string = 'rec'): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return `${prefix}_${crypto.randomUUID().slice(0, 8)}`;
  }
  return `${prefix}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 7)}`;
}

export async function getFitnessDB(): Promise<IDBPDatabase<FitnessDBSchema>> {
  if (!dbPromise) {
    dbPromise = openDB<FitnessDBSchema>(DB_NAME, DB_VERSION, {
      upgrade(db) {
        if (!db.objectStoreNames.contains('workouts')) {
          const workoutStore = db.createObjectStore('workouts', { keyPath: 'id' });
          workoutStore.createIndex('by-date', 'date');
        }
        if (!db.objectStoreNames.contains('dailyMetrics')) {
          db.createObjectStore('dailyMetrics', { keyPath: 'date' });
        }
        if (!db.objectStoreNames.contains('activities')) {
          const activityStore = db.createObjectStore('activities', { keyPath: 'id' });
          activityStore.createIndex('by-date', 'date');
        }
        if (!db.objectStoreNames.contains('goals')) {
          db.createObjectStore('goals', { keyPath: 'id' });
        }
        if (!db.objectStoreNames.contains('settings')) {
          db.createObjectStore('settings', { keyPath: 'id' });
        }
      },
    });

    // Request persistent offline storage quota from browser / Android WebView
    if (typeof navigator !== 'undefined' && navigator.storage && navigator.storage.persist) {
      navigator.storage.persist().catch(() => {
        /* ignore in restricted contexts */
      });
    }
  }
  return dbPromise;
}

export interface FullFitnessState {
  workouts: WorkoutRecord[];
  dailyMetrics: DailyMetricRecord[];
  activities: DailyActivityRecord[];
  goals: PersonalGoal[];
  settings: AppSettings;
  storageEngine: 'IndexedDB';
  isPersistent: boolean;
  approxBytes: number;
}

export async function loadAllFitnessData(): Promise<FullFitnessState> {
  const db = await getFitnessDB();
  const [workouts, dailyMetrics, activities, goals, savedSettings] = await Promise.all([
    db.getAll('workouts'),
    db.getAll('dailyMetrics'),
    db.getAll('activities'),
    db.getAll('goals'),
    db.get('settings', 'user-settings'),
  ]);

  let settings = savedSettings;
  if (!settings) {
    settings = { ...DEFAULT_SETTINGS, updatedAt: new Date().toISOString() };
    await db.put('settings', settings);
  }

  let isPersistent = false;
  if (typeof navigator !== 'undefined' && navigator.storage && navigator.storage.persisted) {
    try {
      isPersistent = await navigator.storage.persisted();
    } catch {
      isPersistent = false;
    }
  }

  const serializedSize = new Blob([
    JSON.stringify({ workouts, dailyMetrics, activities, goals, settings }),
  ]).size;

  // Sort workouts & activities newest first
  workouts.sort((a, b) => b.date.localeCompare(a.date) || b.createdAt.localeCompare(a.createdAt));
  activities.sort((a, b) => b.date.localeCompare(a.date) || b.time.localeCompare(a.time));
  goals.sort((a, b) => Number(a.completed) - Number(b.completed) || a.deadline.localeCompare(b.deadline));

  return {
    workouts,
    dailyMetrics,
    activities,
    goals,
    settings,
    storageEngine: 'IndexedDB',
    isPersistent,
    approxBytes: serializedSize,
  };
}

function createEmptyDailyMetric(date: string): DailyMetricRecord {
  return {
    date,
    stepEntries: [],
    waterEntries: [],
    sleep: null,
    extraExerciseMin: 0,
    notes: '',
    updatedAt: new Date().toISOString(),
  };
}

// ================= WORKOUTS & EXERCISES CRUD =================

export async function saveWorkoutRecord(workout: WorkoutRecord): Promise<WorkoutRecord> {
  const db = await getFitnessDB();
  const now = new Date().toISOString();
  const record: WorkoutRecord = {
    ...workout,
    id: workout.id || generateId('wk'),
    createdAt: workout.createdAt || now,
    updatedAt: now,
  };
  await db.put('workouts', record);
  return record;
}

export async function deleteWorkoutRecord(id: string): Promise<void> {
  const db = await getFitnessDB();
  await db.delete('workouts', id);
}

// ================= STEPS & WALKING DISTANCE CRUD =================

export async function addOrUpdateStepEntry(
  date: string,
  entry: StepEntry
): Promise<DailyMetricRecord> {
  const db = await getFitnessDB();
  const existing = (await db.get('dailyMetrics', date)) || createEmptyDailyMetric(date);
  const idx = existing.stepEntries.findIndex((s) => s.id === entry.id);
  const nextEntries = [...existing.stepEntries];
  if (idx >= 0) {
    nextEntries[idx] = entry;
  } else {
    nextEntries.push({ ...entry, id: entry.id || generateId('stp') });
  }
  const updated: DailyMetricRecord = {
    ...existing,
    stepEntries: nextEntries,
    updatedAt: new Date().toISOString(),
  };
  await db.put('dailyMetrics', updated);
  return updated;
}

export async function deleteStepEntry(date: string, entryId: string): Promise<DailyMetricRecord> {
  const db = await getFitnessDB();
  const existing = (await db.get('dailyMetrics', date)) || createEmptyDailyMetric(date);
  const updated: DailyMetricRecord = {
    ...existing,
    stepEntries: existing.stepEntries.filter((s) => s.id !== entryId),
    updatedAt: new Date().toISOString(),
  };
  await db.put('dailyMetrics', updated);
  return updated;
}

// ================= STANDALONE EXERCISE DURATION CRUD =================

export async function updateExtraExerciseDuration(
  date: string,
  extraExerciseMin: number
): Promise<DailyMetricRecord> {
  const db = await getFitnessDB();
  const existing = (await db.get('dailyMetrics', date)) || createEmptyDailyMetric(date);
  const updated: DailyMetricRecord = {
    ...existing,
    extraExerciseMin: Math.max(0, Math.round(extraExerciseMin)),
    updatedAt: new Date().toISOString(),
  };
  await db.put('dailyMetrics', updated);
  return updated;
}

// ================= WATER INTAKE CRUD =================

export async function addOrUpdateWaterEntry(
  date: string,
  entry: WaterEntry
): Promise<DailyMetricRecord> {
  const db = await getFitnessDB();
  const existing = (await db.get('dailyMetrics', date)) || createEmptyDailyMetric(date);
  const idx = existing.waterEntries.findIndex((w) => w.id === entry.id);
  const nextEntries = [...existing.waterEntries];
  if (idx >= 0) {
    nextEntries[idx] = entry;
  } else {
    nextEntries.push({ ...entry, id: entry.id || generateId('wtr') });
  }
  const updated: DailyMetricRecord = {
    ...existing,
    waterEntries: nextEntries,
    updatedAt: new Date().toISOString(),
  };
  await db.put('dailyMetrics', updated);
  return updated;
}

export async function deleteWaterEntry(date: string, entryId: string): Promise<DailyMetricRecord> {
  const db = await getFitnessDB();
  const existing = (await db.get('dailyMetrics', date)) || createEmptyDailyMetric(date);
  const updated: DailyMetricRecord = {
    ...existing,
    waterEntries: existing.waterEntries.filter((w) => w.id !== entryId),
    updatedAt: new Date().toISOString(),
  };
  await db.put('dailyMetrics', updated);
  return updated;
}

// ================= SLEEP HOURS CRUD =================

export async function saveSleepRecord(
  date: string,
  sleep: SleepEntry | null
): Promise<DailyMetricRecord> {
  const db = await getFitnessDB();
  const existing = (await db.get('dailyMetrics', date)) || createEmptyDailyMetric(date);
  const updated: DailyMetricRecord = {
    ...existing,
    sleep,
    updatedAt: new Date().toISOString(),
  };
  await db.put('dailyMetrics', updated);
  return updated;
}

// ================= DAILY ACTIVITIES CRUD =================

export async function saveActivityRecord(
  activity: DailyActivityRecord
): Promise<DailyActivityRecord> {
  const db = await getFitnessDB();
  const now = new Date().toISOString();
  const record: DailyActivityRecord = {
    ...activity,
    id: activity.id || generateId('act'),
    createdAt: activity.createdAt || now,
    updatedAt: now,
  };
  await db.put('activities', record);
  return record;
}

export async function toggleActivityRecord(id: string): Promise<void> {
  const db = await getFitnessDB();
  const existing = await db.get('activities', id);
  if (!existing) return;
  await db.put('activities', {
    ...existing,
    completed: !existing.completed,
    updatedAt: new Date().toISOString(),
  });
}

export async function deleteActivityRecord(id: string): Promise<void> {
  const db = await getFitnessDB();
  await db.delete('activities', id);
}

// ================= PERSONAL GOALS & SETTINGS CRUD =================

export async function savePersonalGoal(goal: PersonalGoal): Promise<PersonalGoal> {
  const db = await getFitnessDB();
  const now = new Date().toISOString();
  const record: PersonalGoal = {
    ...goal,
    id: goal.id || generateId('goal'),
    createdAt: goal.createdAt || now,
    updatedAt: now,
  };
  await db.put('goals', record);
  return record;
}

export async function togglePersonalGoalCompleted(id: string): Promise<void> {
  const db = await getFitnessDB();
  const existing = await db.get('goals', id);
  if (!existing) return;
  await db.put('goals', {
    ...existing,
    completed: !existing.completed,
    updatedAt: new Date().toISOString(),
  });
}

export async function deletePersonalGoal(id: string): Promise<void> {
  const db = await getFitnessDB();
  await db.delete('goals', id);
}

export async function saveAppSettings(settings: AppSettings): Promise<AppSettings> {
  const db = await getFitnessDB();
  const updated: AppSettings = {
    ...settings,
    id: 'user-settings',
    updatedAt: new Date().toISOString(),
  };
  await db.put('settings', updated);
  return updated;
}

// ================= JSON BACKUP & RESTORE =================

export async function createBackupPayload(): Promise<FitnessBackupPayload> {
  const state = await loadAllFitnessData();
  return {
    app: 'MY FITNESS TRACKER',
    schemaVersion: 1,
    exportedAt: new Date().toISOString(),
    recordCounts: {
      workouts: state.workouts.length,
      dailyMetrics: state.dailyMetrics.length,
      activities: state.activities.length,
      goals: state.goals.length,
    },
    data: {
      workouts: state.workouts,
      dailyMetrics: state.dailyMetrics,
      activities: state.activities,
      goals: state.goals,
      settings: state.settings,
    },
  };
}

export function parseAndValidateBackup(jsonText: string): FitnessBackupPayload {
  const parsed = JSON.parse(jsonText);
  if (
    !parsed ||
    typeof parsed !== 'object' ||
    parsed.app !== 'MY FITNESS TRACKER' ||
    !parsed.data ||
    !Array.isArray(parsed.data.workouts) ||
    !Array.isArray(parsed.data.dailyMetrics) ||
    !Array.isArray(parsed.data.activities) ||
    !Array.isArray(parsed.data.goals)
  ) {
    throw new Error(
      'Invalid backup file. Expected a MY FITNESS TRACKER JSON backup containing workouts, dailyMetrics, activities, and goals.'
    );
  }
  return parsed as FitnessBackupPayload;
}

export async function restoreFromBackupPayload(
  payload: FitnessBackupPayload,
  mode: 'replace' | 'merge'
): Promise<void> {
  const db = await getFitnessDB();
  const tx = db.transaction(
    ['workouts', 'dailyMetrics', 'activities', 'goals', 'settings'],
    'readwrite'
  );

  if (mode === 'replace') {
    await Promise.all([
      tx.objectStore('workouts').clear(),
      tx.objectStore('dailyMetrics').clear(),
      tx.objectStore('activities').clear(),
      tx.objectStore('goals').clear(),
    ]);
  }

  for (const w of payload.data.workouts) {
    if (w && w.id && w.date) {
      await tx.objectStore('workouts').put(w);
    }
  }

  for (const dm of payload.data.dailyMetrics) {
    if (dm && dm.date) {
      if (mode === 'merge') {
        const existing = await tx.objectStore('dailyMetrics').get(dm.date);
        if (existing) {
          const stepIds = new Set(existing.stepEntries.map((s) => s.id));
          const waterIds = new Set(existing.waterEntries.map((w) => w.id));
          const merged: DailyMetricRecord = {
            date: dm.date,
            stepEntries: [
              ...existing.stepEntries,
              ...dm.stepEntries.filter((s) => !stepIds.has(s.id)),
            ],
            waterEntries: [
              ...existing.waterEntries,
              ...dm.waterEntries.filter((w) => !waterIds.has(w.id)),
            ],
            sleep: dm.sleep || existing.sleep,
            extraExerciseMin: Math.max(existing.extraExerciseMin || 0, dm.extraExerciseMin || 0),
            notes: dm.notes || existing.notes,
            updatedAt: new Date().toISOString(),
          };
          await tx.objectStore('dailyMetrics').put(merged);
          continue;
        }
      }
      await tx.objectStore('dailyMetrics').put(dm);
    }
  }

  for (const act of payload.data.activities) {
    if (act && act.id && act.date) {
      await tx.objectStore('activities').put(act);
    }
  }

  for (const goal of payload.data.goals) {
    if (goal && goal.id) {
      await tx.objectStore('goals').put(goal);
    }
  }

  if (payload.data.settings) {
    await tx.objectStore('settings').put({
      ...DEFAULT_SETTINGS,
      ...payload.data.settings,
      id: 'user-settings',
      updatedAt: new Date().toISOString(),
    });
  }

  await tx.done;
}

export async function clearAllFitnessData(): Promise<void> {
  const db = await getFitnessDB();
  const tx = db.transaction(['workouts', 'dailyMetrics', 'activities', 'goals'], 'readwrite');
  await Promise.all([
    tx.objectStore('workouts').clear(),
    tx.objectStore('dailyMetrics').clear(),
    tx.objectStore('activities').clear(),
    tx.objectStore('goals').clear(),
  ]);
  await tx.done;
}
