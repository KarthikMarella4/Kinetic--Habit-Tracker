import type { ComponentType } from "react";
import {
  Activity,
  AlarmClock,
  Ban,
  Bike,
  Book,
  BookOpen,
  Brain,
  Briefcase,
  Brush,
  Camera,
  Code2,
  Coffee,
  Droplet,
  Droplets,
  Flame,
  Flower2,
  Footprints,
  GlassWater,
  GraduationCap,
  Heart,
  HeartHandshake,
  Languages,
  Laptop,
  Leaf,
  Lightbulb,
  Moon,
  Mountain,
  Music,
  NotebookPen,
  Palette,
  PawPrint,
  Pill,
  Dumbbell,
  Smile,
  Sparkles,
  Sprout,
  Sun,
  Target,
  Timer,
  Trees,
  Trophy,
  Utensils,
  Waves,
  Wind,
  Zap,
  Smartphone,
} from "lucide-react";
import {
  LotusFlowerIcon,
  MeditationPoseIcon,
  NamasteHandsIcon,
  RunnerIcon,
  StretchPoseIcon,
  SwimmerIcon,
  WalkerIcon,
  YogaTreePoseIcon,
} from "./customHabitIcons";
import { Habit } from "./types";
import { createSupabaseClient } from "./supabase/client";
import { resolveWorkspaceId } from "./supabase/workspace";

export interface HabitColorOption {
  hex: string;
  label: string;
}

export const HABIT_COLOR_OPTIONS: HabitColorOption[] = [
  { hex: "#FF5A5F", label: "Coral" },
  { hex: "#FF4F00", label: "Swiss Orange" },
  { hex: "#F59E0B", label: "Amber" },
  { hex: "#A3E635", label: "Lime" },
  { hex: "#10B981", label: "Emerald" },
  { hex: "#14B8A6", label: "Teal" },
  { hex: "#22D3EE", label: "Cyan" },
  { hex: "#3B82F6", label: "Sky Blue" },
  { hex: "#6366F1", label: "Indigo" },
  { hex: "#8B5CF6", label: "Violet" },
  { hex: "#EC4899", label: "Pink" },
  { hex: "#94A3B8", label: "Slate" },
];

export type HabitIconComponent = ComponentType<{
  className?: string;
  "aria-hidden"?: boolean;
}>;

export interface HabitIconOption {
  id: string;
  label: string;
  keywords: string[];
  component: HabitIconComponent;
}

export const HABIT_ICON_OPTIONS: HabitIconOption[] = [
  { id: "meditation", label: "Meditation", keywords: ["meditate", "meditation", "mediate", "mindful", "zen", "calm"], component: MeditationPoseIcon },
  { id: "lotus", label: "Lotus", keywords: ["lotus", "peace", "serenity", "inner peace"], component: LotusFlowerIcon },
  { id: "yoga", label: "Yoga", keywords: ["yoga", "asana", "pilates", "posture"], component: YogaTreePoseIcon },
  { id: "stretch", label: "Stretch", keywords: ["stretch", "stretching", "mobility", "flexibility", "warm up"], component: StretchPoseIcon },
  { id: "breath", label: "Breath", keywords: ["breath", "breathwork", "pranayama", "breathing", "inhale"], component: Wind },
  { id: "namaste", label: "Gratitude", keywords: ["pray", "prayer", "gratitude", "namaste", "affirmation"], component: NamasteHandsIcon },
  { id: "dumbbell", label: "Workout", keywords: ["gym", "workout", "lift", "biceps", "strength", "weights", "exercise", "pushup"], component: Dumbbell },
  { id: "runner", label: "Run", keywords: ["run", "running", "jog", "jogging", "sprint", "marathon", "5k"], component: RunnerIcon },
  { id: "walker", label: "Walk", keywords: ["walk", "walking", "stroll", "morning walk"], component: WalkerIcon },
  { id: "activity", label: "Cardio", keywords: ["cardio", "hiit", "training"], component: Activity },
  { id: "footprints", label: "Steps", keywords: ["steps", "10k"], component: Footprints },
  { id: "bike", label: "Cycling", keywords: ["cycle", "cycling", "bike", "ride", "spin"], component: Bike },
  { id: "swimmer", label: "Swim", keywords: ["swim", "swimming", "pool", "laps"], component: SwimmerIcon },
  { id: "waves", label: "Ocean", keywords: ["ocean", "cold plunge", "ice bath"], component: Waves },
  { id: "mountain", label: "Climb", keywords: ["hike", "hiking", "climb", "trail", "outdoor"], component: Mountain },
  { id: "trophy", label: "Sport", keywords: ["win", "goal", "achieve", "pr", "competition", "sport"], component: Trophy },
  { id: "target", label: "Target", keywords: ["target", "aim", "priority", "mission", "habit"], component: Target },
  { id: "leaf", label: "Wellness", keywords: ["wellness", "herbal", "detox", "organic"], component: Leaf },
  { id: "sprout", label: "Growth", keywords: ["grow", "growth", "plant", "sprout", "mindset"], component: Sprout },
  { id: "glass", label: "Drink", keywords: ["glass", "electrolyte", "juice"], component: GlassWater },
  { id: "water", label: "Hydrate", keywords: ["water", "hydrate", "hydration", "drink"], component: Droplet },
  { id: "utensils", label: "Nutrition", keywords: ["eat", "meal", "diet", "protein", "food", "cook", "fasting", "calories"], component: Utensils },
  { id: "coffee", label: "Coffee", keywords: ["coffee", "tea", "caffeine", "breakfast"], component: Coffee },
  { id: "pill", label: "Supplement", keywords: ["pill", "vitamin", "medicine", "supplement"], component: Pill },
  { id: "moon", label: "Sleep", keywords: ["sleep", "bed", "night", "rest", "wind down", "nap"], component: Moon },
  { id: "book", label: "Read", keywords: ["read", "reading", "book", "pages", "literature"], component: BookOpen },
  { id: "library", label: "Notebook", keywords: ["manual", "summary", "textbook", "chapter"], component: Book },
  { id: "study", label: "Study", keywords: ["study", "learn", "learning", "course", "exam", "revision"], component: GraduationCap },
  { id: "journal", label: "Journal", keywords: ["journal", "write", "writing", "notes", "diary", "plan"], component: NotebookPen },
  { id: "idea", label: "Ideas", keywords: ["idea", "creative", "brainstorm", "insight"], component: Lightbulb },
  { id: "brain", label: "Mind", keywords: ["brain", "think", "memory", "puzzle", "chess", "logic"], component: Brain },
  { id: "code", label: "Code", keywords: ["code", "coding", "dev", "programming", "software", "build", "dsa", "leetcode", "architecture"], component: Code2 },
  { id: "language", label: "Language", keywords: ["language", "english", "spanish", "french", "vocabulary", "speak"], component: Languages },
  { id: "music", label: "Music", keywords: ["music", "guitar", "piano", "practice", "song", "podcast"], component: Music },
  { id: "brush", label: "Design", keywords: ["brush", "clean", "polish", "tidy"], component: Brush },
  { id: "palette", label: "Art", keywords: ["art", "draw", "sketch", "paint", "creative"], component: Palette },
  { id: "camera", label: "Photo", keywords: ["photo", "camera", "capture", "video"], component: Camera },
  { id: "sun", label: "Morning", keywords: ["sun", "sunlight", "morning", "wake", "vitamin d"], component: Sun },
  { id: "alarm", label: "Alarm", keywords: ["alarm", "wake up", "early", "schedule"], component: AlarmClock },
  { id: "timer", label: "Timer", keywords: ["timer", "pomodoro", "stopwatch", "sprint"], component: Timer },
  { id: "shower", label: "Cold Shower", keywords: ["shower", "cold shower", "wash", "skincare"], component: Droplets },
  { id: "sparkles", label: "Routine", keywords: ["clean", "tidy", "habit", "general", "daily", "spark"], component: Sparkles },
  { id: "briefcase", label: "Work", keywords: ["career", "office", "meeting", "business"], component: Briefcase },
  { id: "laptop", label: "Deep Work", keywords: ["laptop", "computer", "deep work", "ship"], component: Laptop },
  { id: "smartphone", label: "Screen Free", keywords: ["phone", "screen", "detox", "no phone", "social media"], component: Smartphone },
  { id: "flame", label: "Discipline", keywords: ["streak", "burn", "discipline", "grind"], component: Flame },
  { id: "ban", label: "Quit", keywords: ["quit", "avoid", "no sugar", "zero"], component: Ban },
  { id: "paw", label: "Pet", keywords: ["dog", "pet", "cat", "walk dog"], component: PawPrint },
  { id: "trees", label: "Nature", keywords: ["park", "trees", "forest", "walk outside"], component: Trees },
  { id: "flower", label: "Self Care", keywords: ["flower", "self care"], component: Flower2 },
  { id: "kindness", label: "Kindness", keywords: ["help", "care", "family", "call"], component: HeartHandshake },
  { id: "heart", label: "Health", keywords: ["health", "heart", "pulse"], component: Heart },
  { id: "smile", label: "Mood", keywords: ["mood", "happy", "smile", "check-in", "positive"], component: Smile },
  { id: "zap", label: "Focus", keywords: ["focus", "energy", "power", "sprint"], component: Zap },
];

const ICON_MAP = new Map<string, HabitIconComponent>(
  HABIT_ICON_OPTIONS.map((item) => [item.id, item.component])
);

export function inferHabitIconId(name: string, category?: string): string {
  const haystack = `${name || ""} ${category || ""}`.toLowerCase();

  for (const option of HABIT_ICON_OPTIONS) {
    if (option.keywords.some((kw) => haystack.includes(kw))) {
      return option.id;
    }
  }

  const cat = (category || "").toLowerCase();
  if (cat.includes("fit")) return "dumbbell";
  if (cat.includes("learn")) return "book";
  if (cat.includes("well") || cat.includes("health")) return "meditation";
  if (cat.includes("deep") || cat.includes("work")) return "zap";
  return "target";
}

export function getHabitIconComponent(
  iconId?: string,
  name?: string,
  category?: string
): HabitIconComponent {
  if (iconId && ICON_MAP.has(iconId)) {
    return ICON_MAP.get(iconId)!;
  }
  const inferred = inferHabitIconId(name || "", category);
  return ICON_MAP.get(inferred) || Sparkles;
}

const HABIT_ICONS_LOCAL_KEY = "kinetic_habit_icons_v1";
const HABIT_REMINDERS_LOCAL_KEY = "kinetic_habit_reminders_v1";
const VALID_TIME_RE = /^([01]\d|2[0-3]):[0-5]\d$/;

export interface WorkspaceHabitMeta {
  icons: Record<string, string>;
  reminders: Record<string, string>;
}

export function formatReminder12h(hhmm?: string | null): string {
  if (!hhmm || !VALID_TIME_RE.test(hhmm)) return "";
  const [hRaw, mRaw] = hhmm.split(":");
  const h24 = parseInt(hRaw, 10);
  const period = h24 >= 12 ? "PM" : "AM";
  const h12 = h24 % 12 === 0 ? 12 : h24 % 12;
  return `${h12}:${mRaw} ${period}`;
}

export function readHabitIconsMap(): Record<string, string> {
  if (typeof window === "undefined") return {};
  try {
    const raw = localStorage.getItem(HABIT_ICONS_LOCAL_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw);
    if (parsed && typeof parsed === "object" && !Array.isArray(parsed)) {
      const cleaned: Record<string, string> = {};
      for (const [k, v] of Object.entries(parsed)) {
        if (typeof v === "string" && ICON_MAP.has(v)) {
          cleaned[k] = v;
        }
      }
      return cleaned;
    }
  } catch {
    // ignore storage errors
  }
  return {};
}

export function writeHabitIconsMap(map: Record<string, string>): void {
  if (typeof window === "undefined") return;
  try {
    localStorage.setItem(HABIT_ICONS_LOCAL_KEY, JSON.stringify(map));
  } catch {
    // ignore storage errors
  }
}

export function saveHabitIcon(habitId: string, iconId: string): Record<string, string> {
  const next = { ...readHabitIconsMap() };
  if (iconId && ICON_MAP.has(iconId)) {
    next[habitId] = iconId;
  } else {
    delete next[habitId];
  }
  writeHabitIconsMap(next);
  return next;
}

export function removeHabitIcon(habitId: string): Record<string, string> {
  const next = { ...readHabitIconsMap() };
  delete next[habitId];
  writeHabitIconsMap(next);
  return next;
}

export function clearHabitIconsLocal(): Record<string, string> {
  const empty: Record<string, string> = {};
  writeHabitIconsMap(empty);
  return empty;
}

export function readHabitRemindersMap(): Record<string, string> {
  if (typeof window === "undefined") return {};
  try {
    const raw = localStorage.getItem(HABIT_REMINDERS_LOCAL_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw);
    if (parsed && typeof parsed === "object" && !Array.isArray(parsed)) {
      const cleaned: Record<string, string> = {};
      for (const [k, v] of Object.entries(parsed)) {
        if (typeof v === "string" && VALID_TIME_RE.test(v)) {
          cleaned[k] = v;
        }
      }
      return cleaned;
    }
  } catch {
    // ignore storage errors
  }
  return {};
}

export function writeHabitRemindersMap(map: Record<string, string>): void {
  if (typeof window === "undefined") return;
  try {
    localStorage.setItem(HABIT_REMINDERS_LOCAL_KEY, JSON.stringify(map));
  } catch {
    // ignore storage errors
  }
}

export function saveHabitReminder(
  habitId: string,
  reminderTime: string | null | undefined
): Record<string, string> {
  const next = { ...readHabitRemindersMap() };
  if (typeof reminderTime === "string" && VALID_TIME_RE.test(reminderTime)) {
    next[habitId] = reminderTime;
  } else {
    delete next[habitId];
  }
  writeHabitRemindersMap(next);
  return next;
}

export function removeHabitReminder(habitId: string): Record<string, string> {
  const next = { ...readHabitRemindersMap() };
  delete next[habitId];
  writeHabitRemindersMap(next);
  return next;
}

export function clearHabitRemindersLocal(): Record<string, string> {
  const empty: Record<string, string> = {};
  writeHabitRemindersMap(empty);
  return empty;
}

function getMetaWorkspaceId(workspaceId?: string): string {
  const wsId = (workspaceId || resolveWorkspaceId()).trim();
  return wsId.length >= 6 ? `${wsId}__meta` : "";
}

export async function fetchWorkspaceHabitMeta(
  workspaceId?: string
): Promise<WorkspaceHabitMeta | null> {
  const metaWsId = getMetaWorkspaceId(workspaceId);
  if (!metaWsId) return null;

  const baseWsId = metaWsId.replace(/__meta$/, "");
  const supabase = createSupabaseClient(baseWsId);
  if (!supabase) return null;

  try {
    const { data, error } = await supabase
      .from("workspace_settings")
      .select("user_name")
      .eq("workspace_id", metaWsId)
      .maybeSingle();

    if (error) return null;
    if (!data?.user_name) return { icons: {}, reminders: {} };

    const parsed = JSON.parse(data.user_name);
    if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
      return { icons: {}, reminders: {} };
    }

    const iconsObj =
      parsed.icons && typeof parsed.icons === "object" && !Array.isArray(parsed.icons)
        ? parsed.icons
        : parsed;

    const icons: Record<string, string> = {};
    for (const [k, v] of Object.entries(iconsObj)) {
      if (typeof v === "string" && ICON_MAP.has(v)) {
        icons[k] = v;
      }
    }

    const reminders: Record<string, string> = {};
    if (
      parsed.reminders &&
      typeof parsed.reminders === "object" &&
      !Array.isArray(parsed.reminders)
    ) {
      for (const [k, v] of Object.entries(parsed.reminders)) {
        if (typeof v === "string" && VALID_TIME_RE.test(v)) {
          reminders[k] = v;
        }
      }
    }

    return { icons, reminders };
  } catch {
    return null;
  }
}

export async function saveWorkspaceHabitMeta(
  iconsMap: Record<string, string>,
  remindersMap: Record<string, string>,
  workspaceId?: string
): Promise<boolean> {
  const metaWsId = getMetaWorkspaceId(workspaceId);
  if (!metaWsId) return false;

  const baseWsId = metaWsId.replace(/__meta$/, "");
  const supabase = createSupabaseClient(baseWsId);
  if (!supabase) return false;

  try {
    const cleanIcons: Record<string, string> = {};
    for (const [k, v] of Object.entries(iconsMap)) {
      if (typeof v === "string" && ICON_MAP.has(v)) {
        cleanIcons[k] = v;
      }
    }

    const cleanReminders: Record<string, string> = {};
    for (const [k, v] of Object.entries(remindersMap)) {
      if (typeof v === "string" && VALID_TIME_RE.test(v)) {
        cleanReminders[k] = v;
      }
    }

    const { error } = await supabase.from("workspace_settings").upsert(
      {
        workspace_id: metaWsId,
        user_name: JSON.stringify({ icons: cleanIcons, reminders: cleanReminders }),
        week_start_day: "monday",
        freeze_until: null,
        reminder_enabled: false,
        reminder_time: "20:00",
        sound_profile: "swiss",
        sound_volume: 80,
        theme: "light",
        access_pin: "0024",
        updated_at: new Date().toISOString(),
      },
      { onConflict: "workspace_id" }
    );

    if (!error) {
      try {
        const channel = supabase.channel(`workspace:${baseWsId}`);
        await channel.send({
          type: "broadcast",
          event: "sync",
          payload: { table: "habits" },
        });
        void supabase.removeChannel(channel);
      } catch {
        // ignore broadcast failure
      }
    }

    return !error;
  } catch {
    return false;
  }
}

export function mergeHabitMeta(
  items: Habit[],
  remoteMeta?: WorkspaceHabitMeta | null
): Habit[] {
  const localIcons = readHabitIconsMap();
  const combinedIcons: Record<string, string> = { ...localIcons };

  const localReminders = readHabitRemindersMap();
  const combinedReminders: Record<string, string> = { ...localReminders };

  if (remoteMeta) {
    for (const [id, icon] of Object.entries(remoteMeta.icons || {})) {
      if (ICON_MAP.has(icon)) {
        combinedIcons[id] = icon;
      }
    }
    writeHabitIconsMap(combinedIcons);

    for (const [id, time] of Object.entries(remoteMeta.reminders || {})) {
      if (VALID_TIME_RE.test(time)) {
        combinedReminders[id] = time;
      }
    }
    writeHabitRemindersMap(combinedReminders);
  }

  return items.map((h) => {
    const mappedIcon =
      combinedIcons[h.id] || (h.icon && ICON_MAP.has(h.icon) ? h.icon : undefined);
    const mappedReminder =
      combinedReminders[h.id] ||
      (h.reminderTime && VALID_TIME_RE.test(h.reminderTime) ? h.reminderTime : null);

    return {
      ...h,
      icon: mappedIcon || inferHabitIconId(h.name, h.category),
      reminderTime: mappedReminder,
    };
  });
}
