"use client";

import { useEffect, useState } from "react";
import { useTheme } from "next-themes";
import { Moon, Sun } from "lucide-react";

export function ThemeToggle() {
  const { theme, setTheme } = useTheme();
  const [mounted, setMounted] = useState(false);
  useEffect(() => setMounted(true), []);
  const isDark = theme === "dark";

  return (
    <button
      type="button"
      onClick={() => setTheme(isDark ? "light" : "dark")}
      className="flex items-center justify-center h-8 w-8 transition-colors hover-bg hover-text-primary"
      style={{ color: "var(--text-secondary)" }}
      aria-label="Toggle theme"
    >
      {mounted ? isDark ? <Moon size={14} /> : <Sun size={14} /> : <Moon size={14} />}
    </button>
  );
}
