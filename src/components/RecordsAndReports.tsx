import React, { useMemo, useState } from 'react';
import {
  Award,
  CheckCircle2,
  Circle,
  Download,
  FileSpreadsheet,
  Flame,
  Pencil,
  Plus,
  Printer,
  Sliders,
  Target,
  Trash2,
  Trophy,
} from 'lucide-react';
import type {
  AchievementItem,
  AppSettings,
  DaySummary,
  PersonalGoal,
  PersonalRecordItem,
  WorkoutRecord,
} from '../types/fitness';
import {
  computeGoalCurrentValue,
  formatDisplayDate,
  generateProgressReportCSV,
  getCategoryBreakdown,
  getDateRangeArray,
  shiftDateYMD,
} from '../utils/analytics';
import { InteractiveDonutChart, InteractiveLineChart } from './Charts';

interface GoalsAndRecordsViewProps {
  settings: AppSettings;
  goals: PersonalGoal[];
  summaryMap: Map<string, DaySummary>;
  personalRecords: PersonalRecordItem[];
  achievements: AchievementItem[];
  onOpenNewGoal: () => void;
  onEditGoal: (goal: PersonalGoal) => void;
  onToggleGoal: (id: string) => Promise<void>;
  onDeleteGoal: (id: string) => Promise<void>;
  onOpenDailyTargetsModal: () => void;
}

export const GoalsAndRecordsView: React.FC<GoalsAndRecordsViewProps> = ({
  settings,
  goals,
  summaryMap,
  personalRecords,
  achievements,
  onOpenNewGoal,
  onEditGoal,
  onToggleGoal,
  onDeleteGoal,
  onOpenDailyTargetsModal,
}) => {
  const unlockedCount = achievements.filter((a) => a.unlocked).length;

  return (
    <div className="space-y-6">
      {/* Daily Baseline Targets Card */}
      <div className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#FF5A1F]/15 text-[#FF5A1F]">
              <Sliders className="h-5 w-5" />
            </div>
            <div>
              <h2 className="font-display text-base font-bold text-[var(--text-primary)]">
                Daily Baseline Fitness Targets
              </h2>
              <p className="text-xs text-[var(--text-secondary)]">
                Used to compute your Daily Fitness Score, goal lines, and streak adherence
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onOpenDailyTargetsModal}
            className="inline-flex items-center gap-1.5 rounded-xl border border-[#FF5A1F]/40 bg-[#FF5A1F]/15 px-3.5 py-2 text-xs font-bold text-[#FF5A1F] hover:bg-[#FF5A1F]/25"
          >
            <Pencil className="h-3.5 w-3.5" /> Edit Daily Targets
          </button>
        </div>

        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
          {[
            { label: 'Daily Steps', val: settings.dailyTargets.steps.toLocaleString(), unit: 'steps' },
            { label: 'Walk Distance', val: settings.dailyTargets.distanceKm.toFixed(1), unit: 'km' },
            { label: 'Exercise Min', val: settings.dailyTargets.exerciseMin, unit: 'min' },
            { label: 'Water Intake', val: settings.dailyTargets.waterMl.toLocaleString(), unit: 'ml' },
            { label: 'Sleep Target', val: settings.dailyTargets.sleepHrs.toFixed(1), unit: 'hrs' },
            { label: 'Weekly Workouts', val: settings.dailyTargets.weeklyWorkouts, unit: 'sessions' },
          ].map((item) => (
            <div
              key={item.label}
              className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)]/55 p-3"
            >
              <span className="block text-[11px] font-medium text-[var(--text-muted)]">
                {item.label}
              </span>
              <span className="font-mono-num mt-1 block text-base font-bold text-[var(--text-primary)]">
                {item.val}{' '}
                <span className="text-xs font-normal text-[var(--text-secondary)]">
                  {item.unit}
                </span>
              </span>
            </div>
          ))}
        </div>
      </div>

      {/* Custom Personal Fitness Goals CRUD */}
      <div className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#FF5A1F]/15 text-[#FF5A1F]">
              <Target className="h-5 w-5" />
            </div>
            <div>
              <h2 className="font-display text-base font-bold text-[var(--text-primary)]">
                Personal Fitness Goals ({goals.length})
              </h2>
              <p className="text-xs text-[var(--text-secondary)]">
                Add, edit, auto-track, and complete personal training milestones
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onOpenNewGoal}
            className="inline-flex items-center gap-1.5 rounded-xl bg-[#FF5A1F] px-4 py-2 text-xs font-bold text-white shadow-md shadow-[#FF5A1F]/20 hover:bg-[#FF7A45]"
          >
            <Plus className="h-4 w-4" /> Add Personal Goal
          </button>
        </div>

        {goals.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-[var(--border-subtle)] py-10 text-center">
            <Target className="mx-auto mb-2 h-8 w-8 text-[var(--text-muted)]" />
            <p className="text-sm font-semibold text-[var(--text-primary)]">
              No custom personal goals created yet
            </p>
            <p className="mt-1 text-xs text-[var(--text-muted)]">
              Create a goal like “Walk 100 km this month” or “Complete 16 workouts” to track live progress.
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
            {goals.map((goal) => {
              const currentVal = computeGoalCurrentValue(goal, summaryMap);
              const pct =
                goal.targetValue > 0
                  ? Math.min(100, Math.round((currentVal / goal.targetValue) * 100))
                  : 0;
              const isDone = goal.completed || pct >= 100;

              return (
                <div
                  key={goal.id}
                  className={`rounded-2xl border p-4 transition ${
                    isDone
                      ? 'border-[#22C55E]/40 bg-[#22C55E]/5'
                      : 'border-[var(--border-subtle)] bg-[var(--bg-elevated)]/45'
                  }`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex items-start gap-2.5">
                      <button
                        type="button"
                        onClick={() => onToggleGoal(goal.id)}
                        className="mt-0.5 shrink-0"
                        title="Toggle goal completion"
                      >
                        {isDone ? (
                          <CheckCircle2 className="h-5 w-5 text-[#22C55E]" />
                        ) : (
                          <Circle className="h-5 w-5 text-[var(--text-muted)] hover:text-[#FF5A1F]" />
                        )}
                      </button>
                      <div>
                        <div className="flex flex-wrap items-center gap-1.5">
                          <span
                            className={`rounded px-1.5 py-0.5 text-[10px] font-bold uppercase ${
                              goal.priority === 'Focus'
                                ? 'bg-[#FF5A1F]/20 text-[#FF5A1F]'
                                : goal.priority === 'High'
                                  ? 'bg-[#FFB020]/20 text-[#FFB020]'
                                  : 'bg-[var(--bg-surface)] text-[var(--text-secondary)]'
                            }`}
                          >
                            {goal.priority}
                          </span>
                          {goal.autoSync && goal.metricType !== 'custom' && (
                            <span className="rounded bg-[var(--bg-surface)] px-1.5 py-0.5 text-[10px] font-medium text-[var(--text-secondary)]">
                              Auto-Synced
                            </span>
                          )}
                        </div>
                        <h4 className="mt-1 text-sm font-bold text-[var(--text-primary)]">
                          {goal.title}
                        </h4>
                        <p className="font-mono-num text-[11px] text-[var(--text-muted)]">
                          {formatDisplayDate(goal.startDate, true)} →{' '}
                          {formatDisplayDate(goal.deadline, true)}
                        </p>
                      </div>
                    </div>

                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        onClick={() => onEditGoal(goal)}
                        className="rounded-lg p-1.5 text-[var(--text-secondary)] hover:text-[#FF5A1F]"
                      >
                        <Pencil className="h-3.5 w-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => onDeleteGoal(goal.id)}
                        className="rounded-lg p-1.5 text-[var(--text-secondary)] hover:text-red-400"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>

                  <div className="mt-3">
                    <div className="mb-1 flex items-center justify-between text-xs">
                      <span className="font-mono-num font-semibold text-[var(--text-primary)]">
                        {currentVal.toLocaleString()} / {goal.targetValue.toLocaleString()}{' '}
                        {goal.unit}
                      </span>
                      <span
                        className={`font-mono-num font-bold ${
                          isDone ? 'text-[#22C55E]' : 'text-[#FF5A1F]'
                        }`}
                      >
                        {pct}%
                      </span>
                    </div>
                    <div className="h-2 w-full overflow-hidden rounded-full bg-[var(--bg-surface)]">
                      <div
                        className="h-full rounded-full transition-all duration-300"
                        style={{
                          width: `${pct}%`,
                          backgroundColor: isDone ? '#22C55E' : '#FF5A1F',
                        }}
                      />
                    </div>
                    {goal.notes && (
                      <p className="mt-2 text-[11px] text-[var(--text-muted)]">{goal.notes}</p>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Personal Records (PRs) Board */}
      <div className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5">
        <div className="mb-4 flex items-center gap-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#FFB020]/15 text-[#FFB020]">
            <Trophy className="h-5 w-5" />
          </div>
          <div>
            <h2 className="font-display text-base font-bold text-[var(--text-primary)]">
              Personal Records (PRs)
            </h2>
            <p className="text-xs text-[var(--text-secondary)]">
              Automatically calculated from your real logged workouts, steps, and streaks
            </p>
          </div>
        </div>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {personalRecords.map((pr) => (
            <div
              key={pr.id}
              className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)]/55 p-4"
            >
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold text-[var(--text-secondary)]">
                  {pr.title}
                </span>
                <Flame
                  className={`h-4 w-4 ${
                    pr.rawValue > 0 ? 'text-[#FFB020]' : 'text-[var(--text-muted)]'
                  }`}
                />
              </div>
              <div className="font-mono-num mt-1.5 text-xl font-bold text-[var(--text-primary)]">
                {pr.valueFormatted}
              </div>
              <div className="mt-1 text-[11px] text-[var(--text-muted)]">{pr.subtitle}</div>
            </div>
          ))}
        </div>
      </div>

      {/* Achievements & Milestones */}
      <div className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5">
        <div className="mb-4 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#FF5A1F]/15 text-[#FF5A1F]">
              <Award className="h-5 w-5" />
            </div>
            <div>
              <h2 className="font-display text-base font-bold text-[var(--text-primary)]">
                Achievements & Milestones
              </h2>
              <p className="text-xs text-[var(--text-secondary)]">
                Earned dynamically as you log workouts, steps, hydration & recovery
              </p>
            </div>
          </div>
          <span className="font-mono-num rounded-xl bg-[#FF5A1F]/15 px-3 py-1.5 text-xs font-bold text-[#FF5A1F]">
            {unlockedCount} / {achievements.length} Unlocked
          </span>
        </div>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
          {achievements.map((ach) => (
            <div
              key={ach.id}
              className={`rounded-2xl border p-4 transition ${
                ach.unlocked
                  ? 'border-[#FF5A1F]/50 bg-[#FF5A1F]/10'
                  : 'border-[var(--border-subtle)] bg-[var(--bg-elevated)]/40 opacity-85'
              }`}
            >
              <div className="flex items-center justify-between">
                <span
                  className={`rounded-md px-2 py-0.5 text-[10px] font-bold uppercase ${
                    ach.unlocked
                      ? 'bg-[#FF5A1F] text-white'
                      : 'bg-[var(--bg-surface)] text-[var(--text-muted)]'
                  }`}
                >
                  {ach.unlocked ? 'Unlocked' : ach.tier}
                </span>
                <span className="font-mono-num text-xs font-bold text-[var(--text-secondary)]">
                  {ach.progress}%
                </span>
              </div>
              <h4 className="mt-2 text-sm font-bold text-[var(--text-primary)]">{ach.title}</h4>
              <p className="mt-1 text-xs text-[var(--text-secondary)]">{ach.description}</p>
              <div className="mt-3">
                <div className="h-1.5 w-full overflow-hidden rounded-full bg-[var(--bg-surface)]">
                  <div
                    className="h-full rounded-full transition-all duration-300"
                    style={{
                      width: `${ach.progress}%`,
                      backgroundColor: ach.unlocked ? '#FF5A1F' : '#FFB020',
                    }}
                  />
                </div>
                <span className="font-mono-num mt-1 block text-[11px] text-[var(--text-muted)]">
                  {ach.progressText}
                </span>
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};

// ================= PROGRESS REPORTS STUDIO =================

interface ProgressReportsViewProps {
  todayDate: string;
  workouts: WorkoutRecord[];
  summaryMap: Map<string, DaySummary>;
  settings: AppSettings;
  onSelectDate: (date: string) => void;
}

export const ProgressReportsView: React.FC<ProgressReportsViewProps> = ({
  todayDate,
  workouts,
  summaryMap,
  settings,
  onSelectDate,
}) => {
  const [startDate, setStartDate] = useState(() => shiftDateYMD(todayDate, -13));
  const [endDate, setEndDate] = useState(todayDate);
  const [reportMetric, setReportMetric] = useState<'score' | 'steps' | 'exerciseMin' | 'waterMl'>(
    'score'
  );

  const applyPreset = (days: number) => {
    setEndDate(todayDate);
    setStartDate(shiftDateYMD(todayDate, -(days - 1)));
  };

  const rangeDates = useMemo(
    () => getDateRangeArray(startDate, endDate),
    [startDate, endDate]
  );

  const rangeSummaries: DaySummary[] = useMemo(() => {
    return rangeDates.map(
      (d) =>
        summaryMap.get(d) || {
          date: d,
          steps: 0,
          distanceKm: 0,
          workoutDurationMin: 0,
          activityDurationMin: 0,
          extraExerciseMin: 0,
          totalExerciseMin: 0,
          workoutsCount: 0,
          activitiesCount: 0,
          completedActivitiesCount: 0,
          caloriesBurned: 0,
          waterMl: 0,
          sleepHrs: 0,
          sleepQuality: null,
          score: 0,
          hasAnyRecord: false,
        }
    );
  }, [rangeDates, summaryMap]);

  const stats = useMemo(() => {
    const daysCount = Math.max(1, rangeSummaries.length);
    const activeDays = rangeSummaries.filter((s) => s.hasAnyRecord).length;
    const totalSteps = rangeSummaries.reduce((a, b) => a + b.steps, 0);
    const totalDist = rangeSummaries.reduce((a, b) => a + b.distanceKm, 0);
    const totalExercise = rangeSummaries.reduce((a, b) => a + b.totalExerciseMin, 0);
    const totalWorkouts = rangeSummaries.reduce((a, b) => a + b.workoutsCount, 0);
    const totalWater = rangeSummaries.reduce((a, b) => a + b.waterMl, 0);
    const sleepLoggedDays = rangeSummaries.filter((s) => s.sleepHrs > 0);
    const avgSleep =
      sleepLoggedDays.length > 0
        ? sleepLoggedDays.reduce((a, b) => a + b.sleepHrs, 0) / sleepLoggedDays.length
        : 0;
    const avgScore = Math.round(
      rangeSummaries.reduce((a, b) => a + b.score, 0) / daysCount
    );
    const totalCalories = rangeSummaries.reduce((a, b) => a + b.caloriesBurned, 0);

    return {
      daysCount,
      activeDays,
      totalSteps,
      avgSteps: Math.round(totalSteps / daysCount),
      totalDist,
      totalExercise,
      avgExercise: Math.round(totalExercise / daysCount),
      totalWorkouts,
      totalWater,
      avgWater: Math.round(totalWater / daysCount),
      avgSleep,
      avgScore,
      totalCalories,
    };
  }, [rangeSummaries]);

  const categorySlices = useMemo(() => {
    const breakdown = getCategoryBreakdown(workouts, startDate, endDate);
    return breakdown.map((b) => ({
      id: b.label,
      label: b.label,
      value: b.minutes,
      displayValue: `${b.minutes} min`,
      color: b.color,
    }));
  }, [workouts, startDate, endDate]);

  const handleExportCSV = () => {
    const csv = generateProgressReportCSV(rangeSummaries);
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `MY-FITNESS-TRACKER-report-${startDate}-to-${endDate}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const chartConfig = {
    score: { label: 'Fitness Score', unit: '%', target: 80 },
    steps: { label: 'Daily Steps', unit: 'steps', target: settings.dailyTargets.steps },
    exerciseMin: {
      label: 'Exercise Duration',
      unit: 'min',
      target: settings.dailyTargets.exerciseMin,
    },
    waterMl: { label: 'Water Intake', unit: 'ml', target: settings.dailyTargets.waterMl },
  }[reportMetric];

  return (
    <div className="space-y-6">
      {/* Date Filter & Report Actions */}
      <div className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5">
        <div className="flex flex-col justify-between gap-4 lg:flex-row lg:items-center">
          <div>
            <span className="text-[11px] font-bold tracking-wider text-[#FF5A1F] uppercase">
              Analytics & Progress Report
            </span>
            <h2 className="font-display text-lg font-bold text-[var(--text-primary)]">
              {formatDisplayDate(startDate)} — {formatDisplayDate(endDate)} ({stats.daysCount} Days)
            </h2>
          </div>

          <div className="no-print flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={handleExportCSV}
              className="inline-flex items-center gap-1.5 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-3.5 py-2 text-xs font-semibold text-[var(--text-primary)] hover:border-[#FF5A1F]"
            >
              <FileSpreadsheet className="h-4 w-4 text-[#FF5A1F]" /> Export CSV
            </button>
            <button
              type="button"
              onClick={() => window.print()}
              className="inline-flex items-center gap-1.5 rounded-xl bg-[#FF5A1F] px-4 py-2 text-xs font-bold text-white hover:bg-[#FF7A45]"
            >
              <Printer className="h-4 w-4" /> Print / Save PDF
            </button>
          </div>
        </div>

        {/* Date Filter Controls */}
        <div className="no-print mt-4 flex flex-wrap items-end justify-between gap-3 border-t border-[var(--border-subtle)] pt-4">
          <div className="flex flex-wrap items-center gap-2">
            {[
              { label: 'Today', days: 1 },
              { label: 'Last 7 Days', days: 7 },
              { label: 'Last 14 Days', days: 14 },
              { label: 'Last 30 Days', days: 30 },
              { label: 'Last 90 Days', days: 90 },
            ].map((p) => (
              <button
                key={p.label}
                type="button"
                onClick={() => applyPreset(p.days)}
                className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-3 py-1.5 text-xs font-semibold text-[var(--text-secondary)] hover:border-[#FF5A1F] hover:text-[var(--text-primary)]"
              >
                {p.label}
              </button>
            ))}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div>
              <label className="mb-1 block text-[10px] font-bold text-[var(--text-muted)] uppercase">
                From Date
              </label>
              <input
                type="date"
                value={startDate}
                max={endDate}
                onChange={(e) => setStartDate(e.target.value)}
                className="font-mono-num rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-3 py-1.5 text-xs text-[var(--text-primary)]"
              />
            </div>
            <div>
              <label className="mb-1 block text-[10px] font-bold text-[var(--text-muted)] uppercase">
                To Date
              </label>
              <input
                type="date"
                value={endDate}
                min={startDate}
                onChange={(e) => setEndDate(e.target.value)}
                className="font-mono-num rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-3 py-1.5 text-xs text-[var(--text-primary)]"
              />
            </div>
          </div>
        </div>
      </div>

      {/* Report KPI Aggregates */}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
        {[
          {
            label: 'Active Days',
            val: `${stats.activeDays} / ${stats.daysCount}`,
            sub: `Avg Score: ${stats.avgScore}%`,
          },
          {
            label: 'Total Steps',
            val: stats.totalSteps.toLocaleString(),
            sub: `Avg ${stats.avgSteps.toLocaleString()}/day`,
          },
          {
            label: 'Walk Distance',
            val: `${stats.totalDist.toFixed(2)} km`,
            sub: `${(stats.totalDist / stats.daysCount).toFixed(2)} km/day`,
          },
          {
            label: 'Exercise Time',
            val: `${stats.totalExercise} min`,
            sub: `${stats.totalWorkouts} workouts`,
          },
          {
            label: 'Water Intake',
            val: `${(stats.totalWater / 1000).toFixed(1)} L`,
            sub: `Avg ${stats.avgWater} ml/day`,
          },
          {
            label: 'Avg Sleep',
            val: `${stats.avgSleep.toFixed(1)} hrs`,
            sub: `${stats.totalCalories.toLocaleString()} kcal est.`,
          },
        ].map((kpi) => (
          <div
            key={kpi.label}
            className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-4"
          >
            <span className="block text-xs font-medium text-[var(--text-secondary)]">
              {kpi.label}
            </span>
            <span className="font-mono-num mt-1 block text-lg font-bold text-[var(--text-primary)]">
              {kpi.val}
            </span>
            <span className="font-mono-num mt-0.5 block text-[11px] text-[var(--text-muted)]">
              {kpi.sub}
            </span>
          </div>
        ))}
      </div>

      {/* Report Charts */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <div className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5 lg:col-span-7">
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
            <h3 className="font-display text-sm font-bold text-[var(--text-primary)]">
              Period Trend — {chartConfig.label}
            </h3>
            <div className="no-print flex flex-wrap gap-1">
              {(
                [
                  { id: 'score', label: 'Score %' },
                  { id: 'steps', label: 'Steps' },
                  { id: 'exerciseMin', label: 'Exercise' },
                  { id: 'waterMl', label: 'Water' },
                ] as const
              ).map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setReportMetric(tab.id)}
                  className={`rounded-lg px-2.5 py-1 text-xs font-semibold ${
                    reportMetric === tab.id
                      ? 'bg-[#FF5A1F] text-white'
                      : 'bg-[var(--bg-elevated)] text-[var(--text-secondary)]'
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>
          </div>

          <InteractiveLineChart
            points={rangeSummaries.map((s) => ({
              date: s.date,
              value:
                reportMetric === 'score'
                  ? s.score
                  : reportMetric === 'steps'
                    ? s.steps
                    : reportMetric === 'exerciseMin'
                      ? s.totalExerciseMin
                      : s.waterMl,
            }))}
            targetValue={chartConfig.target}
            unit={chartConfig.unit}
            onSelectDate={onSelectDate}
          />
        </div>

        <div className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5 lg:col-span-5">
          <h3 className="font-display mb-4 text-sm font-bold text-[var(--text-primary)]">
            Workout Category Split ({startDate} → {endDate})
          </h3>
          <InteractiveDonutChart
            slices={
              categorySlices.length > 0
                ? categorySlices
                : [
                    {
                      id: 'none',
                      label: 'No workouts in range',
                      value: 0,
                      displayValue: '0 min',
                      color: '#3f3f46',
                    },
                  ]
            }
            centerTitle="Workout Min"
            centerValue={`${categorySlices.reduce((a, b) => a + b.value, 0)}m`}
            centerSubtext="In selected range"
          />
        </div>
      </div>

      {/* Detailed Daily Ledger Table */}
      <div className="overflow-hidden rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)]">
        <div className="flex items-center justify-between border-b border-[var(--border-subtle)] px-5 py-4">
          <h3 className="font-display text-sm font-bold text-[var(--text-primary)]">
            Daily Progress Ledger ({rangeSummaries.length} Days)
          </h3>
          <button
            type="button"
            onClick={handleExportCSV}
            className="no-print inline-flex items-center gap-1 text-xs font-semibold text-[#FF5A1F] hover:underline"
          >
            <Download className="h-3.5 w-3.5" /> Download CSV
          </button>
        </div>

        <div className="max-h-96 overflow-x-auto overflow-y-auto">
          <table className="w-full text-left text-xs">
            <thead className="sticky top-0 bg-[var(--bg-elevated)] text-[11px] font-bold text-[var(--text-secondary)] uppercase">
              <tr>
                <th className="px-4 py-3">Date</th>
                <th className="px-4 py-3 text-right">Steps</th>
                <th className="px-4 py-3 text-right">Distance</th>
                <th className="px-4 py-3 text-right">Exercise</th>
                <th className="px-4 py-3 text-right">Workouts</th>
                <th className="px-4 py-3 text-right">Water</th>
                <th className="px-4 py-3 text-right">Sleep</th>
                <th className="px-4 py-3 text-right">Score</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[var(--border-subtle)]">
              {[...rangeSummaries].reverse().map((row) => (
                <tr
                  key={row.date}
                  onClick={() => onSelectDate(row.date)}
                  className="cursor-pointer transition hover:bg-[var(--bg-elevated)]/60"
                >
                  <td className="px-4 py-2.5 font-medium text-[var(--text-primary)]">
                    {formatDisplayDate(row.date)}
                  </td>
                  <td className="font-mono-num px-4 py-2.5 text-right text-[var(--text-primary)]">
                    {row.steps.toLocaleString()}
                  </td>
                  <td className="font-mono-num px-4 py-2.5 text-right text-[var(--text-secondary)]">
                    {row.distanceKm.toFixed(2)} km
                  </td>
                  <td className="font-mono-num px-4 py-2.5 text-right text-[var(--text-primary)]">
                    {row.totalExerciseMin} min
                  </td>
                  <td className="font-mono-num px-4 py-2.5 text-right text-[var(--text-secondary)]">
                    {row.workoutsCount}
                  </td>
                  <td className="font-mono-num px-4 py-2.5 text-right text-[var(--text-secondary)]">
                    {row.waterMl.toLocaleString()} ml
                  </td>
                  <td className="font-mono-num px-4 py-2.5 text-right text-[var(--text-secondary)]">
                    {row.sleepHrs > 0 ? `${row.sleepHrs.toFixed(1)} hrs` : '—'}
                  </td>
                  <td className="font-mono-num px-4 py-2.5 text-right font-bold text-[#FF5A1F]">
                    {row.score}%
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};
