export interface HabitLog {
  id: string;
  habitId: string;
  date: string;
  value: number;
}

export type GoalScheduleType = "today" | "daily" | "schedule";
export type HabitFrequencyMode = "every_day" | "pick_days" | "weekly";

export interface Habit {
  id: string;
  name: string;
  category: string;
  color: string;
  target: number;
  unit: string;
  streak: number;
  order: number;
  createdAt: string;
  updatedAt: string;
  logs: HabitLog[];
  timerMinutes?: number;
  startDate?: string; // ISO date YYYY-MM-DD
  scheduleType?: GoalScheduleType;
  scheduledDate?: string; // ISO date YYYY-MM-DD for "schedule" or "today"
  icon?: string;
  frequencyMode?: HabitFrequencyMode;
  frequencyDays?: number[]; // 1=Mon..7=Sun
  weeklyTarget?: number;
  note?: string;
  reminderTime?: string | null;
}

export interface HabitFormData {
  name: string;
  category: string;
  color: string;
  target: number;
  unit: string;
  streak?: number;
  timerMinutes?: number;
  startDate?: string;
  scheduleType?: GoalScheduleType;
  scheduledDate?: string;
  icon?: string;
  frequencyMode?: HabitFrequencyMode;
  frequencyDays?: number[];
  weeklyTarget?: number;
  note?: string;
  reminderTime?: string | null;
}

export interface DayInfo {
  index: number;
  iso: string;
  shortDay: string;
  fullDay: string;
  dateNum: number;
  month: string;
  isToday: boolean;
}
