import type { Island } from "@/lib/slices/gameSlice"
import { CLASSIC_LETTER, drawPlants, idSum, PICKED_GROUND, traceCoast, type IslandArt } from "./island-art"
import type { Plant } from "./plants"

/** Dark islands with a bright coast, like the tubes of a neon sign. Gold, white and red are for the marks. */
const TUBES = ["#22e6ff", "#ff4fd8", "#7dff6a", "#a98bff", "#4f9dff"] as const
const GROUND = "#1c1640"
/** Shares of the island's size. The light beside a tube is as thin as the tube, so that it does not run into the water. */
const TUBE_WIDTH = 0.09
const LIGHT_WIDTH = 0.22
const LIGHT_STRENGTH = 0.28

/** A palm of thin lines. */
const tubePalm =
  (color: string): Plant =>
  (ctx, foot, height, lean) => {
    const top = { x: foot.x + lean, y: foot.y - height }
    ctx.beginPath()
    ctx.moveTo(foot.x, foot.y)
    ctx.lineTo(top.x, top.y)
    for (const side of [-1, 1]) {
      ctx.moveTo(top.x, top.y)
      ctx.quadraticCurveTo(top.x + side * height * 0.35, top.y - height * 0.45, top.x + side * height * 0.7, top.y + height * 0.05)
      ctx.moveTo(top.x, top.y)
      ctx.quadraticCurveTo(top.x + side * height * 0.3, top.y - height * 0.05, top.x + side * height * 0.38, top.y + height * 0.35)
    }
    ctx.strokeStyle = color
    ctx.lineWidth = height * 0.12
    ctx.lineCap = "round"
    ctx.stroke()
  }

function drawNeonIsland(ctx: CanvasRenderingContext2D, island: Island, isPicked: boolean): void {
  const tube = TUBES[idSum(island) % TUBES.length]
  ctx.lineJoin = "round"
  traceCoast(ctx, island, 1)
  ctx.fillStyle = isPicked ? PICKED_GROUND[0] : GROUND
  ctx.fill()
  ctx.strokeStyle = tube
  ctx.globalAlpha = LIGHT_STRENGTH
  ctx.lineWidth = island.size * LIGHT_WIDTH
  ctx.stroke()
  ctx.globalAlpha = 1
  ctx.lineWidth = island.size * TUBE_WIDTH
  ctx.stroke()
  drawPlants(ctx, island, tubePalm(tube))
}

export const neonIslands: IslandArt = {
  letter: { ...CLASSIC_LETTER, edgeColor: "#0a0720" },
  forBoard: () => ({
    traceMark: (ctx, island, margin) => traceCoast(ctx, island, 1, margin),
    draw: drawNeonIsland,
  }),
}
