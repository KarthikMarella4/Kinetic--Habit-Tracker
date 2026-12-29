"use client";

import { Settings } from "lucide-react";
import { useEffect } from "react";

interface StatusBarProps {
  onOpenSettings?: () => void;
}

export default function StatusBar({ onOpenSettings }: StatusBarProps) {
  useEffect(() => {
    const applyThemeFromStorage = () => {
      try {
        const saved = localStorage.getItem("kinetic_theme_v2");
        if (saved === "dark") {
          document.documentElement.classList.add("dark");
        } else {
          document.documentElement.classList.remove("dark");
        }
      } catch {
        // ignore storage errors
      }
    };

    applyThemeFromStorage();
    window.addEventListener("kinetic-settings-synced", applyThemeFromStorage);
    return () => window.removeEventListener("kinetic-settings-synced", applyThemeFromStorage);
  }, []);

  return (
    <header className="w-full pt-[max(0.9rem,env(safe-area-inset-top,0px))] pb-3 sm:pb-3.5 px-4 sm:px-6 flex items-center justify-between border-b border-zinc-200/90 dark:border-zinc-800/80 bg-white/95 dark:bg-[#18181b]/95 backdrop-blur-md transition-colors">
      {/* Top Left: KINETIC Logo & Branding */}
      <div className="flex items-center gap-2.5 select-none">
        <img
          src="/icon-512.png"
          alt="KINETIC Logo"
          className="w-7 h-7 rounded-lg object-cover border border-[#FF4F00]/40 shadow-xs"
        />
        <span className="text-sm sm:text-[15px] font-mono font-black tracking-[0.24em] text-[#FF4F00]">
          KINETIC
        </span>
      </div>

      {/* Top Right: Settings */}
      <button
        onClick={onOpenSettings}
        aria-label="App Settings"
        className="p-2 rounded-xl hover:bg-zinc-100 dark:hover:bg-zinc-800 text-zinc-600 dark:text-zinc-300 hover:text-[#FF4F00] dark:hover:text-[#FF4F00] transition-all active:scale-95 cursor-pointer"
      >
        <Settings className="w-5 h-5" />
      </button>
    </header>
  );
}
