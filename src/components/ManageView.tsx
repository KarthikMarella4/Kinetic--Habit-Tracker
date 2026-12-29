"use client";

import { useHabits } from "./HabitsProvider";
import { Plus, GripVertical, Edit3, Trash2, Flame, Target, Layers, Timer } from "lucide-react";
import { parseHabitDuration } from "./HabitCard";
import HabitIcon from "./HabitIcon";
import { useRef, useState } from "react";

interface ManageViewProps {
  onOpenModal: (habitId?: string) => void;
}

export default function ManageView({ onOpenModal }: ManageViewProps) {
  const {
    habits,
    reorderHabits,
    moveHabitUp,
    moveHabitDown,
    deleteHabit,
    calculateHabitStreak,
    todayIso,
    updateHabit,
  } = useHabits();
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [draggingIndex, setDraggingIndex] = useState<number | null>(null);
  const [overIndex, setOverIndex] = useState<number | null>(null);
  const [dragOffsetY, setDragOffsetY] = useState(0);
  const [dragItemStride, setDragItemStride] = useState(0);
  const cardRefs = useRef<Map<string, HTMLDivElement>>(new Map());
  const dragOverRef = useRef<number | null>(null);

  const startDrag = (startIdx: number, e: React.PointerEvent<HTMLButtonElement>) => {
    if (habits.length < 2) return;
    e.preventDefault();

    const rectsSnapshot = habits.map((h) => {
      const el = cardRefs.current.get(h.id);
      if (!el) return null;
      const r = el.getBoundingClientRect();
      return { top: r.top, bottom: r.bottom, midY: (r.top + r.bottom) / 2, height: r.height };
    });

    const draggedSnap = rectsSnapshot[startIdx];
    const stride = (draggedSnap?.height ?? 84) + 10;
    const startY = e.clientY;
    const originMidY = draggedSnap?.midY ?? startY;

    setDraggingIndex(startIdx);
    setOverIndex(startIdx);
    setDragOffsetY(0);
    setDragItemStride(stride);
    dragOverRef.current = startIdx;

    const handlePointerMove = (moveEvent: PointerEvent) => {
      const deltaY = moveEvent.clientY - startY;
      setDragOffsetY(deltaY);
      const currentMidY = originMidY + deltaY;

      let matchedIndex = startIdx;
      if (deltaY < 0) {
        let upCrossed = 0;
        for (let i = 0; i < startIdx; i++) {
          const snap = rectsSnapshot[i];
          if (snap && currentMidY < snap.midY) upCrossed++;
        }
        matchedIndex = startIdx - upCrossed;
      } else if (deltaY > 0) {
        let downCrossed = 0;
        for (let i = startIdx + 1; i < rectsSnapshot.length; i++) {
          const snap = rectsSnapshot[i];
          if (snap && currentMidY > snap.midY) downCrossed++;
        }
        matchedIndex = startIdx + downCrossed;
      }

      if (matchedIndex !== dragOverRef.current) {
        dragOverRef.current = matchedIndex;
        setOverIndex(matchedIndex);
      }
    };

    const handlePointerUp = () => {
      window.removeEventListener("pointermove", handlePointerMove);
      window.removeEventListener("pointerup", handlePointerUp);
      window.removeEventListener("pointercancel", handlePointerUp);
      const targetIdx = dragOverRef.current;
      setDraggingIndex(null);
      setOverIndex(null);
      setDragOffsetY(0);
      setDragItemStride(0);
      dragOverRef.current = null;
      if (targetIdx !== null && targetIdx !== startIdx) {
        reorderHabits(startIdx, targetIdx);
      }
    };

    window.addEventListener("pointermove", handlePointerMove);
    window.addEventListener("pointerup", handlePointerUp);
    window.addEventListener("pointercancel", handlePointerUp);
  };

  const totalDailySteps = habits.reduce((acc, h) => acc + h.target, 0);
  const categories = Array.from(new Set(habits.map((h) => h.category)));

  const handleDelete = async (id: string) => {
    if (deletingId === id) {
      await deleteHabit(id);
      setDeletingId(null);
    } else {
      setDeletingId(id);
      setTimeout(() => setDeletingId((curr) => (curr === id ? null : curr)), 3500);
    }
  };

  return (
    <div className="space-y-4 pt-1 px-3.5 sm:px-6">
      {/* Telemetry Overview Card */}
      <div className="bg-white dark:bg-black border border-zinc-200/90 dark:border-zinc-800/90 rounded-2xl p-4 shadow-xs dark:shadow-lg transition-colors">
        <div className="flex items-center justify-between mb-3">
          <div>
            <span className="text-[10px] font-mono uppercase tracking-widest text-[#FF4F00] font-bold">
              CONTROL HUB
            </span>
            <h2 className="text-lg font-black tracking-tight text-zinc-900 dark:text-white mt-0.5">
              Habits Manager
            </h2>
          </div>
          <button
            onClick={() => onOpenModal()}
            className="px-3 py-1.5 rounded-xl bg-[#FF4F00] hover:bg-[#e04500] text-white text-xs font-mono font-bold uppercase tracking-wider flex items-center gap-1.5 shadow-sm active:scale-95 transition-all"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>New Habit</span>
          </button>
        </div>

        {/* Telemetry Stats Grid */}
        <div className="grid grid-cols-3 gap-2 pt-2 border-t border-zinc-100 dark:border-zinc-800/70">
          <div className="bg-zinc-50 dark:bg-zinc-900/60 rounded-xl p-2.5 border border-zinc-200/60 dark:border-zinc-800/60">
            <span className="text-[9px] font-mono uppercase text-zinc-400 block">Active Habits</span>
            <span className="text-xl font-black font-mono text-zinc-900 dark:text-white block mt-0.5">
              {habits.length}
            </span>
          </div>
          <div className="bg-zinc-50 dark:bg-zinc-900/60 rounded-xl p-2.5 border border-zinc-200/60 dark:border-zinc-800/60">
            <span className="text-[9px] font-mono uppercase text-zinc-400 block">Daily Workload</span>
            <span className="text-xl font-black font-mono text-zinc-900 dark:text-white block mt-0.5">
              {totalDailySteps} <span className="text-xs font-normal text-zinc-400">steps</span>
            </span>
          </div>
          <div className="bg-zinc-50 dark:bg-zinc-900/60 rounded-xl p-2.5 border border-zinc-200/60 dark:border-zinc-800/60">
            <span className="text-[9px] font-mono uppercase text-zinc-400 block">Categories</span>
            <span className="text-xl font-black font-mono text-zinc-900 dark:text-white block mt-0.5">
              {categories.length}
            </span>
          </div>
        </div>
      </div>

      {/* Protocol List with Priority Reordering */}
      <div className="space-y-2.5 pb-6">
        <div className="flex items-center justify-between px-1">
          <span className="text-xs font-mono uppercase font-bold tracking-wider text-zinc-500 dark:text-zinc-400">
            Active Priority Sequence
          </span>
          <span className="text-[10px] font-mono text-zinc-400">
            Drag ⋮⋮ to reorder habits
          </span>
        </div>

        {habits.length === 0 ? (
          <div className="text-center py-12 px-4 rounded-2xl border border-dashed border-zinc-300 dark:border-zinc-800 bg-white/50 dark:bg-zinc-950/50">
            <Layers className="w-8 h-8 text-zinc-400 mx-auto mb-2 opacity-60" />
            <p className="text-xs font-mono uppercase text-zinc-500 dark:text-zinc-400">
              No active habits registered
            </p>
            <button
              onClick={() => onOpenModal()}
              className="mt-3 px-4 py-2 rounded-xl bg-[#FF4F00] text-white text-xs font-mono font-bold uppercase hover:opacity-90 transition-opacity"
            >
              + Create First Habit
            </button>
          </div>
        ) : (
          habits.map((habit, index) => {
            const streak = calculateHabitStreak(habit);
            const isPendingDelete = deletingId === habit.id;
            const isDragging = draggingIndex === index;

            let shiftY = 0;
            if (draggingIndex !== null && overIndex !== null && !isDragging) {
              if (draggingIndex < overIndex && index > draggingIndex && index <= overIndex) {
                shiftY = -dragItemStride;
              } else if (draggingIndex > overIndex && index >= overIndex && index < draggingIndex) {
                shiftY = dragItemStride;
              }
            }

            const transformStyle: React.CSSProperties = isDragging
              ? {
                  transform: `translate3d(0, ${dragOffsetY}px, 0) scale(1.02)`,
                  transition: "box-shadow 150ms ease, border-color 150ms ease",
                  zIndex: 20,
                }
              : draggingIndex !== null
              ? {
                  transform: `translate3d(0, ${shiftY}px, 0)`,
                  transition: "transform 220ms cubic-bezier(0.2, 0, 0, 1)",
                }
              : {};

            return (
              <div
                key={habit.id}
                ref={(el) => {
                  if (el) {
                    cardRefs.current.set(habit.id, el);
                  } else {
                    cardRefs.current.delete(habit.id);
                  }
                }}
                style={transformStyle}
                className={`bg-white dark:bg-black border rounded-2xl p-3.5 relative overflow-hidden ${
                  isDragging
                    ? "border-[#FF4F00] shadow-2xl shadow-black/40"
                    : "border-zinc-200/90 dark:border-zinc-800/90 shadow-xs"
                }`}
              >
                {/* Left Accent Color Indicator */}
                <div
                  className="absolute left-0 top-0 bottom-0 w-1"
                  style={{ backgroundColor: habit.color }}
                />

                <div className="flex items-center justify-between gap-3 pl-1.5">
                  {/* Order Index Pill */}
                  <span className="text-xs font-mono font-black text-zinc-300 dark:text-zinc-600 select-none">
                    #{String(index + 1).padStart(2, "0")}
                  </span>

                  {/* Habit Icon Badge */}
                  <div
                    className="w-10 h-10 rounded-xl flex items-center justify-center shrink-0 border"
                    style={{
                      backgroundColor: `${habit.color}14`,
                      borderColor: `${habit.color}30`,
                      color: habit.color,
                    }}
                  >
                    <HabitIcon
                      iconId={habit.icon}
                      name={habit.name}
                      category={habit.category}
                      className="w-5 h-5"
                    />
                  </div>

                  {/* Habit Info */}
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span
                        className="text-[9.5px] font-mono font-bold uppercase px-2 py-0.5 rounded"
                        style={{
                          backgroundColor: `${habit.color}15`,
                          color: habit.color,
                        }}
                      >
                        {habit.category}
                      </span>
                      <span className="text-[10px] font-mono text-amber-500 font-semibold flex items-center gap-0.5">
                        <Flame className="w-3.5 h-3.5 text-amber-500 fill-amber-500" />
                        {streak}d streak
                      </span>
                      {parseHabitDuration(habit) && (
                        <span className="text-[9.5px] font-mono text-zinc-500 dark:text-zinc-400 px-1.5 py-0.5 rounded bg-zinc-100 dark:bg-zinc-800 flex items-center gap-1 font-semibold">
                          <Timer className="w-3 h-3 text-[#FF4F00]" />
                          {parseHabitDuration(habit)}m
                        </span>
                      )}
                    </div>

                    <h3 className="text-sm font-bold text-zinc-900 dark:text-white mt-1 truncate">
                      {habit.name}
                    </h3>

                    <div className="flex items-center gap-3 text-[11px] font-mono text-zinc-500 dark:text-zinc-400 mt-1">
                      <span className="flex items-center gap-1">
                        <Target className="w-3 h-3 text-zinc-400" />
                        {habit.target} {habit.unit}/day
                      </span>
                    </div>

                    {/* Schedule Badges */}
                    {habit.scheduleType === "today" ? (
                      <div className="mt-2 flex items-center gap-2 flex-wrap">
                        <span className="text-[9.5px] font-mono font-bold text-sky-500 bg-sky-500/10 px-2 py-0.5 rounded border border-sky-500/20">
                          Today Only
                        </span>
                      </div>
                    ) : habit.scheduleType === "schedule" ? (
                      <div className="mt-2 flex items-center gap-2 flex-wrap">
                        <span className="text-[9.5px] font-mono font-bold text-amber-500 bg-amber-500/10 px-2 py-0.5 rounded border border-amber-500/20">
                          Scheduled: {habit.scheduledDate || habit.startDate}
                        </span>
                        {(habit.scheduledDate || habit.startDate || "") > todayIso && (
                          <button
                            type="button"
                            onClick={() =>
                              updateHabit(habit.id, {
                                scheduleType: "daily",
                                startDate: todayIso,
                              })
                            }
                            className="text-[10px] font-mono font-bold text-[#FF4F00] hover:underline cursor-pointer"
                          >
                            + Activate Daily Today
                          </button>
                        )}
                      </div>
                    ) : (
                      <div className="mt-2 flex items-center gap-2 flex-wrap">
                        <span className="text-[9.5px] font-mono font-semibold text-zinc-500 dark:text-zinc-400 bg-zinc-100 dark:bg-zinc-800 px-2 py-0.5 rounded">
                          Daily
                        </span>
                      </div>
                    )}
                  </div>

                  {/* Actions: Edit + Delete + 6-dot Drag Handle */}
                  <div className="flex items-center gap-1 shrink-0">
                    {/* Edit */}
                    <button
                      onClick={() => onOpenModal(habit.id)}
                      title="Edit Habit"
                      className="p-1.5 rounded-lg text-zinc-500 hover:text-[#FF4F00] hover:bg-zinc-100 dark:hover:bg-white/[0.06] transition-colors cursor-pointer"
                    >
                      <Edit3 className="w-4 h-4" />
                    </button>

                    {/* Delete */}
                    <button
                      onClick={() => handleDelete(habit.id)}
                      title={isPendingDelete ? "Click again to confirm delete" : "Delete Habit"}
                      className={`p-1.5 rounded-lg transition-colors cursor-pointer ${isPendingDelete
                        ? "bg-rose-600 text-white animate-pulse"
                        : "text-zinc-400 hover:text-rose-500 hover:bg-rose-50 dark:hover:bg-rose-950/40"
                        }`}
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>

                    {/* 6-Dot Drag Handle */}
                    <button
                      type="button"
                      onPointerDown={(e) => startDrag(index, e)}
                      onKeyDown={(e) => {
                        if (e.key === "ArrowUp") {
                          e.preventDefault();
                          moveHabitUp(habit.id);
                        } else if (e.key === "ArrowDown") {
                          e.preventDefault();
                          moveHabitDown(habit.id);
                        }
                      }}
                      title="Drag to reorder"
                      aria-label={`Drag ${habit.name} to reorder`}
                      className="p-1.5 rounded-lg text-zinc-400 hover:text-zinc-700 dark:text-zinc-500 dark:hover:text-zinc-200 hover:bg-zinc-100 dark:hover:bg-white/[0.06] touch-none cursor-grab active:cursor-grabbing transition-colors"
                    >
                      <GripVertical className="w-4 h-4" />
                    </button>
                  </div>
                </div>

                {isPendingDelete && (
                  <div className="mt-2 pt-2 border-t border-rose-200 dark:border-rose-900/50 flex items-center justify-between text-[11px] font-mono text-rose-600 dark:text-rose-400 px-1">
                    <span>Tap trash icon again to permanently delete</span>
                    <button
                      onClick={() => setDeletingId(null)}
                      className="text-zinc-400 hover:underline"
                    >
                      Cancel
                    </button>
                  </div>
                )}
              </div>
            );
          })
        )}
      </div>
    </div>
  );
}
