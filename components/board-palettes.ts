import type { GameTheme } from "@/lib/slices/gameSlice"

export interface BoardPalette {
  /** The sea from the middle of the board to its edge. */
  sea: [string, string, string]
  /** The shallow water along the coasts. */
  shallow: string
  /** The light on the waves. */
  glint: string
  /** The colour that the weather gives to the land. */
  light: string
}

export const BOARD_PALETTES: Record<GameTheme, BoardPalette> = {
  tropical: {
    sea: ["#1789a8", "#107594", "#0b5876"],
    shallow: "rgba(140, 226, 226, 0.26)",
    glint: "rgba(224, 252, 255, 0.4)",
    light: "rgba(255, 255, 255, 0)",
  },
  sunset: {
    sea: ["#b5626b", "#7a4470", "#2f2a56"],
    shallow: "rgba(255, 205, 150, 0.22)",
    glint: "rgba(255, 226, 190, 0.45)",
    light: "rgba(255, 110, 60, 0.16)",
  },
  stormy: {
    sea: ["#42648f", "#294467", "#121d33"],
    shallow: "rgba(164, 196, 224, 0.2)",
    glint: "rgba(214, 228, 242, 0.4)",
    light: "rgba(24, 40, 78, 0.24)",
  },
  volcanic: {
    sea: ["#7a2a20", "#541a1b", "#22090d"],
    shallow: "rgba(255, 140, 60, 0.24)",
    glint: "rgba(255, 190, 120, 0.45)",
    light: "rgba(96, 18, 10, 0.22)",
  },
}
