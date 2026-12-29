"use client";

import { useState } from "react";
import { useHabits } from "./HabitsProvider";
import { ChevronLeft, ChevronRight, Flame } from "lucide-react";
import HabitIcon from "./HabitIcon";
import HabitDetailView from "./HabitDetailView";

export default function AnalyticsView() {
  const {
    habits,
    weekDays,
    getDayCompletedCount,
    getLogValue,
    calculateHabitStreak,
    toggleMatrixCell,
    isHabitActiveOnDate,
    goToPreviousWeek,
    goToNextWeek,
    jumpToToday,
    isCurrentWeek,
  } = useHabits();
  const [selectedHabitId, setSelectedHabitId] = useState<string | null>(null);

  const selectedHabit = selectedHabitId
    ? habits.find((h) => h.id === selectedHabitId) || null
    : null;

  if (selectedHabit) {
    return (
      <HabitDetailView
        habit={selectedHabit}
        onBack={() => setSelectedHabitId(null)}
      />
    );
  }

  // Weekly metrics: only count days where habits were actually active per schedule rules
  let totalPossible = 0;
  let totalCompleted = 0;
  let perfectDays = 0;
  weekDays.forEach((d) => {
    const activeForDay = habits.filter((h) => isHabitActiveOnDate(h, d.iso));
    totalPossible += activeForDay.length;
    const dayDone = getDayCompletedCount(d.iso);
    totalCompleted += dayDone;
    if (activeForDay.length > 0 && dayDone === activeForDay.length) perfectDays++;
  });
  const weeklyRate = totalPossible > 0 ? Math.round((totalCompleted / totalPossible) * 100) : 0;
  const maxStreak = habits.reduce((max, h) => Math.max(max, calculateHabitStreak(h)), 0);

  return (
    <div className="space-y-5 pt-3 px-4 sm:px-6">
      {/* KPI Summary */}
      <div className="grid grid-cols-3 gap-1.5 sm:gap-2.5">
        <div className="bg-white dark:bg-black border border-zinc-200 dark:border-zinc-800 rounded-2xl p-2.5 sm:p-3.5 shadow-xs">
          <span className="text-[9px] sm:text-[10px] font-mono uppercase text-zinc-500 dark:text-zinc-400 block truncate">STREAK</span>
          <span className="text-lg sm:text-2xl font-extrabold font-mono mt-0.5 sm:mt-1 block text-[#FF4F00]">{maxStreak}D</span>
          <span className="text-[9px] sm:text-[10px] font-mono text-zinc-500 block truncate">Best Streak</span>
        </div>
        <div className="bg-white dark:bg-black border border-zinc-200 dark:border-zinc-800 rounded-2xl p-2.5 sm:p-3.5 shadow-xs">
          <span className="text-[9px] sm:text-[10px] font-mono uppercase text-zinc-500 dark:text-zinc-400 block truncate">WEEK RATE</span>
          <span className="text-lg sm:text-2xl font-extrabold font-mono mt-0.5 sm:mt-1 block text-zinc-900 dark:text-zinc-50">{weeklyRate}%</span>
          <span className="text-[9px] sm:text-[10px] font-mono text-emerald-600 dark:text-emerald-500 block truncate">
            {totalCompleted}/{totalPossible} Logs
          </span>
        </div>
        <div className="bg-white dark:bg-black border border-zinc-200 dark:border-zinc-800 rounded-2xl p-2.5 sm:p-3.5 shadow-xs">
          <span className="text-[9px] sm:text-[10px] font-mono uppercase text-zinc-500 dark:text-zinc-400 block truncate">PERFECT</span>
          <span className="text-lg sm:text-2xl font-extrabold font-mono mt-0.5 sm:mt-1 block text-zinc-900 dark:text-zinc-50">{perfectDays}/7</span>
          <span className="text-[9px] sm:text-[10px] font-mono text-zinc-500 block truncate">Days 100%</span>
        </div>
      </div>

      {/* 7-Day Habit Matrix */}
      <div className="bg-white dark:bg-black border border-zinc-200 dark:border-zinc-800 rounded-2xl p-3.5 sm:p-4 shadow-sm">
        <div className="flex items-center justify-between mb-3 flex-wrap gap-2">
          <div>
            <h3 className="text-xs sm:text-sm font-bold uppercase tracking-tight text-zinc-900 dark:text-white">Consistency Matrix</h3>
            <p className="text-[10px] sm:text-[11px] text-zinc-500 dark:text-zinc-400 font-mono">
              Tap cell to toggle status
            </p>
          </div>
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={goToPreviousWeek}
              title="Previous Week"
              className="p-1 rounded-md text-zinc-500 hover:text-zinc-900 dark:hover:text-white hover:bg-zinc-100 dark:hover:bg-zinc-800 transition-colors"
            >
              <ChevronLeft className="w-3.5 h-3.5" />
            </button>
            <span className="text-[9px] sm:text-[10px] font-mono px-2 py-0.5 rounded bg-zinc-100 dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 text-zinc-600 dark:text-zinc-400 font-semibold">
              {weekDays[0].month} {weekDays[0].dateNum} — {weekDays[6].month} {weekDays[6].dateNum}
            </span>
            <button
              type="button"
              onClick={goToNextWeek}
              title="Next Week"
              className="p-1 rounded-md text-zinc-500 hover:text-zinc-900 dark:hover:text-white hover:bg-zinc-100 dark:hover:bg-zinc-800 transition-colors"
            >
              <ChevronRight className="w-3.5 h-3.5" />
            </button>
            {!isCurrentWeek && (
              <button
                type="button"
                onClick={jumpToToday}
                className="text-[9px] font-mono font-bold text-[#FF4F00] uppercase tracking-wider hover:underline ml-1"
              >
                Today
              </button>
            )}
          </div>
        </div>

        <div className="overflow-x-auto pb-1 -mx-1 px-1">
          <div className="min-w-[300px] space-y-2.5">
            {/* Header row */}
            <div className="grid grid-cols-12 items-center gap-1 pb-1.5 border-b border-zinc-200 dark:border-zinc-800 text-[10px] font-mono text-zinc-500 dark:text-zinc-400 font-bold">
              <div className="col-span-5 uppercase truncate">Habit</div>
            <div className="col-span-7 grid grid-cols-7 gap-1 text-center">
              {weekDays.map((d) => (
                <span key={d.iso} className={d.isToday ? "text-[#FF4F00]" : ""}>
                  {d.shortDay[0]}
                </span>
              ))}
            </div>
          </div>

          {/* Habit rows */}
          {habits.map((h) => (
            <div
              key={h.id}
              className="grid grid-cols-12 items-center gap-1 py-1.5 border-b border-zinc-200/70 dark:border-zinc-800/50 last:border-none"
            >
              <div className="col-span-5 pr-2 flex items-center gap-2 min-w-0">
                <span
                  className="w-6 h-6 rounded-lg flex items-center justify-center shrink-0 border"
                  style={{
                    backgroundColor: `${h.color}14`,
                    borderColor: `${h.color}28`,
                    color: h.color,
                  }}
                >
                  <HabitIcon
                    iconId={h.icon}
                    name={h.name}
                    category={h.category}
                    className="w-3.5 h-3.5"
                  />
                </span>
                <div className="min-w-0">
                  <p className="text-xs font-semibold truncate text-zinc-900 dark:text-white">{h.name}</p>
                  <span className="text-[9px] font-mono text-zinc-500 dark:text-zinc-400 uppercase">{h.category}</span>
                </div>
              </div>
              <div className="col-span-7 grid grid-cols-7 gap-1 items-center">
                {weekDays.map((d) => {
                  const isInactive = !isHabitActiveOnDate(h, d.iso);
                  if (isInactive) {
                    return (
                      <div
                        key={d.iso}
                        title={`${h.name}: Not active on ${d.shortDay}`}
                        className="w-6 h-6 mx-auto rounded-md flex items-center justify-center text-[11px] font-mono font-bold text-zinc-300 dark:text-zinc-700 select-none"
                      >
                        —
                      </div>
                    );
                  }

                  const val = getLogValue(h, d.iso);
                  const done = val >= h.target;
                  const partial = val > 0 && val < h.target;

                  let cellClass =
                    "bg-zinc-100 dark:bg-zinc-900 border-zinc-200 dark:border-zinc-800 text-transparent";
                  if (done) cellClass = "text-white border-transparent";
                  else if (partial)
                    cellClass = "border-[#FF4F00]/50 text-[#FF4F00] bg-[#FF4F00]/10";

                  return (
                    <button
                      key={d.iso}
                      onClick={() => toggleMatrixCell(h.id, d.iso)}
                      title={`${h.name} on ${d.shortDay}: ${val}/${h.target}`}
                      style={done ? { backgroundColor: h.color } : undefined}
                      className={`w-6 h-6 mx-auto rounded-md border flex items-center justify-center text-[10px] font-mono font-bold transition-transform active:scale-90 ${cellClass}`}
                    >
                      {done ? "✓" : partial ? "•" : ""}
                    </button>
                  );
                })}
              </div>
            </div>
          ))}
          </div>
        </div>
      </div>

      {/* Habits Breakdown (replaces Category Distribution) */}
      <div className="bg-white dark:bg-black border border-zinc-200 dark:border-zinc-800 rounded-2xl p-4 shadow-sm">
        <div className="flex items-center justify-between mb-3">
          <h3 className="text-sm font-bold uppercase tracking-tight text-zinc-900 dark:text-white">
            By Habit
          </h3>
          {habits.length > 0 && (
            <span className="text-[10px] font-mono text-zinc-400">
              Tap habit for details
            </span>
          )}
        </div>
        {habits.length === 0 ? (
          <p className="text-xs font-mono text-zinc-500 dark:text-zinc-400 py-3 text-center">
            No habits yet
          </p>
        ) : (
          <div className="space-y-3">
            {habits.map((h) => {
              let hDone = 0;
              let hTotal = 0;
              weekDays.forEach((d) => {
                if (isHabitActiveOnDate(h, d.iso)) {
                  hTotal++;
                  if (getLogValue(h, d.iso) >= h.target) hDone++;
                }
              });
              const pct = hTotal > 0 ? Math.round((hDone / hTotal) * 100) : 0;
              const streak = calculateHabitStreak(h);

              return (
                <button
                  key={h.id}
                  type="button"
                  onClick={() => setSelectedHabitId(h.id)}
                  className="w-full text-left p-2.5 -mx-1 rounded-xl hover:bg-zinc-50 dark:hover:bg-zinc-900/70 transition-colors cursor-pointer group"
                >
                  <div className="flex items-center justify-between gap-2 mb-1.5">
                    <div className="flex items-center gap-2 min-w-0">
                      <span
                        className="w-7 h-7 rounded-lg flex items-center justify-center shrink-0"
                        style={{
                          backgroundColor: `${h.color}22`,
                          color: h.color,
                        }}
                      >
                        <HabitIcon
                          iconId={h.icon}
                          name={h.name}
                          category={h.category}
                          className="w-4 h-4"
                        />
                      </span>
                      <span className="text-xs font-bold text-zinc-900 dark:text-white truncate">
                        {h.name}
                      </span>
                    </div>

                    <div className="flex items-center gap-2 text-xs font-mono shrink-0">
                      <span className="inline-flex items-center gap-0.5 text-amber-500 font-bold">
                        <Flame className="w-3 h-3 fill-amber-500 text-amber-500" />
                        {streak}d
                      </span>
                      <span className="text-zinc-500 dark:text-zinc-400 font-semibold">
                        {pct}%
                      </span>
                      <ChevronRight className="w-3.5 h-3.5 text-zinc-400 group-hover:translate-x-0.5 transition-transform" />
                    </div>
                  </div>
                  <div className="w-full h-2 bg-zinc-100 dark:bg-zinc-900 rounded-full overflow-hidden">
                    <div
                      className="h-full rounded-full transition-all duration-500"
                      style={{ width: `${pct}%`, backgroundColor: h.color }}
                    />
                  </div>
                </button>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
