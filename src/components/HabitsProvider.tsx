"use client";

import { createContext, useContext, useState, useCallback, useEffect, useRef, ReactNode } from "react";
import { Habit, DayInfo, HabitFormData, GoalScheduleType } from "@/lib/types";
import { getCurrentWeekDays, getFallbackWeekDays, getWeekDaysForDate, getTodayIso, getTomorrowIso, getTomorrowIsoFrom, formatLocalIso, getClientTodayIso, WeekStartDay } from "@/lib/dates";
import { createDefaultDemoHabits } from "@/lib/demoData";
import {
  playCompletionChime,
  getSavedSoundProfile,
  setSavedSoundProfile,
  getSavedSoundVolume,
  setSavedSoundVolume,
} from "@/lib/sound";
import { createSupabaseClient } from "@/lib/supabase/client";
import {
  DEFAULT_WORKSPACE_ID,
  WORKSPACE_ID_KEY,
  resolveWorkspaceId,
} from "@/lib/supabase/workspace";
import {
  fetchWorkspaceSettings,
  saveWorkspaceSettings,
  WorkspaceSettings,
} from "@/lib/supabase/settings";
import {
  fetchWorkspaceHabits,
  upsertHabitLogRemote,
  createHabitRemote,
  updateHabitRemote,
  deleteHabitRemote,
  syncHabitsBatchRemote,
  seedDemoHabitsRemote,
  clearWorkspaceHabitsRemote,
} from "@/lib/supabase/habits";
import { getSavedPin, setSavedPin } from "./PinLock";
import {
  clearHabitIconsLocal,
  clearHabitRemindersLocal,
  fetchWorkspaceHabitMeta,
  inferHabitIconId,
  mergeHabitMeta,
  readHabitIconsMap,
  readHabitRemindersMap,
  removeHabitIcon,
  removeHabitReminder,
  saveHabitIcon,
  saveHabitReminder,
  saveWorkspaceHabitMeta,
  writeHabitIconsMap,
  writeHabitRemindersMap,
} from "@/lib/habitIcons";

export function isHabitActiveOnDate(
  habit: Habit,
  isoDate: string,
  todayIso: string
): boolean {
  // 1. If habit has any logged progress on this date, always show it!
  if (habit.logs?.some((l) => l.date === isoDate && l.value > 0)) {
    return true;
  }

  const scheduleType: GoalScheduleType = habit.scheduleType || "daily";

  if (scheduleType === "today") {
    // Single day goal: appears on targetDate
    const targetDate = habit.scheduledDate || habit.startDate || todayIso;
    return isoDate === targetDate;
  }

  if (scheduleType === "schedule") {
    // Scheduled goal: appears on specific scheduled date
    const targetDate = habit.scheduledDate || habit.startDate;
    return isoDate === targetDate;
  }

  // Daily: Active from its startDate onward into all future weeks!
  // Does NOT clutter past weeks before it was started.
  // If no startDate is set (e.g. initial demo habits), it is active across all dates.
  if (!habit.startDate) {
    return true;
  }

  return isoDate >= habit.startDate;
}

export function getCompletedLogDates(habit: Habit, todayIso: string): Set<string> {
  const completedDates = new Set<string>();
  (habit.logs || []).forEach((log) => {
    if (log.date <= todayIso && log.value >= habit.target) {
      completedDates.add(log.date);
    }
  });
  return completedDates;
}

export function computeHabitStreak(
  habit: Habit,
  todayIso: string,
  freezeUntil: string | null
): number {
  const completedDates = getCompletedLogDates(habit, todayIso);
  if (
    freezeUntil &&
    todayIso <= freezeUntil &&
    isHabitActiveOnDate(habit, todayIso, todayIso)
  ) {
    completedDates.add(todayIso);
  }
  return Math.max(0, habit.streak || 0) + completedDates.size;
}

interface HabitsContextType {
  habits: Habit[];
  weekDays: DayInfo[];
  todayObj: DayInfo;
  selectedDayIso: string;
  setSelectedDayIso: (iso: string) => void;
  selectedCategory: string;
  setSelectedCategory: (cat: string) => void;
  activeTab: "dashboard" | "analytics" | "manage";
  setActiveTab: (tab: "dashboard" | "analytics" | "manage") => void;
  loading: boolean;
  fetchHabits: () => Promise<void>;
  createHabit: (data: HabitFormData) => Promise<void>;
  updateHabit: (id: string, data: Partial<HabitFormData>) => Promise<void>;
  deleteHabit: (id: string) => Promise<void>;
  moveHabitUp: (habitId: string) => void;
  moveHabitDown: (habitId: string) => void;
  reorderHabits: (fromIndex: number, toIndex: number) => void;
  incrementHabit: (habitId: string) => Promise<void>;
  decrementHabit: (habitId: string) => Promise<void>;
  toggleMatrixCell: (habitId: string, isoDate: string) => Promise<void>;
  adjustHabitStreak: (habitId: string, delta: number) => Promise<void>;
  setManualStreak: (habitId: string, manualDays: number) => Promise<void>;
  getCompletedLogDaysCount: (habit: Habit) => number;
  seedDemo: () => Promise<void>;
  getLogValue: (habit: Habit, isoDate: string) => number;
  getDayCompletionPercent: (isoDate: string) => number;
  getDayCompletedCount: (isoDate: string) => number;
  calculateHabitStreak: (habit: Habit) => number;
  isHabitActiveOnDate: (habit: Habit, isoDate: string) => boolean;
  userName: string;
  setUserName: (name: string) => void;
  clearAllData: () => Promise<void>;
  goToPreviousWeek: () => void;
  goToNextWeek: () => void;
  jumpToToday: () => void;
  isCurrentWeek: boolean;
  weekOffset: number;
  todayIso: string;
  tomorrowIso: string;
  toast: string | null;
  showToast: (msg: string) => void;
  weekStartDay: WeekStartDay;
  setWeekStartDay: (start: WeekStartDay) => void;
  freezeUntil: string | null;
  setStreakFreeze: (days: number) => void;
  isFreezeActive: boolean;
  reminderEnabled: boolean;
  reminderTime: string;
  setReminderSettings: (enabled: boolean, time: string) => Promise<boolean>;
  sendTestNotification: () => void;
  exportBackupData: () => any;
  importBackup: (data: any) => Promise<void>;
  workspaceId: string;
  syncStatus: "synced" | "syncing" | "offline";
  connectWorkspaceKey: (newKey: string) => Promise<void>;
  syncWithSupabase: () => Promise<void>;
}

const HabitsContext = createContext<HabitsContextType | null>(null);

const STORAGE_KEY = "kinetic_habits_v3";
const FRESH_START_KEY = "kinetic_fresh_started";
const PENDING_SYNC_KEY = "kinetic_pending_sync";
const USER_NAME_KEY = "kinetic_user_name";
const WEEK_START_KEY = "kinetic_week_start_day";
const FREEZE_UNTIL_KEY = "kinetic_freeze_until";
const REMINDER_ENABLED_KEY = "kinetic_reminder_enabled";
const REMINDER_TIME_KEY = "kinetic_reminder_time";

function readLocalSettingsSnapshot() {
  let userName = "Karthik Marella";
  let weekStartDay: WeekStartDay = "monday";
  let freezeUntil: string | null = null;
  let reminderEnabled = false;
  let reminderTime = "20:00";
  let theme: "light" | "dark" = "light";

  try {
    userName = localStorage.getItem(USER_NAME_KEY)?.trim() || "Karthik Marella";
    const savedStart = localStorage.getItem(WEEK_START_KEY);
    if (savedStart === "sunday" || savedStart === "monday") weekStartDay = savedStart;
    freezeUntil = localStorage.getItem(FREEZE_UNTIL_KEY) || null;
    reminderEnabled = localStorage.getItem(REMINDER_ENABLED_KEY) === "true";
    reminderTime = localStorage.getItem(REMINDER_TIME_KEY) || "20:00";
    theme = localStorage.getItem("kinetic_theme_v2") === "dark" ? "dark" : "light";
  } catch (_) {}

  return {
    userName,
    weekStartDay,
    freezeUntil,
    reminderEnabled,
    reminderTime,
    soundProfile: getSavedSoundProfile(),
    soundVolume: Math.round(getSavedSoundVolume() * 100),
    theme,
    accessPin: getSavedPin(),
  };
}

function normalizeDemoIdsForWorkspace(items: Habit[], wsId: string): Habit[] {
  return items.map((h) => {
    if (!/^demo-habit-\d+$/.test(h.id)) return h;
    const scopedId = `${wsId}_${h.id}`;
    return {
      ...h,
      id: scopedId,
      logs: (h.logs || []).map((l) => ({
        ...l,
        id: `${wsId}_${l.id}`,
        habitId: scopedId,
      })),
    };
  });
}

export function useHabits() {
  const ctx = useContext(HabitsContext);
  if (!ctx) throw new Error("useHabits must be used within HabitsProvider");
  return ctx;
}

export function HabitsProvider({ children }: { children: ReactNode }) {
  const [habits, setHabits] = useState<Habit[]>([]);
  const [loading, setLoading] = useState(true);
  const [workspaceId, setWorkspaceIdState] = useState(DEFAULT_WORKSPACE_ID);
  const [syncStatus, setSyncStatus] = useState<"synced" | "syncing" | "offline">("syncing");
  const [userName, setUserNameState] = useState("Karthik Marella");
  const [weekStartDay, setWeekStartDayState] = useState<WeekStartDay>("monday");
  const [freezeUntil, setFreezeUntilState] = useState<string | null>(null);
  const [reminderEnabled, setReminderEnabledState] = useState(false);
  const [reminderTime, setReminderTimeState] = useState("20:00");

  const [weekDays, setWeekDays] = useState<DayInfo[]>(() => getFallbackWeekDays());
  // todayIso must always be the real current date, independent of which week is being viewed
  const [realTodayIso, setRealTodayIso] = useState(() => getTodayIso());
  const todayIso = realTodayIso;
  const tomorrowIso = getTomorrowIsoFrom(todayIso);
  const todayObj = weekDays.find((d) => d.isToday) || weekDays[0];
  const [selectedDayIso, setSelectedDayIso] = useState(todayIso);
  const [selectedCategory, setSelectedCategory] = useState("All");
  const [activeTab, setActiveTab] = useState<"dashboard" | "analytics" | "manage">("dashboard");
  const [weekOffset, setWeekOffset] = useState(0);

  const lastLocalEditAtRef = useRef<number>(0);

  // Safe local storage helper
  const saveLocalHabits = useCallback((items: Habit[], fromCloud = false) => {
    if (!fromCloud) {
      lastLocalEditAtRef.current = Date.now();
    }
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(items));
    } catch (_) {}
  }, []);

  const showToast = useCallback((...args: string[]) => {
    void args;
  }, []);

  const setCloudSyncOutcome = useCallback(
    (ok: boolean) => {
      if (ok) {
        setSyncStatus("synced");
        try {
          localStorage.removeItem(PENDING_SYNC_KEY);
        } catch (_) {}
      } else {
        setSyncStatus("offline");
        try {
          localStorage.setItem(PENDING_SYNC_KEY, "true");
        } catch (_) {}
        showToast("Saved locally • Cloud sync offline");
      }
    },
    [showToast]
  );

  const applyRemoteSettings = useCallback(
    (remote: WorkspaceSettings) => {
      const nextName = remote.userName?.trim() || "Karthik Marella";
      setUserNameState(nextName);
      try {
        localStorage.setItem(USER_NAME_KEY, nextName);
      } catch (_) {}

      const nextStart: WeekStartDay =
        remote.weekStartDay === "sunday" || remote.weekStartDay === "monday"
          ? remote.weekStartDay
          : "monday";
      setWeekStartDayState(nextStart);
      try {
        localStorage.setItem(WEEK_START_KEY, nextStart);
      } catch (_) {}
      const now = new Date();
      const targetDate = new Date();
      targetDate.setDate(now.getDate() + weekOffset * 7);
      setWeekDays(getWeekDaysForDate(targetDate, now, nextStart));

      setFreezeUntilState(remote.freezeUntil || null);
      try {
        if (remote.freezeUntil) {
          localStorage.setItem(FREEZE_UNTIL_KEY, remote.freezeUntil);
        } else {
          localStorage.removeItem(FREEZE_UNTIL_KEY);
        }
      } catch (_) {}

      setReminderEnabledState(Boolean(remote.reminderEnabled));
      setReminderTimeState(remote.reminderTime || "20:00");
      try {
        localStorage.setItem(REMINDER_ENABLED_KEY, remote.reminderEnabled ? "true" : "false");
        localStorage.setItem(REMINDER_TIME_KEY, remote.reminderTime || "20:00");
      } catch (_) {}

      if (remote.soundProfile) {
        setSavedSoundProfile(remote.soundProfile);
      }
      if (typeof remote.soundVolume === "number") {
        setSavedSoundVolume(Math.min(100, Math.max(0, remote.soundVolume)) / 100);
      }

      if (typeof window !== "undefined") {
        const nextTheme = remote.theme === "dark" ? "dark" : "light";
        try {
          localStorage.setItem("kinetic_theme_v2", nextTheme);
        } catch (_) {}
        if (nextTheme === "dark") {
          document.documentElement.classList.add("dark");
        } else {
          document.documentElement.classList.remove("dark");
        }
        window.dispatchEvent(new Event("kinetic-settings-synced"));
      }

      if (/^\d{4}$/.test(remote.accessPin || "")) {
        setSavedPin(remote.accessPin);
      }
    },
    [weekOffset]
  );

  const refreshFromCloud = useCallback(
    async (
      targetWorkspaceId: string,
      targets: { habits?: boolean; settings?: boolean } = { habits: true, settings: true }
    ) => {
      const cleanWorkspaceId = targetWorkspaceId?.trim();
      if (!cleanWorkspaceId || cleanWorkspaceId.length < 6) return;

      let freshStarted = false;
      let hasPendingSync = false;
      try {
        freshStarted = localStorage.getItem(FRESH_START_KEY) === "true";
        hasPendingSync = localStorage.getItem(PENDING_SYNC_KEY) === "true";
      } catch (_) {}

      const tasks: Promise<void>[] = [];

      if (targets.habits && !freshStarted && !hasPendingSync) {
        tasks.push(
          Promise.all([
            fetchWorkspaceHabits(cleanWorkspaceId),
            fetchWorkspaceHabitMeta(cleanWorkspaceId),
          ])
            .then(([data, remoteMeta]) => {
              if (Array.isArray(data)) {
                const merged = mergeHabitMeta(data, remoteMeta);
                setHabits(merged);
                saveLocalHabits(merged, true);
                setSyncStatus("synced");
              }
            })
            .catch(() => {})
        );
      }

      if (targets.settings) {
        tasks.push(
          fetchWorkspaceSettings(cleanWorkspaceId)
            .then((remote) => {
              if (remote?.exists) {
                applyRemoteSettings(remote);
              }
            })
            .catch(() => {})
        );
      }

      await Promise.all(tasks);
    },
    [applyRemoteSettings, saveLocalHabits]
  );

  // Initialize habits on client mount
  useEffect(() => {
    let initialWeekStart: WeekStartDay = "monday";
    const activeWorkspaceId = resolveWorkspaceId();
    setWorkspaceIdState(activeWorkspaceId);
    try {
      const savedName = localStorage.getItem(USER_NAME_KEY);
      if (savedName) setUserNameState(savedName);

      const savedStart = localStorage.getItem(WEEK_START_KEY) as WeekStartDay;
      if (savedStart === "sunday" || savedStart === "monday") {
        initialWeekStart = savedStart;
        setWeekStartDayState(savedStart);
      }

      const savedFreeze = localStorage.getItem(FREEZE_UNTIL_KEY);
      if (savedFreeze) setFreezeUntilState(savedFreeze);

      const savedRemEnabled = localStorage.getItem(REMINDER_ENABLED_KEY);
      if (savedRemEnabled === "true") setReminderEnabledState(true);

      const savedRemTime = localStorage.getItem(REMINDER_TIME_KEY);
      if (savedRemTime) setReminderTimeState(savedRemTime);
    } catch (_) {}

    const actualDays = getCurrentWeekDays(initialWeekStart);
    setWeekDays(actualDays);
    const realToday = getClientTodayIso();
    setRealTodayIso(realToday);
    const today = actualDays.find((d) => d.isToday) || actualDays[0];
    setSelectedDayIso(today.iso);

    let loadedHabits: Habit[] | null = null;
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed)) {
          loadedHabits = parsed;
        }
      }
    } catch (_) {}

    const isFreshStarted = (() => {
      try {
        return localStorage.getItem(FRESH_START_KEY) === "true";
      } catch (_) {
        return false;
      }
    })();

    const hasPendingSync = (() => {
      try {
        return localStorage.getItem(PENDING_SYNC_KEY) === "true";
      } catch (_) {
        return false;
      }
    })();

    const cachedHabits =
      loadedHabits !== null
        ? mergeHabitMeta(normalizeDemoIdsForWorkspace(loadedHabits, activeWorkspaceId))
        : null;

    if (cachedHabits !== null) {
      setHabits(cachedHabits);
      saveLocalHabits(cachedHabits, true);
      setLoading(false);
    } else if (isFreshStarted) {
      setHabits([]);
      saveLocalHabits([], true);
      setLoading(false);
    }

    // Sync habits & workspace settings with Supabase (restores everything even when browser cache is cleared)
    (async () => {
      try {
        setSyncStatus("syncing");
        const [apiData, remoteSettings, remoteMeta] = await Promise.all([
          fetchWorkspaceHabits(activeWorkspaceId),
          fetchWorkspaceSettings(activeWorkspaceId),
          fetchWorkspaceHabitMeta(activeWorkspaceId),
        ]);

        if (remoteSettings?.exists) {
          applyRemoteSettings(remoteSettings);
        } else if (remoteSettings && !remoteSettings.exists) {
          void saveWorkspaceSettings(readLocalSettingsSnapshot(), activeWorkspaceId);
        }

        if (apiData === null) {
          setSyncStatus("offline");
          if (cachedHabits === null && !isFreshStarted) {
            setHabits([]);
          }
          setLoading(false);
          return;
        }
        if (apiData.length > 0) {
          if (!isFreshStarted) {
            try {
              localStorage.removeItem(PENDING_SYNC_KEY);
            } catch (_) {}
            const merged = mergeHabitMeta(apiData, remoteMeta);
            setHabits(merged);
            saveLocalHabits(merged, true);
          }
          setSyncStatus("synced");
        } else if (cachedHabits !== null && cachedHabits.length > 0 && hasPendingSync && !isFreshStarted) {
          const localIcons: Record<string, string> = {};
          const localReminders: Record<string, string> = {};
          cachedHabits.forEach((h) => {
            if (h.icon) localIcons[h.id] = h.icon;
            if (h.reminderTime) localReminders[h.id] = h.reminderTime;
          });
          const [syncOk] = await Promise.all([
            syncHabitsBatchRemote(activeWorkspaceId, cachedHabits),
            Object.keys(localIcons).length > 0 || Object.keys(localReminders).length > 0
              ? saveWorkspaceHabitMeta(localIcons, localReminders, activeWorkspaceId)
              : Promise.resolve(true),
          ]);
          if (syncOk) {
            try {
              localStorage.removeItem(PENDING_SYNC_KEY);
            } catch (_) {}
          }
          setSyncStatus(syncOk ? "synced" : "offline");
        } else {
          // Clean empty board without auto-seeding fake present-week logs
          setHabits([]);
          saveLocalHabits([], true);
          setSyncStatus("synced");
        }
      } catch (_) {
        setSyncStatus("offline");
        if (cachedHabits === null) {
          setHabits([]);
        }
      } finally {
        setLoading(false);
      }
    })();
  }, [saveLocalHabits]);

  // Keep realTodayIso (and current week strip) fresh across midnight or tab resume
  useEffect(() => {
    const syncDateIfRolledOver = () => {
      const latestToday = getClientTodayIso();
      if (latestToday !== realTodayIso) {
        setRealTodayIso(latestToday);
        if (weekOffset === 0) {
          const actualDays = getCurrentWeekDays(weekStartDay);
          setWeekDays(actualDays);
          if (selectedDayIso === realTodayIso) {
            setSelectedDayIso(latestToday);
          }
        }
      }
    };

    const handleVisibility = () => {
      if (document.visibilityState === "visible") {
        syncDateIfRolledOver();
        // Pull latest habits & settings from Supabase when returning to the app
        void refreshFromCloud(workspaceId, { habits: true, settings: true });
      }
    };

    const interval = setInterval(syncDateIfRolledOver, 60000);
    window.addEventListener("focus", syncDateIfRolledOver);
    document.addEventListener("visibilitychange", handleVisibility);

    return () => {
      clearInterval(interval);
      window.removeEventListener("focus", syncDateIfRolledOver);
      document.removeEventListener("visibilitychange", handleVisibility);
    };
  }, [realTodayIso, weekOffset, weekStartDay, selectedDayIso, workspaceId, refreshFromCloud]);

  // Live instant sync across devices via Supabase Realtime Broadcast
  useEffect(() => {
    const cleanWorkspaceId = workspaceId?.trim();
    if (!cleanWorkspaceId || cleanWorkspaceId.length < 6) return;

    const supabase = createSupabaseClient(cleanWorkspaceId);
    if (!supabase) return;

    let debounceTimer: ReturnType<typeof setTimeout> | null = null;
    let pendingHabitsRefresh = false;
    let pendingSettingsRefresh = false;
    let disposed = false;

    const flushSync = () => {
      if (disposed) return;

      const elapsed = Date.now() - lastLocalEditAtRef.current;
      const localCooldownMs = 1200;
      if (pendingHabitsRefresh && elapsed < localCooldownMs) {
        debounceTimer = setTimeout(flushSync, localCooldownMs - elapsed + 80);
        return;
      }

      const doHabits = pendingHabitsRefresh;
      const doSettings = pendingSettingsRefresh;
      pendingHabitsRefresh = false;
      pendingSettingsRefresh = false;

      if (doHabits || doSettings) {
        void refreshFromCloud(cleanWorkspaceId, {
          habits: doHabits,
          settings: doSettings,
        });
      }
    };

    const scheduleSync = (table?: string) => {
      if (disposed) return;

      if (table === "workspace_settings") {
        pendingSettingsRefresh = true;
      } else if (table === "habits" || table === "habit_logs") {
        pendingHabitsRefresh = true;
      } else {
        pendingHabitsRefresh = true;
        pendingSettingsRefresh = true;
      }

      if (debounceTimer) clearTimeout(debounceTimer);
      debounceTimer = setTimeout(flushSync, 120);
    };

    const channel = supabase
      .channel(`workspace:${cleanWorkspaceId}`)
      .on("broadcast", { event: "sync" }, (message) => {
        const table =
          typeof message?.payload?.table === "string"
            ? message.payload.table
            : undefined;
        scheduleSync(table);
      })
      .subscribe();

    return () => {
      disposed = true;
      if (debounceTimer) clearTimeout(debounceTimer);
      void supabase.removeChannel(channel);
      void supabase.realtime.disconnect();
    };
  }, [workspaceId, refreshFromCloud]);

  const setUserName = useCallback(
    (name: string) => {
      const trimmed = name.trim() || "Karthik Marella";
      setUserNameState(trimmed);
      try {
        localStorage.setItem(USER_NAME_KEY, trimmed);
      } catch (_) {}
      void saveWorkspaceSettings({ userName: trimmed }, workspaceId);
    },
    [workspaceId]
  );

  const getLogValue = useCallback((habit: Habit, isoDate: string): number => {
    const log = habit.logs?.find((l) => l.date === isoDate);
    return log?.value ?? 0;
  }, []);

  const checkIsHabitActive = useCallback(
    (habit: Habit, isoDate: string): boolean => {
      return isHabitActiveOnDate(habit, isoDate, todayIso);
    },
    [todayIso]
  );

  const getDayCompletionPercent = useCallback(
    (isoDate: string): number => {
      // Only include habits that are active on this day per scheduling rules
      const activeForDay = habits.filter((h) => checkIsHabitActive(h, isoDate));
      if (activeForDay.length === 0) return 0;
      let totalScore = 0;
      activeForDay.forEach((h) => {
        const val = getLogValue(h, isoDate);
        totalScore += Math.min(1, val / h.target);
      });
      return Math.round((totalScore / activeForDay.length) * 100);
    },
    [habits, checkIsHabitActive, getLogValue]
  );

  const getDayCompletedCount = useCallback(
    (isoDate: string): number => {
      const activeForDay = habits.filter((h) => checkIsHabitActive(h, isoDate));
      let completed = 0;
      activeForDay.forEach((h) => {
        if (getLogValue(h, isoDate) >= h.target) completed++;
      });
      return completed;
    },
    [habits, checkIsHabitActive, getLogValue]
  );

  const isFreezeActive = Boolean(freezeUntil && todayIso <= freezeUntil);

  const getCompletedLogDaysCount = useCallback(
    (habit: Habit): number => {
      return getCompletedLogDates(habit, todayIso).size;
    },
    [todayIso]
  );

  const calculateHabitStreak = useCallback(
    (habit: Habit): number => {
      return computeHabitStreak(habit, todayIso, freezeUntil);
    },
    [freezeUntil, todayIso]
  );

  const upsertLog = useCallback(
    async (habitId: string, date: string, value: number) => {
      try {
        const ok = await upsertHabitLogRemote(workspaceId, habitId, date, value);
        setCloudSyncOutcome(ok);
      } catch (_) {
        setCloudSyncOutcome(false);
      }
    },
    [workspaceId, setCloudSyncOutcome]
  );

  const incrementHabit = useCallback(
    async (habitId: string) => {
      const habit = habits.find((h) => h.id === habitId);
      if (!habit) return;
      const current = getLogValue(habit, selectedDayIso);
      let newVal: number;
      if (current >= habit.target) {
        newVal = 0;
        showToast(`Reset ${habit.name}`);
      } else {
        newVal = current + 1;
        if (newVal === habit.target) {
          playCompletionChime();
          showToast("Completed! +1 Streak 🔥");
        }
      }

      setHabits((prev) => {
        const next = prev.map((h) => {
          if (h.id !== habitId) return h;
          const existingLog = h.logs?.find((l) => l.date === selectedDayIso);
          const newLogs = existingLog
            ? h.logs.map((l) => (l.date === selectedDayIso ? { ...l, value: newVal } : l))
            : [...(h.logs || []), { id: `log_${Date.now()}`, habitId, date: selectedDayIso, value: newVal }];
          return { ...h, logs: newLogs };
        });
        saveLocalHabits(next);
        return next;
      });

      await upsertLog(habitId, selectedDayIso, newVal);
    },
    [habits, selectedDayIso, getLogValue, showToast, saveLocalHabits, upsertLog]
  );

  const decrementHabit = useCallback(
    async (habitId: string) => {
      const habit = habits.find((h) => h.id === habitId);
      if (!habit) return;
      const current = getLogValue(habit, selectedDayIso);
      if (current <= 0) return;
      const newVal = current - 1;

      setHabits((prev) => {
        const next = prev.map((h) => {
          if (h.id !== habitId) return h;
          return {
            ...h,
            logs: (h.logs || []).map((l) => (l.date === selectedDayIso ? { ...l, value: newVal } : l)),
          };
        });
        saveLocalHabits(next);
        return next;
      });

      await upsertLog(habitId, selectedDayIso, newVal);
    },
    [habits, selectedDayIso, getLogValue, saveLocalHabits, upsertLog]
  );

  const toggleMatrixCell = useCallback(
    async (habitId: string, isoDate: string) => {
      const habit = habits.find((h) => h.id === habitId);
      if (!habit) return;
      const current = getLogValue(habit, isoDate);
      const newVal = current >= habit.target ? 0 : habit.target;

      setHabits((prev) => {
        const next = prev.map((h) => {
          if (h.id !== habitId) return h;
          const existingLog = h.logs?.find((l) => l.date === isoDate);
          const newLogs = existingLog
            ? h.logs.map((l) => (l.date === isoDate ? { ...l, value: newVal } : l))
            : [...(h.logs || []), { id: `log_${Date.now()}`, habitId, date: isoDate, value: newVal }];
          return { ...h, logs: newLogs };
        });
        saveLocalHabits(next);
        return next;
      });

      showToast("Matrix Updated");
      await upsertLog(habitId, isoDate, newVal);
    },
    [habits, getLogValue, showToast, saveLocalHabits, upsertLog]
  );

  const createHabit = useCallback(
    async (data: HabitFormData) => {
      const scheduleType: GoalScheduleType = data.scheduleType || "daily";
      const defaultDate = selectedDayIso || todayIso;
      let scheduledDate = data.scheduledDate;
      let startDate = data.startDate;

      if (scheduleType === "today") {
        startDate = scheduledDate || defaultDate;
        scheduledDate = startDate;
      } else if (scheduleType === "daily") {
        startDate = data.startDate || defaultDate;
        scheduledDate = undefined;
      } else if (scheduleType === "schedule") {
        scheduledDate = data.scheduledDate || defaultDate;
        startDate = scheduledDate;
      }

      const manualStreak = Math.max(0, Math.floor(Number(data.streak) || 0));
      const resolvedIcon = data.icon || inferHabitIconId(data.name, data.category);

      const newHabit: Habit = {
        id: `habit_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
        name: data.name,
        category: data.category,
        color: data.color,
        icon: resolvedIcon,
        target: data.target,
        unit: data.unit || "session",
        streak: manualStreak,
        order: habits.length,
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
        startDate,
        scheduleType,
        scheduledDate,
        timerMinutes: data.timerMinutes,
        reminderTime: data.reminderTime ?? null,
        logs: [],
      };

      const nextIcons = saveHabitIcon(newHabit.id, resolvedIcon);
      const nextReminders = saveHabitReminder(newHabit.id, data.reminderTime);

      setHabits((prev) => {
        const next = [...prev, newHabit];
        saveLocalHabits(next);
        return next;
      });

      showToast("New Habit Added");

      // Background server sync with Supabase
      try {
        const [created] = await Promise.all([
          createHabitRemote(workspaceId, {
            id: newHabit.id,
            name: data.name,
            category: data.category,
            color: data.color,
            target: data.target,
            unit: data.unit,
            streak: manualStreak,
            timerMinutes: data.timerMinutes,
            startDate,
            scheduleType,
            scheduledDate,
          }),
          saveWorkspaceHabitMeta(nextIcons, nextReminders, workspaceId),
        ]);
        setCloudSyncOutcome(Boolean(created));
      } catch (_) {
        setCloudSyncOutcome(false);
      }
    },
    [habits.length, selectedDayIso, todayIso, workspaceId, saveLocalHabits, showToast, setCloudSyncOutcome]
  );

  const updateHabit = useCallback(
    async (id: string, data: Partial<HabitFormData>) => {
      const sanitizedData: Partial<HabitFormData> = {
        ...data,
        ...(data.streak !== undefined && {
          streak: Math.max(0, Math.floor(Number(data.streak) || 0)),
        }),
      };

      const nextIcons = data.icon ? saveHabitIcon(id, data.icon) : null;
      const nextReminders =
        data.reminderTime !== undefined
          ? saveHabitReminder(id, data.reminderTime)
          : null;

      setHabits((prev) => {
        const next = prev.map((h) =>
          h.id === id ? { ...h, ...sanitizedData, updatedAt: new Date().toISOString() } : h
        );
        saveLocalHabits(next);
        return next;
      });

      showToast("Habit Updated");

      try {
        const [updated] = await Promise.all([
          updateHabitRemote(workspaceId, id, sanitizedData),
          nextIcons || nextReminders
            ? saveWorkspaceHabitMeta(
                nextIcons || readHabitIconsMap(),
                nextReminders || readHabitRemindersMap(),
                workspaceId
              )
            : Promise.resolve(true),
        ]);
        setCloudSyncOutcome(Boolean(updated));
      } catch (_) {
        setCloudSyncOutcome(false);
      }
    },
    [workspaceId, saveLocalHabits, showToast, setCloudSyncOutcome]
  );

  const setManualStreak = useCallback(
    async (habitId: string, manualDays: number) => {
      const nextStreak = Math.max(0, Math.floor(Number(manualDays) || 0));
      setHabits((prev) => {
        const next = prev.map((h) =>
          h.id === habitId ? { ...h, streak: nextStreak, updatedAt: new Date().toISOString() } : h
        );
        saveLocalHabits(next);
        return next;
      });

      showToast(`Manual Streak: ${nextStreak}d 🔥`);

      try {
        const updated = await updateHabitRemote(workspaceId, habitId, { streak: nextStreak });
        setCloudSyncOutcome(Boolean(updated));
      } catch (_) {
        setCloudSyncOutcome(false);
      }
    },
    [workspaceId, saveLocalHabits, showToast, setCloudSyncOutcome]
  );

  const adjustHabitStreak = useCallback(
    async (habitId: string, delta: number) => {
      const targetHabit = habits.find((h) => h.id === habitId);
      if (!targetHabit) return;
      const currentManual = Math.max(0, targetHabit.streak || 0);
      const nextStreak = Math.max(0, currentManual + delta);
      if (nextStreak === currentManual) return;

      setHabits((prev) => {
        const next = prev.map((h) =>
          h.id === habitId ? { ...h, streak: nextStreak, updatedAt: new Date().toISOString() } : h
        );
        saveLocalHabits(next);
        return next;
      });

      showToast(delta > 0 ? `+${delta} Streak Added 🔥` : "Manual Streak Updated");

      try {
        const updated = await updateHabitRemote(workspaceId, habitId, { streak: nextStreak });
        setCloudSyncOutcome(Boolean(updated));
      } catch (_) {
        setCloudSyncOutcome(false);
      }
    },
    [habits, workspaceId, saveLocalHabits, showToast, setCloudSyncOutcome]
  );

  const deleteHabit = useCallback(
    async (id: string) => {
      const nextIcons = removeHabitIcon(id);
      const nextReminders = removeHabitReminder(id);
      setHabits((prev) => {
        const next = prev.filter((h) => h.id !== id);
        saveLocalHabits(next);
        return next;
      });

      showToast("Habit Removed");

      try {
        const [ok] = await Promise.all([
          deleteHabitRemote(workspaceId, id),
          saveWorkspaceHabitMeta(nextIcons, nextReminders, workspaceId),
        ]);
        setCloudSyncOutcome(ok);
      } catch (_) {
        setCloudSyncOutcome(false);
      }
    },
    [workspaceId, saveLocalHabits, showToast, setCloudSyncOutcome]
  );

  const syncOrderToCloud = useCallback(
    async (ordered: Habit[]) => {
      try {
        const ok = await syncHabitsBatchRemote(workspaceId, ordered);
        setCloudSyncOutcome(ok);
      } catch (_) {
        setCloudSyncOutcome(false);
      }
    },
    [workspaceId, setCloudSyncOutcome]
  );

  const moveHabitUp = useCallback(
    (habitId: string) => {
      let updatedOrder: Habit[] | null = null;
      setHabits((prev) => {
        const index = prev.findIndex((h) => h.id === habitId);
        if (index <= 0) return prev;
        const next = [...prev];
        const temp = next[index - 1];
        next[index - 1] = next[index];
        next[index] = temp;
        updatedOrder = next.map((h, i) => ({ ...h, order: i }));
        saveLocalHabits(updatedOrder);
        return updatedOrder;
      });
      if (updatedOrder) void syncOrderToCloud(updatedOrder);
      showToast("Priority Moved Up");
    },
    [saveLocalHabits, syncOrderToCloud, showToast]
  );

  const moveHabitDown = useCallback(
    (habitId: string) => {
      let updatedOrder: Habit[] | null = null;
      setHabits((prev) => {
        const index = prev.findIndex((h) => h.id === habitId);
        if (index === -1 || index >= prev.length - 1) return prev;
        const next = [...prev];
        const temp = next[index + 1];
        next[index + 1] = next[index];
        next[index] = temp;
        updatedOrder = next.map((h, i) => ({ ...h, order: i }));
        saveLocalHabits(updatedOrder);
        return updatedOrder;
      });
      if (updatedOrder) void syncOrderToCloud(updatedOrder);
      showToast("Priority Moved Down");
    },
    [saveLocalHabits, syncOrderToCloud, showToast]
  );

  const reorderHabits = useCallback(
    (fromIndex: number, toIndex: number) => {
      if (fromIndex === toIndex || fromIndex < 0 || toIndex < 0) return;
      let updatedOrder: Habit[] | null = null;
      setHabits((prev) => {
        if (fromIndex >= prev.length || toIndex >= prev.length) return prev;
        const next = [...prev];
        const [moved] = next.splice(fromIndex, 1);
        next.splice(toIndex, 0, moved);
        updatedOrder = next.map((h, i) => ({ ...h, order: i }));
        saveLocalHabits(updatedOrder);
        return updatedOrder;
      });
      if (updatedOrder) {
        void syncOrderToCloud(updatedOrder);
        showToast("Habit Order Updated");
      }
    },
    [saveLocalHabits, syncOrderToCloud, showToast]
  );

  const fetchHabits = useCallback(async () => {
    try {
      setSyncStatus("syncing");
      const [data, remoteMeta] = await Promise.all([
        fetchWorkspaceHabits(workspaceId),
        fetchWorkspaceHabitMeta(workspaceId),
      ]);
      if (data !== null) {
        if (data.length > 0) {
          const merged = mergeHabitMeta(data, remoteMeta);
          setHabits(merged);
          saveLocalHabits(merged);
        }
        setSyncStatus("synced");
      } else {
        setSyncStatus("offline");
      }
    } catch (_) {
      setSyncStatus("offline");
    }
  }, [workspaceId, saveLocalHabits]);

  const changeWeek = useCallback(
    (offset: number) => {
      setWeekOffset(offset);
      const targetDate = new Date();
      targetDate.setDate(targetDate.getDate() + offset * 7);
      const days = getWeekDaysForDate(targetDate, new Date(), weekStartDay);
      setWeekDays(days);
      const todayInWeek = days.find((d) => d.isToday);
      setSelectedDayIso(todayInWeek ? todayInWeek.iso : days[0].iso);
    },
    [weekStartDay]
  );

  const setWeekStartDay = useCallback(
    (start: WeekStartDay) => {
      setWeekStartDayState(start);
      try {
        localStorage.setItem(WEEK_START_KEY, start);
      } catch (_) {}
      const now = new Date();
      const targetDate = new Date();
      targetDate.setDate(now.getDate() + weekOffset * 7);
      const days = getWeekDaysForDate(targetDate, now, start);
      setWeekDays(days);
      void saveWorkspaceSettings({ weekStartDay: start }, workspaceId);
    },
    [weekOffset, workspaceId]
  );

  const setStreakFreeze = useCallback(
    (days: number) => {
      if (days <= 0) {
        setFreezeUntilState(null);
        try {
          localStorage.removeItem(FREEZE_UNTIL_KEY);
        } catch (_) {}
        showToast("Streak Freeze Deactivated");
        void saveWorkspaceSettings({ freezeUntil: null }, workspaceId);
        return;
      }
      const d = new Date();
      d.setDate(d.getDate() + (days - 1));
      const untilIso = formatLocalIso(d);
      setFreezeUntilState(untilIso);
      try {
        localStorage.setItem(FREEZE_UNTIL_KEY, untilIso);
      } catch (_) {}
      showToast(`Streak Frozen for ${days} Day${days > 1 ? "s" : ""} ❄️`);
      void saveWorkspaceSettings({ freezeUntil: untilIso }, workspaceId);
    },
    [showToast, workspaceId]
  );

  const setReminderSettings = useCallback(
    async (enabled: boolean, time: string) => {
      if (enabled && typeof window !== "undefined" && "Notification" in window) {
        if (Notification.permission !== "granted") {
          const permission = await Notification.requestPermission();
          if (permission !== "granted") {
            showToast("Notification permission denied in browser");
            setReminderEnabledState(false);
            try {
              localStorage.setItem(REMINDER_ENABLED_KEY, "false");
            } catch (_) {}
            void saveWorkspaceSettings({ reminderEnabled: false, reminderTime: time }, workspaceId);
            return false;
          }
        }
      }

      setReminderEnabledState(enabled);
      setReminderTimeState(time);
      try {
        localStorage.setItem(REMINDER_ENABLED_KEY, enabled ? "true" : "false");
        localStorage.setItem(REMINDER_TIME_KEY, time);
      } catch (_) {}
      const [hStr, mStr] = (time || "20:00").split(":");
      let h = parseInt(hStr || "20", 10);
      if (isNaN(h)) h = 20;
      const m = mStr && mStr.length === 2 ? mStr : "00";
      const period = h >= 12 ? "PM" : "AM";
      const h12 = h % 12 === 0 ? 12 : h % 12;
      const formatted12 = `${String(h12).padStart(2, "0")}:${m} ${period}`;

      showToast(enabled ? `Reminder set for ${formatted12}` : "Reminder Disabled");
      void saveWorkspaceSettings({ reminderEnabled: enabled, reminderTime: time }, workspaceId);
      return true;
    },
    [showToast, workspaceId]
  );

  const sendTestNotification = useCallback(() => {
    if (typeof window === "undefined" || !("Notification" in window)) {
      showToast("Notifications not supported in this browser");
      return;
    }
    const activeToday = habits.filter((h) => checkIsHabitActive(h, todayIso));
    const uncompleted = activeToday.filter((h) => getLogValue(h, todayIso) < h.target).length;
    const bestStreak = habits.length > 0 ? habits.reduce((acc, h) => Math.max(acc, calculateHabitStreak(h)), 0) : 0;
    const remainingCount = uncompleted > 0 ? uncompleted : 2;
    const streakDisplay = bestStreak > 0 ? bestStreak : 26;
    const notifBody = `${userName}, you have ${remainingCount} protocol${remainingCount > 1 ? "s" : ""} remaining to protect your ${streakDisplay}-day streak! 🔥`;

    const triggerNotification = () => {
      new Notification("Kinetic Focus Reminder", {
        body: notifBody,
      });
      showToast("Test notification sent!");
    };

    if (Notification.permission !== "granted") {
      Notification.requestPermission().then((perm) => {
        if (perm === "granted") {
          triggerNotification();
        } else {
          showToast("Permission denied in browser");
        }
      });
    } else {
      triggerNotification();
    }
  }, [habits, checkIsHabitActive, todayIso, getLogValue, calculateHabitStreak, userName, showToast]);

  // Periodic reminder checker (global daily + per-habit reminders)
  useEffect(() => {
    if (typeof window === "undefined" || !("Notification" in window)) return;
    if (Notification.permission !== "granted") return;

    const interval = setInterval(() => {
      const now = new Date();
      const currentHHMM = `${String(now.getHours()).padStart(2, "0")}:${String(now.getMinutes()).padStart(2, "0")}`;

      if (reminderEnabled && currentHHMM === reminderTime) {
        const lastSentKey = "kinetic_last_reminder_sent";
        const lastSent = localStorage.getItem(lastSentKey);
        if (lastSent !== todayIso) {
          const activeToday = habits.filter((h) => checkIsHabitActive(h, todayIso));
          const uncompleted = activeToday.filter((h) => getLogValue(h, todayIso) < h.target).length;
          const bestStreak = habits.length > 0 ? habits.reduce((acc, h) => Math.max(acc, calculateHabitStreak(h)), 0) : 0;
          if (uncompleted > 0) {
            new Notification("Kinetic Focus Reminder", {
              body: `${userName}, you have ${uncompleted} habit${uncompleted > 1 ? "s" : ""} remaining to protect your ${bestStreak}-day streak! 🔥`,
            });
            localStorage.setItem(lastSentKey, todayIso);
          }
        }
      }

      habits.forEach((h) => {
        if (!h.reminderTime || h.reminderTime !== currentHHMM) return;
        if (!checkIsHabitActive(h, todayIso)) return;
        if (getLogValue(h, todayIso) >= h.target) return;
        const perHabitKey = `kinetic_last_habit_reminder_${h.id}`;
        if (localStorage.getItem(perHabitKey) !== todayIso) {
          new Notification(`Habit Reminder: ${h.name}`, {
            body: `Time for "${h.name}" (${h.target} ${h.unit})`,
          });
          localStorage.setItem(perHabitKey, todayIso);
        }
      });
    }, 30000);

    return () => clearInterval(interval);
  }, [reminderEnabled, reminderTime, todayIso, habits, checkIsHabitActive, getLogValue, calculateHabitStreak, userName]);

  const syncWithSupabase = useCallback(async () => {
    try {
      setSyncStatus("syncing");
      const [remoteHabits, remoteSettings, remoteMeta] = await Promise.all([
        fetchWorkspaceHabits(workspaceId),
        fetchWorkspaceSettings(workspaceId),
        fetchWorkspaceHabitMeta(workspaceId),
      ]);
      if (remoteSettings?.exists) {
        applyRemoteSettings(remoteSettings);
      } else if (remoteSettings && !remoteSettings.exists) {
        void saveWorkspaceSettings(readLocalSettingsSnapshot(), workspaceId);
      }
      if (remoteHabits === null) {
        setSyncStatus("offline");
        showToast("Supabase sync failed");
        return;
      }
      if (remoteHabits.length > 0) {
        const merged = mergeHabitMeta(remoteHabits, remoteMeta);
        setHabits(merged);
        saveLocalHabits(merged);
        setSyncStatus("synced");
        showToast("Synced from Supabase ☁️");
      } else if (habits.length > 0) {
        const localIcons: Record<string, string> = {};
        const localReminders: Record<string, string> = {};
        habits.forEach((h) => {
          if (h.icon) localIcons[h.id] = h.icon;
          if (h.reminderTime) localReminders[h.id] = h.reminderTime;
        });
        const [pushOk] = await Promise.all([
          syncHabitsBatchRemote(workspaceId, habits),
          Object.keys(localIcons).length > 0 || Object.keys(localReminders).length > 0
            ? saveWorkspaceHabitMeta(localIcons, localReminders, workspaceId)
            : Promise.resolve(true),
        ]);
        setSyncStatus(pushOk ? "synced" : "offline");
        showToast(pushOk ? "Uploaded Habits to Supabase ☁️" : "Supabase sync failed");
      } else {
        setSyncStatus("synced");
        showToast("Supabase Connected ☁️");
      }
    } catch (_) {
      setSyncStatus("offline");
      showToast("Offline mode • Saved locally");
    }
  }, [workspaceId, habits, saveLocalHabits, showToast, applyRemoteSettings]);

  const connectWorkspaceKey = useCallback(
    async (newKey: string) => {
      const trimmed = newKey.trim();
      if (trimmed.length < 6) {
        showToast("Cloud Sync Key must be at least 6 characters");
        return;
      }
      setWorkspaceIdState(trimmed);
      try {
        localStorage.setItem(WORKSPACE_ID_KEY, trimmed);
      } catch (_) {}

      try {
        setSyncStatus("syncing");
        const [remoteHabits, remoteSettings, remoteMeta] = await Promise.all([
          fetchWorkspaceHabits(trimmed),
          fetchWorkspaceSettings(trimmed),
          fetchWorkspaceHabitMeta(trimmed),
        ]);
        if (remoteSettings?.exists) {
          applyRemoteSettings(remoteSettings);
        } else if (remoteSettings && !remoteSettings.exists) {
          void saveWorkspaceSettings(readLocalSettingsSnapshot(), trimmed);
        }
        if (remoteHabits === null) {
          setSyncStatus("offline");
          showToast("Saved Sync Key (Offline)");
          return;
        }
        if (remoteHabits.length > 0) {
          try {
            localStorage.removeItem(FRESH_START_KEY);
          } catch (_) {}
          const merged = mergeHabitMeta(remoteHabits, remoteMeta);
          setHabits(merged);
          saveLocalHabits(merged);
          setSyncStatus("synced");
          showToast("Connected & Loaded from Supabase ☁️");
        } else if (habits.length > 0) {
          const localIcons: Record<string, string> = {};
          const localReminders: Record<string, string> = {};
          habits.forEach((h) => {
            if (h.icon) localIcons[h.id] = h.icon;
            if (h.reminderTime) localReminders[h.id] = h.reminderTime;
          });
          const [pushOk] = await Promise.all([
            syncHabitsBatchRemote(trimmed, habits),
            Object.keys(localIcons).length > 0 || Object.keys(localReminders).length > 0
              ? saveWorkspaceHabitMeta(localIcons, localReminders, trimmed)
              : Promise.resolve(true),
          ]);
          setSyncStatus(pushOk ? "synced" : "offline");
          showToast(pushOk ? "Connected & Pushed to Supabase ☁️" : "Sync Key Updated");
        } else {
          setSyncStatus("synced");
          showToast("Cloud Sync Key Connected ☁️");
        }
      } catch (_) {
        setSyncStatus("offline");
        showToast("Sync Key Saved Locally");
      }
    },
    [habits, saveLocalHabits, showToast, applyRemoteSettings]
  );

  const exportBackupData = useCallback(() => {
    return {
      app: "Kinetic Habit Tracker",
      version: "1.2",
      exportedAt: new Date().toISOString(),
      workspaceId,
      userName,
      weekStartDay,
      freezeUntil,
      habits,
    };
  }, [workspaceId, userName, weekStartDay, freezeUntil, habits]);

  const importBackup = useCallback(async (data: any) => {
    if (!data || !Array.isArray(data.habits)) {
      throw new Error("Invalid backup format");
    }
    const sanitizedHabits: Habit[] = data.habits.map((h: Habit) => ({
      ...h,
      icon: h.icon || inferHabitIconId(h.name, h.category),
      streak: Math.max(0, Math.floor(Number(h.streak) || 0)),
      logs: Array.isArray(h.logs) ? h.logs : [],
    }));
    const importedIcons: Record<string, string> = {};
    const importedReminders: Record<string, string> = {};
    sanitizedHabits.forEach((h) => {
      if (h.icon) importedIcons[h.id] = h.icon;
      if (h.reminderTime) importedReminders[h.id] = h.reminderTime;
    });
    writeHabitIconsMap(importedIcons);
    writeHabitRemindersMap(importedReminders);
    const targetWs =
      typeof data.workspaceId === "string" && data.workspaceId.trim().length >= 6
        ? data.workspaceId.trim()
        : workspaceId;
    if (targetWs !== workspaceId) {
      setWorkspaceIdState(targetWs);
      try {
        localStorage.setItem(WORKSPACE_ID_KEY, targetWs);
      } catch (_) {}
    }
    try {
      localStorage.removeItem(FRESH_START_KEY);
    } catch (_) {}
    setHabits(sanitizedHabits);
    saveLocalHabits(sanitizedHabits);
    if (data.userName) {
      setUserNameState(data.userName);
      try {
        localStorage.setItem(USER_NAME_KEY, data.userName);
      } catch (_) {}
    }
    if (data.weekStartDay && (data.weekStartDay === "monday" || data.weekStartDay === "sunday")) {
      setWeekStartDay(data.weekStartDay);
    }
    if (data.freezeUntil) {
      setFreezeUntilState(data.freezeUntil);
      try {
        localStorage.setItem(FREEZE_UNTIL_KEY, data.freezeUntil);
      } catch (_) {}
    }
    try {
      const [ok] = await Promise.all([
        syncHabitsBatchRemote(targetWs, sanitizedHabits, true),
        saveWorkspaceHabitMeta(importedIcons, importedReminders, targetWs),
        saveWorkspaceSettings(
          {
            ...(data.userName ? { userName: String(data.userName) } : {}),
            ...(data.weekStartDay === "monday" || data.weekStartDay === "sunday"
              ? { weekStartDay: data.weekStartDay }
              : {}),
            ...(data.freezeUntil !== undefined ? { freezeUntil: data.freezeUntil || null } : {}),
          },
          targetWs
        ),
      ]);
      setSyncStatus(ok ? "synced" : "offline");
    } catch (_) {
      setSyncStatus("offline");
    }
    showToast("Backup Data Restored Successfully!");
  }, [workspaceId, saveLocalHabits, setWeekStartDay, showToast]);

  const goToPreviousWeek = useCallback(() => {
    changeWeek(weekOffset - 1);
  }, [changeWeek, weekOffset]);

  const goToNextWeek = useCallback(() => {
    changeWeek(weekOffset + 1);
  }, [changeWeek, weekOffset]);

  const jumpToToday = useCallback(() => {
    changeWeek(0);
    showToast("Jumped to Today");
  }, [changeWeek, showToast]);

  const isCurrentWeek = weekOffset === 0;

  const seedDemo = useCallback(async () => {
    setLoading(true);
    try {
      localStorage.removeItem(FRESH_START_KEY);
    } catch (_) {}
    setWeekOffset(0);
    const actualDays = getCurrentWeekDays();
    setWeekDays(actualDays);
    const demoHabits = mergeHabitMeta(createDefaultDemoHabits(actualDays, workspaceId));
    saveLocalHabits(demoHabits);
    setHabits(demoHabits);
    const today = actualDays.find((d) => d.isToday) || actualDays[0];
    setSelectedDayIso(today.iso);
    showToast("Demo Data Restored");
    setLoading(false);

    try {
      const [seededHabits, remoteMeta] = await Promise.all([
        seedDemoHabitsRemote(workspaceId),
        fetchWorkspaceHabitMeta(workspaceId),
      ]);
      if (Array.isArray(seededHabits) && seededHabits.length > 0) {
        const merged = mergeHabitMeta(seededHabits, remoteMeta);
        setHabits(merged);
        saveLocalHabits(merged);
        setSyncStatus("synced");
      } else {
        setSyncStatus(seededHabits !== null ? "synced" : "offline");
      }
    } catch (_) {
      setSyncStatus("offline");
    }
  }, [workspaceId, saveLocalHabits, showToast]);

  const clearAllData = useCallback(async () => {
    setLoading(true);
    try {
      localStorage.setItem(FRESH_START_KEY, "true");
    } catch (_) {}
    const emptyIcons = clearHabitIconsLocal();
    const emptyReminders = clearHabitRemindersLocal();
    saveLocalHabits([]);
    setHabits([]);
    showToast("All Habits Cleared • Fresh Board Ready");
    setLoading(false);

    try {
      const [ok] = await Promise.all([
        clearWorkspaceHabitsRemote(workspaceId),
        saveWorkspaceHabitMeta(emptyIcons, emptyReminders, workspaceId),
      ]);
      setSyncStatus(ok ? "synced" : "offline");
    } catch (_) {
      setSyncStatus("offline");
    }
  }, [workspaceId, saveLocalHabits, showToast]);

  return (
    <HabitsContext.Provider
      value={{
        habits,
        weekDays,
        todayObj,
        selectedDayIso,
        setSelectedDayIso,
        selectedCategory,
        setSelectedCategory,
        activeTab,
        setActiveTab,
        loading,
        fetchHabits,
        createHabit,
        updateHabit,
        deleteHabit,
        moveHabitUp,
        moveHabitDown,
        reorderHabits,
        incrementHabit,
        decrementHabit,
        toggleMatrixCell,
        adjustHabitStreak,
        setManualStreak,
        getCompletedLogDaysCount,
        seedDemo,
        clearAllData,
        userName,
        setUserName,
        goToPreviousWeek,
        goToNextWeek,
        jumpToToday,
        isCurrentWeek,
        weekOffset,
        todayIso,
        tomorrowIso,
        getLogValue,
        getDayCompletionPercent,
        getDayCompletedCount,
        calculateHabitStreak,
        isHabitActiveOnDate: checkIsHabitActive,
        toast: null,
        showToast,
        weekStartDay,
        setWeekStartDay,
        freezeUntil,
        setStreakFreeze,
        isFreezeActive,
        reminderEnabled,
        reminderTime,
        setReminderSettings,
        sendTestNotification,
        exportBackupData,
        importBackup,
        workspaceId,
        syncStatus,
        connectWorkspaceKey,
        syncWithSupabase,
      }}
    >
      {children}
    </HabitsContext.Provider>
  );
}
