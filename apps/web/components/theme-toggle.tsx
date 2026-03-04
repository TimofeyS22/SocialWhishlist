"use client";

import { Moon, SunMedium } from "lucide-react";
import { useEffect, useState } from "react";

type Theme = "light" | "dark";

const STORAGE_KEY = "wishlist_theme";

function resolveInitialTheme(): Theme {
  if (typeof window === "undefined") return "light";
  const stored = localStorage.getItem(STORAGE_KEY);
  if (stored === "light" || stored === "dark") return stored;
  return window.matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light";
}

export function ThemeToggle() {
  const [theme, setTheme] = useState<Theme>("light");

  useEffect(() => {
    const initial = resolveInitialTheme();
    setTheme(initial);
    document.documentElement.dataset.theme = initial;
  }, []);

  function setAndPersist(nextTheme: Theme) {
    setTheme(nextTheme);
    document.documentElement.dataset.theme = nextTheme;
    localStorage.setItem(STORAGE_KEY, nextTheme);
  }

  return (
    <div className="theme-toggle">
      <button
        type="button"
        onClick={() => setAndPersist("light")}
        className={`inline-flex items-center gap-1 rounded-full px-2.5 py-1.5 transition ${
          theme === "light" ? "bg-white/80 text-violet-600" : "text-gray-500 hover:text-gray-700"
        }`}
        aria-label="Светлая тема"
      >
        <SunMedium className="h-4 w-4" />
        Light
      </button>
      <button
        type="button"
        onClick={() => setAndPersist("dark")}
        className={`inline-flex items-center gap-1 rounded-full px-2.5 py-1.5 transition ${
          theme === "dark" ? "bg-slate-900/80 text-cyan-300" : "text-gray-500 hover:text-gray-700"
        }`}
        aria-label="Темная тема"
      >
        <Moon className="h-4 w-4" />
        Dark
      </button>
    </div>
  );
}
