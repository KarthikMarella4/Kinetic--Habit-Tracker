import { WeekStartDay } from "@/lib/dates";
import { SoundProfile } from "@/lib/sound";
import { createSupabaseClient } from "./client";
import { resolveWorkspaceId } from "./workspace";

const VALID_SOUNDS = new Set<SoundProfile>([
  "swiss",
  "zen",
  "fanfare",
  "melody",
  "pulse",
  "mute",
]);

interface DbSettingsRow {
  workspace_id: string;
  user_name: string;
  week_start_day: "monday" | "sunday";
  freeze_until: string | null;
  reminder_enabled: boolean;
  reminder_time: string;
  sound_profile: string;
  sound_volume: number;
  theme: "light" | "dark";
  access_pin: string;
}

export interface WorkspaceSettings {
  workspaceId: string;
  userName: string;
  weekStartDay: WeekStartDay;
  freezeUntil: string | null;
  reminderEnabled: boolean;
  reminderTime: string;
  soundProfile: SoundProfile;
  soundVolume: number; // 0..100
  theme: "light" | "dark";
  accessPin: string;
  exists?: boolean;
}

export type WorkspaceSettingsPatch = Partial<
  Omit<WorkspaceSettings, "workspaceId" | "exists">
>;

function mapRowToSettings(row: DbSettingsRow, exists: boolean): WorkspaceSettings {
  const soundCandidate = row.sound_profile as SoundProfile;
  return {
    workspaceId: row.workspace_id,
    userName: row.user_name,
    weekStartDay: row.week_start_day === "sunday" ? "sunday" : "monday",
    freezeUntil: row.freeze_until,
    reminderEnabled: Boolean(row.reminder_enabled),
    reminderTime: row.reminder_time,
    soundProfile: VALID_SOUNDS.has(soundCandidate) ? soundCandidate : "swiss",
    soundVolume: Math.min(100, Math.max(0, Number(row.sound_volume ?? 80))),
    theme: row.theme === "dark" ? "dark" : "light",
    accessPin: /^\d{4}$/.test(row.access_pin || "") ? row.access_pin : "0024",
    exists,
  };
}

export async function fetchWorkspaceSettings(
  workspaceId?: string
): Promise<WorkspaceSettings | null> {
  const wsId = (workspaceId || resolveWorkspaceId()).trim();
  if (wsId.length < 6) return null;

  const supabase = createSupabaseClient(wsId);
  if (!supabase) return null;

  try {
    const { data, error } = await supabase
      .from("workspace_settings")
      .select("*")
      .eq("workspace_id", wsId)
      .maybeSingle();

    if (error) return null;

    if (!data) {
      return {
        workspaceId: wsId,
        userName: "Karthik Marella",
        weekStartDay: "monday",
        freezeUntil: null,
        reminderEnabled: false,
        reminderTime: "20:00",
        soundProfile: "swiss",
        soundVolume: 80,
        theme: "light",
        accessPin: "0024",
        exists: false,
      };
    }

    return mapRowToSettings(data as DbSettingsRow, true);
  } catch {
    return null;
  }
}

export async function saveWorkspaceSettings(
  patch: WorkspaceSettingsPatch,
  workspaceId?: string
): Promise<boolean> {
  const wsId = (workspaceId || resolveWorkspaceId()).trim();
  if (wsId.length < 6) return false;

  const supabase = createSupabaseClient(wsId);
  if (!supabase) return false;

  try {
    const { data: existing } = await supabase
      .from("workspace_settings")
      .select("*")
      .eq("workspace_id", wsId)
      .maybeSingle();

    const base = (existing as DbSettingsRow | null) ?? {
      workspace_id: wsId,
      user_name: "Karthik Marella",
      week_start_day: "monday" as const,
      freeze_until: null,
      reminder_enabled: false,
      reminder_time: "20:00",
      sound_profile: "swiss",
      sound_volume: 80,
      theme: "light" as const,
      access_pin: "0024",
    };

    const nextPin =
      typeof patch.accessPin === "string" && /^\d{4}$/.test(patch.accessPin)
        ? patch.accessPin
        : base.access_pin;

    const nextVolume =
      patch.soundVolume !== undefined
        ? Math.min(100, Math.max(0, Math.round(Number(patch.soundVolume) || 0)))
        : base.sound_volume;

    const nextSound =
      typeof patch.soundProfile === "string" &&
      VALID_SOUNDS.has(patch.soundProfile as SoundProfile)
        ? patch.soundProfile
        : base.sound_profile;

    const nextTheme =
      patch.theme === "dark" || patch.theme === "light" ? patch.theme : base.theme;

    const nextWeekStart =
      patch.weekStartDay === "sunday" || patch.weekStartDay === "monday"
        ? patch.weekStartDay
        : base.week_start_day;

    const nextUserName =
      typeof patch.userName === "string" && patch.userName.trim()
        ? patch.userName.trim()
        : base.user_name;

    const nextFreezeUntil =
      patch.freezeUntil === null
        ? null
        : typeof patch.freezeUntil === "string"
        ? patch.freezeUntil
        : base.freeze_until;

    const nextReminderEnabled =
      typeof patch.reminderEnabled === "boolean"
        ? patch.reminderEnabled
        : base.reminder_enabled;

    const nextReminderTime =
      typeof patch.reminderTime === "string" && /^\d{2}:\d{2}$/.test(patch.reminderTime)
        ? patch.reminderTime
        : base.reminder_time;

    const { error } = await supabase.from("workspace_settings").upsert(
      {
        workspace_id: wsId,
        user_name: nextUserName,
        week_start_day: nextWeekStart,
        freeze_until: nextFreezeUntil,
        reminder_enabled: nextReminderEnabled,
        reminder_time: nextReminderTime,
        sound_profile: nextSound,
        sound_volume: nextVolume,
        theme: nextTheme,
        access_pin: nextPin,
        updated_at: new Date().toISOString(),
      },
      { onConflict: "workspace_id" }
    );

    return !error;
  } catch {
    return false;
  }
}
