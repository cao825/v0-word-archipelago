import type { Island } from "@/lib/slices/gameSlice"
import { CLASSIC_LETTER, drawPlants, idSum, PICKED_GROUND, traceCoast, type IslandArt } from "./island-art"
import type { Plant } from "./plants"

/** Dark islands with bright shores, in the colours of neon signs. Gold, white and red are for the marks. */
const NEON = ["#22e6ff", "#ff4fd8", "#7dff6a", "#a98bff", "#4f9dff"] as const
const GROUND = "#1c1640"
/** Shares of the coast. The shore is land in a bright colour, not a line: only marks are lines around an island. */
const SHORE_END = 0.89
const SHADE_END = 0.78
/** How strongly the shore colours the ground beside it. */
const SHADE_STRENGTH = 0.3

/** Shares of the palm's height. Each leaf bends over a point and ends at a tip, to the side and up from the top. */
const LEAVES = [
  { bend: { side: 0.35, up: 0.45 }, tip: { side: 0.7, up: -0.05 } },
  { bend: { side: 0.3, up: 0.05 }, tip: { side: 0.38, up: -0.35 } },
] as const
const PALM_LINE_WIDTH = 0.12

/** A palm of thin lines. */
const linePalm =
  (color: string): Plant =>
  (ctx, foot, height, lean) => {
    const top = { x: foot.x + lean, y: foot.y - height }
    ctx.beginPath()
    ctx.moveTo(foot.x, foot.y)
    ctx.lineTo(top.x, top.y)
    for (const direction of [-1, 1]) {
      for (const { bend, tip } of LEAVES) {
        ctx.moveTo(top.x, top.y)
        ctx.quadraticCurveTo(
          top.x + direction * height * bend.side,
          top.y - height * bend.up,
          top.x + direction * height * tip.side,
          top.y - height * tip.up,
        )
      }
    }
    ctx.strokeStyle = color
    ctx.lineWidth = height * PALM_LINE_WIDTH
    ctx.lineCap = "round"
    ctx.stroke()
  }

function drawNeonIsland(ctx: CanvasRenderingContext2D, island: Island, isPicked: boolean): void {
  const color = NEON[idSum(island) % NEON.length]
  const land = (reach: number, fill: string) => {
    traceCoast(ctx, island, reach)
    ctx.fillStyle = fill
    ctx.fill()
  }
  // The line join is for the marks
  ctx.lineJoin = "round"
  land(1, color)
  land(SHORE_END, isPicked ? PICKED_GROUND[0] : GROUND)
  if (!isPicked) {
    ctx.globalAlpha = SHADE_STRENGTH
    land(SHORE_END, color)
    ctx.globalAlpha = 1
    land(SHADE_END, GROUND)
  }
  drawPlants(ctx, island, linePalm(color))
}

export const neonIslands: IslandArt = {
  letter: { ...CLASSIC_LETTER, edgeColor: "#0a0720" },
  forBoard: () => ({
    traceMark: (ctx, island, margin) => traceCoast(ctx, island, 1, margin),
    draw: drawNeonIsland,
  }),
}
