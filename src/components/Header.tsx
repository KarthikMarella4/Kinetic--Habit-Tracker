"use client";

import { useHabits } from "./HabitsProvider";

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

function formatDateHeading(isoDate: string): string {
  const parts = isoDate.split("-").map(Number);
  if (parts.length !== 3 || parts.some(Number.isNaN)) return isoDate;
  const [, month, day] = parts;
  return `${day} ${FULL_MONTHS[(month - 1) % 12] || ""}`;
}

export default function Header() {
  const {
    habits,
    weekDays,
    todayObj,
    selectedDayIso,
    getDayCompletionPercent,
    getDayCompletedCount,
    isFreezeActive,
    isHabitActiveOnDate,
  } = useHabits();

  const activeDay = weekDays.find((d) => d.iso === selectedDayIso) || todayObj;
  const pct = getDayCompletionPercent(selectedDayIso);
  const doneCount = getDayCompletedCount(selectedDayIso);
  const activeForDay = habits.filter((h) => isHabitActiveOnDate(h, selectedDayIso));

  const ringRadius = 32;
  const ringCircumference = 2 * Math.PI * ringRadius;
  const ringOffset = ringCircumference - (pct / 100) * ringCircumference;

  const eyebrow = activeDay.isToday ? "TODAY" : activeDay.fullDay.toUpperCase();
  const statusMessage =
    activeForDay.length === 0
      ? "Add a habit to start your streak"
      : pct >= 100
        ? "All done. Great job!"
        : pct >= 50
          ? "Almost there! Keep going"
          : doneCount > 0
            ? "Keep building momentum"
            : "Start your day strong";

  return (
    <header className="px-3.5 sm:px-6 pt-4 sm:pt-5 pb-1">
      <div className="min-w-0 px-0.5">
        {/* Eyebrow + Optional Freeze Badge */}
        <div className="flex items-center gap-2 flex-wrap">
          <span className="text-[11px] font-mono font-bold uppercase tracking-[0.16em] text-zinc-500 dark:text-zinc-400">
            {eyebrow}
          </span>

          {isFreezeActive && (
            <span className="px-2 py-0.5 text-[10px] font-mono font-bold uppercase tracking-wider bg-cyan-500/10 text-cyan-500 dark:text-cyan-400 border border-cyan-500/30 rounded-md flex items-center gap-1">
              <span>❄️</span>
              <span>FROZEN</span>
            </span>
          )}
        </div>

        {/* Date Heading */}
        <h1 className="text-2xl sm:text-[28px] font-extrabold tracking-tight mt-1 leading-none truncate text-zinc-900 dark:text-white">
          {formatDateHeading(selectedDayIso)}
        </h1>
      </div>

      {/* Full-Width Daily Progress Card between Date & DayStrip */}
      <div className="mt-3.5 bg-white dark:bg-black border border-zinc-200/90 dark:border-zinc-800/90 rounded-[22px] px-5 py-4 flex items-center gap-5 shadow-xs dark:shadow-lg">
        <div className="relative flex items-center justify-center w-20 h-20 shrink-0">
          <svg className="w-full h-full" viewBox="0 0 80 80">
            <circle
              className="text-zinc-200 dark:text-white/[0.08]"
              strokeWidth="7"
              stroke="currentColor"
              fill="transparent"
              r={ringRadius}
              cx="40"
              cy="40"
            />
            <circle
              className="text-[#2D7FF9] transition-all duration-500"
              strokeWidth="7"
              strokeDasharray={ringCircumference}
              strokeDashoffset={ringOffset}
              strokeLinecap="round"
              stroke="currentColor"
              fill="transparent"
              r={ringRadius}
              cx="40"
              cy="40"
              style={{
                transform: "rotate(-90deg)",
                transformOrigin: "50% 50%",
              }}
            />
          </svg>
          <span className="absolute inset-0 flex items-center justify-center text-base font-extrabold tracking-tight text-zinc-900 dark:text-white">
            {pct}%
          </span>
        </div>

        <div className="min-w-0">
          <div className="text-2xl font-extrabold leading-none text-zinc-900 dark:text-white">
            {doneCount} / {activeForDay.length}
          </div>
          <p className="text-sm font-medium text-zinc-500 dark:text-zinc-400 mt-1.5">
            {statusMessage}
          </p>
        </div>
      </div>
    </header>
  );
}
