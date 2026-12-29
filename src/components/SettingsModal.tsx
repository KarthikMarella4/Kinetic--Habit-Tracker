import { useState, useRef } from "react";
import { useHabits } from "./HabitsProvider";
import {
  X,
  Trash2,
  Check,
  ShieldAlert,
  Volume2,
  Sun,
  Moon,
  Calendar,
  Snowflake,
  Bell,
  Download,
  Upload,
  Sliders,
  Lock,
  Eye,
  EyeOff,
  Copy,
  Cloud,
  RefreshCw,
  ChevronDown,
} from "lucide-react";
import { getSavedPin, setSavedPin } from "./PinLock";
import {
  getSavedSoundProfile,
  setSavedSoundProfile,
  playSound,
} from "@/lib/sound";
import { WeekStartDay } from "@/lib/dates";
import { saveWorkspaceSettings } from "@/lib/supabase/settings";

interface SettingsModalProps {
  isOpen: boolean;
  onClose: () => void;
}

function parse24To12(time24: string) {
  const [hStr, mStr] = (time24 || "20:00").split(":");
  let h = parseInt(hStr || "20", 10);
  if (Number.isNaN(h)) h = 20;
  const period: "AM" | "PM" = h >= 12 ? "PM" : "AM";
  const h12 = h % 12 === 0 ? 12 : h % 12;
  const m = mStr && mStr.length === 2 ? mStr : "00";
  return {
    hour: String(h12).padStart(2, "0"),
    minute: m,
    period,
  };
}

function convert12To24(hourStr: string, minuteStr: string, period: "AM" | "PM") {
  let h = parseInt(hourStr, 10);
  if (Number.isNaN(h)) h = 12;
  if (period === "PM") {
    h = h === 12 ? 12 : h + 12;
  } else {
    h = h === 12 ? 0 : h;
  }
  return `${String(h).padStart(2, "0")}:${minuteStr}`;
}

export default function SettingsModal({ isOpen, onClose }: SettingsModalProps) {
  if (!isOpen) return null;
  return <SettingsModalContent onClose={onClose} />;
}

function SettingsModalContent({ onClose }: { onClose: () => void }) {
  const {
    clearAllData,
    weekStartDay,
    setWeekStartDay,
    freezeUntil,
    setStreakFreeze,
    isFreezeActive,
    reminderEnabled,
    reminderTime,
    setReminderSettings,
    exportBackupData,
    importBackup,
    todayIso,
    workspaceId,
    syncStatus,
    connectWorkspaceKey,
    syncWithSupabase,
  } = useHabits();

  const initialReminder = parse24To12(reminderTime || "20:00");

  const [confirmClear, setConfirmClear] = useState(false);
  const [isClearing, setIsClearing] = useState(false);
  const [soundEnabled, setSoundEnabled] = useState(
    () => getSavedSoundProfile() !== "mute"
  );
  const [themeMode, setThemeMode] = useState<"light" | "dark">(() => {
    if (typeof document !== "undefined" && document.documentElement.classList.contains("dark")) {
      return "dark";
    }
    try {
      return localStorage.getItem("kinetic_theme_v2") === "dark" ? "dark" : "light";
    } catch {
      return "light";
    }
  });
  const [reminderActive, setReminderActive] = useState(reminderEnabled);
  const [reminderHour, setReminderHour] = useState(initialReminder.hour);
  const [reminderMinute, setReminderMinute] = useState(initialReminder.minute);
  const [reminderPeriod, setReminderPeriod] = useState<"AM" | "PM">(initialReminder.period);

  // Collapsible Change PIN state
  const [showPinEditor, setShowPinEditor] = useState(false);
  const [currentPin, setCurrentPin] = useState("");
  const [newPin, setNewPin] = useState("");
  const [confirmPin, setConfirmPin] = useState("");
  const [pinError, setPinError] = useState("");
  const [pinSuccess, setPinSuccess] = useState(false);
  const [showCurrentPin, setShowCurrentPin] = useState(false);
  const [showNewPin, setShowNewPin] = useState(false);

  // Cloud Sync key state
  const [workspaceInput, setWorkspaceInput] = useState<string | null>(null);
  const [copiedKey, setCopiedKey] = useState(false);
  const [backupError, setBackupError] = useState("");
  const workspaceFieldValue = workspaceInput !== null ? workspaceInput : workspaceId;
  const isKeyEdited =
    workspaceInput !== null && workspaceInput.trim() !== workspaceId;

  const fileInputRef = useRef<HTMLInputElement>(null);

  const handleToggleSound = (enabled: boolean) => {
    setSoundEnabled(enabled);
    const nextProfile = enabled ? "swiss" : "mute";
    setSavedSoundProfile(nextProfile);
    if (enabled) {
      playSound("swiss", 0.8);
    }
    void saveWorkspaceSettings({ soundProfile: nextProfile }, workspaceId);
  };

  const handleThemeSelect = (nextTheme: "light" | "dark") => {
    setThemeMode(nextTheme);
    if (typeof document !== "undefined") {
      if (nextTheme === "dark") {
        document.documentElement.classList.add("dark");
      } else {
        document.documentElement.classList.remove("dark");
      }
      try {
        localStorage.setItem("kinetic_theme_v2", nextTheme);
      } catch {
        // ignore storage errors
      }
      window.dispatchEvent(new Event("kinetic-settings-synced"));
    }
    void saveWorkspaceSettings({ theme: nextTheme }, workspaceId);
  };

  const handleToggleReminder = async (enabled: boolean) => {
    setReminderActive(enabled);
    const time24 = convert12To24(reminderHour, reminderMinute, reminderPeriod);
    await setReminderSettings(enabled, time24);
  };

  const handleTimeChange = async (h: string, m: string, p: "AM" | "PM") => {
    setReminderHour(h);
    setReminderMinute(m);
    setReminderPeriod(p);
    const time24 = convert12To24(h, m, p);
    if (reminderActive) {
      await setReminderSettings(true, time24);
    }
  };

  const handleExportBackup = () => {
    const backup = exportBackupData();
    const blob = new Blob([JSON.stringify(backup, null, 2)], {
      type: "application/json",
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `kinetic-backup-${todayIso}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleFileSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setBackupError("");
    const reader = new FileReader();
    reader.onload = async (event) => {
      try {
        const text = event.target?.result as string;
        const parsed = JSON.parse(text);
        await importBackup(parsed);
      } catch {
        setBackupError("Invalid backup JSON file");
      }
    };
    reader.readAsText(file);
    e.target.value = "";
  };

  const handleClearAll = async () => {
    if (!confirmClear) {
      setConfirmClear(true);
      return;
    }
    setIsClearing(true);
    await clearAllData();
    setIsClearing(false);
    setConfirmClear(false);
    onClose();
  };

  const handleChangePin = () => {
    setPinError("");
    setPinSuccess(false);

    if (currentPin !== getSavedPin()) {
      setPinError("Current PIN is incorrect");
      return;
    }
    if (newPin.length !== 4 || !/^\d{4}$/.test(newPin)) {
      setPinError("New PIN must be 4 digits");
      return;
    }
    if (newPin !== confirmPin) {
      setPinError("New PINs don't match");
      return;
    }
    if (newPin === currentPin) {
      setPinError("New PIN must be different");
      return;
    }

    setSavedPin(newPin);
    void saveWorkspaceSettings({ accessPin: newPin }, workspaceId);
    setPinSuccess(true);
    setCurrentPin("");
    setNewPin("");
    setConfirmPin("");
    setTimeout(() => {
      setPinSuccess(false);
      setShowPinEditor(false);
    }, 1500);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/65 backdrop-blur-sm p-0 sm:p-4">
      <div className="w-full max-w-[440px] bg-[#f5f5f7] dark:bg-[#121316] border-t sm:border border-zinc-200 dark:border-zinc-800 rounded-t-3xl sm:rounded-3xl p-5 sm:p-6 shadow-2xl animate-pop max-h-[90vh] overflow-y-auto pb-[max(1.5rem,env(safe-area-inset-bottom,0px))] transition-colors">
        {/* iOS Drag Handle */}
        <div className="w-10 h-1 bg-zinc-300 dark:bg-zinc-700 rounded-full mx-auto mb-3 sm:hidden" />

        <div className="flex items-center justify-between pb-3.5 border-b border-slate-200 dark:border-white/[0.07]">
          <div>
            <span className="text-[11px] font-bold uppercase tracking-[0.14em] text-[#2D7FF9]">
              Preferences
            </span>
            <h3 className="text-xl font-extrabold tracking-tight text-slate-900 dark:text-white">
              Settings
            </h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close Settings"
            className="p-2 rounded-xl bg-white hover:bg-zinc-100 dark:bg-black dark:hover:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 text-zinc-600 dark:text-zinc-400 transition-colors cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="space-y-3.5 mt-4">
          {/* Section 1: Cloud Sync */}
          <div className="bg-white dark:bg-black border border-zinc-200/90 dark:border-zinc-800/90 rounded-2xl p-4 space-y-3">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Cloud className="w-4 h-4 text-[#FF4F00]" />
                <span className="text-xs font-mono uppercase font-bold tracking-wider text-zinc-800 dark:text-zinc-200">
                  Cloud Sync
                </span>
              </div>
              <span
                className={`text-[10px] font-mono font-bold px-2 py-0.5 rounded-md ${syncStatus === "synced"
                  ? "bg-emerald-500/10 text-emerald-600 dark:text-emerald-400"
                  : syncStatus === "syncing"
                    ? "bg-amber-500/10 text-amber-600 dark:text-amber-400"
                    : "bg-zinc-100 dark:bg-zinc-900 text-zinc-500"
                  }`}
              >
                {syncStatus === "synced"
                  ? "● Synced"
                  : syncStatus === "syncing"
                    ? "Syncing..."
                    : "Offline"}
              </span>
            </div>

            <div className="flex items-center gap-1.5">
              <input
                type="text"
                value={workspaceFieldValue}
                onFocus={() => setWorkspaceInput(workspaceId)}
                onChange={(e) => setWorkspaceInput(e.target.value)}
                placeholder="Sync Key (min 6 chars)"
                className="min-w-0 flex-1 px-3 py-2 rounded-xl bg-zinc-50 dark:bg-[#121316] border border-zinc-200 dark:border-zinc-800 text-xs font-mono font-semibold text-zinc-900 dark:text-white focus:outline-none focus:border-[#FF4F00]"
              />
              <button
                type="button"
                onClick={() => {
                  if (navigator.clipboard && typeof navigator.clipboard.writeText === "function") {
                    navigator.clipboard.writeText(workspaceFieldValue).catch(() => { });
                  }
                  setCopiedKey(true);
                  setTimeout(() => setCopiedKey(false), 1500);
                }}
                title="Copy Sync Key"
                className="shrink-0 p-2 rounded-xl border border-zinc-200 dark:border-zinc-800 bg-zinc-50 dark:bg-[#121316] hover:border-[#FF4F00] text-zinc-700 dark:text-zinc-300 transition-colors cursor-pointer"
              >
                {copiedKey ? (
                  <Check className="w-4 h-4 text-emerald-500" />
                ) : (
                  <Copy className="w-4 h-4 text-zinc-500 dark:text-zinc-400" />
                )}
              </button>
              {isKeyEdited ? (
                <button
                  type="button"
                  onClick={async () => {
                    const target = workspaceFieldValue.trim();
                    setWorkspaceInput(null);
                    await connectWorkspaceKey(target);
                  }}
                  disabled={workspaceFieldValue.trim().length < 6}
                  className="shrink-0 px-3 py-2 rounded-xl bg-[#FF4F00] text-white text-xs font-mono font-bold hover:opacity-90 active:scale-95 transition-all disabled:opacity-40 cursor-pointer"
                >
                  Save Key
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => syncWithSupabase()}
                  title="Sync Now"
                  className="shrink-0 px-3 py-2 rounded-xl bg-zinc-900 dark:bg-white text-white dark:text-zinc-950 text-xs font-mono font-bold flex items-center gap-1.5 hover:opacity-90 active:scale-95 transition-all cursor-pointer"
                >
                  <RefreshCw className={`w-3.5 h-3.5 ${syncStatus === "syncing" ? "animate-spin" : ""}`} />
                  <span>Sync</span>
                </button>
              )}
            </div>
          </div>

          {/* Section 2: Preferences & Rules */}
          <div className="bg-white dark:bg-black border border-zinc-200/90 dark:border-zinc-800/90 rounded-2xl p-4 space-y-3.5">
            <div className="flex items-center gap-2 mb-1">
              <Sliders className="w-4 h-4 text-[#FF4F00]" />
              <h4 className="text-xs font-mono uppercase font-bold tracking-wider text-zinc-800 dark:text-zinc-200">
                Preferences &amp; Rules
              </h4>
            </div>

            {/* Appearance (Light / Dark Mode) */}
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-semibold text-slate-600 dark:text-zinc-300 flex items-center gap-1.5">
                {themeMode === "dark" ? (
                  <Moon className="w-3.5 h-3.5 text-amber-400" />
                ) : (
                  <Sun className="w-3.5 h-3.5 text-[#FF4F00]" />
                )}
                <span>Appearance</span>
              </span>
              <div className="inline-flex items-center bg-zinc-100 dark:bg-[#121316] border border-zinc-200 dark:border-zinc-800 rounded-xl p-0.5">
                <button
                  type="button"
                  onClick={() => handleThemeSelect("light")}
                  className={`px-3 py-1 rounded-lg text-xs font-mono font-bold flex items-center gap-1.5 transition-all cursor-pointer ${
                    themeMode === "light"
                      ? "bg-white text-zinc-900 shadow-xs"
                      : "text-zinc-500 dark:text-zinc-400 hover:text-zinc-900 dark:hover:text-white"
                  }`}
                >
                  <Sun className="w-3.5 h-3.5" />
                  <span>Light</span>
                </button>
                <button
                  type="button"
                  onClick={() => handleThemeSelect("dark")}
                  className={`px-3 py-1 rounded-lg text-xs font-mono font-bold flex items-center gap-1.5 transition-all cursor-pointer ${
                    themeMode === "dark"
                      ? "bg-zinc-900 text-white shadow-xs border border-zinc-700"
                      : "text-zinc-500 dark:text-zinc-400 hover:text-zinc-900 dark:hover:text-white"
                  }`}
                >
                  <Moon className="w-3.5 h-3.5" />
                  <span>Dark</span>
                </button>
              </div>
            </div>

            {/* Completion Sound On / Off Toggle */}
            <div className="flex items-center justify-between pt-2 border-t border-zinc-100 dark:border-zinc-800/80">
              <span className="text-xs font-semibold text-slate-600 dark:text-zinc-300 flex items-center gap-1.5">
                <Volume2 className="w-3.5 h-3.5 text-[#FF4F00]" />
                <span>Completion Sound</span>
              </span>
              <label className="relative inline-flex items-center cursor-pointer">
                <input
                  type="checkbox"
                  checked={soundEnabled}
                  onChange={(e) => handleToggleSound(e.target.checked)}
                  aria-label="Toggle Completion Sound"
                  className="sr-only peer"
                />
                <div className="w-10 h-5 bg-slate-300 dark:bg-[#252932] rounded-full peer peer-checked:after:translate-x-5 after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:rounded-full after:h-4 after:w-4 after:transition-all peer-checked:bg-[#FF4F00]" />
              </label>
            </div>

            <div>
              <div className="flex items-center justify-between mb-1.5">
                <span className="text-xs font-semibold text-slate-600 dark:text-zinc-300 flex items-center gap-1.5">
                  <Calendar className="w-3.5 h-3.5 text-slate-400" />
                  <span>Week Starts On</span>
                </span>
              </div>
              <div className="relative">
                <select
                  value={weekStartDay}
                  onChange={(e) => setWeekStartDay(e.target.value as WeekStartDay)}
                  className="w-full appearance-none pl-3 pr-8 py-2 rounded-xl bg-zinc-50 dark:bg-[#121316] border border-zinc-200 dark:border-zinc-800 text-xs font-mono font-medium focus:outline-none focus:border-[#FF4F00] text-zinc-900 dark:text-white"
                >
                  <option value="monday">Monday</option>
                  <option value="sunday">Sunday</option>
                </select>
                <div className="pointer-events-none absolute inset-y-0 right-0 flex items-center px-2.5 text-zinc-400">
                  <ChevronDown className="w-3.5 h-3.5" />
                </div>
              </div>
            </div>

            {/* Streak Freeze */}
            <div>
              <div className="flex items-center justify-between mb-1.5">
                <span className="text-xs font-semibold text-slate-600 dark:text-zinc-300 flex items-center gap-1.5">
                  <Snowflake className="w-3.5 h-3.5 text-cyan-500" />
                  <span>Streak Freeze (Vacation Mode)</span>
                </span>
                {isFreezeActive && (
                  <span className="text-xs text-cyan-500 font-bold">❄️ Active</span>
                )}
              </div>
              <div className="relative">
                <select
                  value={isFreezeActive ? (freezeUntil ? "active" : "0") : "0"}
                  onChange={(e) => {
                    const days = Number(e.target.value);
                    setStreakFreeze(days);
                  }}
                  className={`w-full appearance-none pl-3 pr-8 py-2 rounded-xl bg-zinc-50 dark:bg-[#121316] border text-xs font-mono font-medium focus:outline-none transition-colors ${isFreezeActive
                    ? "border-cyan-500/80 text-cyan-500 font-bold"
                    : "border-zinc-200 dark:border-zinc-800 text-zinc-900 dark:text-white focus:border-[#FF4F00]"
                    }`}
                >
                  <option value="0">Off (Normal Daily Tracking)</option>
                  <option value="1">❄️ Freeze 1 Day (Today)</option>
                  <option value="2">❄️ Freeze 2 Days</option>
                  <option value="3">❄️ Freeze 3 Days (Weekend / Trip)</option>
                </select>
                <div className="pointer-events-none absolute inset-y-0 right-0 flex items-center px-2.5 text-zinc-400">
                  <ChevronDown className="w-3.5 h-3.5" />
                </div>
              </div>
            </div>

            {/* Daily Focus Reminder */}
            <div className="pt-2 border-t border-zinc-100 dark:border-zinc-800/80">
              <div className="flex items-center justify-between mb-2">
                <span className="text-xs font-semibold text-slate-600 dark:text-zinc-300 flex items-center gap-1.5">
                  <Bell className="w-3.5 h-3.5 text-[#2D7FF9]" />
                  <span>Daily Reminder</span>
                </span>
                <label className="relative inline-flex items-center cursor-pointer">
                  <input
                    type="checkbox"
                    checked={reminderActive}
                    onChange={(e) => handleToggleReminder(e.target.checked)}
                    className="sr-only peer"
                  />
                  <div className="w-10 h-5 bg-slate-300 dark:bg-[#252932] rounded-full peer peer-checked:after:translate-x-5 after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:rounded-full after:h-4 after:w-4 after:transition-all peer-checked:bg-[#2D7FF9]" />
                </label>
              </div>

              {reminderActive && (
                <div className="mt-2.5 animate-pop">
                  <div className="flex items-center justify-between bg-zinc-50 dark:bg-[#121316] border border-zinc-200 dark:border-zinc-800 rounded-xl px-3 py-2 shadow-xs">
                    <div className="flex items-center gap-2">
                      <select
                        value={reminderHour}
                        onChange={(e) => handleTimeChange(e.target.value, reminderMinute, reminderPeriod)}
                        aria-label="Hour (12-hour)"
                        className="bg-transparent text-sm font-mono font-bold text-zinc-900 dark:text-white focus:outline-none cursor-pointer"
                      >
                        {Array.from({ length: 12 }, (_, i) => String(i + 1).padStart(2, "0")).map((h) => (
                          <option key={h} value={h} className="bg-white dark:bg-zinc-900 text-zinc-900 dark:text-white">
                            {h}
                          </option>
                        ))}
                      </select>

                      <span className="text-sm font-mono font-bold text-zinc-400 select-none">:</span>

                      <select
                        value={reminderMinute}
                        onChange={(e) => handleTimeChange(reminderHour, e.target.value, reminderPeriod)}
                        aria-label="Minute"
                        className="bg-transparent text-sm font-mono font-bold text-zinc-900 dark:text-white focus:outline-none cursor-pointer"
                      >
                        {Array.from({ length: 60 }, (_, i) => String(i).padStart(2, "0")).map((m) => (
                          <option key={m} value={m} className="bg-white dark:bg-zinc-900 text-zinc-900 dark:text-white">
                            {m}
                          </option>
                        ))}
                      </select>
                    </div>

                    <div className="flex items-center bg-zinc-200/70 dark:bg-zinc-900 rounded-lg p-0.5">
                      {(["AM", "PM"] as const).map((period) => (
                        <button
                          key={period}
                          type="button"
                          onClick={() => handleTimeChange(reminderHour, reminderMinute, period)}
                          className={`px-3 py-1 rounded-md text-xs font-mono font-bold transition-all cursor-pointer ${reminderPeriod === period
                            ? "bg-[#FF4F00] text-white shadow-xs"
                            : "text-zinc-500 dark:text-zinc-400 hover:text-zinc-900 dark:hover:text-white"
                            }`}
                        >
                          {period}
                        </button>
                      ))}
                    </div>
                  </div>
                </div>
              )}
            </div>
          </div>

          {/* Section 4: Compact Collapsible Access PIN */}
          <div className="bg-white dark:bg-black border border-zinc-200/90 dark:border-zinc-800/90 rounded-2xl overflow-hidden">
            <button
              type="button"
              onClick={() => {
                setShowPinEditor((prev) => !prev);
                setPinError("");
                setPinSuccess(false);
              }}
              className="w-full p-4 flex items-center justify-between text-left hover:bg-zinc-50 dark:hover:bg-zinc-950 transition-colors cursor-pointer"
            >
              <div className="flex items-center gap-2">
                <Lock className="w-4 h-4 text-[#FF4F00]" />
                <span className="text-xs font-mono uppercase font-bold tracking-wider text-zinc-800 dark:text-zinc-200">
                  Access PIN
                </span>
              </div>
              <div className="flex items-center gap-2">
                <span className="text-[11px] font-mono text-zinc-400 tracking-widest">
                  ••••
                </span>
                <ChevronDown
                  className={`w-4 h-4 text-zinc-400 transition-transform duration-200 ${showPinEditor ? "rotate-180" : ""
                    }`}
                />
              </div>
            </button>

            {showPinEditor && (
              <div className="px-4 pb-4 pt-1 border-t border-zinc-100 dark:border-zinc-800/80 space-y-2.5 animate-pop">
                <div className="relative">
                  <input
                    type={showCurrentPin ? "text" : "password"}
                    inputMode="numeric"
                    maxLength={4}
                    value={currentPin}
                    onChange={(e) => {
                      setCurrentPin(e.target.value.replace(/\D/g, "").slice(0, 4));
                      setPinError("");
                    }}
                    placeholder="Current PIN"
                    className="w-full px-3 py-2 pr-10 text-xs font-mono font-bold tracking-[0.2em] rounded-xl bg-zinc-50 dark:bg-[#121316] border border-zinc-200 dark:border-zinc-800 text-zinc-900 dark:text-white focus:outline-none focus:border-[#FF4F00]"
                  />
                  <button
                    type="button"
                    onClick={() => setShowCurrentPin(!showCurrentPin)}
                    aria-label="Toggle current PIN visibility"
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 text-zinc-400 hover:text-zinc-600 dark:hover:text-zinc-300"
                  >
                    {showCurrentPin ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>

                <div className="grid grid-cols-2 gap-2">
                  <div className="relative">
                    <input
                      type={showNewPin ? "text" : "password"}
                      inputMode="numeric"
                      maxLength={4}
                      value={newPin}
                      onChange={(e) => {
                        setNewPin(e.target.value.replace(/\D/g, "").slice(0, 4));
                        setPinError("");
                      }}
                      placeholder="New PIN"
                      className="w-full px-3 py-2 pr-8 text-xs font-mono font-bold tracking-[0.2em] rounded-xl bg-zinc-50 dark:bg-[#121316] border border-zinc-200 dark:border-zinc-800 text-zinc-900 dark:text-white focus:outline-none focus:border-[#FF4F00]"
                    />
                    <button
                      type="button"
                      onClick={() => setShowNewPin(!showNewPin)}
                      aria-label="Toggle new PIN visibility"
                      className="absolute right-2 top-1/2 -translate-y-1/2 text-zinc-400 hover:text-zinc-600 dark:hover:text-zinc-300"
                    >
                      {showNewPin ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
                    </button>
                  </div>

                  <input
                    type="password"
                    inputMode="numeric"
                    maxLength={4}
                    value={confirmPin}
                    onChange={(e) => {
                      setConfirmPin(e.target.value.replace(/\D/g, "").slice(0, 4));
                      setPinError("");
                    }}
                    placeholder="Confirm PIN"
                    className="w-full px-3 py-2 text-xs font-mono font-bold tracking-[0.2em] rounded-xl bg-zinc-50 dark:bg-[#121316] border border-zinc-200 dark:border-zinc-800 text-zinc-900 dark:text-white focus:outline-none focus:border-[#FF4F00]"
                  />
                </div>

                {pinError && (
                  <p className="text-[11px] font-mono text-rose-500 text-center">
                    {pinError}
                  </p>
                )}
                {pinSuccess && (
                  <p className="text-[11px] font-mono text-emerald-500 text-center">
                    PIN updated successfully
                  </p>
                )}

                <button
                  type="button"
                  onClick={handleChangePin}
                  disabled={!currentPin || !newPin || !confirmPin}
                  className="w-full py-2.5 rounded-xl bg-zinc-900 dark:bg-white text-white dark:text-zinc-950 text-xs font-mono font-bold uppercase tracking-wider hover:opacity-90 active:scale-[0.98] transition-all flex items-center justify-center gap-1.5 disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer"
                >
                  <Lock className="w-3.5 h-3.5" />
                  <span>Update PIN</span>
                </button>
              </div>
            )}
          </div>

          {/* Section 5: Data & Backup */}
          <div className="bg-white dark:bg-black border border-zinc-200/90 dark:border-zinc-800/90 rounded-2xl p-4 space-y-2.5">
            <div className="flex items-center gap-2">
              <ShieldAlert className="w-4 h-4 text-[#FF4F00]" />
              <span className="text-xs font-mono uppercase font-bold tracking-wider text-zinc-800 dark:text-zinc-200">
                Data &amp; Backup
              </span>
            </div>

            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={async () => {
                  const target = workspaceFieldValue.trim();
                  setWorkspaceInput(null);
                  await connectWorkspaceKey(target);
                }}
                disabled={workspaceFieldValue.trim().length < 6}
                className="py-2.5 px-3 rounded-full bg-slate-100 dark:bg-[#1C1F26] text-slate-800 dark:text-white text-xs font-semibold flex items-center justify-center gap-1.5 disabled:opacity-40"
              >
                <Check className="w-3.5 h-3.5 text-[#2D7FF9]" />
                <span>Connect Key</span>
              </button>
              <button
                type="button"
                onClick={() => syncWithSupabase()}
                className="py-2.5 px-3 rounded-full bg-[#2D7FF9] hover:bg-[#1E6CE5] text-white text-xs font-semibold flex items-center justify-center gap-1.5"
              >
                <RefreshCw className={`w-3.5 h-3.5 ${syncStatus === "syncing" ? "animate-spin" : ""}`} />
                <span>Sync Now</span>
              </button>
            </div>

            <div className="pt-2 border-t border-slate-200/70 dark:border-white/[0.06] grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={handleExportBackup}
                title="Download JSON backup"
                className="py-2.5 px-3 rounded-xl border border-zinc-200 dark:border-zinc-800 bg-zinc-50 dark:bg-[#121316] hover:border-[#FF4F00] text-zinc-800 dark:text-zinc-200 text-xs font-mono font-bold uppercase tracking-wider flex items-center justify-center gap-1.5 active:scale-95 transition-all cursor-pointer"
              >
                <Download className="w-3.5 h-3.5 text-[#2D7FF9]" />
                <span>Export</span>
              </button>
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                title="Upload JSON backup"
                className="py-2.5 px-3 rounded-xl border border-zinc-200 dark:border-zinc-800 bg-zinc-50 dark:bg-[#121316] hover:border-[#FF4F00] text-zinc-800 dark:text-zinc-200 text-xs font-mono font-bold uppercase tracking-wider flex items-center justify-center gap-1.5 active:scale-95 transition-all cursor-pointer"
              >
                <Upload className="w-3.5 h-3.5 text-[#2D7FF9]" />
                <span>Import</span>
              </button>
              <input
                ref={fileInputRef}
                type="file"
                accept=".json"
                onChange={handleFileSelect}
                className="hidden"
              />
            </div>

            {backupError && (
              <p className="text-[11px] font-mono text-rose-500 text-center">
                {backupError}
              </p>
            )}

            <div className="pt-1">
              {!confirmClear ? (
                <button
                  type="button"
                  onClick={handleClearAll}
                  className="w-full py-2 rounded-xl border border-rose-200 dark:border-rose-900/60 bg-rose-50/70 dark:bg-rose-950/20 text-rose-600 dark:text-rose-400 hover:bg-rose-600 hover:text-white text-xs font-mono font-bold uppercase tracking-wider flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  <span>Clear All Habits</span>
                </button>
              ) : (
                <div className="flex items-center gap-2 animate-pop">
                  <button
                    type="button"
                    onClick={handleClearAll}
                    disabled={isClearing}
                    className="flex-1 py-2 rounded-xl bg-rose-600 text-white text-xs font-mono font-bold uppercase tracking-wider hover:bg-rose-700 transition-colors cursor-pointer"
                  >
                    {isClearing ? "Clearing..." : "Confirm Delete All"}
                  </button>
                  <button
                    type="button"
                    onClick={() => setConfirmClear(false)}
                    className="px-3 py-2 rounded-xl border border-zinc-200 dark:border-zinc-800 text-xs font-mono font-bold text-zinc-500 hover:text-zinc-900 dark:hover:text-white cursor-pointer"
                  >
                    Cancel
                  </button>
                </div>
              )}
            </div>
          </div>

          <div className="pt-1 px-1 flex items-center justify-center text-[10px] font-mono text-zinc-400">
            <span>KINETIC // v1.2</span>
          </div>
        </div>
      </div>
    </div>
  );
}
