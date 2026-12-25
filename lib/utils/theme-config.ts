// This file contains synchronous utility functions that should not be cached

import type { GameTheme } from "../services/themes"

export interface ThemeConfig {
  gradient: string
}

export const THEME_CONFIGS: Record<GameTheme, ThemeConfig> = {
  tropical: {
    gradient: "bg-gradient-to-b from-sky-900 via-sky-800 to-sky-950",
  },
  sunset: {
    gradient: "bg-gradient-to-b from-blue-900 via-orange-900 to-blue-950",
  },
  stormy: {
    gradient: "bg-gradient-to-b from-slate-900 via-slate-800 to-slate-950",
  },
  volcanic: {
    gradient: "bg-gradient-to-b from-red-950 via-red-900 to-slate-950",
  },
  landmarks: {
    gradient: "bg-gradient-to-b from-sky-900 via-sky-800 to-sky-950",
  },
  neon: {
    gradient: "bg-gradient-to-b from-indigo-950 via-purple-950 to-slate-950",
  },
  festive: {
    gradient: "bg-gradient-to-b from-slate-900 via-emerald-950 to-slate-950",
  },
  winter: {
    gradient: "bg-gradient-to-b from-slate-800 via-sky-900 to-slate-900",
  },
  spring: {
    gradient: "bg-gradient-to-b from-teal-900 via-emerald-900 to-teal-950",
  },
  summer: {
    gradient: "bg-gradient-to-b from-cyan-900 via-sky-800 to-blue-950",
  },
  autumn: {
    gradient: "bg-gradient-to-b from-stone-900 via-amber-950 to-stone-950",
  },
  spooky: {
    gradient: "bg-gradient-to-b from-violet-950 via-slate-900 to-slate-950",
  },
} as const

// Simple getter functions - no caching needed. THEME_CONFIGS is a complete
// Record<GameTheme, ThemeConfig>, so the lookup can't miss — no fallback needed.
export const getThemeGradient = (theme: GameTheme): string => THEME_CONFIGS[theme].gradient
