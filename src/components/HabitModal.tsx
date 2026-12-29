"use client";

import { useState, useEffect } from "react";
import { useHabits } from "./HabitsProvider";
import { X, ChevronDown, Pencil, Check, Bell, Plus } from "lucide-react";
import { GoalScheduleType, HabitFormData } from "@/lib/types";
import {
  HABIT_COLOR_OPTIONS,
  HABIT_ICON_OPTIONS,
  inferHabitIconId,
} from "@/lib/habitIcons";
import HabitIcon from "./HabitIcon";

interface HabitModalProps {
  isOpen: boolean;
  editHabitId: string | null;
  onClose: () => void;
}

export default function HabitModal({ isOpen, editHabitId, onClose }: HabitModalProps) {
  const {
    habits,
    createHabit,
    updateHabit,
    deleteHabit,
    todayIso,
    tomorrowIso,
    selectedDayIso,
  } = useHabits();

  const [name, setName] = useState("");
  const [category, setCategory] = useState("Deep Work");
  const [isCustomCategory, setIsCustomCategory] = useState(false);
  const [customCategory, setCustomCategory] = useState("");
  const [color, setColor] = useState("#FF4F00");
  const [target, setTarget] = useState(1);
  const [unit, setUnit] = useState("");
  const [manualStreak, setManualStreak] = useState(0);
  const [scheduleType, setScheduleType] = useState<GoalScheduleType>("daily");
  const [scheduledDate, setScheduledDate] = useState(tomorrowIso || "");
  const [startDate, setStartDate] = useState(todayIso || "");
  const [timerMinutes, setTimerMinutes] = useState<number | null>(null);
  const [isCustomTimer, setIsCustomTimer] = useState(false);
  const [customTimerValue, setCustomTimerValue] = useState("");
  const [icon, setIcon] = useState("smile");
  const [isManualIcon, setIsManualIcon] = useState(false);
  const [isIconSheetOpen, setIsIconSheetOpen] = useState(false);
  const [hasReminder, setHasReminder] = useState(false);
  const [remHour, setRemHour] = useState(8);
  const [remMinute, setRemMinute] = useState("00");
  const [remPeriod, setRemPeriod] = useState<"AM" | "PM">("AM");

  // Helper to extract duration from title
  const extractDuration = (title: string): number | null => {
    const m = title.match(/(?:^|\s|\()(\d+(?:\.\d+)?)\s*(?:m|min|mins|minutes)\b/i);
    if (m) {
      const v = parseFloat(m[1]);
      if (!isNaN(v) && v > 0) return Math.round(v);
    }
    const h = title.match(/(?:^|\s|\()(\d+(?:\.\d+)?)\s*(?:h|hr|hrs|hours)\b/i);
    if (h) {
      const v = parseFloat(h[1]);
      if (!isNaN(v) && v > 0) return Math.round(v * 60);
    }
    return null;
  };

  // Aggregate prebuilt + existing custom categories
  const existingCategories = Array.from(
    new Set([
      "Deep Work",
      "Fitness",
      "Learning",
      "Wellness",
      ...habits.map((h) => h.category),
    ])
  );

  useEffect(() => {
    if (editHabitId) {
      const h = habits.find((x) => x.id === editHabitId);
      if (h) {
        setName(h.name);
        setCategory(h.category);
        const isCustom = !["Deep Work", "Fitness", "Learning", "Wellness"].includes(h.category);
        setIsCustomCategory(isCustom);
        setCustomCategory(isCustom ? h.category : "");
        setColor(h.color);
        setTarget(h.target);
        setUnit(h.unit);
        setManualStreak(Math.max(0, h.streak || 0));
        setStartDate(h.startDate || todayIso);
        setScheduleType(h.scheduleType || (h.startDate === tomorrowIso ? "schedule" : "daily"));
        setScheduledDate(h.scheduledDate || h.startDate || tomorrowIso);
        if (h.timerMinutes && h.timerMinutes > 0) {
          setTimerMinutes(h.timerMinutes);
          setIsCustomTimer(![5, 10, 15, 20, 25, 30, 45, 60].includes(h.timerMinutes));
          setCustomTimerValue(String(h.timerMinutes));
        } else {
          setTimerMinutes(null);
          setIsCustomTimer(false);
          setCustomTimerValue("");
        }
        setIcon(h.icon || inferHabitIconId(h.name, h.category));
        setIsManualIcon(Boolean(h.icon));
        setIsIconSheetOpen(false);
        if (h.reminderTime && /^([01]\d|2[0-3]):[0-5]\d$/.test(h.reminderTime)) {
          const [hStr, mStr] = h.reminderTime.split(":");
          const h24 = parseInt(hStr, 10);
          setHasReminder(true);
          setRemPeriod(h24 >= 12 ? "PM" : "AM");
          setRemHour(h24 % 12 === 0 ? 12 : h24 % 12);
          setRemMinute(mStr);
        } else {
          setHasReminder(false);
          setRemHour(8);
          setRemMinute("00");
          setRemPeriod("AM");
        }
      }
    } else {
      const defaultDate = selectedDayIso || todayIso;
      setName("");
      setCategory("Deep Work");
      setIsCustomCategory(false);
      setCustomCategory("");
      setColor("#FF5A5F");
      setTarget(1);
      setUnit("");
      setManualStreak(0);
      setStartDate(defaultDate);
      setScheduleType("daily");
      setScheduledDate(defaultDate);
      setTimerMinutes(null);
      setIsCustomTimer(false);
      setCustomTimerValue("");
      setIcon("smile");
      setIsManualIcon(false);
      setIsIconSheetOpen(false);
      setHasReminder(false);
      setRemHour(8);
      setRemMinute("00");
      setRemPeriod("AM");
    }
  }, [editHabitId, habits, isOpen, todayIso, tomorrowIso, selectedDayIso]);

  if (!isOpen) return null;

  const handleNameChange = (val: string) => {
    setName(val);
    if (!editHabitId && !isManualIcon) {
      setIcon(inferHabitIconId(val, isCustomCategory ? customCategory : category));
    }
    if (!editHabitId && !isCustomTimer) {
      const detected = extractDuration(val);
      if (detected) {
        setTimerMinutes(detected);
        if (![5, 10, 15, 20, 25, 30, 45, 60].includes(detected)) {
          setIsCustomTimer(true);
          setCustomTimerValue(String(detected));
        }
      }
    }
  };

  const isDuplicateName = habits.some(
    (h) =>
      h.id !== editHabitId &&
      h.name.trim().toLowerCase() === name.trim().toLowerCase()
  );

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim() || isDuplicateName) return;

    const finalCategory = isCustomCategory
      ? (customCategory.trim() || "General")
      : category;

    const activeTimer = isCustomTimer
      ? parseInt(customTimerValue, 10) || null
      : timerMinutes;

    const defaultDate = selectedDayIso || todayIso;

    const finalStartDate =
      scheduleType === "daily"
        ? (startDate || defaultDate)
        : scheduleType === "schedule"
        ? (scheduledDate || defaultDate)
        : defaultDate;

    const finalScheduledDate =
      scheduleType === "schedule"
        ? (scheduledDate || defaultDate)
        : scheduleType === "today"
        ? defaultDate
        : undefined;

    let finalReminderTime: string | null = null;
    if (hasReminder) {
      let h24 = remHour % 12;
      if (remPeriod === "PM") h24 += 12;
      finalReminderTime = `${String(h24).padStart(2, "0")}:${remMinute}`;
    }

    const data: HabitFormData = {
      name: name.trim(),
      category: finalCategory,
      color,
      icon,
      target: Math.max(1, target),
      unit: unit.trim() || (activeTimer ? "session" : "step"),
      streak: Math.max(0, Math.floor(manualStreak || 0)),
      timerMinutes: activeTimer && activeTimer > 0 ? activeTimer : undefined,
      startDate: finalStartDate,
      scheduleType,
      scheduledDate: finalScheduledDate,
      reminderTime: finalReminderTime,
    };

    if (editHabitId) {
      await updateHabit(editHabitId, data);
    } else {
      await createHabit(data);
    }
    onClose();
  };

  const handleDelete = async () => {
    if (!editHabitId) return;
    await deleteHabit(editHabitId);
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/75 backdrop-blur-sm p-0 sm:p-4">
      <div className="relative w-full max-w-[440px] bg-white dark:bg-[#0D0E12] border-t sm:border border-zinc-200 dark:border-zinc-800 rounded-t-[32px] sm:rounded-3xl p-4 sm:p-5 shadow-2xl animate-pop max-h-[92dvh] overflow-y-auto pb-[max(1.75rem,env(safe-area-inset-bottom,1.5rem))]">
        {/* iOS Drag Handle */}
        <div className="w-10 h-1 bg-zinc-300 dark:bg-zinc-700 rounded-full mx-auto mb-3 sm:hidden" />

        {/* Modal Header */}
        <div className="flex items-center justify-between pb-2.5 border-b border-zinc-100 dark:border-zinc-800/80">
          <div>
            <span className="text-[9.5px] font-mono uppercase tracking-widest text-[#FF4F00] font-bold">
              HABIT CONFIG
            </span>
            <h3 className="text-base sm:text-lg font-black tracking-tight text-zinc-900 dark:text-white">
              {editHabitId ? "Edit Habit" : "New Habit"}
            </h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close"
            className="p-1.5 rounded-xl bg-zinc-100 hover:bg-zinc-200 dark:bg-[#14161B] dark:hover:bg-zinc-800 text-zinc-500 hover:text-zinc-900 dark:hover:text-white transition-colors"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Centered Habit Profile Badge (Icon & Color Picker Trigger) */}
        <div className="flex flex-col items-center justify-center pt-4 pb-1">
          <button
            type="button"
            onClick={() => setIsIconSheetOpen(true)}
            aria-label="Choose habit icon and color"
            className="group relative w-20 h-20 rounded-[22px] flex items-center justify-center transition-transform active:scale-95 cursor-pointer border"
            style={{
              backgroundColor: `${color}24`,
              borderColor: `${color}35`,
              color,
            }}
          >
            <HabitIcon
              iconId={icon}
              name={name}
              category={category}
              className="w-10 h-10 transition-transform group-hover:scale-105"
            />
            <span className="absolute -bottom-1.5 -right-1.5 w-7 h-7 rounded-full bg-[#2D7FF9] text-white border-2 border-white dark:border-[#0D0E12] flex items-center justify-center shadow-md">
              <Pencil className="w-3.5 h-3.5" />
            </span>
          </button>
          <span className="mt-2 text-[10px] font-mono uppercase tracking-wider text-zinc-400">
            Tap to customize icon & color
          </span>
        </div>

        <form onSubmit={handleSubmit} className="space-y-3 mt-2">
          {/* Row 1: Habit Name */}
          <div>
            <div className="flex items-center justify-between mb-1">
              <label className="block text-[10px] font-mono uppercase text-zinc-500 dark:text-zinc-400 font-bold">
                Habit Name *
              </label>
              {isDuplicateName && (
                <span className="text-[10px] font-mono font-bold text-rose-500 flex items-center gap-1 animate-pulse">
                  Already Exists
                </span>
              )}
            </div>
            <input
              type="text"
              required
              value={name}
              onChange={(e) => handleNameChange(e.target.value)}
              placeholder="e.g., Read 10 pages"
              className={`w-full px-3 py-2.5 rounded-xl bg-zinc-50 dark:bg-[#14161B] border text-[15px] sm:text-sm font-medium focus:outline-none text-zinc-900 dark:text-white transition-colors ${
                isDuplicateName
                  ? "border-rose-500 focus:border-rose-500 ring-1 ring-rose-500/20"
                  : "border-zinc-200 dark:border-zinc-800 focus:border-[#FF4F00]"
              }`}
            />
            {isDuplicateName && (
              <p className="text-[10.5px] font-mono text-rose-500 mt-1 leading-tight animate-pop">
                A habit with this name already exists. Please choose a different name.
              </p>
            )}
          </div>

          {/* Row 2: Category */}
          <div>
            <label className="block text-[10px] font-mono uppercase text-zinc-500 dark:text-zinc-400 mb-1 font-bold">
              Category
            </label>
            <div className="relative">
              <select
                value={isCustomCategory ? "__CUSTOM__" : category}
                onChange={(e) => {
                  if (e.target.value === "__CUSTOM__") {
                    setIsCustomCategory(true);
                  } else {
                    setIsCustomCategory(false);
                    setCategory(e.target.value);
                    if (!editHabitId && !isManualIcon) {
                      setIcon(inferHabitIconId(name, e.target.value));
                    }
                  }
                }}
                className="w-full appearance-none pl-3 pr-8 py-2 rounded-xl bg-zinc-50 dark:bg-[#14161B] border border-zinc-200 dark:border-zinc-800 text-[15px] sm:text-sm font-medium focus:outline-none focus:border-[#FF4F00] text-zinc-900 dark:text-white"
              >
                {existingCategories.map((cat) => (
                  <option key={cat} value={cat}>
                    {cat}
                  </option>
                ))}
                <option value="__CUSTOM__">Custom</option>
              </select>
              <ChevronDown className="w-4 h-4 text-zinc-400 absolute right-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            </div>

            {/* Inline Custom Category input */}
            {isCustomCategory && (
              <div className="mt-1.5 animate-pop">
                <input
                  type="text"
                  required
                  value={customCategory}
                  onChange={(e) => setCustomCategory(e.target.value)}
                  placeholder="Category name"
                  className="w-full px-2.5 py-1.5 rounded-lg bg-zinc-50 dark:bg-[#14161B] border border-[#FF4F00]/50 text-[15px] sm:text-sm font-medium focus:outline-none focus:border-[#FF4F00] text-zinc-900 dark:text-white"
                />
              </div>
            )}
          </div>

          {/* Row 3: Habit Schedule Dropdown & Focus Timer Dropdown */}
          <div className="grid grid-cols-2 gap-2.5">
            {/* Habit Schedule Dropdown */}
            <div>
              <label className="block text-[10px] font-mono uppercase text-zinc-500 dark:text-zinc-400 mb-1 font-bold">
                Schedule
              </label>
              <div className="relative">
                <select
                  value={scheduleType}
                  onChange={(e) => {
                    const val = e.target.value as GoalScheduleType;
                    setScheduleType(val);
                    const defaultDate = selectedDayIso || todayIso;
                    if (val === "today") {
                      setStartDate(defaultDate);
                      setScheduledDate(defaultDate);
                    } else if (val === "daily") {
                      setStartDate(defaultDate);
                    } else if (val === "schedule") {
                      if (!scheduledDate) {
                        setScheduledDate(defaultDate);
                      }
                    }
                  }}
                  className="w-full appearance-none pl-3 pr-8 py-2 rounded-xl bg-zinc-50 dark:bg-[#14161B] border border-zinc-200 dark:border-zinc-800 text-[15px] sm:text-sm font-medium focus:outline-none focus:border-[#FF4F00] text-zinc-900 dark:text-white"
                >
                  <option value="daily">Daily</option>
                  <option value="today">
                    {selectedDayIso === todayIso ? "Today" : `Selected Day (${selectedDayIso})`}
                  </option>
                  <option value="schedule">Schedule Date</option>
                </select>
                <ChevronDown className="w-4 h-4 text-zinc-400 absolute right-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
              </div>

              {/* Only show date picker on scheduled date */}
              {scheduleType === "schedule" && (
                <div className="mt-1.5 animate-pop">
                  <input
                    type="date"
                    value={scheduledDate}
                    onChange={(e) => setScheduledDate(e.target.value)}
                    required
                    className="w-full px-2 py-1 rounded-lg bg-zinc-50 dark:bg-[#14161B] border border-[#FF4F00]/60 text-[12.5px] font-mono font-medium focus:outline-none focus:border-[#FF4F00] text-zinc-900 dark:text-white"
                  />
                </div>
              )}
            </div>

            {/* Timer Dropdown */}
            <div>
              <label className="block text-[10px] font-mono uppercase text-zinc-500 dark:text-zinc-400 mb-1 font-bold">
                Timer
              </label>
              <div className="relative">
                <select
                  value={
                    isCustomTimer
                      ? "__CUSTOM__"
                      : timerMinutes && [5, 10, 15, 20, 25, 30, 45, 60].includes(timerMinutes)
                      ? String(timerMinutes)
                      : timerMinutes
                      ? "__CUSTOM__"
                      : "0"
                  }
                  onChange={(e) => {
                    const val = e.target.value;
                    if (val === "0") {
                      setIsCustomTimer(false);
                      setTimerMinutes(null);
                    } else if (val === "__CUSTOM__") {
                      setIsCustomTimer(true);
                      if (!customTimerValue) setCustomTimerValue("30");
                    } else {
                      setIsCustomTimer(false);
                      setTimerMinutes(parseInt(val, 10));
                    }
                  }}
                  className="w-full appearance-none pl-3 pr-8 py-2 rounded-xl bg-zinc-50 dark:bg-[#14161B] border border-zinc-200 dark:border-zinc-800 text-[15px] sm:text-sm font-medium focus:outline-none focus:border-[#FF4F00] text-zinc-900 dark:text-white"
                >
                  <option value="0">Off</option>
                  <option value="5">5 Minutes</option>
                  <option value="10">10 Minutes</option>
                  <option value="15">15 Minutes</option>
                  <option value="20">20 Minutes</option>
                  <option value="25">25 Minutes</option>
                  <option value="30">30 Minutes</option>
                  <option value="45">45 Minutes</option>
                  <option value="60">60 Minutes</option>
                  <option value="__CUSTOM__">Custom</option>
                </select>
                <ChevronDown className="w-4 h-4 text-zinc-400 absolute right-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
              </div>

              {/* Inline Custom Timer Minutes Input */}
              {isCustomTimer && (
                <div className="mt-1.5 flex items-center gap-1.5 animate-pop">
                  <input
                    type="number"
                    min="1"
                    max="360"
                    value={customTimerValue}
                    onChange={(e) => setCustomTimerValue(e.target.value)}
                    placeholder="Mins"
                    className="w-full px-2.5 py-1.5 rounded-lg bg-zinc-50 dark:bg-[#14161B] border border-[#FF4F00]/60 text-[15px] sm:text-sm font-mono font-bold text-zinc-900 dark:text-white focus:outline-none focus:border-[#FF4F00]"
                  />
                  <span className="text-[10px] font-mono text-zinc-400">min</span>
                </div>
              )}
            </div>
          </div>

          {/* Row 4: Daily Target Steps & Unit Label */}
          <div className="grid grid-cols-2 gap-2.5">
            {/* Daily Target Steps with - and + */}
            <div>
              <div className="flex items-center justify-between mb-1">
                <label className="block text-[10px] font-mono uppercase text-zinc-500 dark:text-zinc-400 font-bold">
                  Daily Target
                </label>
                <span className="text-[9.5px] font-mono text-zinc-400">
                  {target === 1 ? "1 check" : `${target} steps`}
                </span>
              </div>
              <div className="flex items-center gap-1">
                <button
                  type="button"
                  onClick={() => setTarget((t) => Math.max(1, t - 1))}
                  className="w-9 h-9 rounded-xl bg-zinc-100 dark:bg-zinc-800 text-zinc-700 dark:text-zinc-300 hover:bg-zinc-200 dark:hover:bg-zinc-700 font-mono text-base font-bold flex items-center justify-center transition-colors shrink-0"
                >
                  -
                </button>
                <input
                  type="number"
                  min="1"
                  max="50"
                  value={target}
                  onChange={(e) => setTarget(Math.max(1, parseInt(e.target.value, 10) || 1))}
                  required
                  className="w-full h-9 py-1 text-center rounded-xl bg-zinc-50 dark:bg-zinc-950 border border-zinc-200 dark:border-zinc-800 text-[15px] sm:text-sm font-mono font-bold focus:outline-none focus:border-[#FF4F00] text-zinc-900 dark:text-white"
                />
                <button
                  type="button"
                  onClick={() => setTarget((t) => Math.min(50, t + 1))}
                  className="w-9 h-9 rounded-xl bg-zinc-100 dark:bg-zinc-800 text-zinc-700 dark:text-zinc-300 hover:bg-zinc-200 dark:hover:bg-zinc-700 font-mono text-base font-bold flex items-center justify-center transition-colors shrink-0"
                >
                  +
                </button>
              </div>
            </div>

            {/* Unit Label Input */}
            <div>
              <label className="block text-[10px] font-mono uppercase text-zinc-500 dark:text-zinc-400 mb-1 font-bold">
                Unit Label
              </label>
              <input
                type="text"
                value={unit}
                onChange={(e) => setUnit(e.target.value)}
                placeholder="pages, sets, reps, km"
                className="w-full h-9 px-2.5 rounded-xl bg-zinc-50 dark:bg-zinc-950 border border-zinc-200 dark:border-zinc-800 text-[15px] sm:text-sm font-medium focus:outline-none focus:border-[#FF4F00] text-zinc-900 dark:text-white"
              />
              <div className="flex items-center gap-1 mt-1">
                {["pages", "sets", "reps", "km"].map((u) => (
                  <button
                    key={u}
                    type="button"
                    onClick={() => setUnit(u)}
                    className={`flex-1 py-0.5 rounded text-[9.5px] font-mono text-center transition-colors ${
                      unit.toLowerCase() === u
                        ? "bg-[#FF4F00] text-white font-bold"
                        : "bg-zinc-100 hover:bg-zinc-200 dark:bg-zinc-800 text-zinc-500 dark:text-zinc-400"
                    }`}
                  >
                    {u}
                  </button>
                ))}
              </div>
            </div>
          </div>

          {/* Row 4.5: Reminder with AM / PM Time Selector */}
          <div>
            <label className="block text-[10px] font-mono uppercase text-zinc-500 dark:text-zinc-400 mb-1 font-bold">
              Reminder
            </label>
            {!hasReminder ? (
              <button
                type="button"
                onClick={() => {
                  setHasReminder(true);
                  if (
                    typeof window !== "undefined" &&
                    "Notification" in window &&
                    Notification.permission === "default"
                  ) {
                    void Notification.requestPermission();
                  }
                }}
                className="inline-flex items-center gap-2 px-3.5 py-2 rounded-xl bg-zinc-50 dark:bg-[#14161B] border border-zinc-200 dark:border-zinc-800 hover:border-[#FF4F00] text-xs font-semibold text-zinc-700 dark:text-zinc-200 transition-colors cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5 text-[#FF4F00]" />
                <span>Add reminder</span>
              </button>
            ) : (
              <div className="flex items-center justify-between gap-2 p-2 rounded-xl bg-zinc-50 dark:bg-[#14161B] border border-zinc-200 dark:border-zinc-800 animate-pop">
                <div className="flex items-center gap-1.5">
                  <Bell className="w-4 h-4 text-[#FF4F00] shrink-0 ml-1" />
                  <select
                    aria-label="Reminder hour"
                    value={remHour}
                    onChange={(e) => setRemHour(parseInt(e.target.value, 10))}
                    className="px-2 py-1 rounded-lg bg-white dark:bg-[#0D0E12] border border-zinc-200 dark:border-zinc-700 text-xs font-mono font-bold text-zinc-900 dark:text-white focus:outline-none focus:border-[#FF4F00]"
                  >
                    {[12, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11].map((hr) => (
                      <option key={hr} value={hr}>
                        {String(hr).padStart(2, "0")}
                      </option>
                    ))}
                  </select>
                  <span className="text-xs font-mono font-bold text-zinc-400">:</span>
                  <select
                    aria-label="Reminder minute"
                    value={remMinute}
                    onChange={(e) => setRemMinute(e.target.value)}
                    className="px-2 py-1 rounded-lg bg-white dark:bg-[#0D0E12] border border-zinc-200 dark:border-zinc-700 text-xs font-mono font-bold text-zinc-900 dark:text-white focus:outline-none focus:border-[#FF4F00]"
                  >
                    {Array.from({ length: 60 }, (_, i) => String(i).padStart(2, "0")).map((mm) => (
                      <option key={mm} value={mm}>
                        {mm}
                      </option>
                    ))}
                  </select>
                  <div className="inline-flex rounded-lg bg-white dark:bg-[#0D0E12] border border-zinc-200 dark:border-zinc-700 p-0.5 ml-1">
                    {(["AM", "PM"] as const).map((period) => (
                      <button
                        key={period}
                        type="button"
                        onClick={() => setRemPeriod(period)}
                        className={`px-2 py-0.5 rounded-md text-[11px] font-mono font-bold transition-colors cursor-pointer ${
                          remPeriod === period
                            ? "bg-[#FF4F00] text-white"
                            : "text-zinc-500 dark:text-zinc-400 hover:text-zinc-900 dark:hover:text-white"
                        }`}
                      >
                        {period}
                      </button>
                    ))}
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() => setHasReminder(false)}
                  aria-label="Remove reminder"
                  title="Remove reminder"
                  className="p-1.5 rounded-lg text-zinc-400 hover:text-rose-500 hover:bg-zinc-200/70 dark:hover:bg-white/[0.06] transition-colors cursor-pointer"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              </div>
            )}
          </div>

          {/* Row 5: Action Buttons */}
          <div className="pt-2 flex items-center gap-2">
            {editHabitId && (
              <button
                type="button"
                onClick={handleDelete}
                className="px-4 py-3 rounded-2xl bg-rose-500/10 text-rose-500 hover:bg-rose-500/20 font-mono text-xs font-bold uppercase tracking-wider transition-colors shrink-0"
              >
                Delete
              </button>
            )}
            <button
              type="submit"
              disabled={Boolean(isDuplicateName) || !name.trim()}
              className={`flex-1 py-3 rounded-2xl font-mono text-xs font-bold uppercase tracking-widest transition-all shadow-md ${
                isDuplicateName || !name.trim()
                  ? "bg-zinc-200 dark:bg-zinc-800 text-zinc-400 cursor-not-allowed"
                  : "bg-zinc-900 dark:bg-white text-white dark:text-zinc-900 hover:opacity-90 active:scale-[0.98]"
              }`}
            >
              {isDuplicateName ? "Habit Already Exists" : "Save Habit"}
            </button>
          </div>
        </form>
      </div>

      {/* Icon & Color Bottom Sheet */}
      {isIconSheetOpen && (
        <div
          className="fixed inset-0 z-[60] flex items-end sm:items-center justify-center bg-black/60 backdrop-blur-[2px] p-0 sm:p-4"
          onClick={() => setIsIconSheetOpen(false)}
        >
          <div
            className="w-full max-w-[440px] bg-white dark:bg-[#14161B] border-t sm:border border-zinc-200 dark:border-white/[0.08] rounded-t-[32px] sm:rounded-3xl p-5 shadow-2xl animate-pop max-h-[85dvh] flex flex-col pb-[max(1.5rem,env(safe-area-inset-bottom,1.25rem))]"
            onClick={(e) => e.stopPropagation()}
          >
            {/* Drag Handle */}
            <div className="w-10 h-1 bg-zinc-300 dark:bg-zinc-700 rounded-full mx-auto mb-3.5" />

            <h4 className="text-lg font-extrabold tracking-tight text-zinc-900 dark:text-white mb-4">
              Icon &amp; color
            </h4>

            {/* Color Swatches (12 circles, 2 rows of 6) */}
            <div className="mb-5">
              <p className="text-xs font-semibold text-zinc-500 dark:text-zinc-400 mb-3">
                Color
              </p>
              <div className="grid grid-cols-6 gap-3 justify-items-center">
                {HABIT_COLOR_OPTIONS.map((c) => {
                  const selected = color.toLowerCase() === c.hex.toLowerCase();
                  return (
                    <button
                      key={c.hex}
                      type="button"
                      title={c.label}
                      aria-label={c.label}
                      onClick={() => setColor(c.hex)}
                      className={`w-11 h-11 rounded-full flex items-center justify-center transition-transform active:scale-95 cursor-pointer ${
                        selected
                          ? "ring-2 ring-zinc-900 dark:ring-white ring-offset-2 ring-offset-white dark:ring-offset-[#14161B] scale-105"
                          : "hover:scale-105"
                      }`}
                      style={{ backgroundColor: c.hex }}
                    >
                      {selected && (
                        <Check className="w-5 h-5 text-zinc-950 stroke-[2.8]" />
                      )}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Icon Grid (6 columns, scrollable) */}
            <div className="flex-1 min-h-0 flex flex-col mb-4">
              <p className="text-xs font-semibold text-zinc-500 dark:text-zinc-400 mb-2.5">
                Icon
              </p>
              <div className="overflow-y-auto pr-1 grid grid-cols-6 gap-2 max-h-[250px]">
                {HABIT_ICON_OPTIONS.map((opt) => {
                  const isSelected = icon === opt.id;
                  return (
                    <button
                      key={opt.id}
                      type="button"
                      title={opt.label}
                      aria-label={opt.label}
                      onClick={() => {
                        setIcon(opt.id);
                        setIsManualIcon(true);
                      }}
                      className={`h-12 rounded-2xl flex items-center justify-center transition-all cursor-pointer ${
                        isSelected
                          ? "scale-105"
                          : "text-zinc-500 dark:text-zinc-400 hover:bg-zinc-100 dark:hover:bg-white/[0.06] hover:text-zinc-900 dark:hover:text-white"
                      }`}
                      style={
                        isSelected
                          ? {
                              backgroundColor: `${color}26`,
                              color,
                            }
                          : undefined
                      }
                    >
                      <HabitIcon iconId={opt.id} className="w-6 h-6" />
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Done Button */}
            <button
              type="button"
              onClick={() => setIsIconSheetOpen(false)}
              className="w-full py-3.5 rounded-full bg-[#2D7FF9] hover:bg-[#1E6CE5] text-white text-sm font-bold tracking-wide transition-all active:scale-[0.99] shadow-lg shadow-[#2D7FF9]/25 cursor-pointer"
            >
              Done
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
