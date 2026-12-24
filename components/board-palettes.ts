import type { GameTheme } from "@/lib/slices/gameSlice"

export interface BoardPalette {
  /** The sea from the middle of the board to its edge. */
  sea: [string, string, string]
  /** The clear water around an island, and the same colour with nothing of it left. */
  shallow: [string, string]
  /** The light on the waves. */
  glint: string
  sand: [string, string]
  /** Each island takes one of these, lit side first. */
  grass: [string, string][]
  frond: string
}

export const BOARD_PALETTES: Record<GameTheme, BoardPalette> = {
  tropical: {
    sea: ["#0e9fbd", "#0b7796", "#084a66"],
    shallow: ["rgba(125, 240, 228, 0.6)", "rgba(125, 240, 228, 0)"],
    glint: "rgba(224, 252, 255, 0.4)",
    sand: ["#fff3cf", "#f0c675"],
    grass: [
      ["#7ccf3f", "#3b8a24"],
      ["#4cc26a", "#1c7d45"],
      ["#34ae5b", "#17653b"],
    ],
    frond: "#2f9e44",
  },
  sunset: {
    sea: ["#d9705f", "#86446f", "#2f2a56"],
    shallow: ["rgba(255, 205, 150, 0.5)", "rgba(255, 205, 150, 0)"],
    glint: "rgba(255, 226, 190, 0.45)",
    sand: ["#ffe6c2", "#e79f62"],
    grass: [
      ["#8fae3c", "#4a6b22"],
      ["#6d9a4b", "#33612f"],
      ["#7f9a3a", "#41581f"],
    ],
    frond: "#5b7f2b",
  },
  stormy: {
    sea: ["#42648f", "#294467", "#121d33"],
    shallow: ["rgba(164, 196, 224, 0.4)", "rgba(164, 196, 224, 0)"],
    glint: "rgba(214, 228, 242, 0.4)",
    sand: ["#e4dcc4", "#ab9d78"],
    grass: [
      ["#5f8d4a", "#30522b"],
      ["#4b7d58", "#254a35"],
      ["#54804a", "#2b4a28"],
    ],
    frond: "#3f6b39",
  },
  volcanic: {
    sea: ["#a13a22", "#611c1b", "#22090d"],
    shallow: ["rgba(255, 140, 60, 0.5)", "rgba(255, 140, 60, 0)"],
    glint: "rgba(255, 190, 120, 0.45)",
    sand: ["#8d8580", "#4b4542"],
    grass: [
      ["#6f8f3e", "#37501f"],
      ["#5b7f45", "#2c4a26"],
      ["#667f36", "#33471b"],
    ],
    frond: "#527a2c",
  },
}
