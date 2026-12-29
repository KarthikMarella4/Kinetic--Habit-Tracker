import { getCurrentWeekDays } from "@/lib/dates";
import { createDefaultDemoHabits } from "@/lib/demoData";
import { Habit, HabitFormData } from "@/lib/types";
import { createSupabaseClient } from "./client";
import { DbHabitRow, mapDbHabitToHabit, mapHabitToDbRow } from "./mappers";

function normalizeWorkspaceId(workspaceId?: string): string | null {
  const clean = workspaceId?.trim();
  if (!clean || clean.length < 6) return null;
  return clean;
}

function scopeDemoHabitId(id: string, workspaceId: string): string {
  return /^demo-habit-\d+$/.test(id) ? `${workspaceId}_${id}` : id;
}

export async function fetchWorkspaceHabits(workspaceId: string): Promise<Habit[] | null> {
  const wsId = normalizeWorkspaceId(workspaceId);
  if (!wsId) return null;

  const supabase = createSupabaseClient(wsId);
  if (!supabase) return null;

  try {
    const { data, error } = await supabase
      .from("habits")
      .select("*, habit_logs(*)")
      .eq("workspace_id", wsId)
      .order("sort_order", { ascending: true });

    if (error) return null;
    return ((data as DbHabitRow[]) || []).map(mapDbHabitToHabit);
  } catch {
    return null;
  }
}

export async function upsertHabitLogRemote(
  workspaceId: string,
  habitId: string,
  date: string,
  value: number
): Promise<boolean> {
  const wsId = normalizeWorkspaceId(workspaceId);
  if (!wsId || !habitId || !date) return false;

  const supabase = createSupabaseClient(wsId);
  if (!supabase) return false;

  try {
    const scopedHabitId = scopeDemoHabitId(habitId, wsId);
    const logId = `log_${scopedHabitId}_${date}`;

    const { error } = await supabase.from("habit_logs").upsert(
      {
        id: logId,
        habit_id: scopedHabitId,
        workspace_id: wsId,
        date,
        value: Math.max(0, Math.floor(Number(value) || 0)),
        updated_at: new Date().toISOString(),
      },
      { onConflict: "habit_id,date" }
    );

    return !error;
  } catch {
    return false;
  }
}

export interface CreateHabitRemoteInput {
  id?: string;
  name: string;
  category: string;
  color: string;
  target: number;
  unit?: string;
  streak?: number;
  timerMinutes?: number;
  startDate?: string;
  scheduleType?: string;
  scheduledDate?: string;
}

export async function createHabitRemote(
  workspaceId: string,
  input: CreateHabitRemoteInput
): Promise<Habit | null> {
  const wsId = normalizeWorkspaceId(workspaceId);
  if (!wsId || !input.name || !input.category || !input.color) return null;

  const supabase = createSupabaseClient(wsId);
  if (!supabase) return null;

  try {
    const { data: existingMax } = await supabase
      .from("habits")
      .select("sort_order")
      .eq("workspace_id", wsId)
      .order("sort_order", { ascending: false })
      .limit(1)
      .maybeSingle();

    const nextOrder = ((existingMax?.sort_order as number | undefined) ?? -1) + 1;
    const habitId =
      input.id && typeof input.id === "string"
        ? input.id
        : `habit_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;

    const { data, error } = await supabase
      .from("habits")
      .upsert(
        {
          id: habitId,
          workspace_id: wsId,
          name: input.name,
          category: input.category,
          color: input.color,
          target: Math.max(1, Math.floor(Number(input.target) || 1)),
          unit: input.unit || "session",
          streak: Math.max(0, Math.floor(Number(input.streak) || 0)),
          sort_order: nextOrder,
          timer_minutes: input.timerMinutes ?? null,
          start_date: input.startDate ?? null,
          schedule_type: input.scheduleType || "daily",
          scheduled_date: input.scheduledDate ?? null,
          updated_at: new Date().toISOString(),
        },
        { onConflict: "id" }
      )
      .select("*, habit_logs(*)")
      .single();

    if (error || !data) return null;
    return mapDbHabitToHabit(data as DbHabitRow);
  } catch {
    return null;
  }
}

export async function updateHabitRemote(
  workspaceId: string,
  rawId: string,
  data: Partial<HabitFormData> & { order?: number }
): Promise<Habit | null> {
  const wsId = normalizeWorkspaceId(workspaceId);
  if (!wsId || !rawId) return null;

  const supabase = createSupabaseClient(wsId);
  if (!supabase) return null;

  try {
    const id = scopeDemoHabitId(rawId, wsId);
    const updates: Record<string, unknown> = {
      updated_at: new Date().toISOString(),
    };

    if (data.name !== undefined) updates.name = data.name;
    if (data.category !== undefined) updates.category = data.category;
    if (data.color !== undefined) updates.color = data.color;
    if (data.target !== undefined) updates.target = Math.max(1, Math.floor(Number(data.target) || 1));
    if (data.unit !== undefined) updates.unit = data.unit;
    if (data.streak !== undefined) updates.streak = Math.max(0, Math.floor(Number(data.streak) || 0));
    if (data.order !== undefined) updates.sort_order = Math.floor(Number(data.order) || 0);
    if (data.timerMinutes !== undefined) updates.timer_minutes = data.timerMinutes ?? null;
    if (data.startDate !== undefined) updates.start_date = data.startDate ?? null;
    if (data.scheduleType !== undefined) updates.schedule_type = data.scheduleType;
    if (data.scheduledDate !== undefined) updates.scheduled_date = data.scheduledDate ?? null;

    const { data: updated, error } = await supabase
      .from("habits")
      .update(updates)
      .eq("id", id)
      .eq("workspace_id", wsId)
      .select("*, habit_logs(*)")
      .maybeSingle();

    if (error || !updated) return null;
    return mapDbHabitToHabit(updated as DbHabitRow);
  } catch {
    return null;
  }
}

export async function deleteHabitRemote(workspaceId: string, rawId: string): Promise<boolean> {
  const wsId = normalizeWorkspaceId(workspaceId);
  if (!wsId || !rawId) return false;

  const supabase = createSupabaseClient(wsId);
  if (!supabase) return false;

  try {
    const id = scopeDemoHabitId(rawId, wsId);
    const { error } = await supabase
      .from("habits")
      .delete()
      .eq("id", id)
      .eq("workspace_id", wsId);

    return !error;
  } catch {
    return false;
  }
}

export async function syncHabitsBatchRemote(
  workspaceId: string,
  habits: Habit[],
  replaceExisting = false
): Promise<boolean> {
  const wsId = normalizeWorkspaceId(workspaceId);
  if (!wsId) return false;

  const supabase = createSupabaseClient(wsId);
  if (!supabase) return false;

  try {
    if (replaceExisting) {
      const { error: delLogsErr } = await supabase
        .from("habit_logs")
        .delete()
        .eq("workspace_id", wsId);
      if (delLogsErr) return false;

      const { error: delHabitsErr } = await supabase
        .from("habits")
        .delete()
        .eq("workspace_id", wsId);
      if (delHabitsErr) return false;
    }

    if (habits.length === 0) return true;

    const normalizedHabits: Habit[] = habits.map((h) => {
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

    const habitRows = normalizedHabits.map((h, idx) => mapHabitToDbRow(h, wsId, idx));
    const { error: habitsErr } = await supabase
      .from("habits")
      .upsert(habitRows, { onConflict: "id" });

    if (habitsErr) return false;

    const logRows = normalizedHabits.flatMap((h) =>
      (h.logs || []).map((l) => ({
        id: l.id || `log_${h.id}_${l.date}`,
        habit_id: h.id,
        workspace_id: wsId,
        date: l.date,
        value: Math.max(0, Math.floor(Number(l.value) || 0)),
        updated_at: new Date().toISOString(),
      }))
    );

    if (logRows.length > 0) {
      const { error: logsErr } = await supabase
        .from("habit_logs")
        .upsert(logRows, { onConflict: "habit_id,date" });

      if (logsErr) return false;
    }

    return true;
  } catch {
    return false;
  }
}

export async function seedDemoHabitsRemote(workspaceId: string): Promise<Habit[] | null> {
  const wsId = normalizeWorkspaceId(workspaceId);
  if (!wsId) return null;

  const supabase = createSupabaseClient(wsId);
  if (!supabase) return null;

  try {
    await supabase.from("habit_logs").delete().eq("workspace_id", wsId);
    await supabase.from("habits").delete().eq("workspace_id", wsId);

    const weekDays = getCurrentWeekDays();
    const demoHabits = createDefaultDemoHabits(weekDays, wsId);

    const habitRows = demoHabits.map((h, idx) => mapHabitToDbRow(h, wsId, idx));
    const { error: habitsErr } = await supabase.from("habits").insert(habitRows);
    if (habitsErr) return null;

    const logRows = demoHabits.flatMap((h) =>
      h.logs.map((l) => ({
        id: l.id,
        habit_id: h.id,
        workspace_id: wsId,
        date: l.date,
        value: l.value,
      }))
    );

    if (logRows.length > 0) {
      const { error: logsErr } = await supabase.from("habit_logs").insert(logRows);
      if (logsErr) return null;
    }

    return fetchWorkspaceHabits(wsId);
  } catch {
    return null;
  }
}

export async function clearWorkspaceHabitsRemote(workspaceId: string): Promise<boolean> {
  const wsId = normalizeWorkspaceId(workspaceId);
  if (!wsId) return false;

  const supabase = createSupabaseClient(wsId);
  if (!supabase) return false;

  try {
    const { error: logsErr } = await supabase
      .from("habit_logs")
      .delete()
      .eq("workspace_id", wsId);
    if (logsErr) return false;

    const { error: habitsErr } = await supabase
      .from("habits")
      .delete()
      .eq("workspace_id", wsId);
    return !habitsErr;
  } catch {
    return false;
  }
}
