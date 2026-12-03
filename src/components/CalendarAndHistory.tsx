import React, { useMemo, useState } from 'react';
import {
  Activity,
  Calendar as CalendarIcon,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Circle,
  Copy,
  Droplets,
  Dumbbell,
  Footprints,
  Moon,
  Pencil,
  Plus,
  Search,
  Trash2,
} from 'lucide-react';
import type {
  DailyActivityRecord,
  DailyMetricRecord,
  DaySummary,
  WorkoutCategory,
  WorkoutRecord,
} from '../types/fitness';
import { formatLocalDate } from '../db/fitnessDb';
import { formatDisplayDate, parseLocalYMD } from '../utils/analytics';

interface CalendarAndHistoryProps {
  todayDate: string;
  selectedDate: string;
  onSelectDate: (date: string) => void;
  workouts: WorkoutRecord[];
  activities: DailyActivityRecord[];
  dailyMetrics: DailyMetricRecord[];
  summaryMap: Map<string, DaySummary>;
  onOpenNewWorkout: (date: string) => void;
  onEditWorkout: (workout: WorkoutRecord) => void;
  onDuplicateWorkoutToToday: (workout: WorkoutRecord) => Promise<void>;
  onDeleteWorkout: (id: string) => Promise<void>;
  onOpenNewActivity: (date: string) => void;
  onEditActivity: (activity: DailyActivityRecord) => void;
  onToggleActivity: (id: string) => Promise<void>;
  onDeleteActivity: (id: string) => Promise<void>;
  onOpenStepsModal: (date: string) => void;
  onOpenWaterModal: (date: string) => void;
  onOpenSleepModal: (date: string) => void;
}

const WEEKDAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];

export const CalendarAndHistory: React.FC<CalendarAndHistoryProps> = ({
  todayDate,
  selectedDate,
  onSelectDate,
  workouts,
  activities,
  dailyMetrics,
  summaryMap,
  onOpenNewWorkout,
  onEditWorkout,
  onDuplicateWorkoutToToday,
  onDeleteWorkout,
  onOpenNewActivity,
  onEditActivity,
  onToggleActivity,
  onDeleteActivity,
  onOpenStepsModal,
  onOpenWaterModal,
  onOpenSleepModal,
}) => {
  const initialDateObj = parseLocalYMD(selectedDate);
  const [viewYear, setViewYear] = useState(initialDateObj.getFullYear());
  const [viewMonth, setViewMonth] = useState(initialDateObj.getMonth());

  const [searchQuery, setSearchQuery] = useState('');
  const [categoryFilter, setCategoryFilter] = useState<'ALL' | WorkoutCategory>('ALL');
  const [rangeFilter, setRangeFilter] = useState<'ALL' | 'SELECTED' | '7D' | '30D'>('ALL');

  const calendarCells = useMemo(() => {
    const firstOfMonth = new Date(viewYear, viewMonth, 1);
    const daysInMonth = new Date(viewYear, viewMonth + 1, 0).getDate();
    // Convert Sunday(0)..Saturday(6) -> Monday(0)..Sunday(6)
    const startOffset = (firstOfMonth.getDay() + 6) % 7;

    const cells: { ymd: string | null; dayNum: number | null }[] = [];
    for (let i = 0; i < startOffset; i++) {
      cells.push({ ymd: null, dayNum: null });
    }
    for (let d = 1; d <= daysInMonth; d++) {
      const dt = new Date(viewYear, viewMonth, d);
      cells.push({ ymd: formatLocalDate(dt), dayNum: d });
    }
    return cells;
  }, [viewYear, viewMonth]);

  const monthTitle = useMemo(() => {
    return new Date(viewYear, viewMonth, 1).toLocaleDateString('en-US', {
      month: 'long',
      year: 'numeric',
    });
  }, [viewYear, viewMonth]);

  const changeMonth = (delta: number) => {
    const next = new Date(viewYear, viewMonth + delta, 1);
    setViewYear(next.getFullYear());
    setViewMonth(next.getMonth());
  };

  const selectedDaySummary = summaryMap.get(selectedDate);
  const selectedDayMetric = dailyMetrics.find((m) => m.date === selectedDate);
  const selectedDayWorkouts = workouts.filter((w) => w.date === selectedDate);
  const selectedDayActivities = activities.filter((a) => a.date === selectedDate);

  const filteredWorkouts = useMemo(() => {
    return workouts.filter((wk) => {
      if (categoryFilter !== 'ALL' && wk.category !== categoryFilter) return false;

      if (rangeFilter === 'SELECTED' && wk.date !== selectedDate) return false;
      if (rangeFilter === '7D') {
        const cutoff = new Date();
        cutoff.setDate(cutoff.getDate() - 7);
        if (wk.date < formatLocalDate(cutoff)) return false;
      }
      if (rangeFilter === '30D') {
        const cutoff = new Date();
        cutoff.setDate(cutoff.getDate() - 30);
        if (wk.date < formatLocalDate(cutoff)) return false;
      }

      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase();
        const inTitle = wk.title.toLowerCase().includes(q);
        const inNotes = wk.notes.toLowerCase().includes(q);
        const inCat = wk.category.toLowerCase().includes(q);
        const inEx = wk.exercises.some((ex) => ex.name.toLowerCase().includes(q));
        return inTitle || inNotes || inCat || inEx;
      }
      return true;
    });
  }, [workouts, categoryFilter, rangeFilter, selectedDate, searchQuery]);

  return (
    <div className="space-y-6">
      {/* Top Grid: Monthly Calendar + Selected Day Complete Inspector */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* Calendar Card */}
        <div className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5 lg:col-span-7">
          <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2.5">
              <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#FF5A1F]/15 text-[#FF5A1F]">
                <CalendarIcon className="h-4 w-4" />
              </div>
              <div>
                <h2 className="font-display text-base font-bold text-[var(--text-primary)]">
                  {monthTitle}
                </h2>
                <p className="text-xs text-[var(--text-secondary)]">
                  Tap any day to view, add, edit, or delete records
                </p>
              </div>
            </div>

            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => {
                  const now = parseLocalYMD(todayDate);
                  setViewYear(now.getFullYear());
                  setViewMonth(now.getMonth());
                  onSelectDate(todayDate);
                }}
                className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-3 py-1.5 text-xs font-semibold text-[var(--text-primary)] hover:border-[#FF5A1F]"
              >
                Today
              </button>
              <button
                type="button"
                onClick={() => changeMonth(-1)}
                className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)] p-1.5 text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
                aria-label="Previous month"
              >
                <ChevronLeft className="h-4 w-4" />
              </button>
              <button
                type="button"
                onClick={() => changeMonth(1)}
                className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)] p-1.5 text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
                aria-label="Next month"
              >
                <ChevronRight className="h-4 w-4" />
              </button>
            </div>
          </div>

          <div className="grid grid-cols-7 gap-1.5 text-center">
            {WEEKDAYS.map((wd) => (
              <div
                key={wd}
                className="py-1.5 text-[11px] font-bold tracking-wider text-[var(--text-muted)] uppercase"
              >
                {wd}
              </div>
            ))}

            {calendarCells.map((cell, idx) => {
              if (!cell.ymd || !cell.dayNum) {
                return <div key={`empty_${idx}`} className="h-14 sm:h-16" />;
              }

              const daySum = summaryMap.get(cell.ymd);
              const isSelected = cell.ymd === selectedDate;
              const isToday = cell.ymd === todayDate;
              const score = daySum?.score || 0;

              let heatBg = 'bg-[var(--bg-elevated)]/45 hover:bg-[var(--bg-elevated)]';
              if (score >= 85) {
                heatBg = 'bg-[#FF5A1F]/25 hover:bg-[#FF5A1F]/35';
              } else if (score >= 50) {
                heatBg = 'bg-[#FF5A1F]/14 hover:bg-[#FF5A1F]/22';
              } else if (daySum?.hasAnyRecord) {
                heatBg = 'bg-[#FF5A1F]/7 hover:bg-[#FF5A1F]/14';
              }

              return (
                <button
                  key={cell.ymd}
                  type="button"
                  onClick={() => onSelectDate(cell.ymd!)}
                  className={`relative flex h-14 flex-col items-center justify-between rounded-xl border p-1.5 transition sm:h-16 ${heatBg} ${
                    isSelected
                      ? 'border-[#FF5A1F] ring-2 ring-[#FF5A1F]/40'
                      : isToday
                        ? 'border-[#FFB020]/70'
                        : 'border-[var(--border-subtle)]/70'
                  }`}
                >
                  <div className="flex w-full items-center justify-between px-0.5">
                    <span
                      className={`font-mono-num text-xs font-bold ${
                        isSelected
                          ? 'text-[#FF5A1F]'
                          : isToday
                            ? 'text-[#FFB020]'
                            : 'text-[var(--text-primary)]'
                      }`}
                    >
                      {cell.dayNum}
                    </span>
                    {score > 0 && (
                      <span className="font-mono-num hidden text-[9px] font-semibold text-[var(--text-secondary)] sm:inline">
                        {score}%
                      </span>
                    )}
                  </div>

                  {/* Micro indicator dots */}
                  <div className="flex items-center gap-1 pb-0.5">
                    {(daySum?.workoutsCount || 0) > 0 && (
                      <span
                        className="h-1.5 w-1.5 rounded-full bg-[#FF5A1F]"
                        title="Workout logged"
                      />
                    )}
                    {(daySum?.steps || 0) > 0 && (
                      <span
                        className="h-1.5 w-1.5 rounded-full bg-[#FFB020]"
                        title="Steps logged"
                      />
                    )}
                    {(daySum?.waterMl || 0) > 0 && (
                      <span
                        className="h-1.5 w-1.5 rounded-full bg-[#38BDF8]"
                        title="Water logged"
                      />
                    )}
                    {(daySum?.sleepHrs || 0) > 0 && (
                      <span
                        className="h-1.5 w-1.5 rounded-full bg-[#A78BFA]"
                        title="Sleep logged"
                      />
                    )}
                  </div>
                </button>
              );
            })}
          </div>

          <div className="mt-4 flex flex-wrap items-center gap-4 border-t border-[var(--border-subtle)] pt-3 text-[11px] text-[var(--text-secondary)]">
            <span className="inline-flex items-center gap-1.5">
              <span className="h-2 w-2 rounded-full bg-[#FF5A1F]" /> Workout
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="h-2 w-2 rounded-full bg-[#FFB020]" /> Steps & Distance
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="h-2 w-2 rounded-full bg-[#38BDF8]" /> Water Intake
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="h-2 w-2 rounded-full bg-[#A78BFA]" /> Sleep Hours
            </span>
          </div>
        </div>

        {/* Selected Date Full Day Inspector */}
        <div className="flex flex-col justify-between rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5 lg:col-span-5">
          <div>
            <div className="mb-4 flex items-center justify-between border-b border-[var(--border-subtle)] pb-3">
              <div>
                <span className="text-[11px] font-bold tracking-wider text-[#FF5A1F] uppercase">
                  Selected Date Log
                </span>
                <h3 className="font-display text-lg font-bold text-[var(--text-primary)]">
                  {formatDisplayDate(selectedDate)}
                </h3>
              </div>
              <div className="rounded-xl bg-[#FF5A1F]/15 px-3 py-1.5 text-right">
                <span className="block text-[10px] font-semibold text-[#FF5A1F] uppercase">
                  Score
                </span>
                <span className="font-mono-num text-base font-bold text-[#FF5A1F]">
                  {selectedDaySummary?.score ?? 0}%
                </span>
              </div>
            </div>

            {/* Quick Metric Edit Pills for Selected Date */}
            <div className="grid grid-cols-3 gap-2.5">
              <button
                type="button"
                onClick={() => onOpenStepsModal(selectedDate)}
                className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)]/65 p-3 text-left transition hover:border-[#FF5A1F]"
              >
                <Footprints className="mb-1 h-4 w-4 text-[#FFB020]" />
                <div className="font-mono-num text-sm font-bold text-[var(--text-primary)]">
                  {(selectedDaySummary?.steps || 0).toLocaleString()}
                </div>
                <div className="text-[11px] text-[var(--text-muted)]">
                  {(selectedDaySummary?.distanceKm || 0).toFixed(2)} km • Edit
                </div>
              </button>

              <button
                type="button"
                onClick={() => onOpenWaterModal(selectedDate)}
                className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)]/65 p-3 text-left transition hover:border-[#38BDF8]"
              >
                <Droplets className="mb-1 h-4 w-4 text-[#38BDF8]" />
                <div className="font-mono-num text-sm font-bold text-[var(--text-primary)]">
                  {(selectedDaySummary?.waterMl || 0).toLocaleString()} ml
                </div>
                <div className="text-[11px] text-[var(--text-muted)]">
                  {selectedDayMetric?.waterEntries.length || 0} logs • Edit
                </div>
              </button>

              <button
                type="button"
                onClick={() => onOpenSleepModal(selectedDate)}
                className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)]/65 p-3 text-left transition hover:border-[#A78BFA]"
              >
                <Moon className="mb-1 h-4 w-4 text-[#A78BFA]" />
                <div className="font-mono-num text-sm font-bold text-[var(--text-primary)]">
                  {(selectedDaySummary?.sleepHrs || 0).toFixed(1)} hrs
                </div>
                <div className="text-[11px] text-[var(--text-muted)]">
                  {selectedDaySummary?.sleepQuality
                    ? `${selectedDaySummary.sleepQuality}★ quality`
                    : 'Tap to log'}
                </div>
              </button>
            </div>

            {/* Day Workouts & Activities */}
            <div className="mt-4 space-y-3">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold text-[var(--text-secondary)]">
                  Workouts ({selectedDayWorkouts.length}) & Activities (
                  {selectedDayActivities.length})
                </span>
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => onOpenNewWorkout(selectedDate)}
                    className="inline-flex items-center gap-1 rounded-lg bg-[#FF5A1F] px-2.5 py-1 text-[11px] font-bold text-white hover:bg-[#FF7A45]"
                  >
                    <Plus className="h-3 w-3" /> Workout
                  </button>
                  <button
                    type="button"
                    onClick={() => onOpenNewActivity(selectedDate)}
                    className="inline-flex items-center gap-1 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-2.5 py-1 text-[11px] font-semibold text-[var(--text-primary)] hover:border-[#FF5A1F]"
                  >
                    <Plus className="h-3 w-3" /> Activity
                  </button>
                </div>
              </div>

              {selectedDayWorkouts.length === 0 && selectedDayActivities.length === 0 ? (
                <div className="rounded-xl border border-dashed border-[var(--border-subtle)] p-4 text-center text-xs text-[var(--text-muted)]">
                  No workouts or daily activities logged on this date yet.
                </div>
              ) : (
                <div className="max-h-60 space-y-2 overflow-y-auto pr-1">
                  {selectedDayWorkouts.map((wk) => (
                    <div
                      key={wk.id}
                      className="flex items-center justify-between rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)]/60 px-3 py-2"
                    >
                      <div>
                        <div className="flex items-center gap-2">
                          <span className="rounded bg-[#FF5A1F]/15 px-1.5 py-0.5 text-[10px] font-bold text-[#FF5A1F]">
                            {wk.category}
                          </span>
                          <span className="text-xs font-bold text-[var(--text-primary)]">
                            {wk.title}
                          </span>
                        </div>
                        <span className="font-mono-num text-[11px] text-[var(--text-muted)]">
                          {wk.durationMin} min • {wk.calories} kcal • {wk.exercises.length} exercises
                        </span>
                      </div>
                      <div className="flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() => onEditWorkout(wk)}
                          className="rounded-lg p-1.5 text-[var(--text-secondary)] hover:text-[#FF5A1F]"
                          title="Edit workout"
                        >
                          <Pencil className="h-3.5 w-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => onDeleteWorkout(wk.id)}
                          className="rounded-lg p-1.5 text-[var(--text-secondary)] hover:text-red-400"
                          title="Delete workout"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </div>
                  ))}

                  {selectedDayActivities.map((act) => (
                    <div
                      key={act.id}
                      className="flex items-center justify-between rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)]/40 px-3 py-2"
                    >
                      <div className="flex items-center gap-2.5">
                        <button
                          type="button"
                          onClick={() => onToggleActivity(act.id)}
                          className="text-[#FF5A1F]"
                        >
                          {act.completed ? (
                            <CheckCircle2 className="h-4 w-4 text-[#22C55E]" />
                          ) : (
                            <Circle className="h-4 w-4 text-[var(--text-muted)]" />
                          )}
                        </button>
                        <div>
                          <div
                            className={`text-xs font-semibold ${
                              act.completed
                                ? 'text-[var(--text-primary)]'
                                : 'text-[var(--text-muted)] line-through'
                            }`}
                          >
                            {act.title}
                          </div>
                          <span className="font-mono-num text-[11px] text-[var(--text-muted)]">
                            {act.category} • {act.durationMin} min • {act.time}
                          </span>
                        </div>
                      </div>
                      <div className="flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() => onEditActivity(act)}
                          className="rounded-lg p-1.5 text-[var(--text-secondary)] hover:text-[#FF5A1F]"
                        >
                          <Pencil className="h-3.5 w-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => onDeleteActivity(act.id)}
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
        </div>
      </div>

      {/* Complete Searchable Workout & Exercise History */}
      <div className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5">
        <div className="mb-4 flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
          <div>
            <h3 className="font-display text-base font-bold text-[var(--text-primary)]">
              Workout & Exercise History ({filteredWorkouts.length})
            </h3>
            <p className="text-xs text-[var(--text-secondary)]">
              Search, filter, duplicate to today, edit sets/reps, or delete any session
            </p>
          </div>
          <button
            type="button"
            onClick={() => onOpenNewWorkout(selectedDate)}
            className="inline-flex items-center gap-1.5 rounded-xl bg-[#FF5A1F] px-4 py-2 text-xs font-bold text-white shadow-md shadow-[#FF5A1F]/20 hover:bg-[#FF7A45]"
          >
            <Plus className="h-4 w-4" /> Log Workout
          </button>
        </div>

        {/* Filter Bar */}
        <div className="mb-4 grid grid-cols-1 gap-2.5 sm:grid-cols-12">
          <div className="relative sm:col-span-5">
            <Search className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-[var(--text-muted)]" />
            <input
              type="text"
              placeholder="Search workout title, exercise name, notes..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)] py-2 pr-3 pl-9 text-xs text-[var(--text-primary)] outline-none focus:border-[#FF5A1F]"
            />
          </div>
          <div className="sm:col-span-4">
            <select
              value={categoryFilter}
              onChange={(e) => setCategoryFilter(e.target.value as 'ALL' | WorkoutCategory)}
              className="w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-3 py-2 text-xs text-[var(--text-primary)]"
            >
              <option value="ALL">All Categories</option>
              <option value="Strength">Strength</option>
              <option value="Running">Running</option>
              <option value="Cycling">Cycling</option>
              <option value="HIIT">HIIT</option>
              <option value="Walking">Walking</option>
              <option value="Mobility">Mobility</option>
              <option value="Sports">Sports</option>
              <option value="Core">Core</option>
            </select>
          </div>
          <div className="sm:col-span-3">
            <select
              value={rangeFilter}
              onChange={(e) =>
                setRangeFilter(e.target.value as 'ALL' | 'SELECTED' | '7D' | '30D')
              }
              className="w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-3 py-2 text-xs text-[var(--text-primary)]"
            >
              <option value="ALL">All Logged Dates</option>
              <option value="SELECTED">Selected Date Only</option>
              <option value="7D">Last 7 Days</option>
              <option value="30D">Last 30 Days</option>
            </select>
          </div>
        </div>

        {filteredWorkouts.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-[var(--border-subtle)] py-10 text-center">
            <Dumbbell className="mx-auto mb-2 h-7 w-7 text-[var(--text-muted)]" />
            <p className="text-sm font-semibold text-[var(--text-primary)]">
              No matching workouts found
            </p>
            <p className="mt-1 text-xs text-[var(--text-muted)]">
              Click “Log Workout” above to record your exercises, sets, reps, and duration.
            </p>
          </div>
        ) : (
          <div className="space-y-3">
            {filteredWorkouts.map((wk) => (
              <div
                key={wk.id}
                className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)]/45 p-4 transition hover:border-[var(--border-strong)]"
              >
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="rounded-lg bg-[#FF5A1F]/15 px-2.5 py-0.5 text-xs font-bold text-[#FF5A1F]">
                        {wk.category}
                      </span>
                      <span className="rounded-lg border border-[var(--border-subtle)] px-2 py-0.5 text-[11px] font-semibold text-[var(--text-secondary)]">
                        {wk.intensity} Intensity
                      </span>
                      <span className="font-mono-num text-xs text-[var(--text-muted)]">
                        {formatDisplayDate(wk.date)}
                      </span>
                    </div>
                    <h4 className="mt-1.5 text-base font-bold text-[var(--text-primary)]">
                      {wk.title}
                    </h4>
                    <div className="font-mono-num mt-1 flex flex-wrap items-center gap-3 text-xs text-[var(--text-secondary)]">
                      <span>Duration: {wk.durationMin} min</span>
                      <span>•</span>
                      <span>Burn: {wk.calories} kcal</span>
                      <span>•</span>
                      <span>Exercises: {wk.exercises.length}</span>
                    </div>
                    {wk.notes && (
                      <p className="mt-1.5 text-xs text-[var(--text-muted)]">{wk.notes}</p>
                    )}
                  </div>

                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => onDuplicateWorkoutToToday(wk)}
                      className="inline-flex items-center gap-1 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-2.5 py-1.5 text-xs font-medium text-[var(--text-secondary)] hover:border-[#FF5A1F] hover:text-[#FF5A1F]"
                      title="Copy workout to today"
                    >
                      <Copy className="h-3.5 w-3.5" /> Repeat Today
                    </button>
                    <button
                      type="button"
                      onClick={() => onEditWorkout(wk)}
                      className="inline-flex items-center gap-1 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-2.5 py-1.5 text-xs font-medium text-[var(--text-secondary)] hover:border-[#FF5A1F] hover:text-[#FF5A1F]"
                    >
                      <Pencil className="h-3.5 w-3.5" /> Edit
                    </button>
                    <button
                      type="button"
                      onClick={() => onDeleteWorkout(wk.id)}
                      className="inline-flex items-center gap-1 rounded-xl border border-red-500/25 bg-red-500/10 px-2.5 py-1.5 text-xs font-medium text-red-400 hover:bg-red-500/20"
                    >
                      <Trash2 className="h-3.5 w-3.5" /> Delete
                    </button>
                  </div>
                </div>

                {wk.exercises.length > 0 && (
                  <div className="mt-3 grid grid-cols-1 gap-2 border-t border-[var(--border-subtle)] pt-3 sm:grid-cols-2 lg:grid-cols-3">
                    {wk.exercises.map((ex) => (
                      <div
                        key={ex.id}
                        className="flex items-center justify-between rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3 py-2 text-xs"
                      >
                        <span className="font-semibold text-[var(--text-primary)]">
                          {ex.name}
                        </span>
                        <span className="font-mono-num text-[11px] text-[var(--text-secondary)]">
                          {ex.sets > 0 ? `${ex.sets}×${ex.reps}` : ''}
                          {ex.weightKg > 0 ? ` @ ${ex.weightKg}kg` : ''}
                          {ex.durationMin > 0 ? ` • ${ex.durationMin}m` : ''}
                        </span>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Complete Daily Activities List */}
      <div className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <Activity className="h-5 w-5 text-[#FF5A1F]" />
            <div>
              <h3 className="font-display text-base font-bold text-[var(--text-primary)]">
                All Daily Activities ({activities.length})
              </h3>
              <p className="text-xs text-[var(--text-secondary)]">
                Active commutes, mobility, outdoor habits & daily movement logs
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => onOpenNewActivity(selectedDate)}
            className="inline-flex items-center gap-1.5 rounded-xl border border-[#FF5A1F]/40 bg-[#FF5A1F]/15 px-3.5 py-2 text-xs font-bold text-[#FF5A1F] hover:bg-[#FF5A1F]/25"
          >
            <Plus className="h-4 w-4" /> Add Daily Activity
          </button>
        </div>

        {activities.length === 0 ? (
          <p className="rounded-xl border border-dashed border-[var(--border-subtle)] py-6 text-center text-xs text-[var(--text-muted)]">
            No daily activities logged yet. Add morning stretches, walks, stair climbs, or active commutes!
          </p>
        ) : (
          <div className="grid grid-cols-1 gap-2.5 md:grid-cols-2">
            {activities.slice(0, 24).map((act) => (
              <div
                key={act.id}
                className="flex items-center justify-between rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)]/45 px-3.5 py-2.5"
              >
                <div className="flex items-center gap-3">
                  <button
                    type="button"
                    onClick={() => onToggleActivity(act.id)}
                    className="shrink-0"
                  >
                    {act.completed ? (
                      <CheckCircle2 className="h-4 w-4 text-[#22C55E]" />
                    ) : (
                      <Circle className="h-4 w-4 text-[var(--text-muted)]" />
                    )}
                  </button>
                  <div>
                    <div className="text-xs font-bold text-[var(--text-primary)]">
                      {act.title}
                    </div>
                    <div className="font-mono-num text-[11px] text-[var(--text-muted)]">
                      {formatDisplayDate(act.date, true)} • {act.category} • {act.durationMin} min •{' '}
                      {act.calories} kcal
                    </div>
                  </div>
                </div>
                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    onClick={() => onEditActivity(act)}
                    className="rounded-lg p-1.5 text-[var(--text-secondary)] hover:text-[#FF5A1F]"
                  >
                    <Pencil className="h-3.5 w-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => onDeleteActivity(act.id)}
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
  );
};
