import type {
  AchievementItem,
  DailyActivityRecord,
  DailyMetricRecord,
  DailyTargets,
  DaySummary,
  PersonalGoal,
  PersonalRecordItem,
  WorkoutCategory,
  WorkoutRecord,
} from '../types/fitness';
import { formatLocalDate } from '../db/fitnessDb';

export function parseLocalYMD(ymd: string): Date {
  const [y, m, d] = ymd.split('-').map(Number);
  return new Date(y, (m || 1) - 1, d || 1);
}

export function shiftDateYMD(ymd: string, deltaDays: number): string {
  const dt = parseLocalYMD(ymd);
  dt.setDate(dt.getDate() + deltaDays);
  return formatLocalDate(dt);
}

export function formatDisplayDate(ymd: string, short = false): string {
  const dt = parseLocalYMD(ymd);
  return dt.toLocaleDateString('en-US', {
    weekday: short ? undefined : 'short',
    month: 'short',
    day: 'numeric',
    year: short ? undefined : 'numeric',
  });
}

export function formatShortAxisDate(ymd: string): string {
  const dt = parseLocalYMD(ymd);
  return dt.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
}

export function getDateRangeArray(startYMD: string, endYMD: string): string[] {
  const result: string[] = [];
  const start = parseLocalYMD(startYMD);
  const end = parseLocalYMD(endYMD);
  if (start > end) return [startYMD];
  const cursor = new Date(start);
  let guard = 0;
  while (cursor <= end && guard < 730) {
    result.push(formatLocalDate(cursor));
    cursor.setDate(cursor.getDate() + 1);
    guard++;
  }
  return result;
}

export function buildDaySummaryMap(
  dates: string[],
  workouts: WorkoutRecord[],
  dailyMetrics: DailyMetricRecord[],
  activities: DailyActivityRecord[],
  targets: DailyTargets
): Map<string, DaySummary> {
  const workoutsByDate = new Map<string, WorkoutRecord[]>();
  for (const w of workouts) {
    const arr = workoutsByDate.get(w.date) || [];
    arr.push(w);
    workoutsByDate.set(w.date, arr);
  }

  const metricsByDate = new Map<string, DailyMetricRecord>();
  for (const m of dailyMetrics) {
    metricsByDate.set(m.date, m);
  }

  const activitiesByDate = new Map<string, DailyActivityRecord[]>();
  for (const a of activities) {
    const arr = activitiesByDate.get(a.date) || [];
    arr.push(a);
    activitiesByDate.set(a.date, arr);
  }

  const summaryMap = new Map<string, DaySummary>();

  const allDates = new Set<string>(dates);
  workouts.forEach((w) => allDates.add(w.date));
  dailyMetrics.forEach((m) => allDates.add(m.date));
  activities.forEach((a) => allDates.add(a.date));

  for (const date of allDates) {
    const dayWorkouts = workoutsByDate.get(date) || [];
    const dayMetric = metricsByDate.get(date);
    const dayActivities = activitiesByDate.get(date) || [];

    const steps = (dayMetric?.stepEntries || []).reduce((acc, s) => acc + (Number(s.steps) || 0), 0);
    const distanceKm = Number(
      (dayMetric?.stepEntries || [])
        .reduce((acc, s) => acc + (Number(s.distanceKm) || 0), 0)
        .toFixed(2)
    );

    const workoutDurationMin = dayWorkouts.reduce(
      (acc, w) => acc + (Number(w.durationMin) || 0),
      0
    );
    const completedActivities = dayActivities.filter((a) => a.completed);
    const activityDurationMin = completedActivities.reduce(
      (acc, a) => acc + (Number(a.durationMin) || 0),
      0
    );
    const extraExerciseMin = Number(dayMetric?.extraExerciseMin || 0);
    const totalExerciseMin = workoutDurationMin + activityDurationMin + extraExerciseMin;

    const workoutCalories = dayWorkouts.reduce((acc, w) => acc + (Number(w.calories) || 0), 0);
    const activityCalories = completedActivities.reduce(
      (acc, a) => acc + (Number(a.calories) || 0),
      0
    );
    const stepCalories = Math.round(steps * 0.04);
    const caloriesBurned = workoutCalories + activityCalories + stepCalories;

    const waterMl = (dayMetric?.waterEntries || []).reduce(
      (acc, w) => acc + (Number(w.amountMl) || 0),
      0
    );
    const sleepHrs = Number(dayMetric?.sleep?.hours || 0);
    const sleepQuality = dayMetric?.sleep?.quality ?? null;

    const stepRatio = targets.steps > 0 ? Math.min(1, steps / targets.steps) : 0;
    const exerciseRatio =
      targets.exerciseMin > 0 ? Math.min(1, totalExerciseMin / targets.exerciseMin) : 0;
    const waterRatio = targets.waterMl > 0 ? Math.min(1, waterMl / targets.waterMl) : 0;
    const sleepRatio = targets.sleepHrs > 0 ? Math.min(1, sleepHrs / targets.sleepHrs) : 0;

    const score = Math.round(
      (stepRatio * 0.3 + exerciseRatio * 0.3 + waterRatio * 0.2 + sleepRatio * 0.2) * 100
    );

    const hasAnyRecord =
      steps > 0 ||
      totalExerciseMin > 0 ||
      waterMl > 0 ||
      sleepHrs > 0 ||
      dayWorkouts.length > 0 ||
      dayActivities.length > 0;

    summaryMap.set(date, {
      date,
      steps,
      distanceKm,
      workoutDurationMin,
      activityDurationMin,
      extraExerciseMin,
      totalExerciseMin,
      workoutsCount: dayWorkouts.length,
      activitiesCount: dayActivities.length,
      completedActivitiesCount: completedActivities.length,
      caloriesBurned,
      waterMl,
      sleepHrs,
      sleepQuality,
      score,
      hasAnyRecord,
    });
  }

  return summaryMap;
}

export function computeStreaks(
  todayYMD: string,
  summaryMap: Map<string, DaySummary>
): { currentStreak: number; bestStreak: number; activeDaysTotal: number } {
  const activeDates = Array.from(summaryMap.values())
    .filter((s) => s.hasAnyRecord)
    .map((s) => s.date)
    .sort();

  const activeSet = new Set(activeDates);

  let currentStreak = 0;
  let cursor = todayYMD;
  if (!activeSet.has(cursor)) {
    const yesterday = shiftDateYMD(todayYMD, -1);
    if (activeSet.has(yesterday)) {
      cursor = yesterday;
    }
  }
  while (activeSet.has(cursor)) {
    currentStreak++;
    cursor = shiftDateYMD(cursor, -1);
  }

  let bestStreak = 0;
  let running = 0;
  let prevDate: string | null = null;
  for (const d of activeDates) {
    if (prevDate && shiftDateYMD(prevDate, 1) === d) {
      running += 1;
    } else {
      running = 1;
    }
    if (running > bestStreak) bestStreak = running;
    prevDate = d;
  }

  return {
    currentStreak,
    bestStreak,
    activeDaysTotal: activeDates.length,
  };
}

export function computeGoalCurrentValue(
  goal: PersonalGoal,
  summaryMap: Map<string, DaySummary>
): number {
  if (!goal.autoSync || goal.metricType === 'custom') {
    return goal.currentManualValue;
  }

  let total = 0;
  for (const summary of summaryMap.values()) {
    if (summary.date >= goal.startDate && summary.date <= goal.deadline) {
      switch (goal.metricType) {
        case 'steps':
          total += summary.steps;
          break;
        case 'distanceKm':
          total += summary.distanceKm;
          break;
        case 'exerciseMin':
          total += summary.totalExerciseMin;
          break;
        case 'waterMl':
          total += summary.waterMl;
          break;
        case 'sleepHrs':
          total += summary.sleepHrs;
          break;
        case 'workoutsCount':
          total += summary.workoutsCount;
          break;
      }
    }
  }
  return Number(total.toFixed(2));
}

export function computePersonalRecords(
  workouts: WorkoutRecord[],
  summaryMap: Map<string, DaySummary>,
  bestStreak: number
): PersonalRecordItem[] {
  let maxSteps = 0;
  let maxStepsDate: string | null = null;

  let maxDistance = 0;
  let maxDistanceDate: string | null = null;

  let maxExerciseDay = 0;
  let maxExerciseDayDate: string | null = null;

  let maxWater = 0;
  let maxWaterDate: string | null = null;

  for (const day of summaryMap.values()) {
    if (day.steps > maxSteps) {
      maxSteps = day.steps;
      maxStepsDate = day.date;
    }
    if (day.distanceKm > maxDistance) {
      maxDistance = day.distanceKm;
      maxDistanceDate = day.date;
    }
    if (day.totalExerciseMin > maxExerciseDay) {
      maxExerciseDay = day.totalExerciseMin;
      maxExerciseDayDate = day.date;
    }
    if (day.waterMl > maxWater) {
      maxWater = day.waterMl;
      maxWaterDate = day.date;
    }
  }

  let longestWorkout = 0;
  let longestWorkoutTitle = 'No workouts logged yet';
  let longestWorkoutDate: string | null = null;

  let bestStrengthLoad = 0;
  let bestStrengthSubtitle = 'Log weighted sets to track PR';
  let bestStrengthDate: string | null = null;

  for (const wk of workouts) {
    if (wk.durationMin > longestWorkout) {
      longestWorkout = wk.durationMin;
      longestWorkoutTitle = wk.title;
      longestWorkoutDate = wk.date;
    }
    for (const ex of wk.exercises || []) {
      if (ex.weightKg > bestStrengthLoad) {
        bestStrengthLoad = ex.weightKg;
        bestStrengthSubtitle = `${ex.name} (${ex.sets}×${ex.reps})`;
        bestStrengthDate = wk.date;
      }
    }
  }

  return [
    {
      id: 'pr-steps',
      title: 'Peak Daily Steps',
      valueFormatted: `${maxSteps.toLocaleString()} steps`,
      rawValue: maxSteps,
      date: maxStepsDate,
      subtitle: maxStepsDate ? `Recorded ${formatDisplayDate(maxStepsDate, true)}` : 'Log steps to set PR',
      category: 'steps',
    },
    {
      id: 'pr-distance',
      title: 'Longest Walking Distance',
      valueFormatted: `${maxDistance.toFixed(2)} km`,
      rawValue: maxDistance,
      date: maxDistanceDate,
      subtitle: maxDistanceDate
        ? `Recorded ${formatDisplayDate(maxDistanceDate, true)}`
        : 'Log walks to set PR',
      category: 'distance',
    },
    {
      id: 'pr-workout',
      title: 'Longest Single Workout',
      valueFormatted: `${longestWorkout} min`,
      rawValue: longestWorkout,
      date: longestWorkoutDate,
      subtitle: longestWorkoutTitle,
      category: 'workout',
    },
    {
      id: 'pr-active-day',
      title: 'Most Active Day',
      valueFormatted: `${maxExerciseDay} min`,
      rawValue: maxExerciseDay,
      date: maxExerciseDayDate,
      subtitle: maxExerciseDayDate
        ? `Total exercise on ${formatDisplayDate(maxExerciseDayDate, true)}`
        : 'Workouts + activities',
      category: 'workout',
    },
    {
      id: 'pr-strength',
      title: 'Heaviest Exercise Weight',
      valueFormatted: `${bestStrengthLoad} kg`,
      rawValue: bestStrengthLoad,
      date: bestStrengthDate,
      subtitle: bestStrengthSubtitle,
      category: 'strength',
    },
    {
      id: 'pr-streak',
      title: 'Longest Active Streak',
      valueFormatted: `${bestStreak} ${bestStreak === 1 ? 'day' : 'days'}`,
      rawValue: bestStreak,
      date: maxWaterDate,
      subtitle:
        maxWater > 0 ? `Peak hydration: ${(maxWater / 1000).toFixed(2)} L` : 'Consecutive tracked days',
      category: 'streak',
    },
  ];
}

export function computeAchievements(
  workouts: WorkoutRecord[],
  goals: PersonalGoal[],
  summaryMap: Map<string, DaySummary>,
  targets: DailyTargets,
  bestStreak: number
): AchievementItem[] {
  const summaries = Array.from(summaryMap.values());
  const maxDaySteps = summaries.reduce((m, s) => Math.max(m, s.steps), 0);
  const totalDistanceKm = summaries.reduce((m, s) => m + s.distanceKm, 0);
  const totalExerciseMin = summaries.reduce((m, s) => m + s.totalExerciseMin, 0);
  const waterGoalDays = summaries.filter((s) => s.waterMl >= targets.waterMl && targets.waterMl > 0).length;
  const sleepGoalDays = summaries.filter((s) => s.sleepHrs >= targets.sleepHrs && targets.sleepHrs > 0).length;
  const completedGoalsCount = goals.filter((g) => {
    const val = computeGoalCurrentValue(g, summaryMap);
    return g.completed || (g.targetValue > 0 && val >= g.targetValue);
  }).length;

  return [
    {
      id: 'ach-first-workout',
      title: 'Ignition Session',
      description: 'Log your first complete workout session.',
      unlocked: workouts.length >= 1,
      progress: Math.min(100, workouts.length * 100),
      progressText: `${Math.min(1, workouts.length)} / 1 workout`,
      tier: 'Bronze',
    },
    {
      id: 'ach-step-target',
      title: '10K Step Stride',
      description: `Reach ${targets.steps.toLocaleString()} steps in a single day.`,
      unlocked: maxDaySteps >= targets.steps,
      progress: targets.steps > 0 ? Math.min(100, Math.round((maxDaySteps / targets.steps) * 100)) : 0,
      progressText: `${maxDaySteps.toLocaleString()} / ${targets.steps.toLocaleString()} steps`,
      tier: 'Silver',
    },
    {
      id: 'ach-hydration',
      title: 'Hydration Discipline',
      description: `Hit your daily water target (${targets.waterMl} ml) on 3 days.`,
      unlocked: waterGoalDays >= 3,
      progress: Math.min(100, Math.round((waterGoalDays / 3) * 100)),
      progressText: `${waterGoalDays} / 3 target days`,
      tier: 'Silver',
    },
    {
      id: 'ach-sleep',
      title: 'Natural Recovery',
      description: `Log ${targets.sleepHrs}+ hours of restorative sleep on 3 days.`,
      unlocked: sleepGoalDays >= 3,
      progress: Math.min(100, Math.round((sleepGoalDays / 3) * 100)),
      progressText: `${sleepGoalDays} / 3 restful nights`,
      tier: 'Silver',
    },
    {
      id: 'ach-streak-7',
      title: '7-Day Momentum',
      description: 'Maintain a 7-day consecutive tracking streak.',
      unlocked: bestStreak >= 7,
      progress: Math.min(100, Math.round((bestStreak / 7) * 100)),
      progressText: `${bestStreak} / 7 consecutive days`,
      tier: 'Gold',
    },
    {
      id: 'ach-exercise-300',
      title: '300-Minute Engine',
      description: 'Accumulate 300 total minutes of exercise & active movement.',
      unlocked: totalExerciseMin >= 300,
      progress: Math.min(100, Math.round((totalExerciseMin / 300) * 100)),
      progressText: `${totalExerciseMin} / 300 min`,
      tier: 'Gold',
    },
    {
      id: 'ach-marathon-dist',
      title: 'Marathon Distance',
      description: 'Cover 42.2 km of cumulative walking distance.',
      unlocked: totalDistanceKm >= 42.2,
      progress: Math.min(100, Math.round((totalDistanceKm / 42.2) * 100)),
      progressText: `${totalDistanceKm.toFixed(1)} / 42.2 km`,
      tier: 'Blaze',
    },
    {
      id: 'ach-goal-crusher',
      title: 'Goal Finisher',
      description: 'Complete at least 1 Personal Fitness Goal.',
      unlocked: completedGoalsCount >= 1,
      progress: Math.min(100, completedGoalsCount * 100),
      progressText: `${completedGoalsCount} / 1 goal completed`,
      tier: 'Blaze',
    },
  ];
}

export function getCategoryBreakdown(
  workouts: WorkoutRecord[],
  startDate: string,
  endDate: string
): { label: WorkoutCategory; minutes: number; sessions: number; color: string }[] {
  const palette: Record<WorkoutCategory, string> = {
    Strength: '#FF5A1F',
    Running: '#FF8A3D',
    Cycling: '#FFB020',
    HIIT: '#F43F5E',
    Walking: '#22C55E',
    Mobility: '#38BDF8',
    Sports: '#A78BFA',
    Core: '#FB923C',
  };

  const map = new Map<WorkoutCategory, { minutes: number; sessions: number }>();
  for (const w of workouts) {
    if (w.date >= startDate && w.date <= endDate) {
      const prev = map.get(w.category) || { minutes: 0, sessions: 0 };
      map.set(w.category, {
        minutes: prev.minutes + (Number(w.durationMin) || 0),
        sessions: prev.sessions + 1,
      });
    }
  }

  return Array.from(map.entries())
    .map(([label, stats]) => ({
      label,
      minutes: stats.minutes,
      sessions: stats.sessions,
      color: palette[label] || '#FF5A1F',
    }))
    .sort((a, b) => b.minutes - a.minutes);
}

export function generateProgressReportCSV(summaries: DaySummary[]): string {
  const headers = [
    'Date',
    'Steps',
    'Walking Distance (km)',
    'Workout Duration (min)',
    'Activity Duration (min)',
    'Total Exercise (min)',
    'Workouts Count',
    'Water Intake (ml)',
    'Sleep Hours',
    'Calories Est (kcal)',
    'Daily Fitness Score (%)',
  ];

  const rows = summaries.map((s) => [
    s.date,
    s.steps,
    s.distanceKm.toFixed(2),
    s.workoutDurationMin,
    s.activityDurationMin,
    s.totalExerciseMin,
    s.workoutsCount,
    s.waterMl,
    s.sleepHrs.toFixed(1),
    s.caloriesBurned,
    s.score,
  ]);

  return [headers.join(','), ...rows.map((r) => r.join(','))].join('\n');
}
