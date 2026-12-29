"use client";

import { useState } from "react";
import { Habit } from "@/lib/types";
import { formatLocalIso, parseLocalIso } from "@/lib/dates";
import { getCompletedLogDates, useHabits } from "./HabitsProvider";
import HabitIcon from "./HabitIcon";
import { ArrowLeft, ChevronLeft, ChevronRight, Flame, Trophy } from "lucide-react";

interface HabitDetailViewProps {
  habit: Habit;
  onBack: () => void;
}

const FULL_MONTHS = [
  "January",
  "February",
  "March",
  "April",
  "May",
  "June",
  "July",
  "August",
  "September",
  "October",
  "November",
  "December",
];

const SHORT_MONTHS = [
  "Jan",
  "Feb",
  "Mar",
  "Apr",
  "May",
  "Jun",
  "Jul",
  "Aug",
  "Sep",
  "Oct",
  "Nov",
  "Dec",
];

function computeBestStreak(habit: Habit, todayIso: string, currentStreak: number): number {
  const completedDates = Array.from(getCompletedLogDates(habit, todayIso)).sort();
  let longestRun = 0;
  let activeRun = 0;
  let prevTime: number | null = null;

  completedDates.forEach((iso) => {
    const time = parseLocalIso(iso).getTime();
    if (prevTime !== null && Math.round((time - prevTime) / 86400000) === 1) {
      activeRun += 1;
    } else {
      activeRun = 1;
    }
    if (activeRun > longestRun) longestRun = activeRun;
    prevTime = time;
  });

  const baseManual = Math.max(0, habit.streak || 0);
  return Math.max(currentStreak, longestRun + baseManual);
}

export default function HabitDetailView({ habit, onBack }: HabitDetailViewProps) {
  const { calculateHabitStreak, getLogValue, isHabitActiveOnDate, toggleMatrixCell, todayIso } =
    useHabits();

  const todayDate = parseLocalIso(todayIso);
  const [calMonthDate, setCalMonthDate] = useState(
    () => new Date(todayDate.getFullYear(), todayDate.getMonth(), 1, 12, 0, 0)
  );

  const currentStreak = calculateHabitStreak(habit);
  const bestStreak = computeBestStreak(habit, todayIso, currentStreak);
  const completedSet = getCompletedLogDates(habit, todayIso);
  const totalCompletions = completedSet.size;

  // 30-day completion rate ending today
  let active30 = 0;
  let done30 = 0;
  for (let i = 29; i >= 0; i--) {
    const d = new Date(todayDate);
    d.setDate(todayDate.getDate() - i);
    const iso = formatLocalIso(d);
    if (isHabitActiveOnDate(habit, iso)) {
      active30 += 1;
      if (getLogValue(habit, iso) >= habit.target) {
        done30 += 1;
      }
    }
  }
  const rate30 = active30 > 0 ? Math.round((done30 / active30) * 100) : 0;

  // 14-week (98-day) Mon–Sun Activity grid ending with current week
  const jsDay = todayDate.getDay(); // 0=Sun..6=Sat
  const offsetFromMon = jsDay === 0 ? 6 : jsDay - 1;
  const currentWeekMonday = new Date(todayDate);
  currentWeekMonday.setDate(todayDate.getDate() - offsetFromMon);

  const totalWeeks = 14;
  const gridStart = new Date(currentWeekMonday);
  gridStart.setDate(currentWeekMonday.getDate() - (totalWeeks - 1) * 7);

  const weeks: { monthLabel: string; days: { iso: string; isFuture: boolean; ratio: number; value: number }[] }[] = [];
  let lastLabeledMonth = -1;

  for (let w = 0; w < totalWeeks; w++) {
    const weekStart = new Date(gridStart);
    weekStart.setDate(gridStart.getDate() + w * 7);

    const colMonth = weekStart.getMonth();
    const monthLabel = colMonth !== lastLabeledMonth ? SHORT_MONTHS[colMonth] : "";
    if (monthLabel) lastLabeledMonth = colMonth;

    const days = [];
    for (let r = 0; r < 7; r++) {
      const cellDate = new Date(weekStart);
      cellDate.setDate(weekStart.getDate() + r);
      const iso = formatLocalIso(cellDate);
      const isFuture = iso > todayIso;
      const value = isFuture ? 0 : getLogValue(habit, iso);
      const ratio = !isFuture && habit.target > 0 ? Math.min(1, value / habit.target) : 0;
      days.push({ iso, isFuture, ratio, value });
    }
    weeks.push({ monthLabel, days });
  }

  const scheduleLabel =
    habit.scheduleType === "today"
      ? "Today only"
      : habit.scheduleType === "schedule"
      ? `Scheduled: ${habit.scheduledDate || habit.startDate}`
      : "Every day";

  const getCellStyle = (ratio: number, isFuture: boolean) => {
    if (isFuture || ratio <= 0) return undefined;
    if (ratio >= 1) return { backgroundColor: habit.color };
    if (ratio >= 0.5) return { backgroundColor: `${habit.color}99` };
    return { backgroundColor: `${habit.color}55` };
  };

  return (
    <div className="space-y-4 pt-3 px-4 sm:px-6 pb-8 animate-pop">
      {/* Back Button */}
      <button
        type="button"
        onClick={onBack}
        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-white dark:bg-black border border-zinc-200 dark:border-zinc-800 text-xs font-mono font-bold uppercase tracking-wider text-zinc-700 dark:text-zinc-300 hover:border-[#FF4F00] hover:text-[#FF4F00] transition-colors cursor-pointer"
      >
        <ArrowLeft className="w-3.5 h-3.5" />
        <span>Back to Streaks</span>
      </button>

      {/* Habit Header */}
      <div className="flex items-center gap-3.5 pt-1">
        <div
          className="w-14 h-14 rounded-2xl flex items-center justify-center shrink-0"
          style={{
            backgroundColor: `${habit.color}22`,
            color: habit.color,
          }}
        >
          <HabitIcon
            iconId={habit.icon}
            name={habit.name}
            category={habit.category}
            className="w-7 h-7"
          />
        </div>
        <div className="min-w-0">
          <h2 className="text-xl sm:text-2xl font-extrabold tracking-tight text-zinc-900 dark:text-white truncate">
            {habit.name}
          </h2>
          <p className="text-xs sm:text-sm text-zinc-500 dark:text-zinc-400 font-medium mt-0.5">
            {scheduleLabel}
          </p>
        </div>
      </div>

      {/* 2x2 KPI Stats Grid */}
      <div className="grid grid-cols-2 gap-3">
        <div className="bg-white dark:bg-black border border-zinc-200 dark:border-zinc-800 rounded-2xl p-4 shadow-xs">
          <div className="flex items-center gap-2 text-lg sm:text-xl font-extrabold text-zinc-900 dark:text-white">
            <Flame className="w-5 h-5 text-amber-500 fill-amber-500 shrink-0" />
            <span>
              {currentStreak} {currentStreak === 1 ? "day" : "days"}
            </span>
          </div>
          <span className="text-xs text-zinc-500 dark:text-zinc-400 font-medium block mt-1.5">
            Current streak
          </span>
        </div>

        <div className="bg-white dark:bg-black border border-zinc-200 dark:border-zinc-800 rounded-2xl p-4 shadow-xs">
          <div className="flex items-center gap-2 text-lg sm:text-xl font-extrabold text-zinc-900 dark:text-white">
            <Trophy className="w-5 h-5 text-amber-400 shrink-0" />
            <span>
              {bestStreak} {bestStreak === 1 ? "day" : "days"}
            </span>
          </div>
          <span className="text-xs text-zinc-500 dark:text-zinc-400 font-medium block mt-1.5">
            Best streak
          </span>
        </div>

        <div className="bg-white dark:bg-black border border-zinc-200 dark:border-zinc-800 rounded-2xl p-4 shadow-xs">
          <div className="text-xl sm:text-2xl font-extrabold text-zinc-900 dark:text-white">
            {rate30}%
          </div>
          <span className="text-xs text-zinc-500 dark:text-zinc-400 font-medium block mt-1.5">
            30-day rate
          </span>
        </div>

        <div className="bg-white dark:bg-black border border-zinc-200 dark:border-zinc-800 rounded-2xl p-4 shadow-xs">
          <div className="text-xl sm:text-2xl font-extrabold text-zinc-900 dark:text-white">
            {totalCompletions}
          </div>
          <span className="text-xs text-zinc-500 dark:text-zinc-400 font-medium block mt-1.5">
            Total completions
          </span>
        </div>
      </div>

      {/* Activity Heatmap Card */}
      <div className="bg-white dark:bg-black border border-zinc-200 dark:border-zinc-800 rounded-2xl p-4 shadow-xs">
        <h3 className="text-sm sm:text-base font-bold text-zinc-900 dark:text-white mb-3">
          Activity
        </h3>

        {/* Month Labels Row */}
        <div className="grid grid-cols-14 gap-1 sm:gap-1.5 mb-1.5 text-[10px] font-medium text-zinc-400">
          {weeks.map((w, idx) => (
            <span key={idx} className="truncate text-center">
              {w.monthLabel}
            </span>
          ))}
        </div>

        {/* 14 Weeks x 7 Days Grid */}
        <div className="grid grid-cols-14 gap-1 sm:gap-1.5">
          {weeks.map((w, wIdx) => (
            <div key={wIdx} className="flex flex-col gap-1 sm:gap-1.5">
              {w.days.map((day) => (
                <div
                  key={day.iso}
                  title={`${day.iso}: ${day.value}/${habit.target} ${habit.unit}`}
                  className={`aspect-square w-full rounded-[4px] transition-colors ${
                    day.isFuture
                      ? "bg-zinc-100/50 dark:bg-zinc-900/40"
                      : day.ratio <= 0
                      ? "bg-zinc-100 dark:bg-zinc-900"
                      : ""
                  }`}
                  style={getCellStyle(day.ratio, day.isFuture)}
                />
              ))}
            </div>
          ))}
        </div>

        {/* Legend */}
        <div className="mt-3.5 flex items-center justify-end gap-1.5 text-[10px] font-medium text-zinc-400">
          <span>Less</span>
          <span className="w-3 h-3 rounded-[3px] bg-zinc-100 dark:bg-zinc-900 inline-block" />
          <span
            className="w-3 h-3 rounded-[3px] inline-block"
            style={{ backgroundColor: `${habit.color}38` }}
          />
          <span
            className="w-3 h-3 rounded-[3px] inline-block"
            style={{ backgroundColor: `${habit.color}70` }}
          />
          <span
            className="w-3 h-3 rounded-[3px] inline-block"
            style={{ backgroundColor: `${habit.color}AA` }}
          />
          <span
            className="w-3 h-3 rounded-[3px] inline-block"
            style={{ backgroundColor: habit.color }}
          />
          <span>More</span>
        </div>
      </div>

      {/* Monthly Calendar Card */}
      {(() => {
        const calYear = calMonthDate.getFullYear();
        const calMonth = calMonthDate.getMonth();
        const firstOfMonth = new Date(calYear, calMonth, 1, 12, 0, 0);
        const daysInMonth = new Date(calYear, calMonth + 1, 0, 12, 0, 0).getDate();
        const jsFirstDay = firstOfMonth.getDay(); // 0=Sun..6=Sat
        const leadingBlanks = jsFirstDay === 0 ? 6 : jsFirstDay - 1; // Mon-start

        const calendarCells: (null | { dayNum: number; iso: string })[] = [];
        for (let b = 0; b < leadingBlanks; b++) calendarCells.push(null);
        for (let d = 1; d <= daysInMonth; d++) {
          const iso = `${calYear}-${String(calMonth + 1).padStart(2, "0")}-${String(d).padStart(
            2,
            "0"
          )}`;
          calendarCells.push({ dayNum: d, iso });
        }

        const isNextMonthFuture =
          calYear > todayDate.getFullYear() ||
          (calYear === todayDate.getFullYear() && calMonth >= todayDate.getMonth());

        return (
          <div className="bg-white dark:bg-black border border-zinc-200 dark:border-zinc-800 rounded-2xl p-4 shadow-xs">
            {/* Month Header */}
            <div className="flex items-center justify-between mb-4">
              <button
                type="button"
                onClick={() =>
                  setCalMonthDate(new Date(calYear, calMonth - 1, 1, 12, 0, 0))
                }
                aria-label="Previous month"
                className="p-2 rounded-xl text-zinc-500 hover:text-zinc-900 dark:text-zinc-400 dark:hover:text-white hover:bg-zinc-100 dark:hover:bg-zinc-900 transition-colors cursor-pointer"
              >
                <ChevronLeft className="w-4 h-4" />
              </button>

              <h3 className="text-sm sm:text-base font-bold text-zinc-900 dark:text-white">
                {FULL_MONTHS[calMonth]} {calYear}
              </h3>

              <button
                type="button"
                disabled={isNextMonthFuture}
                onClick={() =>
                  setCalMonthDate(new Date(calYear, calMonth + 1, 1, 12, 0, 0))
                }
                aria-label="Next month"
                className="p-2 rounded-xl text-zinc-500 hover:text-zinc-900 dark:text-zinc-400 dark:hover:text-white hover:bg-zinc-100 dark:hover:bg-zinc-900 disabled:opacity-25 disabled:pointer-events-none transition-colors cursor-pointer"
              >
                <ChevronRight className="w-4 h-4" />
              </button>
            </div>

            {/* Weekday Initials */}
            <div className="grid grid-cols-7 gap-1 text-center mb-2">
              {["M", "T", "W", "T", "F", "S", "S"].map((lbl, idx) => (
                <span
                  key={idx}
                  className="text-[11px] font-semibold text-zinc-400 dark:text-zinc-500 py-1"
                >
                  {lbl}
                </span>
              ))}
            </div>

            {/* Days Grid */}
            <div className="grid grid-cols-7 gap-1 text-center">
              {calendarCells.map((cell, idx) => {
                if (!cell) return <div key={`blank-${idx}`} className="h-9" />;
                const val = getLogValue(habit, cell.iso);
                const isDone = val >= habit.target;
                const isPartial = val > 0 && val < habit.target;
                const isToday = cell.iso === todayIso;
                const isFuture = cell.iso > todayIso;

                return (
                  <div key={cell.iso} className="flex items-center justify-center h-9">
                    <button
                      type="button"
                      disabled={isFuture}
                      onClick={() => {
                        if (!isFuture) void toggleMatrixCell(habit.id, cell.iso);
                      }}
                      title={
                        isFuture
                          ? cell.iso
                          : `${cell.iso}: ${val}/${habit.target} ${habit.unit} (tap to toggle)`
                      }
                      className={`w-9 h-9 rounded-full text-xs font-semibold flex items-center justify-center transition-all ${
                        isFuture
                          ? "text-zinc-300 dark:text-zinc-700 cursor-default"
                          : isDone
                          ? "text-zinc-950 font-bold shadow-sm cursor-pointer active:scale-95"
                          : isPartial
                          ? "font-bold border cursor-pointer active:scale-95"
                          : isToday
                          ? "border border-[#2D7FF9] text-[#2D7FF9] font-bold hover:bg-zinc-100 dark:hover:bg-zinc-900 cursor-pointer"
                          : "text-zinc-600 dark:text-zinc-400 hover:bg-zinc-100 dark:hover:bg-zinc-900 cursor-pointer"
                      }`}
                      style={
                        isDone
                          ? { backgroundColor: habit.color }
                          : isPartial
                          ? {
                              backgroundColor: `${habit.color}26`,
                              borderColor: habit.color,
                              color: habit.color,
                            }
                          : undefined
                      }
                    >
                      {cell.dayNum}
                    </button>
                  </div>
                );
              })}
            </div>
          </div>
        );
      })()}
    </div>
  );
}
