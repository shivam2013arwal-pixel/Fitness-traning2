import React, { useEffect, useState } from 'react';
import {
  Activity,
  Check,
  Droplets,
  Dumbbell,
  Footprints,
  Moon,
  Pencil,
  Plus,
  Sliders,
  Target,
  Trash2,
  X,
} from 'lucide-react';
import type {
  ActivityCategory,
  AppSettings,
  DailyActivityRecord,
  DailyMetricRecord,
  ExerciseItem,
  GoalMetricType,
  IntensityLevel,
  PersonalGoal,
  SleepEntry,
  StepEntry,
  WaterEntry,
  WorkoutCategory,
  WorkoutRecord,
} from '../types/fitness';
import { formatCurrentTime, generateId } from '../db/fitnessDb';
import { formatDisplayDate } from '../utils/analytics';

const WORKOUT_CATEGORIES: WorkoutCategory[] = [
  'Strength',
  'Running',
  'Cycling',
  'HIIT',
  'Walking',
  'Mobility',
  'Sports',
  'Core',
];

const INTENSITIES: IntensityLevel[] = ['Low', 'Moderate', 'High', 'Peak'];

const ACTIVITY_CATEGORIES: ActivityCategory[] = [
  'Movement',
  'Commute',
  'Recovery',
  'Outdoor',
  'Lifestyle',
  'Mindfulness',
];

interface ModalShellProps {
  title: string;
  subtitle?: string;
  icon: React.ReactNode;
  onClose: () => void;
  children: React.ReactNode;
}

const ModalShell: React.FC<ModalShellProps> = ({
  title,
  subtitle,
  icon,
  onClose,
  children,
}) => {
  useEffect(() => {
    const handler = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handler);
    return () => window.removeEventListener('keydown', handler);
  }, [onClose]);

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/75 p-0 backdrop-blur-xs sm:items-center sm:p-4">
      <div className="animate-fade-up flex max-h-[92vh] w-full max-w-xl flex-col overflow-hidden rounded-t-3xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] shadow-2xl sm:rounded-2xl">
        <div className="flex items-center justify-between border-b border-[var(--border-subtle)] px-5 py-4">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#FF5A1F]/15 text-[#FF5A1F]">
              {icon}
            </div>
            <div>
              <h3 className="font-display text-base font-bold text-[var(--text-primary)]">
                {title}
              </h3>
              {subtitle && (
                <p className="text-xs text-[var(--text-secondary)]">{subtitle}</p>
              )}
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-xl p-2 text-[var(--text-secondary)] transition hover:bg-[var(--bg-elevated)] hover:text-[var(--text-primary)]"
            aria-label="Close modal"
          >
            <X className="h-5 w-5" />
          </button>
        </div>
        <div className="overflow-y-auto p-5">{children}</div>
      </div>
    </div>
  );
};

// ================= 1. WORKOUT & EXERCISES MODAL =================

interface WorkoutModalProps {
  defaultDate: string;
  initialWorkout?: WorkoutRecord | null;
  onSave: (workout: WorkoutRecord) => Promise<void>;
  onDelete?: (id: string) => Promise<void>;
  onClose: () => void;
}

export const WorkoutModal: React.FC<WorkoutModalProps> = ({
  defaultDate,
  initialWorkout,
  onSave,
  onDelete,
  onClose,
}) => {
  const [date, setDate] = useState(initialWorkout?.date || defaultDate);
  const [title, setTitle] = useState(initialWorkout?.title || '');
  const [category, setCategory] = useState<WorkoutCategory>(
    initialWorkout?.category || 'Strength'
  );
  const [durationMin, setDurationMin] = useState<number>(initialWorkout?.durationMin ?? 45);
  const [calories, setCalories] = useState<number>(initialWorkout?.calories ?? 320);
  const [intensity, setIntensity] = useState<IntensityLevel>(
    initialWorkout?.intensity || 'Moderate'
  );
  const [notes, setNotes] = useState(initialWorkout?.notes || '');
  const [exercises, setExercises] = useState<ExerciseItem[]>(
    initialWorkout?.exercises?.length
      ? initialWorkout.exercises
      : [{ id: generateId('ex'), name: '', sets: 3, reps: 10, weightKg: 0, durationMin: 10 }]
  );
  const [saving, setSaving] = useState(false);

  const presets = [
    { label: 'Upper Body Strength', cat: 'Strength' as WorkoutCategory, min: 50, cal: 360 },
    { label: '5K Tempo Run', cat: 'Running' as WorkoutCategory, min: 30, cal: 340 },
    { label: 'HIIT Conditioning', cat: 'HIIT' as WorkoutCategory, min: 25, cal: 310 },
    { label: 'Full Body Mobility', cat: 'Mobility' as WorkoutCategory, min: 20, cal: 110 },
  ];

  const handleAddExercise = () => {
    setExercises((prev) => [
      ...prev,
      { id: generateId('ex'), name: '', sets: 3, reps: 10, weightKg: 0, durationMin: 8 },
    ]);
  };

  const handleExerciseChange = (
    id: string,
    field: keyof ExerciseItem,
    value: string | number
  ) => {
    setExercises((prev) =>
      prev.map((ex) => (ex.id === id ? { ...ex, [field]: value } : ex))
    );
  };

  const handleRemoveExercise = (id: string) => {
    setExercises((prev) => prev.filter((ex) => ex.id !== id));
  };

  const syncDurationFromExercises = () => {
    const sum = exercises.reduce((acc, ex) => acc + (Number(ex.durationMin) || 0), 0);
    if (sum > 0) setDurationMin(sum);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      const cleanedExercises = exercises.filter((ex) => ex.name.trim().length > 0);
      const now = new Date().toISOString();
      await onSave({
        id: initialWorkout?.id || generateId('wk'),
        date,
        title: title.trim() || `${category} Session`,
        category,
        durationMin: Math.max(1, Number(durationMin) || 1),
        calories: Math.max(0, Number(calories) || 0),
        intensity,
        exercises: cleanedExercises,
        notes: notes.trim(),
        createdAt: initialWorkout?.createdAt || now,
        updatedAt: now,
      });
      onClose();
    } finally {
      setSaving(false);
    }
  };

  return (
    <ModalShell
      title={initialWorkout ? 'Edit Workout & Exercises' : 'Log Workout & Exercises'}
      subtitle="Saved offline permanently in IndexedDB"
      icon={<Dumbbell className="h-5 w-5" />}
      onClose={onClose}
    >
      <form onSubmit={handleSubmit} className="space-y-4">
        {!initialWorkout && (
          <div>
            <span className="mb-1.5 block text-[11px] font-semibold tracking-wider text-[var(--text-muted)] uppercase">
              Quick Templates
            </span>
            <div className="flex flex-wrap gap-1.5">
              {presets.map((p) => (
                <button
                  key={p.label}
                  type="button"
                  onClick={() => {
                    setTitle(p.label);
                    setCategory(p.cat);
                    setDurationMin(p.min);
                    setCalories(p.cal);
                  }}
                  className="rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-2.5 py-1 text-xs font-medium text-[var(--text-secondary)] transition hover:border-[#FF5A1F] hover:text-[var(--text-primary)]"
                >
                  + {p.label}
                </button>
              ))}
            </div>
          </div>
        )}

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <div>
            <label className="mb-1 block text-xs font-semibold text-[var(--text-secondary)]">
              Workout Title *
            </label>
            <input
              type="text"
              required
              placeholder="e.g., Push Day Hypertrophy"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              className="w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-3.5 py-2.5 text-sm text-[var(--text-primary)] outline-none focus:border-[#FF5A1F]"
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-semibold text-[var(--text-secondary)]">
              Date
            </label>
            <input
              type="date"
              required
              value={date}
              onChange={(e) => setDate(e.target.value)}
              className="font-mono-num w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-3.5 py-2.5 text-sm text-[var(--text-primary)] outline-none focus:border-[#FF5A1F]"
            />
          </div>
        </div>

        <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
          <div>
            <label className="mb-1 block text-xs font-semibold text-[var(--text-secondary)]">
              Category
            </label>
            <select
              value={category}
              onChange={(e) => setCategory(e.target.value as WorkoutCategory)}
              className="w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-3 py-2.5 text-sm text-[var(--text-primary)] outline-none focus:border-[#FF5A1F]"
            >
              {WORKOUT_CATEGORIES.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="mb-1 block text-xs font-semibold text-[var(--text-secondary)]">
              Duration (min)
            </label>
            <input
              type="number"
              min={1}
              max={600}
              required
              value={durationMin}
              onChange={(e) => setDurationMin(Number(e.target.value))}
              className="font-mono-num w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-3 py-2.5 text-sm text-[var(--text-primary)] outline-none focus:border-[#FF5A1F]"
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-semibold text-[var(--text-secondary)]">
              Calories (kcal)
            </label>
            <input
              type="number"
              min={0}
              max={5000}
              value={calories}
              onChange={(e) => setCalories(Number(e.target.value))}
              className="font-mono-num w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-3 py-2.5 text-sm text-[var(--text-primary)] outline-none focus:border-[#FF5A1F]"
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-semibold text-[var(--text-secondary)]">
              Intensity
            </label>
            <select
              value={intensity}
              onChange={(e) => setIntensity(e.target.value as IntensityLevel)}
              className="w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-3 py-2.5 text-sm text-[var(--text-primary)] outline-none focus:border-[#FF5A1F]"
            >
              {INTENSITIES.map((lvl) => (
                <option key={lvl} value={lvl}>
                  {lvl}
                </option>
              ))}
            </select>
          </div>
        </div>

        {/* Exercises Builder */}
        <div className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)]/50 p-3.5">
          <div className="mb-2.5 flex flex-wrap items-center justify-between gap-2">
            <div>
              <span className="text-xs font-bold text-[var(--text-primary)]">
                Exercises Breakdown ({exercises.length})
              </span>
              <p className="text-[11px] text-[var(--text-muted)]">
                Add sets, reps, weight (kg), and exercise duration
              </p>
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={syncDurationFromExercises}
                className="rounded-lg border border-[var(--border-subtle)] px-2.5 py-1 text-[11px] font-medium text-[var(--text-secondary)] hover:border-[#FF5A1F] hover:text-[#FF5A1F]"
              >
                Sum Duration
              </button>
              <button
                type="button"
                onClick={handleAddExercise}
                className="inline-flex items-center gap-1 rounded-lg bg-[#FF5A1F]/15 px-2.5 py-1 text-xs font-semibold text-[#FF5A1F] hover:bg-[#FF5A1F]/25"
              >
                <Plus className="h-3.5 w-3.5" /> Add Exercise
              </button>
            </div>
          </div>

          <div className="space-y-2">
            {exercises.map((ex, idx) => (
              <div
                key={ex.id}
                className="grid grid-cols-12 items-center gap-2 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-2"
              >
                <div className="col-span-12 sm:col-span-4">
                  <input
                    type="text"
                    placeholder={`Exercise #${idx + 1} (e.g. Bench Press)`}
                    value={ex.name}
                    onChange={(e) => handleExerciseChange(ex.id, 'name', e.target.value)}
                    className="w-full rounded-lg bg-[var(--bg-elevated)] px-2.5 py-1.5 text-xs text-[var(--text-primary)] outline-none focus:ring-1 focus:ring-[#FF5A1F]"
                  />
                </div>
                <div className="col-span-3 sm:col-span-2">
                  <label className="block text-[10px] text-[var(--text-muted)]">Sets</label>
                  <input
                    type="number"
                    min={0}
                    value={ex.sets}
                    onChange={(e) =>
                      handleExerciseChange(ex.id, 'sets', Number(e.target.value))
                    }
                    className="font-mono-num w-full rounded-lg bg-[var(--bg-elevated)] px-2 py-1 text-xs text-[var(--text-primary)]"
                  />
                </div>
                <div className="col-span-3 sm:col-span-2">
                  <label className="block text-[10px] text-[var(--text-muted)]">Reps</label>
                  <input
                    type="number"
                    min={0}
                    value={ex.reps}
                    onChange={(e) =>
                      handleExerciseChange(ex.id, 'reps', Number(e.target.value))
                    }
                    className="font-mono-num w-full rounded-lg bg-[var(--bg-elevated)] px-2 py-1 text-xs text-[var(--text-primary)]"
                  />
                </div>
                <div className="col-span-3 sm:col-span-2">
                  <label className="block text-[10px] text-[var(--text-muted)]">kg</label>
                  <input
                    type="number"
                    min={0}
                    step="0.5"
                    value={ex.weightKg}
                    onChange={(e) =>
                      handleExerciseChange(ex.id, 'weightKg', Number(e.target.value))
                    }
                    className="font-mono-num w-full rounded-lg bg-[var(--bg-elevated)] px-2 py-1 text-xs text-[var(--text-primary)]"
                  />
                </div>
                <div className="col-span-2 sm:col-span-1">
                  <label className="block text-[10px] text-[var(--text-muted)]">Min</label>
                  <input
                    type="number"
                    min={0}
                    value={ex.durationMin}
                    onChange={(e) =>
                      handleExerciseChange(ex.id, 'durationMin', Number(e.target.value))
                    }
                    className="font-mono-num w-full rounded-lg bg-[var(--bg-elevated)] px-1.5 py-1 text-xs text-[var(--text-primary)]"
                  />
                </div>
                <div className="col-span-1 flex justify-end pt-3">
                  <button
                    type="button"
                    onClick={() => handleRemoveExercise(ex.id)}
                    className="rounded-lg p-1 text-[var(--text-muted)] hover:bg-red-500/15 hover:text-red-400"
                    title="Remove exercise"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>

        <div>
          <label className="mb-1 block text-xs font-semibold text-[var(--text-secondary)]">
            Session Notes
          </label>
          <textarea
            rows={2}
            placeholder="How did the session feel? Form cues, pace, heart rate..."
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            className="w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-3.5 py-2 text-sm text-[var(--text-primary)] outline-none focus:border-[#FF5A1F]"
          />
        </div>

        <div className="flex items-center justify-between gap-3 pt-2">
          {initialWorkout && onDelete ? (
            <button
              type="button"
              onClick={async () => {
                await onDelete(initialWorkout.id);
                onClose();
              }}
              className="inline-flex items-center gap-1.5 rounded-xl border border-red-500/30 bg-red-500/10 px-3.5 py-2.5 text-xs font-semibold text-red-400 hover:bg-red-500/20"
            >
              <Trash2 className="h-4 w-4" /> Delete Workout
            </button>
          ) : (
            <div />
          )}
          <div className="flex items-center gap-2.5">
            <button
              type="button"
              onClick={onClose}
              className="rounded-xl border border-[var(--border-subtle)] px-4 py-2.5 text-xs font-semibold text-[var(--text-secondary)] hover:bg-[var(--bg-elevated)]"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving}
              className="inline-flex items-center gap-1.5 rounded-xl bg-[#FF5A1F] px-5 py-2.5 text-xs font-bold text-white shadow-lg shadow-[#FF5A1F]/25 transition hover:bg-[#FF7A45] disabled:opacity-50"
            >
              <Check className="h-4 w-4" />
              {initialWorkout ? 'Update Workout' : 'Save Workout'}
            </button>
          </div>
        </div>
      </form>
    </ModalShell>
  );
};

// ================= 2. STEPS & WALKING DISTANCE MODAL =================

interface StepsModalProps {
  date: string;
  strideLengthMeters: number;
  dayMetric?: DailyMetricRecord;
  onSaveEntry: (date: string, entry: StepEntry) => Promise<void>;
  onDeleteEntry: (date: string, entryId: string) => Promise<void>;
  onUpdateExtraExerciseMin: (date: string, minutes: number) => Promise<void>;
  onClose: () => void;
}

export const StepsModal: React.FC<StepsModalProps> = ({
  date,
  strideLengthMeters,
  dayMetric,
  onSaveEntry,
  onDeleteEntry,
  onUpdateExtraExerciseMin,
  onClose,
}) => {
  const [editingEntry, setEditingEntry] = useState<StepEntry | null>(null);
  const [steps, setSteps] = useState<number>(2500);
  const [distanceKm, setDistanceKm] = useState<number>(
    Number(((2500 * strideLengthMeters) / 1000).toFixed(2))
  );
  const [manualDistance, setManualDistance] = useState(false);
  const [label, setLabel] = useState('Walking Session');
  const [time, setTime] = useState(formatCurrentTime());
  const [extraMin, setExtraMin] = useState<number>(dayMetric?.extraExerciseMin || 0);

  useEffect(() => {
    setExtraMin(dayMetric?.extraExerciseMin || 0);
  }, [dayMetric]);

  const handleStepsChange = (val: number) => {
    setSteps(val);
    if (!manualDistance) {
      setDistanceKm(Number(((val * strideLengthMeters) / 1000).toFixed(2)));
    }
  };

  const startEdit = (entry: StepEntry) => {
    setEditingEntry(entry);
    setSteps(entry.steps);
    setDistanceKm(entry.distanceKm);
    setManualDistance(true);
    setLabel(entry.label);
    setTime(entry.time);
  };

  const resetForm = () => {
    setEditingEntry(null);
    setSteps(2500);
    setManualDistance(false);
    setDistanceKm(Number(((2500 * strideLengthMeters) / 1000).toFixed(2)));
    setLabel('Walking Session');
    setTime(formatCurrentTime());
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (steps <= 0 && distanceKm <= 0) return;
    await onSaveEntry(date, {
      id: editingEntry?.id || generateId('stp'),
      steps: Math.max(0, Math.round(steps)),
      distanceKm: Math.max(0, Number(distanceKm.toFixed(2))),
      label: label.trim() || 'Steps Log',
      time,
    });
    resetForm();
  };

  const entries = dayMetric?.stepEntries || [];
  const totalSteps = entries.reduce((a, b) => a + b.steps, 0);
  const totalKm = entries.reduce((a, b) => a + b.distanceKm, 0);

  return (
    <ModalShell
      title="Steps, Walking Distance & Active Minutes"
      subtitle={`${formatDisplayDate(date)} • Total: ${totalSteps.toLocaleString()} steps (${totalKm.toFixed(2)} km)`}
      icon={<Footprints className="h-5 w-5" />}
      onClose={onClose}
    >
      <div className="space-y-5">
        <form
          onSubmit={handleSubmit}
          className="space-y-3.5 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)]/45 p-4"
        >
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-[var(--text-primary)]">
              {editingEntry ? 'Edit Step / Walk Entry' : 'Add Steps & Walking Distance'}
            </span>
            {editingEntry && (
              <button
                type="button"
                onClick={resetForm}
                className="text-xs font-medium text-[#FF5A1F] hover:underline"
              >
                Cancel Edit
              </button>
            )}
          </div>

          <div className="flex flex-wrap gap-1.5">
            {[1000, 2500, 5000, 7500, 10000].map((preset) => (
              <button
                key={preset}
                type="button"
                onClick={() => {
                  setManualDistance(false);
                  handleStepsChange(preset);
                }}
                className="font-mono-num rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-2.5 py-1 text-xs font-semibold text-[var(--text-secondary)] hover:border-[#FF5A1F] hover:text-[#FF5A1F]"
              >
                {preset.toLocaleString()} steps
              </button>
            ))}
          </div>

          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            <div>
              <label className="mb-1 block text-xs font-semibold text-[var(--text-secondary)]">
                Steps
              </label>
              <input
                type="number"
                min={0}
                max={200000}
                required
                value={steps}
                onChange={(e) => handleStepsChange(Number(e.target.value))}
                className="font-mono-num w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3 py-2 text-sm text-[var(--text-primary)] outline-none focus:border-[#FF5A1F]"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-[var(--text-secondary)]">
                Distance (km)
              </label>
              <input
                type="number"
                min={0}
                max={300}
                step="0.01"
                required
                value={distanceKm}
                onChange={(e) => {
                  setManualDistance(true);
                  setDistanceKm(Number(e.target.value));
                }}
                className="font-mono-num w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3 py-2 text-sm text-[var(--text-primary)] outline-none focus:border-[#FF5A1F]"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-[var(--text-secondary)]">
                Label
              </label>
              <input
                type="text"
                value={label}
                onChange={(e) => setLabel(e.target.value)}
                className="w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3 py-2 text-sm text-[var(--text-primary)] outline-none focus:border-[#FF5A1F]"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-[var(--text-secondary)]">
                Time
              </label>
              <input
                type="time"
                value={time}
                onChange={(e) => setTime(e.target.value)}
                className="font-mono-num w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3 py-2 text-sm text-[var(--text-primary)] outline-none focus:border-[#FF5A1F]"
              />
            </div>
          </div>

          <div className="flex justify-end">
            <button
              type="submit"
              className="inline-flex items-center gap-1.5 rounded-xl bg-[#FF5A1F] px-4 py-2 text-xs font-bold text-white transition hover:bg-[#FF7A45]"
            >
              <Plus className="h-4 w-4" />
              {editingEntry ? 'Update Entry' : 'Save Step Entry'}
            </button>
          </div>
        </form>

        {/* Standalone Exercise Duration */}
        <div className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)]/35 p-3.5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h4 className="text-xs font-bold text-[var(--text-primary)]">
                Standalone Exercise Duration (min)
              </h4>
              <p className="text-[11px] text-[var(--text-muted)]">
                Extra active exercise minutes outside logged workouts
              </p>
            </div>
            <div className="flex items-center gap-2">
              <input
                type="number"
                min={0}
                max={600}
                value={extraMin}
                onChange={(e) => setExtraMin(Number(e.target.value))}
                className="font-mono-num w-24 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3 py-1.5 text-sm text-[var(--text-primary)]"
              />
              <button
                type="button"
                onClick={() => onUpdateExtraExerciseMin(date, extraMin)}
                className="rounded-xl border border-[#FF5A1F]/40 bg-[#FF5A1F]/15 px-3 py-1.5 text-xs font-semibold text-[#FF5A1F] hover:bg-[#FF5A1F]/25"
              >
                Save Min
              </button>
            </div>
          </div>
        </div>

        {/* Logged Entries List */}
        <div>
          <h4 className="mb-2 text-xs font-bold tracking-wider text-[var(--text-muted)] uppercase">
            Logged Entries for {formatDisplayDate(date, true)} ({entries.length})
          </h4>
          {entries.length === 0 ? (
            <p className="rounded-xl border border-dashed border-[var(--border-subtle)] p-4 text-center text-xs text-[var(--text-muted)]">
              No steps logged for this date yet.
            </p>
          ) : (
            <div className="space-y-2">
              {entries.map((entry) => (
                <div
                  key={entry.id}
                  className="flex items-center justify-between rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)]/55 px-3.5 py-2.5"
                >
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="font-mono-num text-sm font-bold text-[var(--text-primary)]">
                        {entry.steps.toLocaleString()} steps
                      </span>
                      <span className="font-mono-num rounded-md bg-[#FF5A1F]/15 px-2 py-0.5 text-xs font-semibold text-[#FF5A1F]">
                        {entry.distanceKm.toFixed(2)} km
                      </span>
                    </div>
                    <span className="text-[11px] text-[var(--text-secondary)]">
                      {entry.label} • {entry.time}
                    </span>
                  </div>
                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      onClick={() => startEdit(entry)}
                      className="rounded-lg p-1.5 text-[var(--text-secondary)] hover:bg-[var(--bg-surface)] hover:text-[#FF5A1F]"
                      title="Edit entry"
                    >
                      <Pencil className="h-3.5 w-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => onDeleteEntry(date, entry.id)}
                      className="rounded-lg p-1.5 text-[var(--text-secondary)] hover:bg-red-500/15 hover:text-red-400"
                      title="Delete entry"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </ModalShell>
  );
};

// ================= 3. WATER INTAKE MODAL =================

interface WaterModalProps {
  date: string;
  targetMl: number;
  dayMetric?: DailyMetricRecord;
  onSaveEntry: (date: string, entry: WaterEntry) => Promise<void>;
  onDeleteEntry: (date: string, entryId: string) => Promise<void>;
  onClose: () => void;
}

export const WaterModal: React.FC<WaterModalProps> = ({
  date,
  targetMl,
  dayMetric,
  onSaveEntry,
  onDeleteEntry,
  onClose,
}) => {
  const [editingEntry, setEditingEntry] = useState<WaterEntry | null>(null);
  const [amountMl, setAmountMl] = useState<number>(250);
  const [label, setLabel] = useState('Glass of Water');
  const [time, setTime] = useState(formatCurrentTime());

  const presets = [
    { ml: 250, label: 'Glass (250ml)' },
    { ml: 350, label: 'Cup (350ml)' },
    { ml: 500, label: 'Bottle (500ml)' },
    { ml: 750, label: 'Flask (750ml)' },
    { ml: 1000, label: '1L Jug' },
  ];

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (amountMl <= 0) return;
    await onSaveEntry(date, {
      id: editingEntry?.id || generateId('wtr'),
      amountMl: Math.round(amountMl),
      label: label.trim() || 'Hydration',
      time,
    });
    setEditingEntry(null);
    setAmountMl(250);
    setLabel('Glass of Water');
    setTime(formatCurrentTime());
  };

  const entries = dayMetric?.waterEntries || [];
  const totalMl = entries.reduce((acc, w) => acc + w.amountMl, 0);

  return (
    <ModalShell
      title="Water Intake Tracker"
      subtitle={`${formatDisplayDate(date)} • ${totalMl.toLocaleString()} / ${targetMl.toLocaleString()} ml`}
      icon={<Droplets className="h-5 w-5" />}
      onClose={onClose}
    >
      <div className="space-y-4">
        <form
          onSubmit={handleSubmit}
          className="space-y-3 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)]/45 p-4"
        >
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-[var(--text-primary)]">
              {editingEntry ? 'Edit Hydration Entry' : 'Quick Add Hydration'}
            </span>
            {editingEntry && (
              <button
                type="button"
                onClick={() => setEditingEntry(null)}
                className="text-xs text-[#FF5A1F] hover:underline"
              >
                Cancel Edit
              </button>
            )}
          </div>

          <div className="flex flex-wrap gap-1.5">
            {presets.map((p) => (
              <button
                key={p.ml}
                type="button"
                onClick={() => {
                  setAmountMl(p.ml);
                  setLabel(p.label);
                }}
                className="font-mono-num rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-2.5 py-1 text-xs font-semibold text-[var(--text-secondary)] hover:border-[#38BDF8] hover:text-[#38BDF8]"
              >
                +{p.ml} ml
              </button>
            ))}
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            <div>
              <label className="mb-1 block text-xs font-semibold text-[var(--text-secondary)]">
                Amount (ml)
              </label>
              <input
                type="number"
                min={10}
                max={5000}
                required
                value={amountMl}
                onChange={(e) => setAmountMl(Number(e.target.value))}
                className="font-mono-num w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3 py-2 text-sm text-[var(--text-primary)]"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-[var(--text-secondary)]">
                Container / Note
              </label>
              <input
                type="text"
                value={label}
                onChange={(e) => setLabel(e.target.value)}
                className="w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3 py-2 text-sm text-[var(--text-primary)]"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-[var(--text-secondary)]">
                Time
              </label>
              <input
                type="time"
                value={time}
                onChange={(e) => setTime(e.target.value)}
                className="font-mono-num w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3 py-2 text-sm text-[var(--text-primary)]"
              />
            </div>
          </div>

          <div className="flex justify-end">
            <button
              type="submit"
              className="inline-flex items-center gap-1.5 rounded-xl bg-[#FF5A1F] px-4 py-2 text-xs font-bold text-white hover:bg-[#FF7A45]"
            >
              <Plus className="h-4 w-4" />
              {editingEntry ? 'Update Hydration' : 'Add Water'}
            </button>
          </div>
        </form>

        <div>
          <h4 className="mb-2 text-xs font-bold tracking-wider text-[var(--text-muted)] uppercase">
            Hydration Log ({entries.length})
          </h4>
          {entries.length === 0 ? (
            <p className="rounded-xl border border-dashed border-[var(--border-subtle)] p-4 text-center text-xs text-[var(--text-muted)]">
              No water intake logged for this date yet.
            </p>
          ) : (
            <div className="space-y-2">
              {entries.map((entry) => (
                <div
                  key={entry.id}
                  className="flex items-center justify-between rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)]/55 px-3.5 py-2.5"
                >
                  <div>
                    <span className="font-mono-num text-sm font-bold text-[var(--text-primary)]">
                      {entry.amountMl} ml
                    </span>
                    <span className="ml-2 text-xs text-[var(--text-secondary)]">
                      {entry.label} • {entry.time}
                    </span>
                  </div>
                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      onClick={() => {
                        setEditingEntry(entry);
                        setAmountMl(entry.amountMl);
                        setLabel(entry.label);
                        setTime(entry.time);
                      }}
                      className="rounded-lg p-1.5 text-[var(--text-secondary)] hover:text-[#FF5A1F]"
                    >
                      <Pencil className="h-3.5 w-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => onDeleteEntry(date, entry.id)}
                      className="rounded-lg p-1.5 text-[var(--text-secondary)] hover:text-red-400"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </ModalShell>
  );
};

// ================= 4. SLEEP HOURS MODAL =================

interface SleepModalProps {
  date: string;
  existingSleep: SleepEntry | null | undefined;
  onSaveSleep: (date: string, sleep: SleepEntry | null) => Promise<void>;
  onClose: () => void;
}

function calcSleepDiffHours(bed: string, wake: string): number {
  const [bh, bm] = bed.split(':').map(Number);
  const [wh, wm] = wake.split(':').map(Number);
  if (Number.isNaN(bh) || Number.isNaN(wh)) return 8;
  let diffMin = wh * 60 + (wm || 0) - (bh * 60 + (bm || 0));
  if (diffMin <= 0) diffMin += 24 * 60;
  return Number((diffMin / 60).toFixed(1));
}

export const SleepModal: React.FC<SleepModalProps> = ({
  date,
  existingSleep,
  onSaveSleep,
  onClose,
}) => {
  const [bedtime, setBedtime] = useState(existingSleep?.bedtime || '23:00');
  const [wakeTime, setWakeTime] = useState(existingSleep?.wakeTime || '07:00');
  const [hours, setHours] = useState<number>(existingSleep?.hours ?? 8.0);
  const [quality, setQuality] = useState<1 | 2 | 3 | 4 | 5>(existingSleep?.quality || 4);
  const [notes, setNotes] = useState(existingSleep?.notes || '');

  const handleTimeUpdate = (nextBed: string, nextWake: string) => {
    setBedtime(nextBed);
    setWakeTime(nextWake);
    setHours(calcSleepDiffHours(nextBed, nextWake));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    await onSaveSleep(date, {
      bedtime,
      wakeTime,
      hours: Math.max(0.5, Math.min(24, Number(hours))),
      quality,
      notes: notes.trim(),
    });
    onClose();
  };

  const qualityLabels: Record<number, string> = {
    1: 'Restless',
    2: 'Light',
    3: 'Fair',
    4: 'Restorative',
    5: 'Peak Deep',
  };

  return (
    <ModalShell
      title={existingSleep ? 'Edit Sleep Record' : 'Log Sleep Hours'}
      subtitle={formatDisplayDate(date)}
      icon={<Moon className="h-5 w-5" />}
      onClose={onClose}
    >
      <form onSubmit={handleSubmit} className="space-y-4">
        <div className="grid grid-cols-3 gap-3">
          <div>
            <label className="mb-1 block text-xs font-semibold text-[var(--text-secondary)]">
              Bedtime
            </label>
            <input
              type="time"
              value={bedtime}
              onChange={(e) => handleTimeUpdate(e.target.value, wakeTime)}
              className="font-mono-num w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-3 py-2.5 text-sm text-[var(--text-primary)]"
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-semibold text-[var(--text-secondary)]">
              Wake Time
            </label>
            <input
              type="time"
              value={wakeTime}
              onChange={(e) => handleTimeUpdate(bedtime, e.target.value)}
              className="font-mono-num w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-3 py-2.5 text-sm text-[var(--text-primary)]"
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-semibold text-[var(--text-secondary)]">
              Total Hours
            </label>
            <input
              type="number"
              step="0.1"
              min="0.5"
              max="24"
              required
              value={hours}
              onChange={(e) => setHours(Number(e.target.value))}
              className="font-mono-num w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-3 py-2.5 text-sm font-bold text-[#FF5A1F]"
            />
          </div>
        </div>

        <div>
          <label className="mb-1.5 block text-xs font-semibold text-[var(--text-secondary)]">
            Sleep Quality — <span className="text-[#FF5A1F]">{qualityLabels[quality]}</span>
          </label>
          <div className="grid grid-cols-5 gap-2">
            {([1, 2, 3, 4, 5] as const).map((q) => (
              <button
                key={q}
                type="button"
                onClick={() => setQuality(q)}
                className={`rounded-xl border py-2 text-xs font-bold transition ${
                  quality === q
                    ? 'border-[#FF5A1F] bg-[#FF5A1F]/15 text-[#FF5A1F]'
                    : 'border-[var(--border-subtle)] bg-[var(--bg-elevated)] text-[var(--text-secondary)]'
                }`}
              >
                {q} ★
              </button>
            ))}
          </div>
        </div>

        <div>
          <label className="mb-1 block text-xs font-semibold text-[var(--text-secondary)]">
            Recovery Notes
          </label>
          <input
            type="text"
            placeholder="e.g., Woke up refreshed, cool room, zero caffeine after 2pm"
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            className="w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-3.5 py-2.5 text-sm text-[var(--text-primary)]"
          />
        </div>

        <div className="flex items-center justify-between pt-2">
          {existingSleep ? (
            <button
              type="button"
              onClick={async () => {
                await onSaveSleep(date, null);
                onClose();
              }}
              className="inline-flex items-center gap-1.5 rounded-xl border border-red-500/30 bg-red-500/10 px-3.5 py-2 text-xs font-semibold text-red-400 hover:bg-red-500/20"
            >
              <Trash2 className="h-4 w-4" /> Delete Sleep Log
            </button>
          ) : (
            <div />
          )}
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onClose}
              className="rounded-xl border border-[var(--border-subtle)] px-4 py-2 text-xs font-semibold text-[var(--text-secondary)]"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="inline-flex items-center gap-1.5 rounded-xl bg-[#FF5A1F] px-5 py-2 text-xs font-bold text-white hover:bg-[#FF7A45]"
            >
              <Check className="h-4 w-4" /> Save Sleep
            </button>
          </div>
        </div>
      </form>
    </ModalShell>
  );
};

// ================= 5. DAILY ACTIVITY MODAL =================

interface ActivityModalProps {
  defaultDate: string;
  initialActivity?: DailyActivityRecord | null;
  onSave: (activity: DailyActivityRecord) => Promise<void>;
  onDelete?: (id: string) => Promise<void>;
  onClose: () => void;
}

export const ActivityModal: React.FC<ActivityModalProps> = ({
  defaultDate,
  initialActivity,
  onSave,
  onDelete,
  onClose,
}) => {
  const [date, setDate] = useState(initialActivity?.date || defaultDate);
  const [title, setTitle] = useState(initialActivity?.title || '');
  const [category, setCategory] = useState<ActivityCategory>(
    initialActivity?.category || 'Movement'
  );
  const [durationMin, setDurationMin] = useState<number>(initialActivity?.durationMin ?? 20);
  const [calories, setCalories] = useState<number>(initialActivity?.calories ?? 90);
  const [time, setTime] = useState(initialActivity?.time || formatCurrentTime());
  const [completed, setCompleted] = useState<boolean>(initialActivity?.completed ?? true);
  const [notes, setNotes] = useState(initialActivity?.notes || '');

  const chips = [
    { title: 'Morning Stretch & Mobility', cat: 'Recovery' as ActivityCategory, min: 15, cal: 55 },
    { title: 'Cycling Commute', cat: 'Commute' as ActivityCategory, min: 25, cal: 160 },
    { title: 'Stair Climbing', cat: 'Movement' as ActivityCategory, min: 12, cal: 95 },
    { title: 'Evening Outdoor Walk', cat: 'Outdoor' as ActivityCategory, min: 30, cal: 130 },
    { title: 'Post-Work Breathwork', cat: 'Mindfulness' as ActivityCategory, min: 10, cal: 20 },
  ];

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const now = new Date().toISOString();
    await onSave({
      id: initialActivity?.id || generateId('act'),
      date,
      title: title.trim() || `${category} Activity`,
      category,
      durationMin: Math.max(1, Number(durationMin) || 1),
      calories: Math.max(0, Number(calories) || 0),
      time,
      completed,
      notes: notes.trim(),
      createdAt: initialActivity?.createdAt || now,
      updatedAt: now,
    });
    onClose();
  };

  return (
    <ModalShell
      title={initialActivity ? 'Edit Daily Activity' : 'Add Daily Activity'}
      subtitle="Track daily habits, active commutes, recovery & movement"
      icon={<Activity className="h-5 w-5" />}
      onClose={onClose}
    >
      <form onSubmit={handleSubmit} className="space-y-4">
        {!initialActivity && (
          <div className="flex flex-wrap gap-1.5">
            {chips.map((c) => (
              <button
                key={c.title}
                type="button"
                onClick={() => {
                  setTitle(c.title);
                  setCategory(c.cat);
                  setDurationMin(c.min);
                  setCalories(c.cal);
                }}
                className="rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-2.5 py-1 text-xs text-[var(--text-secondary)] hover:border-[#FF5A1F] hover:text-[var(--text-primary)]"
              >
                + {c.title}
              </button>
            ))}
          </div>
        )}

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <div>
            <label className="mb-1 block text-xs font-semibold text-[var(--text-secondary)]">
              Activity Title *
            </label>
            <input
              type="text"
              required
              placeholder="e.g., Morning Yoga Flow"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              className="w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-3.5 py-2.5 text-sm text-[var(--text-primary)]"
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-semibold text-[var(--text-secondary)]">
              Category
            </label>
            <select
              value={category}
              onChange={(e) => setCategory(e.target.value as ActivityCategory)}
              className="w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-3.5 py-2.5 text-sm text-[var(--text-primary)]"
            >
              {ACTIVITY_CATEGORIES.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
          <div>
            <label className="mb-1 block text-xs font-semibold text-[var(--text-secondary)]">
              Date
            </label>
            <input
              type="date"
              value={date}
              onChange={(e) => setDate(e.target.value)}
              className="font-mono-num w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-3 py-2 text-sm text-[var(--text-primary)]"
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-semibold text-[var(--text-secondary)]">
              Time
            </label>
            <input
              type="time"
              value={time}
              onChange={(e) => setTime(e.target.value)}
              className="font-mono-num w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-3 py-2 text-sm text-[var(--text-primary)]"
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-semibold text-[var(--text-secondary)]">
              Duration (min)
            </label>
            <input
              type="number"
              min={1}
              max={600}
              value={durationMin}
              onChange={(e) => setDurationMin(Number(e.target.value))}
              className="font-mono-num w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-3 py-2 text-sm text-[var(--text-primary)]"
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-semibold text-[var(--text-secondary)]">
              Calories (kcal)
            </label>
            <input
              type="number"
              min={0}
              max={3000}
              value={calories}
              onChange={(e) => setCalories(Number(e.target.value))}
              className="font-mono-num w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-3 py-2 text-sm text-[var(--text-primary)]"
            />
          </div>
        </div>

        <label className="flex cursor-pointer items-center gap-2.5 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)]/60 px-3.5 py-2.5">
          <input
            type="checkbox"
            checked={completed}
            onChange={(e) => setCompleted(e.target.checked)}
            className="h-4 w-4 accent-[#FF5A1F]"
          />
          <span className="text-xs font-semibold text-[var(--text-primary)]">
            Mark as Completed (counts toward Daily Exercise Duration)
          </span>
        </label>

        <div>
          <label className="mb-1 block text-xs font-semibold text-[var(--text-secondary)]">
            Notes
          </label>
          <input
            type="text"
            placeholder="Optional details..."
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            className="w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-3.5 py-2 text-sm text-[var(--text-primary)]"
          />
        </div>

        <div className="flex items-center justify-between pt-2">
          {initialActivity && onDelete ? (
            <button
              type="button"
              onClick={async () => {
                await onDelete(initialActivity.id);
                onClose();
              }}
              className="inline-flex items-center gap-1.5 rounded-xl border border-red-500/30 bg-red-500/10 px-3.5 py-2 text-xs font-semibold text-red-400"
            >
              <Trash2 className="h-4 w-4" /> Delete Activity
            </button>
          ) : (
            <div />
          )}
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onClose}
              className="rounded-xl border border-[var(--border-subtle)] px-4 py-2 text-xs font-semibold text-[var(--text-secondary)]"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="inline-flex items-center gap-1.5 rounded-xl bg-[#FF5A1F] px-5 py-2 text-xs font-bold text-white hover:bg-[#FF7A45]"
            >
              <Check className="h-4 w-4" />
              {initialActivity ? 'Update Activity' : 'Save Activity'}
            </button>
          </div>
        </div>
      </form>
    </ModalShell>
  );
};

// ================= 6. PERSONAL GOAL MODAL =================

interface GoalModalProps {
  todayDate: string;
  initialGoal?: PersonalGoal | null;
  onSave: (goal: PersonalGoal) => Promise<void>;
  onDelete?: (id: string) => Promise<void>;
  onClose: () => void;
}

const METRIC_UNITS: Record<GoalMetricType, string> = {
  steps: 'steps',
  distanceKm: 'km',
  exerciseMin: 'min',
  waterMl: 'ml',
  sleepHrs: 'hrs',
  workoutsCount: 'workouts',
  custom: 'units',
};

export const GoalModal: React.FC<GoalModalProps> = ({
  todayDate,
  initialGoal,
  onSave,
  onDelete,
  onClose,
}) => {
  const defaultDeadline = (() => {
    const dt = new Date();
    dt.setDate(dt.getDate() + 30);
    return dt.toISOString().slice(0, 10);
  })();

  const [title, setTitle] = useState(initialGoal?.title || '');
  const [metricType, setMetricType] = useState<GoalMetricType>(
    initialGoal?.metricType || 'steps'
  );
  const [targetValue, setTargetValue] = useState<number>(initialGoal?.targetValue ?? 100000);
  const [currentManualValue, setCurrentManualValue] = useState<number>(
    initialGoal?.currentManualValue ?? 0
  );
  const [unit, setUnit] = useState(initialGoal?.unit || 'steps');
  const [startDate, setStartDate] = useState(initialGoal?.startDate || todayDate);
  const [deadline, setDeadline] = useState(initialGoal?.deadline || defaultDeadline);
  const [autoSync, setAutoSync] = useState<boolean>(initialGoal?.autoSync ?? true);
  const [priority, setPriority] = useState<'Standard' | 'High' | 'Focus'>(
    initialGoal?.priority || 'High'
  );
  const [notes, setNotes] = useState(initialGoal?.notes || '');

  const handleMetricTypeChange = (next: GoalMetricType) => {
    setMetricType(next);
    setUnit(METRIC_UNITS[next]);
    if (next === 'custom') setAutoSync(false);
    else setAutoSync(true);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const now = new Date().toISOString();
    await onSave({
      id: initialGoal?.id || generateId('goal'),
      title: title.trim() || 'Personal Fitness Goal',
      metricType,
      targetValue: Math.max(1, Number(targetValue) || 1),
      currentManualValue: Math.max(0, Number(currentManualValue) || 0),
      unit: unit.trim() || 'units',
      startDate,
      deadline,
      autoSync: metricType === 'custom' ? false : autoSync,
      completed: initialGoal?.completed ?? false,
      priority,
      notes: notes.trim(),
      createdAt: initialGoal?.createdAt || now,
      updatedAt: now,
    });
    onClose();
  };

  return (
    <ModalShell
      title={initialGoal ? 'Edit Personal Fitness Goal' : 'Create Personal Fitness Goal'}
      subtitle="Auto-tracks from your logged records or custom milestones"
      icon={<Target className="h-5 w-5" />}
      onClose={onClose}
    >
      <form onSubmit={handleSubmit} className="space-y-4">
        <div>
          <label className="mb-1 block text-xs font-semibold text-[var(--text-secondary)]">
            Goal Title *
          </label>
          <input
            type="text"
            required
            placeholder="e.g., Walk 150 km this month / Complete 20 workouts"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            className="w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-3.5 py-2.5 text-sm text-[var(--text-primary)]"
          />
        </div>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
          <div>
            <label className="mb-1 block text-xs font-semibold text-[var(--text-secondary)]">
              Tracked Metric
            </label>
            <select
              value={metricType}
              onChange={(e) => handleMetricTypeChange(e.target.value as GoalMetricType)}
              className="w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-3 py-2.5 text-sm text-[var(--text-primary)]"
            >
              <option value="steps">Cumulative Steps</option>
              <option value="distanceKm">Walking Distance (km)</option>
              <option value="exerciseMin">Exercise Minutes</option>
              <option value="workoutsCount">Workout Sessions</option>
              <option value="waterMl">Water Intake (ml)</option>
              <option value="sleepHrs">Sleep Hours</option>
              <option value="custom">Custom Milestone</option>
            </select>
          </div>
          <div>
            <label className="mb-1 block text-xs font-semibold text-[var(--text-secondary)]">
              Target Value
            </label>
            <input
              type="number"
              min={1}
              step="any"
              required
              value={targetValue}
              onChange={(e) => setTargetValue(Number(e.target.value))}
              className="font-mono-num w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-3 py-2.5 text-sm text-[var(--text-primary)]"
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-semibold text-[var(--text-secondary)]">
              Unit
            </label>
            <input
              type="text"
              value={unit}
              onChange={(e) => setUnit(e.target.value)}
              className="w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-3 py-2.5 text-sm text-[var(--text-primary)]"
            />
          </div>
        </div>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
          <div>
            <label className="mb-1 block text-xs font-semibold text-[var(--text-secondary)]">
              Start Date
            </label>
            <input
              type="date"
              value={startDate}
              onChange={(e) => setStartDate(e.target.value)}
              className="font-mono-num w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-3 py-2 text-sm text-[var(--text-primary)]"
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-semibold text-[var(--text-secondary)]">
              Target Deadline
            </label>
            <input
              type="date"
              value={deadline}
              onChange={(e) => setDeadline(e.target.value)}
              className="font-mono-num w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-3 py-2 text-sm text-[var(--text-primary)]"
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-semibold text-[var(--text-secondary)]">
              Priority
            </label>
            <select
              value={priority}
              onChange={(e) => setPriority(e.target.value as 'Standard' | 'High' | 'Focus')}
              className="w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-3 py-2 text-sm text-[var(--text-primary)]"
            >
              <option value="Standard">Standard</option>
              <option value="High">High</option>
              <option value="Focus">Primary Focus</option>
            </select>
          </div>
        </div>

        {metricType !== 'custom' && (
          <label className="flex cursor-pointer items-center gap-2.5 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)]/60 px-3.5 py-2.5">
            <input
              type="checkbox"
              checked={autoSync}
              onChange={(e) => setAutoSync(e.target.checked)}
              className="h-4 w-4 accent-[#FF5A1F]"
            />
            <span className="text-xs font-medium text-[var(--text-primary)]">
              Auto-calculate progress from daily logs between Start Date & Deadline
            </span>
          </label>
        )}

        {(!autoSync || metricType === 'custom') && (
          <div>
            <label className="mb-1 block text-xs font-semibold text-[var(--text-secondary)]">
              Current Progress ({unit})
            </label>
            <input
              type="number"
              min={0}
              step="any"
              value={currentManualValue}
              onChange={(e) => setCurrentManualValue(Number(e.target.value))}
              className="font-mono-num w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-3.5 py-2 text-sm text-[var(--text-primary)]"
            />
          </div>
        )}

        <div>
          <label className="mb-1 block text-xs font-semibold text-[var(--text-secondary)]">
            Goal Strategy / Notes
          </label>
          <input
            type="text"
            placeholder="Why this goal matters..."
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            className="w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-3.5 py-2 text-sm text-[var(--text-primary)]"
          />
        </div>

        <div className="flex items-center justify-between pt-2">
          {initialGoal && onDelete ? (
            <button
              type="button"
              onClick={async () => {
                await onDelete(initialGoal.id);
                onClose();
              }}
              className="inline-flex items-center gap-1.5 rounded-xl border border-red-500/30 bg-red-500/10 px-3.5 py-2 text-xs font-semibold text-red-400"
            >
              <Trash2 className="h-4 w-4" /> Delete Goal
            </button>
          ) : (
            <div />
          )}
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onClose}
              className="rounded-xl border border-[var(--border-subtle)] px-4 py-2 text-xs font-semibold text-[var(--text-secondary)]"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="inline-flex items-center gap-1.5 rounded-xl bg-[#FF5A1F] px-5 py-2 text-xs font-bold text-white hover:bg-[#FF7A45]"
            >
              <Check className="h-4 w-4" />
              {initialGoal ? 'Update Goal' : 'Create Goal'}
            </button>
          </div>
        </div>
      </form>
    </ModalShell>
  );
};

// ================= 7. DAILY TARGETS CONFIG MODAL =================

interface DailyTargetsModalProps {
  settings: AppSettings;
  onSaveSettings: (next: AppSettings) => Promise<void>;
  onClose: () => void;
}

export const DailyTargetsModal: React.FC<DailyTargetsModalProps> = ({
  settings,
  onSaveSettings,
  onClose,
}) => {
  const [athleteName, setAthleteName] = useState(settings.athleteName);
  const [strideLengthMeters, setStrideLengthMeters] = useState(settings.strideLengthMeters);
  const [steps, setSteps] = useState(settings.dailyTargets.steps);
  const [distanceKm, setDistanceKm] = useState(settings.dailyTargets.distanceKm);
  const [exerciseMin, setExerciseMin] = useState(settings.dailyTargets.exerciseMin);
  const [waterMl, setWaterMl] = useState(settings.dailyTargets.waterMl);
  const [sleepHrs, setSleepHrs] = useState(settings.dailyTargets.sleepHrs);
  const [weeklyWorkouts, setWeeklyWorkouts] = useState(settings.dailyTargets.weeklyWorkouts);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    await onSaveSettings({
      ...settings,
      athleteName: athleteName.trim() || 'Athlete',
      strideLengthMeters: Math.max(0.3, Math.min(1.5, Number(strideLengthMeters) || 0.762)),
      dailyTargets: {
        ...settings.dailyTargets,
        steps: Math.max(500, Number(steps) || 10000),
        distanceKm: Math.max(0.5, Number(distanceKm) || 7.5),
        exerciseMin: Math.max(5, Number(exerciseMin) || 45),
        waterMl: Math.max(500, Number(waterMl) || 2500),
        sleepHrs: Math.max(4, Number(sleepHrs) || 8),
        weeklyWorkouts: Math.max(1, Number(weeklyWorkouts) || 5),
      },
    });
    onClose();
  };

  return (
    <ModalShell
      title="Personal Daily Fitness Targets"
      subtitle="Customize baseline goals used across KPI rings, charts & streaks"
      icon={<Sliders className="h-5 w-5" />}
      onClose={onClose}
    >
      <form onSubmit={handleSubmit} className="space-y-4">
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <div>
            <label className="mb-1 block text-xs font-semibold text-[var(--text-secondary)]">
              Profile Name
            </label>
            <input
              type="text"
              value={athleteName}
              onChange={(e) => setAthleteName(e.target.value)}
              className="w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-3.5 py-2 text-sm text-[var(--text-primary)]"
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-semibold text-[var(--text-secondary)]">
              Stride Length (meters)
            </label>
            <input
              type="number"
              step="0.01"
              min="0.3"
              max="1.5"
              value={strideLengthMeters}
              onChange={(e) => setStrideLengthMeters(Number(e.target.value))}
              className="font-mono-num w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-3.5 py-2 text-sm text-[var(--text-primary)]"
            />
          </div>
        </div>

        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
          <div>
            <label className="mb-1 block text-xs font-semibold text-[var(--text-secondary)]">
              Daily Steps Target
            </label>
            <input
              type="number"
              min={500}
              value={steps}
              onChange={(e) => setSteps(Number(e.target.value))}
              className="font-mono-num w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-3 py-2 text-sm text-[var(--text-primary)]"
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-semibold text-[var(--text-secondary)]">
              Walking Distance (km)
            </label>
            <input
              type="number"
              step="0.1"
              min={0.5}
              value={distanceKm}
              onChange={(e) => setDistanceKm(Number(e.target.value))}
              className="font-mono-num w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-3 py-2 text-sm text-[var(--text-primary)]"
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-semibold text-[var(--text-secondary)]">
              Exercise Duration (min)
            </label>
            <input
              type="number"
              min={5}
              value={exerciseMin}
              onChange={(e) => setExerciseMin(Number(e.target.value))}
              className="font-mono-num w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-3 py-2 text-sm text-[var(--text-primary)]"
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-semibold text-[var(--text-secondary)]">
              Water Intake (ml)
            </label>
            <input
              type="number"
              step={100}
              min={500}
              value={waterMl}
              onChange={(e) => setWaterMl(Number(e.target.value))}
              className="font-mono-num w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-3 py-2 text-sm text-[var(--text-primary)]"
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-semibold text-[var(--text-secondary)]">
              Sleep Hours (hrs)
            </label>
            <input
              type="number"
              step="0.5"
              min={4}
              max={14}
              value={sleepHrs}
              onChange={(e) => setSleepHrs(Number(e.target.value))}
              className="font-mono-num w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-3 py-2 text-sm text-[var(--text-primary)]"
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-semibold text-[var(--text-secondary)]">
              Weekly Workouts
            </label>
            <input
              type="number"
              min={1}
              max={21}
              value={weeklyWorkouts}
              onChange={(e) => setWeeklyWorkouts(Number(e.target.value))}
              className="font-mono-num w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-3 py-2 text-sm text-[var(--text-primary)]"
            />
          </div>
        </div>

        <div className="flex justify-end gap-2 pt-2">
          <button
            type="button"
            onClick={onClose}
            className="rounded-xl border border-[var(--border-subtle)] px-4 py-2 text-xs font-semibold text-[var(--text-secondary)]"
          >
            Cancel
          </button>
          <button
            type="submit"
            className="inline-flex items-center gap-1.5 rounded-xl bg-[#FF5A1F] px-5 py-2 text-xs font-bold text-white hover:bg-[#FF7A45]"
          >
            <Check className="h-4 w-4" /> Save Targets
          </button>
        </div>
      </form>
    </ModalShell>
  );
};
