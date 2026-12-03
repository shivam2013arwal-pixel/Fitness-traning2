export type WorkoutCategory =
  | 'Strength'
  | 'Running'
  | 'Cycling'
  | 'HIIT'
  | 'Walking'
  | 'Mobility'
  | 'Sports'
  | 'Core';

export type IntensityLevel = 'Low' | 'Moderate' | 'High' | 'Peak';

export interface ExerciseItem {
  id: string;
  name: string;
  sets: number;
  reps: number;
  weightKg: number;
  durationMin: number;
}

export interface WorkoutRecord {
  id: string;
  date: string; // YYYY-MM-DD
  title: string;
  category: WorkoutCategory;
  durationMin: number;
  calories: number;
  intensity: IntensityLevel;
  exercises: ExerciseItem[];
  notes: string;
  createdAt: string;
  updatedAt: string;
}

export interface StepEntry {
  id: string;
  time: string; // HH:mm
  steps: number;
  distanceKm: number;
  label: string;
}

export interface WaterEntry {
  id: string;
  time: string; // HH:mm
  amountMl: number;
  label: string;
}

export interface SleepEntry {
  bedtime: string; // HH:mm
  wakeTime: string; // HH:mm
  hours: number;
  quality: 1 | 2 | 3 | 4 | 5;
  notes: string;
}

export interface DailyMetricRecord {
  date: string; // YYYY-MM-DD primary key
  stepEntries: StepEntry[];
  waterEntries: WaterEntry[];
  sleep: SleepEntry | null;
  extraExerciseMin: number; // Standalone exercise duration outside formal workouts
  notes: string;
  updatedAt: string;
}

export type ActivityCategory =
  | 'Movement'
  | 'Commute'
  | 'Recovery'
  | 'Outdoor'
  | 'Lifestyle'
  | 'Mindfulness';

export interface DailyActivityRecord {
  id: string;
  date: string; // YYYY-MM-DD
  title: string;
  category: ActivityCategory;
  durationMin: number;
  calories: number;
  time: string; // HH:mm
  completed: boolean;
  notes: string;
  createdAt: string;
  updatedAt: string;
}

export type GoalMetricType =
  | 'steps'
  | 'distanceKm'
  | 'exerciseMin'
  | 'waterMl'
  | 'sleepHrs'
  | 'workoutsCount'
  | 'custom';

export interface PersonalGoal {
  id: string;
  title: string;
  metricType: GoalMetricType;
  targetValue: number;
  currentManualValue: number;
  unit: string;
  startDate: string; // YYYY-MM-DD
  deadline: string; // YYYY-MM-DD
  autoSync: boolean;
  completed: boolean;
  priority: 'Standard' | 'High' | 'Focus';
  notes: string;
  createdAt: string;
  updatedAt: string;
}

export interface DailyTargets {
  steps: number;
  distanceKm: number;
  exerciseMin: number;
  waterMl: number;
  sleepHrs: number;
  dailyActivitiesCount: number;
  weeklyWorkouts: number;
}

export interface AppSettings {
  id: 'user-settings';
  theme: 'dark' | 'light';
  athleteName: string;
  strideLengthMeters: number;
  dailyTargets: DailyTargets;
  updatedAt: string;
}

export interface DaySummary {
  date: string;
  steps: number;
  distanceKm: number;
  workoutDurationMin: number;
  activityDurationMin: number;
  extraExerciseMin: number;
  totalExerciseMin: number;
  workoutsCount: number;
  activitiesCount: number;
  completedActivitiesCount: number;
  caloriesBurned: number;
  waterMl: number;
  sleepHrs: number;
  sleepQuality: number | null;
  score: number; // 0-100 overall daily completion score
  hasAnyRecord: boolean;
}

export interface PersonalRecordItem {
  id: string;
  title: string;
  valueFormatted: string;
  rawValue: number;
  date: string | null;
  subtitle: string;
  category: 'steps' | 'distance' | 'workout' | 'strength' | 'streak' | 'hydration';
}

export interface AchievementItem {
  id: string;
  title: string;
  description: string;
  unlocked: boolean;
  progress: number; // 0 - 100
  progressText: string;
  tier: 'Bronze' | 'Silver' | 'Gold' | 'Blaze';
}

export interface FitnessBackupPayload {
  app: 'MY FITNESS TRACKER';
  schemaVersion: 1;
  exportedAt: string;
  recordCounts: {
    workouts: number;
    dailyMetrics: number;
    activities: number;
    goals: number;
  };
  data: {
    workouts: WorkoutRecord[];
    dailyMetrics: DailyMetricRecord[];
    activities: DailyActivityRecord[];
    goals: PersonalGoal[];
    settings: AppSettings;
  };
}

export type ActiveTab =
  | 'dashboard'
  | 'log'
  | 'calendar'
  | 'goals'
  | 'reports'
  | 'apk';
