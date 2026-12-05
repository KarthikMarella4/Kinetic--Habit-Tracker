import { NextRequest, NextResponse } from "next/server";
import { createSupabaseClient, getRequestWorkspaceId } from "@/lib/supabase/client";

const VALID_SOUNDS = new Set(["swiss", "zen", "fanfare", "melody", "pulse", "mute"]);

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

function mapRowToResponse(row: DbSettingsRow, exists: boolean) {
  return {
    workspaceId: row.workspace_id,
    userName: row.user_name,
    weekStartDay: row.week_start_day,
    freezeUntil: row.freeze_until,
    reminderEnabled: Boolean(row.reminder_enabled),
    reminderTime: row.reminder_time,
    soundProfile: VALID_SOUNDS.has(row.sound_profile) ? row.sound_profile : "swiss",
    soundVolume: Math.min(100, Math.max(0, Number(row.sound_volume ?? 80))),
    theme: row.theme === "dark" ? "dark" : "light",
    accessPin: /^\d{4}$/.test(row.access_pin || "") ? row.access_pin : "0024",
    exists,
  };
}

// GET /api/settings — fetch workspace preferences & PIN from Supabase
export async function GET(request: NextRequest) {
  const workspaceId = getRequestWorkspaceId(request.headers);
  if (!workspaceId) {
    return NextResponse.json(
      { error: "x-workspace-id header (min 6 chars) is required" },
      { status: 400 }
    );
  }

  const supabase = createSupabaseClient(workspaceId);
  if (!supabase) {
    return NextResponse.json({ error: "Supabase is not configured" }, { status: 500 });
  }

  try {
    const { data, error } = await supabase
      .from("workspace_settings")
      .select("*")
      .eq("workspace_id", workspaceId)
      .maybeSingle();

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 500 });
    }

    if (!data) {
      return NextResponse.json(
        {
          workspaceId,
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
        },
        { headers: { "Cache-Control": "no-store" } }
      );
    }

    return NextResponse.json(mapRowToResponse(data as DbSettingsRow, true), {
      headers: { "Cache-Control": "no-store" },
    });
  } catch (error) {
    console.error("Failed to fetch settings:", error);
    return NextResponse.json({ error: "Failed to fetch settings" }, { status: 500 });
  }
}

// PUT /api/settings — upsert workspace preferences & PIN in Supabase
export async function PUT(request: NextRequest) {
  const workspaceId = getRequestWorkspaceId(request.headers);
  if (!workspaceId) {
    return NextResponse.json(
      { error: "x-workspace-id header (min 6 chars) is required" },
      { status: 400 }
    );
  }

  const supabase = createSupabaseClient(workspaceId);
  if (!supabase) {
    return NextResponse.json({ error: "Supabase is not configured" }, { status: 500 });
  }

  try {
    const body = await request.json();

    const { data: existing } = await supabase
      .from("workspace_settings")
      .select("*")
      .eq("workspace_id", workspaceId)
      .maybeSingle();

    const base = (existing as DbSettingsRow | null) ?? {
      workspace_id: workspaceId,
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
      typeof body.accessPin === "string" && /^\d{4}$/.test(body.accessPin)
        ? body.accessPin
        : base.access_pin;

    const nextVolume =
      body.soundVolume !== undefined
        ? Math.min(100, Math.max(0, Math.round(Number(body.soundVolume) || 0)))
        : base.sound_volume;

    const nextSound =
      typeof body.soundProfile === "string" && VALID_SOUNDS.has(body.soundProfile)
        ? body.soundProfile
        : base.sound_profile;

    const nextTheme =
      body.theme === "dark" || body.theme === "light" ? body.theme : base.theme;

    const nextWeekStart =
      body.weekStartDay === "sunday" || body.weekStartDay === "monday"
        ? body.weekStartDay
        : base.week_start_day;

    const nextUserName =
      typeof body.userName === "string" && body.userName.trim()
        ? body.userName.trim()
        : base.user_name;

    const nextFreezeUntil =
      body.freezeUntil === null
        ? null
        : typeof body.freezeUntil === "string"
        ? body.freezeUntil
        : base.freeze_until;

    const nextReminderEnabled =
      typeof body.reminderEnabled === "boolean"
        ? body.reminderEnabled
        : base.reminder_enabled;

    const nextReminderTime =
      typeof body.reminderTime === "string" && /^\d{2}:\d{2}$/.test(body.reminderTime)
        ? body.reminderTime
        : base.reminder_time;

    const { data, error } = await supabase
      .from("workspace_settings")
      .upsert(
        {
          workspace_id: workspaceId,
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
      )
      .select("*")
      .single();

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 500 });
    }

    return NextResponse.json(mapRowToResponse(data as DbSettingsRow, true));
  } catch (error) {
    console.error("Failed to save settings:", error);
    return NextResponse.json({ error: "Failed to save settings" }, { status: 500 });
  }
}
