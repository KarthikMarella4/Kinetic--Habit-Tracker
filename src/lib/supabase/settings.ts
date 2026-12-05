import { WeekStartDay } from "@/lib/dates";
import { SoundProfile } from "@/lib/sound";
import { resolveWorkspaceId } from "./workspace";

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

export type WorkspaceSettingsPatch = Partial<Omit<WorkspaceSettings, "workspaceId" | "exists">>;

export async function fetchWorkspaceSettings(
  workspaceId?: string
): Promise<WorkspaceSettings | null> {
  const wsId = workspaceId || resolveWorkspaceId();
  try {
    const res = await fetch("/api/settings", {
      headers: { "x-workspace-id": wsId },
    });
    if (!res.ok) return null;
    return (await res.json()) as WorkspaceSettings;
  } catch (_) {
    return null;
  }
}

export async function saveWorkspaceSettings(
  patch: WorkspaceSettingsPatch,
  workspaceId?: string
): Promise<boolean> {
  const wsId = workspaceId || resolveWorkspaceId();
  try {
    const res = await fetch("/api/settings", {
      method: "PUT",
      headers: {
        "Content-Type": "application/json",
        "x-workspace-id": wsId,
      },
      body: JSON.stringify(patch),
    });
    return res.ok;
  } catch (_) {
    return false;
  }
}
