import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Activity,
  BarChart3,
  Calendar,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Circle,
  Database,
  Download,
  Droplets,
  Dumbbell,
  Flame,
  Footprints,
  LayoutDashboard,
  Moon,
  Pencil,
  Plus,
  Smartphone,
  Sun,
  Target,
  Trash2,
  Trophy,
  WifiOff,
} from 'lucide-react';
import type {
  ActiveTab,
  AppSettings,
  DailyActivityRecord,
  FitnessBackupPayload,
  PersonalGoal,
  SleepEntry,
  StepEntry,
  WaterEntry,
  WorkoutRecord,
} from './types/fitness';
import {
  addOrUpdateStepEntry,
  addOrUpdateWaterEntry,
  clearAllFitnessData,
   DEFAULT_SETTINGS,
  deleteActivityRecord,
  deletePersonalGoal,
  deleteStepEntry,
  deleteWaterEntry,
  deleteWorkoutRecord,
  formatCurrentTime,
  formatLocalDate,
  generateId,
  loadAllFitnessData,
  restoreFromBackupPayload,
  saveActivityRecord,
  saveAppSettings,
  savePersonalGoal,
  saveSleepRecord,
  saveWorkoutRecord,
  toggleActivityRecord,
  togglePersonalGoalCompleted,
  updateExtraExerciseDuration,
  type FullFitnessState,
} from './db/fitnessDb';
import {
  buildDaySummaryMap,
  computeAchievements,
  computeGoalCurrentValue,
  computePersonalRecords,
  computeStreaks,
  formatDisplayDate,
  getCategoryBreakdown,
  getDateRangeArray,
  shiftDateYMD,
} from './utils/analytics';
import {
  InteractiveBarChart,
  InteractiveDonutChart,
  InteractiveLineChart,
  type DonutSlice,
} from './components/Charts';
import {
  ActivityModal,
  DailyTargetsModal,
  GoalModal,
  SleepModal,
  StepsModal,
  WaterModal,
  WorkoutModal,
} from './components/TrackingModals';
import { CalendarAndHistory } from './components/CalendarAndHistory';
import { GoalsAndRecordsView, ProgressReportsView } from './components/RecordsAndReports';
import { DataAndApkHub } from './components/DataAndApkHub';
import { RELEASE_ARTIFACTS } from './generated/releaseArtifacts';

export default function App() {
  const todayDate = useMemo(() => formatLocalDate(new Date()), []);
  const [selectedDate, setSelectedDate] = useState<string>(todayDate);
  const [activeTab, setActiveTab] = useState<ActiveTab>('dashboard');
  const [periodMode, setPeriodMode] = useState<'daily' | 'weekly' | 'monthly'>('weekly');
  const [lineMetric, setLineMetric] = useState<
    'steps' | 'distanceKm' | 'exerciseMin' | 'waterMl' | 'sleepHrs' | 'score'
  >('steps');
  const [barMetric, setBarMetric] = useState<'exerciseMin' | 'steps' | 'waterMl' | 'calories'>(
    'exerciseMin'
  );
  const [donutMode, setDonutMode] = useState<'pillars' | 'categories'>('pillars');

  const [fitnessState, setFitnessState] = useState<FullFitnessState>({
    workouts: [],
    dailyMetrics: [],
    activities: [],
    goals: [],
    settings: DEFAULT_SETTINGS,
    storageEngine: 'IndexedDB',
    isPersistent: false,
    approxBytes: 0,
  });
  const [isLoaded, setIsLoaded] = useState(false);
  const [isOnline, setIsOnline] = useState<boolean>(
    typeof navigator !== 'undefined' ? navigator.onLine : true
  );
  const [toastMsg, setToastMsg] = useState<string | null>(null);

  // Active CRUD Modals
  const [workoutModalState, setWorkoutModalState] = useState<{
    open: boolean;
    date: string;
    workout?: WorkoutRecord | null;
  }>({ open: false, date: todayDate, workout: null });
  const [stepsModalDate, setStepsModalDate] = useState<string | null>(null);
  const [waterModalDate, setWaterModalDate] = useState<string | null>(null);
  const [sleepModalDate, setSleepModalDate] = useState<string | null>(null);
  const [activityModalState, setActivityModalState] = useState<{
    open: boolean;
    date: string;
    activity?: DailyActivityRecord | null;
  }>({ open: false, date: todayDate, activity: null });
  const [goalModalState, setGoalModalState] = useState<{
    open: boolean;
    goal?: PersonalGoal | null;
  }>({ open: false, goal: null });
  const [targetsModalOpen, setTargetsModalOpen] = useState(false);

  const showToast = useCallback((msg: string) => {
    setToastMsg(msg);
  }, []);

  useEffect(() => {
    if (!toastMsg) return;
    const t = setTimeout(() => setToastMsg(null), 2800);
    return () => clearTimeout(t);
  }, [toastMsg]);

  const refreshData = useCallback(async () => {
    const data = await loadAllFitnessData();
    setFitnessState(data);
    setIsLoaded(true);
  }, []);

  useEffect(() => {
    refreshData();
  }, [refreshData]);

  // Sync Dark / Light Mode class & theme-color meta
  useEffect(() => {
    const root = document.documentElement;
    if (fitnessState.settings.theme === 'dark') {
      root.classList.add('dark');
      document.querySelector('meta[name="theme-color"]')?.setAttribute('content', '#0A0A0B');
    } else {
      root.classList.remove('dark');
      document.querySelector('meta[name="theme-color"]')?.setAttribute('content', '#F6F5F2');
    }
  }, [fitnessState.settings.theme]);

  // Online/Offline listener
  useEffect(() => {
    const onUp = () => setIsOnline(true);
    const onDown = () => setIsOnline(false);
    window.addEventListener('online', onUp);
    window.addEventListener('offline', onDown);
    return () => {
      window.removeEventListener('online', onUp);
      window.removeEventListener('offline', onDown);
    };
  }, []);

  const handleToggleTheme = async () => {
    const nextTheme = fitnessState.settings.theme === 'dark' ? 'light' : 'dark';
    await saveAppSettings({ ...fitnessState.settings, theme: nextTheme });
    await refreshData();
  };

  // ================= COMPUTED ANALYTICS =================

  const chartDaysCount = periodMode === 'daily' ? 7 : periodMode === 'weekly' ? 7 : 30;
  const periodStartDate = useMemo(
    () => shiftDateYMD(selectedDate, -(chartDaysCount - 1)),
    [selectedDate, chartDaysCount]
  );
  const periodDates = useMemo(
    () => getDateRangeArray(periodStartDate, selectedDate),
    [periodStartDate, selectedDate]
  );

  const summaryMap = useMemo(
    () =>
      buildDaySummaryMap(
        periodDates,
        fitnessState.workouts,
        fitnessState.dailyMetrics,
        fitnessState.activities,
        fitnessState.settings.dailyTargets
      ),
    [
      periodDates,
      fitnessState.workouts,
      fitnessState.dailyMetrics,
      fitnessState.activities,
      fitnessState.settings.dailyTargets,
    ]
  );

  const selectedDaySummary = useMemo(() => {
    return (
      summaryMap.get(selectedDate) || {
        date: selectedDate,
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
  }, [summaryMap, selectedDate]);

  const periodSummaries = useMemo(
    () =>
      periodDates.map(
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
      ),
    [periodDates, summaryMap]
  );

  const periodAggregates = useMemo(() => {
    const count = Math.max(1, periodSummaries.length);
    return {
      totalSteps: periodSummaries.reduce((a, b) => a + b.steps, 0),
      totalDistanceKm: periodSummaries.reduce((a, b) => a + b.distanceKm, 0),
      totalExerciseMin: periodSummaries.reduce((a, b) => a + b.totalExerciseMin, 0),
      totalWorkouts: periodSummaries.reduce((a, b) => a + b.workoutsCount, 0),
      avgWaterMl: Math.round(periodSummaries.reduce((a, b) => a + b.waterMl, 0) / count),
      avgSleepHrs:
        periodSummaries.filter((s) => s.sleepHrs > 0).reduce((a, b) => a + b.sleepHrs, 0) /
        Math.max(1, periodSummaries.filter((s) => s.sleepHrs > 0).length),
      avgScore: Math.round(periodSummaries.reduce((a, b) => a + b.score, 0) / count),
    };
  }, [periodSummaries]);

  const streaks = useMemo(
    () => computeStreaks(todayDate, summaryMap),
    [todayDate, summaryMap]
  );

  const personalRecords = useMemo(
    () => computePersonalRecords(fitnessState.workouts, summaryMap, streaks.bestStreak),
    [fitnessState.workouts, summaryMap, streaks.bestStreak]
  );

  const achievements = useMemo(
    () =>
      computeAchievements(
        fitnessState.workouts,
        fitnessState.goals,
        summaryMap,
        fitnessState.settings.dailyTargets,
        streaks.bestStreak
      ),
    [
      fitnessState.workouts,
      fitnessState.goals,
      summaryMap,
      fitnessState.settings.dailyTargets,
      streaks.bestStreak,
    ]
  );

  const selectedDayMetric = useMemo(
    () => fitnessState.dailyMetrics.find((m) => m.date === selectedDate),
    [fitnessState.dailyMetrics, selectedDate]
  );
  const selectedDayWorkouts = useMemo(
    () => fitnessState.workouts.filter((w) => w.date === selectedDate),
    [fitnessState.workouts, selectedDate]
  );
  const selectedDayActivities = useMemo(
    () => fitnessState.activities.filter((a) => a.date === selectedDate),
    [fitnessState.activities, selectedDate]
  );

  const targets = fitnessState.settings.dailyTargets;

  const donutSlices: DonutSlice[] = useMemo(() => {
    if (donutMode === 'pillars') {
      const stepPct = Math.min(100, Math.round((selectedDaySummary.steps / targets.steps) * 100));
      const exPct = Math.min(
        100,
        Math.round((selectedDaySummary.totalExerciseMin / targets.exerciseMin) * 100)
      );
      const waterPct = Math.min(
        100,
        Math.round((selectedDaySummary.waterMl / targets.waterMl) * 100)
      );
      const sleepPct = Math.min(
        100,
        Math.round((selectedDaySummary.sleepHrs / targets.sleepHrs) * 100)
      );
      return [
        {
          id: 'steps',
          label: 'Steps & Distance',
          value: stepPct,
          displayValue: `${stepPct}%`,
          color: '#FF5A1F',
        },
        {
          id: 'exercise',
          label: 'Exercise Duration',
          value: exPct,
          displayValue: `${exPct}%`,
          color: '#FFB020',
        },
        {
          id: 'water',
          label: 'Water Intake',
          value: waterPct,
          displayValue: `${waterPct}%`,
          color: '#38BDF8',
        },
        {
          id: 'sleep',
          label: 'Sleep Recovery',
          value: sleepPct,
          displayValue: `${sleepPct}%`,
          color: '#A78BFA',
        },
      ];
    }

    const cats = getCategoryBreakdown(fitnessState.workouts, periodStartDate, selectedDate);
    if (cats.length === 0) {
      return [
        {
          id: 'empty',
          label: 'No workouts in period',
          value: 0,
          displayValue: '0 min',
          color: '#3f3f46',
        },
      ];
    }
    return cats.map((c) => ({
      id: c.label,
      label: c.label,
      value: c.minutes,
      displayValue: `${c.minutes} min (${c.sessions})`,
      color: c.color,
    }));
  }, [donutMode, selectedDaySummary, targets, fitnessState.workouts, periodStartDate, selectedDate]);

  // ================= QUICK-LOG & CRUD HANDLERS =================

  const handleQuickAddSteps = async (deltaSteps: number) => {
    const km = Number(
      ((deltaSteps * fitnessState.settings.strideLengthMeters) / 1000).toFixed(2)
    );
    await addOrUpdateStepEntry(selectedDate, {
      id: generateId('stp'),
      steps: deltaSteps,
      distanceKm: km,
      label: `Quick +${deltaSteps.toLocaleString()} Steps`,
      time: formatCurrentTime(),
    });
    await refreshData();
    showToast(`+${deltaSteps.toLocaleString()} steps (${km} km) saved offline`);
  };

  const handleQuickAddWater = async (ml: number) => {
    await addOrUpdateWaterEntry(selectedDate, {
      id: generateId('wtr'),
      amountMl: ml,
      label: `Quick +${ml}ml`,
      time: formatCurrentTime(),
    });
    await refreshData();
    showToast(`+${ml} ml water saved offline`);
  };

  const handleSaveWorkout = async (wk: WorkoutRecord) => {
    await saveWorkoutRecord(wk);
    await refreshData();
    showToast('Workout & exercises saved to IndexedDB');
  };

  const handleDeleteWorkout = async (id: string) => {
    await deleteWorkoutRecord(id);
    await refreshData();
    showToast('Workout deleted');
  };

  const handleDuplicateWorkoutToToday = async (wk: WorkoutRecord) => {
    const now = new Date().toISOString();
    await saveWorkoutRecord({
      ...wk,
      id: generateId('wk'),
      date: todayDate,
      createdAt: now,
      updatedAt: now,
    });
    setSelectedDate(todayDate);
    await refreshData();
    showToast(`Copied "${wk.title}" to Today`);
  };

  const handleSaveStepEntry = async (date: string, entry: StepEntry) => {
    await addOrUpdateStepEntry(date, entry);
    await refreshData();
    showToast('Steps & distance saved');
  };

  const handleDeleteStep = async (date: string, entryId: string) => {
    await deleteStepEntry(date, entryId);
    await refreshData();
    showToast('Step entry deleted');
  };

  const handleUpdateExtraExercise = async (date: string, min: number) => {
    await updateExtraExerciseDuration(date, min);
    await refreshData();
    showToast('Standalone exercise duration updated');
  };

  const handleSaveWaterEntry = async (date: string, entry: WaterEntry) => {
    await addOrUpdateWaterEntry(date, entry);
    await refreshData();
    showToast('Hydration log saved');
  };

  const handleDeleteWater = async (date: string, entryId: string) => {
    await deleteWaterEntry(date, entryId);
    await refreshData();
    showToast('Hydration entry deleted');
  };

  const handleSaveSleep = async (date: string, sleep: SleepEntry | null) => {
    await saveSleepRecord(date, sleep);
    await refreshData();
    showToast(sleep ? 'Sleep record saved' : 'Sleep record deleted');
  };

  const handleSaveActivity = async (act: DailyActivityRecord) => {
    await saveActivityRecord(act);
    await refreshData();
    showToast('Daily activity saved');
  };

  const handleToggleActivity = async (id: string) => {
    await toggleActivityRecord(id);
    await refreshData();
  };

  const handleDeleteActivity = async (id: string) => {
    await deleteActivityRecord(id);
    await refreshData();
    showToast('Activity deleted');
  };

  const handleSaveGoal = async (goal: PersonalGoal) => {
    await savePersonalGoal(goal);
    await refreshData();
    showToast('Personal fitness goal saved');
  };

  const handleToggleGoal = async (id: string) => {
    await togglePersonalGoalCompleted(id);
    await refreshData();
  };

  const handleDeleteGoal = async (id: string) => {
    await deletePersonalGoal(id);
    await refreshData();
    showToast('Personal goal deleted');
  };

  const handleSaveSettings = async (next: AppSettings) => {
    await saveAppSettings(next);
    await refreshData();
    showToast('Daily fitness targets updated');
  };

  const handleRestoreBackup = async (
    payload: FitnessBackupPayload,
    mode: 'replace' | 'merge'
  ) => {
    await restoreFromBackupPayload(payload, mode);
    await refreshData();
    showToast(
      mode === 'replace'
        ? 'Database replaced from JSON backup!'
        : 'Backup merged into local database!'
    );
  };

  const handleClearAll = async () => {
    await clearAllFitnessData();
    await refreshData();
    showToast('All local fitness records cleared');
  };

  const navItems: { id: ActiveTab; label: string; shortLabel: string; icon: React.ReactNode }[] = [
    {
      id: 'dashboard',
      label: 'Smart Dashboard',
      shortLabel: 'Home',
      icon: <LayoutDashboard className="h-4 w-4" />,
    },
    {
      id: 'log',
      label: 'Daily Tracking',
      shortLabel: 'Track',
      icon: <Dumbbell className="h-4 w-4" />,
    },
    {
      id: 'calendar',
      label: 'Calendar & History',
      shortLabel: 'History',
      icon: <Calendar className="h-4 w-4" />,
    },
    {
      id: 'goals',
      label: 'Goals & PRs',
      shortLabel: 'Goals',
      icon: <Target className="h-4 w-4" />,
    },
    {
      id: 'reports',
      label: 'Progress Reports',
      shortLabel: 'Reports',
      icon: <BarChart3 className="h-4 w-4" />,
    },
    {
      id: 'apk',
      label: 'Android APK & Data',
      shortLabel: 'APK',
      icon: <Smartphone className="h-4 w-4" />,
    },
  ];

  const lineMetricConfig = {
    steps: { label: 'Steps', unit: 'steps', target: targets.steps, color: '#FF5A1F' },
    distanceKm: {
      label: 'Walk Distance',
      unit: 'km',
      target: targets.distanceKm,
      color: '#FFB020',
    },
    exerciseMin: {
      label: 'Exercise Duration',
      unit: 'min',
      target: targets.exerciseMin,
      color: '#FF5A1F',
    },
    waterMl: { label: 'Water Intake', unit: 'ml', target: targets.waterMl, color: '#38BDF8' },
    sleepHrs: { label: 'Sleep Hours', unit: 'hrs', target: targets.sleepHrs, color: '#A78BFA' },
    score: { label: 'Fitness Score', unit: '%', target: 80, color: '#22C55E' },
  }[lineMetric];

  const barMetricConfig = {
    exerciseMin: { label: 'Exercise (min)', unit: 'min', target: targets.exerciseMin },
    steps: { label: 'Steps', unit: 'steps', target: targets.steps },
    waterMl: { label: 'Water (ml)', unit: 'ml', target: targets.waterMl },
    calories: { label: 'Calories (kcal)', unit: 'kcal', target: 500 },
  }[barMetric];

  return (
    <div className="min-h-screen bg-[var(--bg-canvas)] text-[var(--text-primary)]">
      {/* Desktop Fixed Left Sidebar */}
      <aside className="no-print fixed inset-y-0 left-0 z-30 hidden w-64 flex-col border-r border-[var(--border-subtle)] bg-[var(--bg-surface)] lg:flex">
        <div className="flex items-center gap-3 border-b border-[var(--border-subtle)] px-5 py-5">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#FF5A1F] text-white shadow-lg shadow-[#FF5A1F]/30">
            <Activity className="h-5 w-5" />
          </div>
          <div>
            <h1 className="font-display text-sm font-bold tracking-tight text-[var(--text-primary)]">
              MY FITNESS TRACKER
            </h1>
            <p className="text-[11px] font-medium text-[#FF5A1F]">
              Track Daily. Improve Naturally.
            </p>
          </div>
        </div>

        <nav className="flex-1 space-y-1 p-3.5">
          {navItems.map((item) => {
            const isActive = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setActiveTab(item.id)}
                className={`flex w-full items-center justify-between rounded-xl px-3.5 py-2.5 text-xs font-bold transition ${
                  isActive
                    ? 'bg-[#FF5A1F] text-white shadow-md shadow-[#FF5A1F]/25'
                    : 'text-[var(--text-secondary)] hover:bg-[var(--bg-elevated)] hover:text-[var(--text-primary)]'
                }`}
              >
                <span className="flex items-center gap-2.5">
                  {item.icon}
                  {item.label}
                </span>
                {item.id === 'apk' && (
                  <span
                    className={`rounded-md px-1.5 py-0.5 text-[10px] font-bold ${
                      isActive ? 'bg-white/20 text-white' : 'bg-[#FF5A1F]/15 text-[#FF5A1F]'
                    }`}
                  >
                    v{RELEASE_ARTIFACTS.apkVersionName}
                  </span>
                )}
              </button>
            );
          })}
        </nav>

        {/* Sidebar Offline & APK Callout */}
        <div className="space-y-3 border-t border-[var(--border-subtle)] p-4">
          <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)]/60 p-3">
            <div className="flex items-center justify-between text-[11px]">
              <span className="inline-flex items-center gap-1.5 font-bold text-[#22C55E]">
                <Database className="h-3.5 w-3.5" /> IndexedDB Saved
              </span>
              <span className="font-mono-num text-[var(--text-muted)]">
                {(fitnessState.approxBytes / 1024).toFixed(1)} KB
              </span>
            </div>
            <p className="mt-1 text-[10px] text-[var(--text-muted)]">
              {isOnline ? 'Works 100% offline • No API keys' : 'Offline Mode Active • Data Safe'}
            </p>
          </div>

          <button
            type="button"
            onClick={() => setActiveTab('apk')}
            className="flex w-full items-center justify-center gap-2 rounded-xl border border-[#FF5A1F]/40 bg-[#FF5A1F]/12 px-3.5 py-2.5 text-xs font-bold text-[#FF5A1F] transition hover:bg-[#FF5A1F] hover:text-white"
          >
            <Download className="h-4 w-4" />
            Download Android APK
          </button>
        </div>
      </aside>

      {/* Main Content Area */}
      <div className="pb-24 lg:pl-64 lg:pb-10">
        {/* Top Sticky Header */}
        <header className="no-print pt-safe sticky top-0 z-20 border-b border-[var(--border-subtle)] bg-[var(--bg-surface)]/90 backdrop-blur-md">
          <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-3 px-4 py-3 sm:px-6">
            {/* Mobile Brand */}
            <div className="flex items-center gap-2.5 lg:hidden">
              <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#FF5A1F] text-white">
                <Activity className="h-4 w-4" />
              </div>
              <div>
                <div className="font-display text-xs font-extrabold tracking-tight text-[var(--text-primary)]">
                  MY FITNESS TRACKER
                </div>
                <div className="text-[10px] font-medium text-[#FF5A1F]">
                  Track Daily. Improve Naturally.
                </div>
              </div>
            </div>

            {/* Selected Date Navigator */}
            <div className="flex items-center gap-1.5 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)] p-1">
              <button
                type="button"
                onClick={() => setSelectedDate((d) => shiftDateYMD(d, -1))}
                className="rounded-lg p-1.5 text-[var(--text-secondary)] hover:bg-[var(--bg-surface)] hover:text-[var(--text-primary)]"
                aria-label="Previous day"
              >
                <ChevronLeft className="h-4 w-4" />
              </button>
              <input
                type="date"
                value={selectedDate}
                onChange={(e) => e.target.value && setSelectedDate(e.target.value)}
                className="font-mono-num bg-transparent px-1.5 text-xs font-bold text-[var(--text-primary)] outline-none"
              />
              <button
                type="button"
                onClick={() => setSelectedDate((d) => shiftDateYMD(d, 1))}
                className="rounded-lg p-1.5 text-[var(--text-secondary)] hover:bg-[var(--bg-surface)] hover:text-[var(--text-primary)]"
                aria-label="Next day"
              >
                <ChevronRight className="h-4 w-4" />
              </button>
              {selectedDate !== todayDate && (
                <button
                  type="button"
                  onClick={() => setSelectedDate(todayDate)}
                  className="rounded-lg bg-[#FF5A1F] px-2 py-1 text-[10px] font-bold text-white"
                >
                  Today
                </button>
              )}
            </div>

            {/* Right Controls */}
            <div className="flex items-center gap-2">
              {!isOnline && (
                <span className="hidden items-center gap-1 rounded-xl bg-[#FFB020]/15 px-2.5 py-1.5 text-[11px] font-bold text-[#FFB020] sm:inline-flex">
                  <WifiOff className="h-3.5 w-3.5" /> Offline
                </span>
              )}

              <button
                type="button"
                onClick={() => setActiveTab('apk')}
                className="hidden items-center gap-1.5 rounded-xl border border-[#FF5A1F]/35 bg-[#FF5A1F]/12 px-3 py-2 text-xs font-bold text-[#FF5A1F] transition hover:bg-[#FF5A1F] hover:text-white sm:inline-flex"
              >
                <Smartphone className="h-3.5 w-3.5" />
                <span>APK ({RELEASE_ARTIFACTS.apkSizeFormatted})</span>
              </button>

              <button
                type="button"
                onClick={handleToggleTheme}
                className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)] p-2 text-[var(--text-secondary)] transition hover:border-[#FF5A1F] hover:text-[#FF5A1F]"
                title={
                  fitnessState.settings.theme === 'dark'
                    ? 'Switch to Light Mode'
                    : 'Switch to Dark Mode'
                }
                aria-label="Toggle Dark or Light Mode"
              >
                {fitnessState.settings.theme === 'dark' ? (
                  <Sun className="h-4 w-4" />
                ) : (
                  <Moon className="h-4 w-4" />
                )}
              </button>

              <button
                type="button"
                onClick={() =>
                  setWorkoutModalState({ open: true, date: selectedDate, workout: null })
                }
                className="inline-flex items-center gap-1.5 rounded-xl bg-[#FF5A1F] px-3.5 py-2 text-xs font-bold text-white shadow-md shadow-[#FF5A1F]/25 transition hover:bg-[#FF7A45]"
              >
                <Plus className="h-4 w-4" />
                <span className="hidden sm:inline">Log Workout</span>
                <span className="sm:hidden">Log</span>
              </button>
            </div>
          </div>
        </header>

        {/* Page Body */}
        <main className="mx-auto max-w-7xl px-4 py-6 sm:px-6">
          {!isLoaded ? (
            <div className="flex h-64 items-center justify-center">
              <div className="h-8 w-8 animate-spin rounded-full border-2 border-[#FF5A1F] border-t-transparent" />
            </div>
          ) : activeTab === 'dashboard' ? (
            <div className="space-y-6">
              {/* HERO DAILY TELEMETRY BANNER */}
              <div className="relative overflow-hidden rounded-3xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5 sm:p-6">
                <div
                  className="pointer-events-none absolute -top-24 -right-24 h-64 w-64 rounded-full opacity-15 blur-3xl"
                  style={{ background: 'radial-gradient(circle, #FF5A1F 0%, transparent 70%)' }}
                />

                <div className="relative flex flex-col justify-between gap-6 lg:flex-row lg:items-center">
                  <div className="flex items-center gap-5">
                    {/* Kinetic Daily Score Ring */}
                    <div className="relative flex h-24 w-24 shrink-0 items-center justify-center">
                      <svg className="h-24 w-24 -rotate-90" viewBox="0 0 96 96">
                        <circle
                          cx="48"
                          cy="48"
                          r="40"
                          fill="none"
                          stroke="var(--bg-elevated)"
                          strokeWidth="9"
                        />
                        <circle
                          cx="48"
                          cy="48"
                          r="40"
                          fill="none"
                          stroke="#FF5A1F"
                          strokeWidth="9"
                          strokeLinecap="round"
                          strokeDasharray={`${(selectedDaySummary.score / 100) * 251.3} 251.3`}
                          className="transition-all duration-500"
                        />
                      </svg>
                      <div className="absolute inset-0 flex flex-col items-center justify-center">
                        <span className="font-mono-num text-xl font-extrabold text-[var(--text-primary)]">
                          {selectedDaySummary.score}%
                        </span>
                        <span className="text-[9px] font-bold tracking-wider text-[var(--text-muted)] uppercase">
                          Score
                        </span>
                      </div>
                    </div>

                    <div>
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="rounded-full bg-[#FF5A1F]/15 px-2.5 py-0.5 text-[11px] font-bold text-[#FF5A1F]">
                          {selectedDate === todayDate ? 'Today' : formatDisplayDate(selectedDate)}
                        </span>
                        <span className="inline-flex items-center gap-1 rounded-full bg-[#FFB020]/15 px-2.5 py-0.5 text-[11px] font-bold text-[#FFB020]">
                          <Flame className="h-3.5 w-3.5" /> {streaks.currentStreak}-Day Streak
                        </span>
                      </div>
                      <h2 className="font-display mt-1.5 text-xl font-bold text-[var(--text-primary)] sm:text-2xl">
                        {fitnessState.settings.athleteName}’s Daily Telemetry
                      </h2>
                      <p className="mt-0.5 text-xs text-[var(--text-secondary)]">
                        {selectedDaySummary.hasAnyRecord
                          ? `${selectedDaySummary.steps.toLocaleString()} steps (${selectedDaySummary.distanceKm.toFixed(2)} km) • ${selectedDaySummary.totalExerciseMin} min active • ${selectedDaySummary.waterMl} ml water`
                          : 'Start tracking today — tap any metric card below to log workouts, steps, water, sleep, or activities.'}
                      </p>
                    </div>
                  </div>

                  {/* Period Mode Switcher (Daily / Weekly / Monthly) */}
                  <div className="flex flex-col items-start gap-2.5 sm:items-end">
                    <div className="inline-flex rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)] p-1">
                      {(
                        [
                          { id: 'daily', label: 'Daily' },
                          { id: 'weekly', label: 'Weekly (7D)' },
                          { id: 'monthly', label: 'Monthly (30D)' },
                        ] as const
                      ).map((m) => (
                        <button
                          key={m.id}
                          type="button"
                          onClick={() => setPeriodMode(m.id)}
                          className={`rounded-lg px-3 py-1.5 text-xs font-bold transition ${
                            periodMode === m.id
                              ? 'bg-[#FF5A1F] text-white shadow-sm'
                              : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                          }`}
                        >
                          {m.label}
                        </button>
                      ))}
                    </div>
                    <div className="font-mono-num text-[11px] text-[var(--text-muted)]">
                      {periodMode === 'monthly' ? '30-Day' : '7-Day'} Total:{' '}
                      <strong className="text-[var(--text-primary)]">
                        {periodAggregates.totalSteps.toLocaleString()}
                      </strong>{' '}
                      steps •{' '}
                      <strong className="text-[var(--text-primary)]">
                        {periodAggregates.totalExerciseMin}
                      </strong>{' '}
                      min •{' '}
                      <strong className="text-[#FF5A1F]">
                        {periodAggregates.totalWorkouts}
                      </strong>{' '}
                      workouts
                    </div>
                  </div>
                </div>
              </div>

              {/* 5 CORE KPI TELEMETRY CARDS WITH LIVE PROGRESS & 1-TAP LOGGING */}
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-5">
                {/* 1. Steps & Walking Distance */}
                <div className="flex flex-col justify-between rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-4 transition hover:border-[#FF5A1F]/50">
                  <div>
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-semibold text-[var(--text-secondary)]">
                        Steps & Walk
                      </span>
                      <div className="flex h-8 w-8 items-center justify-center rounded-xl bg-[#FF5A1F]/15 text-[#FF5A1F]">
                        <Footprints className="h-4 w-4" />
                      </div>
                    </div>
                    <div className="font-mono-num mt-2 text-2xl font-extrabold text-[var(--text-primary)]">
                      {selectedDaySummary.steps.toLocaleString()}
                    </div>
                    <div className="font-mono-num mt-0.5 flex items-center justify-between text-xs text-[var(--text-muted)]">
                      <span>{selectedDaySummary.distanceKm.toFixed(2)} km walked</span>
                      <span>/ {targets.steps.toLocaleString()}</span>
                    </div>
                    <div className="mt-2.5 h-2 w-full overflow-hidden rounded-full bg-[var(--bg-elevated)]">
                      <div
                        className="h-full rounded-full bg-[#FF5A1F] transition-all duration-300"
                        style={{
                          width: `${Math.min(100, Math.round((selectedDaySummary.steps / targets.steps) * 100))}%`,
                        }}
                      />
                    </div>
                  </div>

                  <div className="mt-3 flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => handleQuickAddSteps(1000)}
                      className="font-mono-num flex-1 rounded-lg bg-[#FF5A1F]/15 py-1.5 text-xs font-bold text-[#FF5A1F] hover:bg-[#FF5A1F] hover:text-white"
                    >
                      +1,000
                    </button>
                    <button
                      type="button"
                      onClick={() => setStepsModalDate(selectedDate)}
                      className="rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-2.5 py-1.5 text-xs font-semibold text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
                    >
                      Manage
                    </button>
                  </div>
                </div>

                {/* 2. Workouts & Exercise Duration */}
                <div className="flex flex-col justify-between rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-4 transition hover:border-[#FFB020]/50">
                  <div>
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-semibold text-[var(--text-secondary)]">
                        Exercise Time
                      </span>
                      <div className="flex h-8 w-8 items-center justify-center rounded-xl bg-[#FFB020]/15 text-[#FFB020]">
                        <Dumbbell className="h-4 w-4" />
                      </div>
                    </div>
                    <div className="font-mono-num mt-2 text-2xl font-extrabold text-[var(--text-primary)]">
                      {selectedDaySummary.totalExerciseMin}{' '}
                      <span className="text-sm font-semibold text-[var(--text-secondary)]">min</span>
                    </div>
                    <div className="font-mono-num mt-0.5 flex items-center justify-between text-xs text-[var(--text-muted)]">
                      <span>{selectedDaySummary.workoutsCount} workouts</span>
                      <span>Goal {targets.exerciseMin}m</span>
                    </div>
                    <div className="mt-2.5 h-2 w-full overflow-hidden rounded-full bg-[var(--bg-elevated)]">
                      <div
                        className="h-full rounded-full bg-[#FFB020] transition-all duration-300"
                        style={{
                          width: `${Math.min(100, Math.round((selectedDaySummary.totalExerciseMin / targets.exerciseMin) * 100))}%`,
                        }}
                      />
                    </div>
                  </div>

                  <div className="mt-3 flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() =>
                        setWorkoutModalState({ open: true, date: selectedDate, workout: null })
                      }
                      className="flex-1 rounded-lg bg-[#FFB020]/15 py-1.5 text-xs font-bold text-[#FFB020] hover:bg-[#FFB020] hover:text-black"
                    >
                      + Workout
                    </button>
                    <button
                      type="button"
                      onClick={() => setStepsModalDate(selectedDate)}
                      className="rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-2.5 py-1.5 text-xs font-semibold text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
                    >
                      + Min
                    </button>
                  </div>
                </div>

                {/* 3. Water Intake */}
                <div className="flex flex-col justify-between rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-4 transition hover:border-[#38BDF8]/50">
                  <div>
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-semibold text-[var(--text-secondary)]">
                        Water Intake
                      </span>
                      <div className="flex h-8 w-8 items-center justify-center rounded-xl bg-[#38BDF8]/15 text-[#38BDF8]">
                        <Droplets className="h-4 w-4" />
                      </div>
                    </div>
                    <div className="font-mono-num mt-2 text-2xl font-extrabold text-[var(--text-primary)]">
                      {selectedDaySummary.waterMl.toLocaleString()}{' '}
                      <span className="text-sm font-semibold text-[var(--text-secondary)]">ml</span>
                    </div>
                    <div className="font-mono-num mt-0.5 flex items-center justify-between text-xs text-[var(--text-muted)]">
                      <span>{(selectedDaySummary.waterMl / 1000).toFixed(2)} L</span>
                      <span>/ {targets.waterMl} ml</span>
                    </div>
                    <div className="mt-2.5 h-2 w-full overflow-hidden rounded-full bg-[var(--bg-elevated)]">
                      <div
                        className="h-full rounded-full bg-[#38BDF8] transition-all duration-300"
                        style={{
                          width: `${Math.min(100, Math.round((selectedDaySummary.waterMl / targets.waterMl) * 100))}%`,
                        }}
                      />
                    </div>
                  </div>

                  <div className="mt-3 flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => handleQuickAddWater(250)}
                      className="font-mono-num flex-1 rounded-lg bg-[#38BDF8]/15 py-1.5 text-xs font-bold text-[#38BDF8] hover:bg-[#38BDF8] hover:text-black"
                    >
                      +250ml
                    </button>
                    <button
                      type="button"
                      onClick={() => setWaterModalDate(selectedDate)}
                      className="rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-2.5 py-1.5 text-xs font-semibold text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
                    >
                      Manage
                    </button>
                  </div>
                </div>

                {/* 4. Sleep Hours */}
                <div className="flex flex-col justify-between rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-4 transition hover:border-[#A78BFA]/50">
                  <div>
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-semibold text-[var(--text-secondary)]">
                        Sleep Hours
                      </span>
                      <div className="flex h-8 w-8 items-center justify-center rounded-xl bg-[#A78BFA]/15 text-[#A78BFA]">
                        <Moon className="h-4 w-4" />
                      </div>
                    </div>
                    <div className="font-mono-num mt-2 text-2xl font-extrabold text-[var(--text-primary)]">
                      {selectedDaySummary.sleepHrs.toFixed(1)}{' '}
                      <span className="text-sm font-semibold text-[var(--text-secondary)]">hrs</span>
                    </div>
                    <div className="font-mono-num mt-0.5 flex items-center justify-between text-xs text-[var(--text-muted)]">
                      <span>
                        {selectedDaySummary.sleepQuality
                          ? `${selectedDaySummary.sleepQuality}★ quality`
                          : 'Not logged'}
                      </span>
                      <span>Goal {targets.sleepHrs}h</span>
                    </div>
                    <div className="mt-2.5 h-2 w-full overflow-hidden rounded-full bg-[var(--bg-elevated)]">
                      <div
                        className="h-full rounded-full bg-[#A78BFA] transition-all duration-300"
                        style={{
                          width: `${Math.min(100, Math.round((selectedDaySummary.sleepHrs / targets.sleepHrs) * 100))}%`,
                        }}
                      />
                    </div>
                  </div>

                  <div className="mt-3">
                    <button
                      type="button"
                      onClick={() => setSleepModalDate(selectedDate)}
                      className="w-full rounded-lg bg-[#A78BFA]/15 py-1.5 text-xs font-bold text-[#A78BFA] hover:bg-[#A78BFA] hover:text-black"
                    >
                      {selectedDaySummary.sleepHrs > 0 ? 'Edit Sleep Log' : '+ Log Sleep Hours'}
                    </button>
                  </div>
                </div>

                {/* 5. Daily Activities & Personal Goals */}
                <div className="flex flex-col justify-between rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-4 transition hover:border-[#22C55E]/50 sm:col-span-2 xl:col-span-1">
                  <div>
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-semibold text-[var(--text-secondary)]">
                        Daily Activities
                      </span>
                      <div className="flex h-8 w-8 items-center justify-center rounded-xl bg-[#22C55E]/15 text-[#22C55E]">
                        <Activity className="h-4 w-4" />
                      </div>
                    </div>
                    <div className="font-mono-num mt-2 text-2xl font-extrabold text-[var(--text-primary)]">
                      {selectedDaySummary.completedActivitiesCount}{' '}
                      <span className="text-sm font-semibold text-[var(--text-secondary)]">
                        / {Math.max(targets.dailyActivitiesCount, selectedDaySummary.activitiesCount)}
                      </span>
                    </div>
                    <div className="font-mono-num mt-0.5 flex items-center justify-between text-xs text-[var(--text-muted)]">
                      <span>{selectedDaySummary.activityDurationMin}m active</span>
                      <span>{fitnessState.goals.length} goals</span>
                    </div>
                    <div className="mt-2.5 h-2 w-full overflow-hidden rounded-full bg-[var(--bg-elevated)]">
                      <div
                        className="h-full rounded-full bg-[#22C55E] transition-all duration-300"
                        style={{
                          width: `${Math.min(
                            100,
                            Math.round(
                              (selectedDaySummary.completedActivitiesCount /
                                Math.max(1, targets.dailyActivitiesCount)) *
                                100
                            )
                          )}%`,
                        }}
                      />
                    </div>
                  </div>

                  <div className="mt-3 flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() =>
                        setActivityModalState({ open: true, date: selectedDate, activity: null })
                      }
                      className="flex-1 rounded-lg bg-[#22C55E]/15 py-1.5 text-xs font-bold text-[#22C55E] hover:bg-[#22C55E] hover:text-black"
                    >
                      + Activity
                    </button>
                    <button
                      type="button"
                      onClick={() => setGoalModalState({ open: true, goal: null })}
                      className="rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-2.5 py-1.5 text-xs font-semibold text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
                    >
                      + Goal
                    </button>
                  </div>
                </div>
              </div>

              {/* INTERACTIVE CHARTS SUITE: LINE + BAR + DONUT */}
              <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
                {/* Interactive Line Chart */}
                <div className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5 lg:col-span-7">
                  <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <h3 className="font-display text-base font-bold text-[var(--text-primary)]">
                        Interactive Telemetry Trend (Line Chart)
                      </h3>
                      <p className="text-xs text-[var(--text-secondary)]">
                        {periodMode === 'monthly' ? 'Last 30 Days' : '7-Day Window'} ending{' '}
                        {formatDisplayDate(selectedDate, true)}
                      </p>
                    </div>
                    <div className="flex flex-wrap gap-1">
                      {(
                        [
                          { id: 'steps', label: 'Steps' },
                          { id: 'distanceKm', label: 'km' },
                          { id: 'exerciseMin', label: 'Exercise' },
                          { id: 'waterMl', label: 'Water' },
                          { id: 'sleepHrs', label: 'Sleep' },
                          { id: 'score', label: 'Score' },
                        ] as const
                      ).map((m) => (
                        <button
                          key={m.id}
                          type="button"
                          onClick={() => setLineMetric(m.id)}
                          className={`rounded-lg px-2.5 py-1 text-[11px] font-bold transition ${
                            lineMetric === m.id
                              ? 'bg-[#FF5A1F] text-white'
                              : 'bg-[var(--bg-elevated)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                          }`}
                        >
                          {m.label}
                        </button>
                      ))}
                    </div>
                  </div>

                  <InteractiveLineChart
                    points={periodSummaries.map((s) => ({
                      date: s.date,
                      value:
                        lineMetric === 'steps'
                          ? s.steps
                          : lineMetric === 'distanceKm'
                            ? s.distanceKm
                            : lineMetric === 'exerciseMin'
                              ? s.totalExerciseMin
                              : lineMetric === 'waterMl'
                                ? s.waterMl
                                : lineMetric === 'sleepHrs'
                                  ? s.sleepHrs
                                  : s.score,
                    }))}
                    targetValue={lineMetricConfig.target}
                    unit={lineMetricConfig.unit}
                    accentColor={lineMetricConfig.color}
                    selectedDate={selectedDate}
                    onSelectDate={setSelectedDate}
                  />
                </div>

                {/* Interactive Donut Chart */}
                <div className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5 lg:col-span-5">
                  <div className="mb-4 flex items-center justify-between gap-2">
                    <div>
                      <h3 className="font-display text-base font-bold text-[var(--text-primary)]">
                        Distribution Breakdown (Donut)
                      </h3>
                      <p className="text-xs text-[var(--text-secondary)]">
                        {donutMode === 'pillars'
                          ? 'Daily target completion share'
                          : 'Workout minutes by discipline'}
                      </p>
                    </div>
                    <div className="inline-flex rounded-xl bg-[var(--bg-elevated)] p-1">
                      <button
                        type="button"
                        onClick={() => setDonutMode('pillars')}
                        className={`rounded-lg px-2.5 py-1 text-[11px] font-bold ${
                          donutMode === 'pillars'
                            ? 'bg-[#FF5A1F] text-white'
                            : 'text-[var(--text-secondary)]'
                        }`}
                      >
                        Pillars
                      </button>
                      <button
                        type="button"
                        onClick={() => setDonutMode('categories')}
                        className={`rounded-lg px-2.5 py-1 text-[11px] font-bold ${
                          donutMode === 'categories'
                            ? 'bg-[#FF5A1F] text-white'
                            : 'text-[var(--text-secondary)]'
                        }`}
                      >
                        Workouts
                      </button>
                    </div>
                  </div>

                  <InteractiveDonutChart
                    slices={donutSlices}
                    centerTitle={donutMode === 'pillars' ? 'Daily Score' : 'Total Min'}
                    centerValue={
                      donutMode === 'pillars'
                        ? `${selectedDaySummary.score}%`
                        : `${periodAggregates.totalExerciseMin}m`
                    }
                    centerSubtext={
                      donutMode === 'pillars'
                        ? formatDisplayDate(selectedDate, true)
                        : `${periodAggregates.totalWorkouts} sessions`
                    }
                  />
                </div>
              </div>

              {/* INTERACTIVE BAR CHART + TODAY'S LOGS & PERSONAL RECORDS */}
              <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
                {/* Interactive Bar Chart */}
                <div className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5 lg:col-span-7">
                  <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <h3 className="font-display text-base font-bold text-[var(--text-primary)]">
                        Daily Volume Comparison (Bar Chart)
                      </h3>
                      <p className="text-xs text-[var(--text-secondary)]">
                        Amber bars indicate days exceeding your daily target
                      </p>
                    </div>
                    <div className="flex flex-wrap gap-1">
                      {(
                        [
                          { id: 'exerciseMin', label: 'Exercise Min' },
                          { id: 'steps', label: 'Steps' },
                          { id: 'waterMl', label: 'Water' },
                          { id: 'calories', label: 'Calories' },
                        ] as const
                      ).map((b) => (
                        <button
                          key={b.id}
                          type="button"
                          onClick={() => setBarMetric(b.id)}
                          className={`rounded-lg px-2.5 py-1 text-[11px] font-bold ${
                            barMetric === b.id
                              ? 'bg-[#FF5A1F] text-white'
                              : 'bg-[var(--bg-elevated)] text-[var(--text-secondary)]'
                          }`}
                        >
                          {b.label}
                        </button>
                      ))}
                    </div>
                  </div>

                  <InteractiveBarChart
                    points={periodSummaries.map((s) => ({
                      date: s.date,
                      value:
                        barMetric === 'exerciseMin'
                          ? s.totalExerciseMin
                          : barMetric === 'steps'
                            ? s.steps
                            : barMetric === 'waterMl'
                              ? s.waterMl
                              : s.caloriesBurned,
                    }))}
                    targetValue={barMetricConfig.target}
                    unit={barMetricConfig.unit}
                    selectedDate={selectedDate}
                    onSelectDate={setSelectedDate}
                  />
                </div>

                {/* Selected Date Workouts & Activities Quick Feed */}
                <div className="flex flex-col justify-between rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5 lg:col-span-5">
                  <div>
                    <div className="mb-3 flex items-center justify-between">
                      <div>
                        <h3 className="font-display text-base font-bold text-[var(--text-primary)]">
                          {selectedDate === todayDate
                            ? 'Today’s Workouts & Activities'
                            : `Logs for ${formatDisplayDate(selectedDate, true)}`}
                        </h3>
                        <p className="text-xs text-[var(--text-secondary)]">
                          Click any item to edit or delete
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => setActiveTab('log')}
                        className="text-xs font-bold text-[#FF5A1F] hover:underline"
                      >
                        Full Day Log →
                      </button>
                    </div>

                    {selectedDayWorkouts.length === 0 && selectedDayActivities.length === 0 ? (
                      <div className="rounded-2xl border border-dashed border-[var(--border-subtle)] p-6 text-center">
                        <Dumbbell className="mx-auto mb-2 h-6 w-6 text-[var(--text-muted)]" />
                        <p className="text-xs font-semibold text-[var(--text-primary)]">
                          No workouts or daily activities logged yet
                        </p>
                        <div className="mt-3 flex justify-center gap-2">
                          <button
                            type="button"
                            onClick={() =>
                              setWorkoutModalState({
                                open: true,
                                date: selectedDate,
                                workout: null,
                              })
                            }
                            className="rounded-xl bg-[#FF5A1F] px-3 py-1.5 text-xs font-bold text-white"
                          >
                            + Log Workout
                          </button>
                          <button
                            type="button"
                            onClick={() =>
                              setActivityModalState({
                                open: true,
                                date: selectedDate,
                                activity: null,
                              })
                            }
                            className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-3 py-1.5 text-xs font-bold text-[var(--text-primary)]"
                          >
                            + Add Activity
                          </button>
                        </div>
                      </div>
                    ) : (
                      <div className="max-h-56 space-y-2 overflow-y-auto pr-1">
                        {selectedDayWorkouts.map((wk) => (
                          <div
                            key={wk.id}
                            className="flex items-center justify-between rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)]/60 px-3.5 py-2.5"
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
                                {wk.durationMin} min • {wk.calories} kcal • {wk.exercises.length}{' '}
                                exercises
                              </span>
                            </div>
                            <div className="flex items-center gap-1">
                              <button
                                type="button"
                                onClick={() =>
                                  setWorkoutModalState({ open: true, date: wk.date, workout: wk })
                                }
                                className="rounded-lg p-1.5 text-[var(--text-secondary)] hover:text-[#FF5A1F]"
                              >
                                <Pencil className="h-3.5 w-3.5" />
                              </button>
                              <button
                                type="button"
                                onClick={() => handleDeleteWorkout(wk.id)}
                                className="rounded-lg p-1.5 text-[var(--text-secondary)] hover:text-red-400"
                              >
                                <Trash2 className="h-3.5 w-3.5" />
                              </button>
                            </div>
                          </div>
                        ))}

                        {selectedDayActivities.map((act) => (
                          <div
                            key={act.id}
                            className="flex items-center justify-between rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)]/40 px-3.5 py-2.5"
                          >
                            <div className="flex items-center gap-2.5">
                              <button
                                type="button"
                                onClick={() => handleToggleActivity(act.id)}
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
                                <span className="font-mono-num text-[11px] text-[var(--text-muted)]">
                                  {act.category} • {act.durationMin} min
                                </span>
                              </div>
                            </div>
                            <div className="flex items-center gap-1">
                              <button
                                type="button"
                                onClick={() =>
                                  setActivityModalState({
                                    open: true,
                                    date: act.date,
                                    activity: act,
                                  })
                                }
                                className="rounded-lg p-1.5 text-[var(--text-secondary)] hover:text-[#FF5A1F]"
                              >
                                <Pencil className="h-3.5 w-3.5" />
                              </button>
                              <button
                                type="button"
                                onClick={() => handleDeleteActivity(act.id)}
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

                  {/* Personal Records Strip */}
                  <div className="mt-4 border-t border-[var(--border-subtle)] pt-3">
                    <div className="mb-2 flex items-center justify-between">
                      <span className="inline-flex items-center gap-1.5 text-xs font-bold text-[var(--text-primary)]">
                        <Trophy className="h-3.5 w-3.5 text-[#FFB020]" /> Personal Records
                      </span>
                      <button
                        type="button"
                        onClick={() => setActiveTab('goals')}
                        className="text-[11px] font-semibold text-[#FF5A1F] hover:underline"
                      >
                        All PRs & Badges →
                      </button>
                    </div>
                    <div className="grid grid-cols-3 gap-2">
                      {personalRecords.slice(0, 3).map((pr) => (
                        <div
                          key={pr.id}
                          className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)]/50 p-2.5"
                        >
                          <span className="block truncate text-[10px] text-[var(--text-muted)]">
                            {pr.title}
                          </span>
                          <span className="font-mono-num mt-0.5 block text-xs font-bold text-[var(--text-primary)]">
                            {pr.valueFormatted}
                          </span>
                        </div>
                      ))}
                    </div>
                  </div>
                </div>
              </div>

              {/* DASHBOARD ANDROID APK DOWNLOAD BANNER */}
              <div className="flex flex-col items-start justify-between gap-4 rounded-2xl border border-[#FF5A1F]/35 bg-gradient-to-r from-[#FF5A1F]/15 via-[var(--bg-surface)] to-[var(--bg-surface)] p-5 sm:flex-row sm:items-center">
                <div className="flex items-center gap-4">
                  <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-[#FF5A1F] text-white shadow-lg shadow-[#FF5A1F]/25">
                    <Smartphone className="h-6 w-6" />
                  </div>
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <h3 className="font-display text-base font-bold text-[var(--text-primary)]">
                        Install MY FITNESS TRACKER on Android
                      </h3>
                      <span className="font-mono-num rounded-md bg-[#FF5A1F]/20 px-2 py-0.5 text-[11px] font-bold text-[#FF5A1F]">
                        v{RELEASE_ARTIFACTS.apkVersionName} • {RELEASE_ARTIFACTS.apkSizeFormatted}
                      </span>
                    </div>
                    <p className="mt-0.5 text-xs text-[var(--text-secondary)]">
                      Real Capacitor signed release APK • Works 100% offline • Includes JSON backup
                      & source code ZIP
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setActiveTab('apk')}
                  className="inline-flex shrink-0 items-center gap-2 rounded-xl bg-[#FF5A1F] px-5 py-3 text-xs font-extrabold text-white shadow-lg shadow-[#FF5A1F]/25 hover:bg-[#FF7A45]"
                >
                  <Download className="h-4 w-4" /> Open APK Download Hub
                </button>
              </div>
            </div>
          ) : activeTab === 'log' ? (
            /* ================= FULL DAILY FITNESS TRACKING CRUD WORKSPACE ================= */
            <div className="space-y-6">
              <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5">
                <div>
                  <span className="text-[11px] font-bold tracking-wider text-[#FF5A1F] uppercase">
                    Daily Fitness Tracking Workspace
                  </span>
                  <h2 className="font-display text-xl font-bold text-[var(--text-primary)]">
                    {formatDisplayDate(selectedDate)}
                  </h2>
                  <p className="text-xs text-[var(--text-secondary)]">
                    Add, edit, and delete workouts, exercises, duration, steps, walking distance,
                    water, sleep, activities, and goals.
                  </p>
                </div>
                <div className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    onClick={() =>
                      setWorkoutModalState({ open: true, date: selectedDate, workout: null })
                    }
                    className="inline-flex items-center gap-1.5 rounded-xl bg-[#FF5A1F] px-4 py-2.5 text-xs font-bold text-white hover:bg-[#FF7A45]"
                  >
                    <Plus className="h-4 w-4" /> Add Workout
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      setActivityModalState({ open: true, date: selectedDate, activity: null })
                    }
                    className="inline-flex items-center gap-1.5 rounded-xl border border-[var(--border-strong)] bg-[var(--bg-elevated)] px-4 py-2.5 text-xs font-bold text-[var(--text-primary)] hover:border-[#FF5A1F]"
                  >
                    <Plus className="h-4 w-4" /> Add Daily Activity
                  </button>
                  <button
                    type="button"
                    onClick={() => setGoalModalState({ open: true, goal: null })}
                    className="inline-flex items-center gap-1.5 rounded-xl border border-[var(--border-strong)] bg-[var(--bg-elevated)] px-4 py-2.5 text-xs font-bold text-[var(--text-primary)] hover:border-[#FF5A1F]"
                  >
                    <Target className="h-4 w-4 text-[#FF5A1F]" /> New Goal
                  </button>
                </div>
              </div>

              <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
                {/* Section A: Workouts & Exercises */}
                <div className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5">
                  <div className="mb-4 flex items-center justify-between">
                    <div className="flex items-center gap-2.5">
                      <Dumbbell className="h-5 w-5 text-[#FF5A1F]" />
                      <div>
                        <h3 className="font-display text-sm font-bold text-[var(--text-primary)]">
                          Workouts & Exercises ({selectedDayWorkouts.length})
                        </h3>
                        <p className="text-xs text-[var(--text-muted)]">
                          Total workout duration: {selectedDaySummary.workoutDurationMin} min
                        </p>
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() =>
                        setWorkoutModalState({ open: true, date: selectedDate, workout: null })
                      }
                      className="rounded-xl bg-[#FF5A1F]/15 px-3 py-1.5 text-xs font-bold text-[#FF5A1F] hover:bg-[#FF5A1F] hover:text-white"
                    >
                      + Add Workout
                    </button>
                  </div>

                  {selectedDayWorkouts.length === 0 ? (
                    <p className="rounded-xl border border-dashed border-[var(--border-subtle)] p-6 text-center text-xs text-[var(--text-muted)]">
                      No workouts logged for this date. Click “+ Add Workout” to log exercises,
                      sets, reps, and duration.
                    </p>
                  ) : (
                    <div className="space-y-3">
                      {selectedDayWorkouts.map((wk) => (
                        <div
                          key={wk.id}
                          className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)]/55 p-3.5"
                        >
                          <div className="flex items-start justify-between gap-2">
                            <div>
                              <span className="rounded bg-[#FF5A1F]/15 px-2 py-0.5 text-[10px] font-bold text-[#FF5A1F]">
                                {wk.category} • {wk.intensity}
                              </span>
                              <h4 className="mt-1 text-sm font-bold text-[var(--text-primary)]">
                                {wk.title}
                              </h4>
                              <p className="font-mono-num text-xs text-[var(--text-secondary)]">
                                {wk.durationMin} min • {wk.calories} kcal
                              </p>
                            </div>
                            <div className="flex gap-1">
                              <button
                                type="button"
                                onClick={() =>
                                  setWorkoutModalState({ open: true, date: wk.date, workout: wk })
                                }
                                className="rounded-lg p-1.5 text-[var(--text-secondary)] hover:text-[#FF5A1F]"
                              >
                                <Pencil className="h-4 w-4" />
                              </button>
                              <button
                                type="button"
                                onClick={() => handleDeleteWorkout(wk.id)}
                                className="rounded-lg p-1.5 text-[var(--text-secondary)] hover:text-red-400"
                              >
                                <Trash2 className="h-4 w-4" />
                              </button>
                            </div>
                          </div>
                          {wk.exercises.length > 0 && (
                            <div className="mt-2.5 flex flex-wrap gap-1.5 border-t border-[var(--border-subtle)] pt-2.5">
                              {wk.exercises.map((ex) => (
                                <span
                                  key={ex.id}
                                  className="font-mono-num rounded-lg bg-[var(--bg-surface)] px-2.5 py-1 text-[11px] text-[var(--text-secondary)]"
                                >
                                  {ex.name}: {ex.sets}×{ex.reps}
                                  {ex.weightKg > 0 ? ` @${ex.weightKg}kg` : ''}
                                </span>
                              ))}
                            </div>
                          )}
                        </div>
                      ))}
                    </div>
                  )}
                </div>

                {/* Section B: Steps, Walking Distance & Standalone Exercise Duration */}
                <div className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5">
                  <div className="mb-4 flex items-center justify-between">
                    <div className="flex items-center gap-2.5">
                      <Footprints className="h-5 w-5 text-[#FFB020]" />
                      <div>
                        <h3 className="font-display text-sm font-bold text-[var(--text-primary)]">
                          Steps, Walking Distance & Active Min
                        </h3>
                        <p className="font-mono-num text-xs text-[var(--text-muted)]">
                          {selectedDaySummary.steps.toLocaleString()} steps •{' '}
                          {selectedDaySummary.distanceKm.toFixed(2)} km • Extra{' '}
                          {selectedDaySummary.extraExerciseMin} min
                        </p>
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => setStepsModalDate(selectedDate)}
                      className="rounded-xl bg-[#FFB020]/15 px-3 py-1.5 text-xs font-bold text-[#FFB020] hover:bg-[#FFB020] hover:text-black"
                    >
                      + Add / Edit
                    </button>
                  </div>

                  <div className="mb-3 flex flex-wrap gap-2">
                    {[500, 1000, 2500, 5000].map((val) => (
                      <button
                        key={val}
                        type="button"
                        onClick={() => handleQuickAddSteps(val)}
                        className="font-mono-num rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-3 py-1.5 text-xs font-bold text-[var(--text-primary)] hover:border-[#FF5A1F] hover:text-[#FF5A1F]"
                      >
                        +{val.toLocaleString()} steps
                      </button>
                    ))}
                  </div>

                  {(selectedDayMetric?.stepEntries || []).length === 0 ? (
                    <p className="rounded-xl border border-dashed border-[var(--border-subtle)] p-5 text-center text-xs text-[var(--text-muted)]">
                      No step entries yet for this date. Use quick buttons above or “+ Add / Edit”.
                    </p>
                  ) : (
                    <div className="space-y-2">
                      {selectedDayMetric!.stepEntries.map((entry) => (
                        <div
                          key={entry.id}
                          className="flex items-center justify-between rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)]/50 px-3.5 py-2"
                        >
                          <div>
                            <span className="font-mono-num text-xs font-bold text-[var(--text-primary)]">
                              {entry.steps.toLocaleString()} steps ({entry.distanceKm.toFixed(2)} km)
                            </span>
                            <span className="ml-2 text-[11px] text-[var(--text-muted)]">
                              {entry.label} • {entry.time}
                            </span>
                          </div>
                          <div className="flex gap-1">
                            <button
                              type="button"
                              onClick={() => setStepsModalDate(selectedDate)}
                              className="rounded-lg p-1 text-[var(--text-secondary)] hover:text-[#FF5A1F]"
                            >
                              <Pencil className="h-3.5 w-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() => handleDeleteStep(selectedDate, entry.id)}
                              className="rounded-lg p-1 text-[var(--text-secondary)] hover:text-red-400"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </button>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>

                {/* Section C: Water Intake & Sleep Hours */}
                <div className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5">
                  <div className="mb-4 flex items-center justify-between">
                    <div className="flex items-center gap-2.5">
                      <Droplets className="h-5 w-5 text-[#38BDF8]" />
                      <div>
                        <h3 className="font-display text-sm font-bold text-[var(--text-primary)]">
                          Water Intake & Sleep Recovery
                        </h3>
                        <p className="font-mono-num text-xs text-[var(--text-muted)]">
                          {selectedDaySummary.waterMl} ml water •{' '}
                          {selectedDaySummary.sleepHrs.toFixed(1)} hrs sleep
                        </p>
                      </div>
                    </div>
                    <div className="flex gap-1.5">
                      <button
                        type="button"
                        onClick={() => setWaterModalDate(selectedDate)}
                        className="rounded-xl bg-[#38BDF8]/15 px-3 py-1.5 text-xs font-bold text-[#38BDF8]"
                      >
                        Water Log
                      </button>
                      <button
                        type="button"
                        onClick={() => setSleepModalDate(selectedDate)}
                        className="rounded-xl bg-[#A78BFA]/15 px-3 py-1.5 text-xs font-bold text-[#A78BFA]"
                      >
                        Sleep Log
                      </button>
                    </div>
                  </div>

                  <div className="mb-3 flex flex-wrap gap-2">
                    {[250, 350, 500, 750].map((ml) => (
                      <button
                        key={ml}
                        type="button"
                        onClick={() => handleQuickAddWater(ml)}
                        className="font-mono-num rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-3 py-1.5 text-xs font-bold text-[var(--text-primary)] hover:border-[#38BDF8] hover:text-[#38BDF8]"
                      >
                        +{ml} ml
                      </button>
                    ))}
                  </div>

                  {/* Sleep Summary Box */}
                  <div className="mb-3 flex items-center justify-between rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)]/55 px-3.5 py-2.5">
                    <div className="flex items-center gap-2.5">
                      <Moon className="h-4 w-4 text-[#A78BFA]" />
                      <div>
                        <span className="text-xs font-bold text-[var(--text-primary)]">
                          {selectedDayMetric?.sleep
                            ? `${selectedDayMetric.sleep.hours} hrs (${selectedDayMetric.sleep.bedtime} → ${selectedDayMetric.sleep.wakeTime})`
                            : 'Sleep not recorded for this date'}
                        </span>
                        {selectedDayMetric?.sleep?.notes && (
                          <p className="text-[11px] text-[var(--text-muted)]">
                            {selectedDayMetric.sleep.notes}
                          </p>
                        )}
                      </div>
                    </div>
                    <div className="flex gap-1">
                      <button
                        type="button"
                        onClick={() => setSleepModalDate(selectedDate)}
                        className="rounded-lg p-1.5 text-[var(--text-secondary)] hover:text-[#FF5A1F]"
                      >
                        <Pencil className="h-3.5 w-3.5" />
                      </button>
                      {selectedDayMetric?.sleep && (
                        <button
                          type="button"
                          onClick={() => handleSaveSleep(selectedDate, null)}
                          className="rounded-lg p-1.5 text-[var(--text-secondary)] hover:text-red-400"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      )}
                    </div>
                  </div>

                  {/* Water Entries */}
                  <div className="space-y-1.5">
                    {(selectedDayMetric?.waterEntries || []).map((w) => (
                      <div
                        key={w.id}
                        className="flex items-center justify-between rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)]/35 px-3.5 py-2"
                      >
                        <span className="font-mono-num text-xs text-[var(--text-primary)]">
                          <strong>{w.amountMl} ml</strong> • {w.label} ({w.time})
                        </span>
                        <button
                          type="button"
                          onClick={() => handleDeleteWater(selectedDate, w.id)}
                          className="rounded-lg p-1 text-[var(--text-secondary)] hover:text-red-400"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    ))}
                  </div>
                </div>

                {/* Section D: Daily Activities & Active Personal Goals */}
                <div className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5">
                  <div className="mb-4 flex items-center justify-between">
                    <div className="flex items-center gap-2.5">
                      <Activity className="h-5 w-5 text-[#22C55E]" />
                      <div>
                        <h3 className="font-display text-sm font-bold text-[var(--text-primary)]">
                          Daily Activities ({selectedDayActivities.length}) & Goals (
                          {fitnessState.goals.length})
                        </h3>
                        <p className="text-xs text-[var(--text-muted)]">
                          Check off daily movement habits & monitor personal fitness goals
                        </p>
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() =>
                        setActivityModalState({ open: true, date: selectedDate, activity: null })
                      }
                      className="rounded-xl bg-[#22C55E]/15 px-3 py-1.5 text-xs font-bold text-[#22C55E]"
                    >
                      + Activity
                    </button>
                  </div>

                  {selectedDayActivities.length === 0 ? (
                    <p className="mb-4 rounded-xl border border-dashed border-[var(--border-subtle)] p-4 text-center text-xs text-[var(--text-muted)]">
                      No daily activities logged for this date yet.
                    </p>
                  ) : (
                    <div className="mb-4 space-y-2">
                      {selectedDayActivities.map((act) => (
                        <div
                          key={act.id}
                          className="flex items-center justify-between rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)]/50 px-3.5 py-2.5"
                        >
                          <div className="flex items-center gap-2.5">
                            <button
                              type="button"
                              onClick={() => handleToggleActivity(act.id)}
                            >
                              {act.completed ? (
                                <CheckCircle2 className="h-4 w-4 text-[#22C55E]" />
                              ) : (
                                <Circle className="h-4 w-4 text-[var(--text-muted)]" />
                              )}
                            </button>
                            <div>
                              <span className="text-xs font-bold text-[var(--text-primary)]">
                                {act.title}
                              </span>
                              <span className="font-mono-num block text-[11px] text-[var(--text-muted)]">
                                {act.category} • {act.durationMin} min • {act.calories} kcal
                              </span>
                            </div>
                          </div>
                          <div className="flex gap-1">
                            <button
                              type="button"
                              onClick={() =>
                                setActivityModalState({
                                  open: true,
                                  date: act.date,
                                  activity: act,
                                })
                              }
                              className="rounded-lg p-1 text-[var(--text-secondary)] hover:text-[#FF5A1F]"
                            >
                              <Pencil className="h-3.5 w-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() => handleDeleteActivity(act.id)}
                              className="rounded-lg p-1 text-[var(--text-secondary)] hover:text-red-400"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </button>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}

                  {/* Active Personal Goals Preview */}
                  <div className="border-t border-[var(--border-subtle)] pt-3">
                    <div className="mb-2 flex items-center justify-between">
                      <span className="text-xs font-bold text-[var(--text-secondary)]">
                        Personal Fitness Goals
                      </span>
                      <button
                        type="button"
                        onClick={() => setGoalModalState({ open: true, goal: null })}
                        className="text-xs font-bold text-[#FF5A1F] hover:underline"
                      >
                        + Add Goal
                      </button>
                    </div>
                    {fitnessState.goals.slice(0, 3).map((g) => {
                      const val = computeGoalCurrentValue(g, summaryMap);
                      const pct = Math.min(100, Math.round((val / g.targetValue) * 100));
                      return (
                        <div
                          key={g.id}
                          className="mb-2 flex items-center justify-between rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)]/35 px-3 py-2 text-xs"
                        >
                          <div className="min-w-0 flex-1 pr-3">
                            <div className="truncate font-bold text-[var(--text-primary)]">
                              {g.title}
                            </div>
                            <div className="font-mono-num text-[11px] text-[var(--text-muted)]">
                              {val.toLocaleString()} / {g.targetValue.toLocaleString()} {g.unit} (
                              {pct}%)
                            </div>
                          </div>
                          <div className="flex items-center gap-1">
                            <button
                              type="button"
                              onClick={() => setGoalModalState({ open: true, goal: g })}
                              className="rounded-lg p-1 text-[var(--text-secondary)] hover:text-[#FF5A1F]"
                            >
                              <Pencil className="h-3.5 w-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() => handleDeleteGoal(g.id)}
                              className="rounded-lg p-1 text-[var(--text-secondary)] hover:text-red-400"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </button>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              </div>
            </div>
          ) : activeTab === 'calendar' ? (
            <CalendarAndHistory
              todayDate={todayDate}
              selectedDate={selectedDate}
              onSelectDate={setSelectedDate}
              workouts={fitnessState.workouts}
              activities={fitnessState.activities}
              dailyMetrics={fitnessState.dailyMetrics}
              summaryMap={summaryMap}
              onOpenNewWorkout={(date) =>
                setWorkoutModalState({ open: true, date, workout: null })
              }
              onEditWorkout={(wk) =>
                setWorkoutModalState({ open: true, date: wk.date, workout: wk })
              }
              onDuplicateWorkoutToToday={handleDuplicateWorkoutToToday}
              onDeleteWorkout={handleDeleteWorkout}
              onOpenNewActivity={(date) =>
                setActivityModalState({ open: true, date, activity: null })
              }
              onEditActivity={(act) =>
                setActivityModalState({ open: true, date: act.date, activity: act })
              }
              onToggleActivity={handleToggleActivity}
              onDeleteActivity={handleDeleteActivity}
              onOpenStepsModal={(date) => setStepsModalDate(date)}
              onOpenWaterModal={(date) => setWaterModalDate(date)}
              onOpenSleepModal={(date) => setSleepModalDate(date)}
            />
          ) : activeTab === 'goals' ? (
            <GoalsAndRecordsView
              settings={fitnessState.settings}
              goals={fitnessState.goals}
              summaryMap={summaryMap}
              personalRecords={personalRecords}
              achievements={achievements}
              onOpenNewGoal={() => setGoalModalState({ open: true, goal: null })}
              onEditGoal={(goal) => setGoalModalState({ open: true, goal })}
              onToggleGoal={handleToggleGoal}
              onDeleteGoal={handleDeleteGoal}
              onOpenDailyTargetsModal={() => setTargetsModalOpen(true)}
            />
          ) : activeTab === 'reports' ? (
            <ProgressReportsView
              todayDate={todayDate}
              workouts={fitnessState.workouts}
              summaryMap={summaryMap}
              settings={fitnessState.settings}
              onSelectDate={(d) => {
                setSelectedDate(d);
                setActiveTab('calendar');
              }}
            />
          ) : (
            <DataAndApkHub
              fitnessState={fitnessState}
              isOnline={isOnline}
              onRestoreBackup={handleRestoreBackup}
              onClearAllData={handleClearAll}
              onNotify={showToast}
            />
          )}
        </main>
      </div>

      {/* Mobile Native-Style Bottom Navigation Bar */}
      <nav className="no-print pb-safe fixed inset-x-0 bottom-0 z-30 border-t border-[var(--border-subtle)] bg-[var(--bg-surface)]/95 px-2 pt-2 backdrop-blur-md lg:hidden">
        <div className="grid grid-cols-6 gap-1">
          {navItems.map((item) => {
            const isActive = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setActiveTab(item.id)}
                className={`flex flex-col items-center justify-center rounded-xl py-1.5 text-[10px] font-bold transition ${
                  isActive
                    ? 'bg-[#FF5A1F]/15 text-[#FF5A1F]'
                    : 'text-[var(--text-muted)] hover:text-[var(--text-primary)]'
                }`}
              >
                {item.icon}
                <span className="mt-1 truncate">{item.shortLabel}</span>
              </button>
            );
          })}
        </div>
      </nav>

      {/* Active Modals */}
      {workoutModalState.open && (
        <WorkoutModal
          defaultDate={workoutModalState.date}
          initialWorkout={workoutModalState.workout}
          onSave={handleSaveWorkout}
          onDelete={handleDeleteWorkout}
          onClose={() => setWorkoutModalState({ open: false, date: selectedDate, workout: null })}
        />
      )}

      {stepsModalDate && (
        <StepsModal
          date={stepsModalDate}
          strideLengthMeters={fitnessState.settings.strideLengthMeters}
          dayMetric={fitnessState.dailyMetrics.find((m) => m.date === stepsModalDate)}
          onSaveEntry={handleSaveStepEntry}
          onDeleteEntry={handleDeleteStep}
          onUpdateExtraExerciseMin={handleUpdateExtraExercise}
          onClose={() => setStepsModalDate(null)}
        />
      )}

      {waterModalDate && (
        <WaterModal
          date={waterModalDate}
          targetMl={targets.waterMl}
          dayMetric={fitnessState.dailyMetrics.find((m) => m.date === waterModalDate)}
          onSaveEntry={handleSaveWaterEntry}
          onDeleteEntry={handleDeleteWater}
          onClose={() => setWaterModalDate(null)}
        />
      )}

      {sleepModalDate && (
        <SleepModal
          date={sleepModalDate}
          existingSleep={fitnessState.dailyMetrics.find((m) => m.date === sleepModalDate)?.sleep}
          onSaveSleep={handleSaveSleep}
          onClose={() => setSleepModalDate(null)}
        />
      )}

      {activityModalState.open && (
        <ActivityModal
          defaultDate={activityModalState.date}
          initialActivity={activityModalState.activity}
          onSave={handleSaveActivity}
          onDelete={handleDeleteActivity}
          onClose={() =>
            setActivityModalState({ open: false, date: selectedDate, activity: null })
          }
        />
      )}

      {goalModalState.open && (
        <GoalModal
          todayDate={todayDate}
          initialGoal={goalModalState.goal}
          onSave={handleSaveGoal}
          onDelete={handleDeleteGoal}
          onClose={() => setGoalModalState({ open: false, goal: null })}
        />
      )}

      {targetsModalOpen && (
        <DailyTargetsModal
          settings={fitnessState.settings}
          onSaveSettings={handleSaveSettings}
          onClose={() => setTargetsModalOpen(false)}
        />
      )}

      {/* Toast Notification Pill */}
      {toastMsg && (
        <div className="no-print animate-fade-up fixed right-4 bottom-20 z-50 flex items-center gap-2 rounded-2xl border border-[#FF5A1F]/40 bg-[#131316] px-4 py-3 text-xs font-bold text-white shadow-2xl lg:bottom-6">
          <CheckCircle2 className="h-4 w-4 text-[#FF5A1F]" />
          <span>{toastMsg}</span>
        </div>
      )}
    </div>
  );
}
