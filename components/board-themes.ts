import type { GameTheme } from "@/lib/services/themes"
import { greenIslands, type IslandArt } from "./island-art"
import { landmarkIslands } from "./landmark-islands"

/** How a board looks. A theme changes nothing else: letters, links and places stay the same. */
export interface BoardTheme {
  /** The sea from the middle of the board to its edge. */
  sea: [string, string, string]
  /** The lines of the waves. */
  glint: string
  islands: IslandArt
}

export const BOARD_THEMES: Record<GameTheme, BoardTheme> = {
  tropical: {
    sea: ["#0b8aa9", "#0c7391", "#105a72"],
    glint: "rgba(224, 252, 255, 0.16)",
    islands: greenIslands({
      sand: ["#fdeaa8", "#f2b632"],
      side: "#9a5b12",
      grass: [
        ["#86c71c", "#4d7c0f"],
        ["#25bd5b", "#15803d"],
        ["#179a48", "#14532d"],
      ],
      frond: "#2f9e44",
    }),
  },
  sunset: {
    sea: ["#b5626b", "#7a4470", "#2f2a56"],
    glint: "rgba(255, 226, 190, 0.16)",
    islands: greenIslands({
      sand: ["#ffe6c2", "#e79f62"],
      side: "#7d3f2c",
      grass: [
        ["#8fae3c", "#4a6b22"],
        ["#6d9a4b", "#33612f"],
        ["#7f9a3a", "#41581f"],
      ],
      frond: "#5b7f2b",
    }),
  },
  stormy: {
    sea: ["#42648f", "#294467", "#121d33"],
    glint: "rgba(214, 228, 242, 0.16)",
    islands: greenIslands({
      sand: ["#e4dcc4", "#ab9d78"],
      side: "#4f4a3c",
      grass: [
        ["#5f8d4a", "#30522b"],
        ["#4b7d58", "#254a35"],
        ["#54804a", "#2b4a28"],
      ],
      frond: "#3f6b39",
    }),
  },
  volcanic: {
    sea: ["#7a2a20", "#541a1b", "#22090d"],
    glint: "rgba(255, 190, 120, 0.16)",
    islands: greenIslands({
      sand: ["#8d8580", "#4b4542"],
      side: "#1f1a1a",
      grass: [
        ["#6f8f3e", "#37501f"],
        ["#5b7f45", "#2c4a26"],
        ["#667f36", "#33471b"],
      ],
      frond: "#527a2c",
    }),
  },
  landmarks: {
    sea: ["#1789a8", "#107594", "#0b5876"],
    glint: "rgba(224, 252, 255, 0.16)",
    islands: landmarkIslands,
  },
}
