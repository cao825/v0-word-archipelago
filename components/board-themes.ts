import type { GameTheme } from "@/lib/services/themes"
import { classicIslands, type IslandArt } from "./island-art"
import { landmarkIslands } from "./landmark-islands"
import { neonIslands } from "./neon-islands"
import { blossom, christmasTree, leafyTree, palm, pumpkin, snowyPine, sunshade } from "./plants"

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
    islands: classicIslands({
      sand: ["#fdeaa8", "#f2b632"],
      side: "#9a5b12",
      grass: [
        ["#86c71c", "#4d7c0f"],
        ["#25bd5b", "#15803d"],
        ["#179a48", "#14532d"],
      ],
      plant: palm("#2f9e44"),
    }),
  },
  sunset: {
    sea: ["#b5626b", "#7a4470", "#2f2a56"],
    glint: "rgba(255, 226, 190, 0.16)",
    islands: classicIslands({
      sand: ["#ffe6c2", "#e79f62"],
      side: "#7d3f2c",
      grass: [
        ["#8fae3c", "#4a6b22"],
        ["#6d9a4b", "#33612f"],
        ["#7f9a3a", "#41581f"],
      ],
      plant: palm("#5b7f2b"),
    }),
  },
  stormy: {
    sea: ["#42648f", "#294467", "#121d33"],
    glint: "rgba(214, 228, 242, 0.16)",
    islands: classicIslands({
      sand: ["#e4dcc4", "#ab9d78"],
      side: "#4f4a3c",
      grass: [
        ["#5f8d4a", "#30522b"],
        ["#4b7d58", "#254a35"],
        ["#54804a", "#2b4a28"],
      ],
      plant: palm("#3f6b39"),
    }),
  },
  volcanic: {
    sea: ["#7a2a20", "#541a1b", "#22090d"],
    glint: "rgba(255, 190, 120, 0.16)",
    islands: classicIslands({
      sand: ["#8d8580", "#4b4542"],
      side: "#1f1a1a",
      grass: [
        ["#6f8f3e", "#37501f"],
        ["#5b7f45", "#2c4a26"],
        ["#667f36", "#33471b"],
      ],
      plant: palm("#527a2c"),
    }),
  },
  landmarks: {
    sea: ["#1789a8", "#107594", "#0b5876"],
    glint: "rgba(224, 252, 255, 0.16)",
    islands: landmarkIslands,
  },
  neon: {
    sea: ["#1b1140", "#130c31", "#0a0720"],
    glint: "rgba(120, 220, 255, 0.14)",
    islands: neonIslands,
  },
  festive: {
    sea: ["#1d4668", "#163552", "#0d2038"],
    glint: "rgba(220, 238, 255, 0.16)",
    islands: classicIslands({
      sand: ["#c3d5e2", "#86a3b8"],
      side: "#4d687e",
      grass: [
        ["#b3353c", "#7a1c27"],
        ["#2c8a54", "#165233"],
        ["#1f6d4d", "#0f3f2d"],
      ],
      plant: christmasTree,
    }),
  },
  winter: {
    sea: ["#4b7f9e", "#376784", "#234a63"],
    glint: "rgba(235, 248, 255, 0.2)",
    islands: classicIslands({
      sand: ["#b5cfde", "#7d9fb4"],
      side: "#41637a",
      grass: [
        ["#7fb0cb", "#4a7f9f"],
        ["#7f9fd0", "#4d6ca0"],
        ["#72b3ba", "#3f838d"],
      ],
      plant: snowyPine,
    }),
  },
  spring: {
    sea: ["#2f9fae", "#25899c", "#1d6e84"],
    glint: "rgba(240, 255, 250, 0.2)",
    islands: classicIslands({
      sand: ["#fff3dc", "#ecc9a8"],
      side: "#a2705f",
      grass: [
        ["#94cf57", "#5b9a35"],
        ["#e58fb0", "#b75a83"],
        ["#6dc48a", "#379160"],
      ],
      plant: blossom,
    }),
  },
  summer: {
    sea: ["#12a9b8", "#0b8fa8", "#0a6f92"],
    glint: "rgba(255, 255, 255, 0.22)",
    islands: classicIslands({
      sand: ["#fff1bf", "#f3cf7a"],
      side: "#b98540",
      grass: [
        ["#f0775a", "#c44a3c"],
        ["#3fbf8f", "#1f8a6b"],
        ["#3c9bd6", "#2468a6"],
      ],
      plant: sunshade,
    }),
  },
  autumn: {
    sea: ["#3d7480", "#2f5c69", "#20424e"],
    glint: "rgba(255, 236, 210, 0.15)",
    islands: classicIslands({
      sand: ["#ecd3a4", "#b98a55"],
      side: "#5f3d25",
      grass: [
        ["#a8502c", "#6f2d1a"],
        ["#7f7a35", "#4f4d1f"],
        ["#8d3a3a", "#5a2027"],
      ],
      plant: leafyTree,
    }),
  },
  spooky: {
    sea: ["#3a2a5c", "#2a1d47", "#170f2b"],
    glint: "rgba(200, 180, 255, 0.14)",
    islands: classicIslands({
      sand: ["#8c86a3", "#55506d"],
      side: "#241f35",
      grass: [
        ["#5f4a8f", "#3a2b63"],
        ["#4c6b45", "#2b4229"],
        ["#474a63", "#292b40"],
      ],
      plant: pumpkin,
    }),
  },
}
