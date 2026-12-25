import type { Island } from "@/lib/slices/gameSlice"
import type { Point } from "@/lib/utils/linkGeometry"
import type { BoardPalette } from "./board-palettes"

/** The ground's share of the coast. The rest is beach. */
const GROUND_REACH = 0.86
/** How far the shaded side of the land shows under the coast, as a share of the island's size. */
const LAND_DEPTH = 0.09
const PICKED_GROUND = ["#fde047", "#f59e0b"] as const
const PALM_DISTANCE = 0.8

const idSum = ({ id }: Island): number => [...id].reduce((sum, char) => sum + char.charCodeAt(0), 0)

/**
 * The corners of an island's coast, as shares of its size around its middle. The id decides them, so each
 * island of a board has an outline of its own: 10 to 16 corners, some nearly round and some jagged.
 */
export function coastOf(island: Island): Point[] {
  const sum = idSum(island)
  const count = 10 + (sum % 7)
  const irregularity = 0.15 + (sum % 10) / 50
  return Array.from({ length: count }, (_, index) => {
    const angle = (index / count) * Math.PI * 2
    const bend = Math.sin(((sum * (index + 1)) % 100) + ((sum * (index + 2)) % 100))
    const reach = 1 - irregularity + (bend * 0.5 + 0.5) * irregularity
    return { x: Math.cos(angle) * reach, y: Math.sin(angle) * reach }
  })
}

/** Makes an island's coast the path. Reach is a share of the coast, and margin adds board units all round. */
export function traceCoast(ctx: CanvasRenderingContext2D, island: Island, reach: number, margin = 0, drop = 0): void {
  const { position, size } = island
  ctx.beginPath()
  coastOf(island).forEach((corner, index) => {
    const share = size * reach + margin / Math.hypot(corner.x, corner.y)
    const x = position.x + corner.x * share
    const y = position.y + corner.y * share + drop
    if (index === 0) ctx.moveTo(x, y)
    else ctx.lineTo(x, y)
  })
  ctx.closePath()
}

export function drawIsland(ctx: CanvasRenderingContext2D, island: Island, palette: BoardPalette, isPicked: boolean): void {
  const {
    position: { x, y },
    size,
  } = island
  const fill = ([light, dark]: readonly [string, string]) => {
    const gradient = ctx.createLinearGradient(x - size * 0.5, y - size * 0.8, x + size * 0.4, y + size * 0.8)
    gradient.addColorStop(0, light)
    gradient.addColorStop(1, dark)
    ctx.fillStyle = gradient
    ctx.fill()
  }
  // Rounds the corners a little
  ctx.lineJoin = "round"

  traceCoast(ctx, island, 1, 0, size * LAND_DEPTH)
  ctx.fillStyle = palette.side
  ctx.fill()
  traceCoast(ctx, island, 1)
  fill(palette.sand)
  traceCoast(ctx, island, GROUND_REACH)
  fill(isPicked ? PICKED_GROUND : palette.grass[idSum(island) % palette.grass.length])

  drawPalms(ctx, island, palette.frond)
}

/** One to three palms on the beach at the back and the sides, so that none stands in front of the letter. */
function drawPalms(ctx: CanvasRenderingContext2D, island: Island, frond: string): void {
  const sum = idSum(island)
  const count = 1 + (sum % 3)
  for (let index = 0; index < count; index++) {
    // Spread over the upper half, each island's in another place
    const angle = Math.PI * (1.06 + 0.88 * (((sum * 37) % 100) / 100 / count + index / count))
    const height = island.size * (0.34 + ((sum * (index + 1)) % 10) / 80)
    drawPalm(
      ctx,
      {
        x: island.position.x + Math.cos(angle) * island.size * PALM_DISTANCE,
        y: island.position.y + Math.sin(angle) * island.size * PALM_DISTANCE + height * 0.4,
      },
      height,
      Math.cos(angle) * height * 0.3,
      frond,
    )
  }
}

function drawPalm(ctx: CanvasRenderingContext2D, foot: Point, height: number, lean: number, frond: string): void {
  const top = { x: foot.x + lean, y: foot.y - height }
  ctx.beginPath()
  ctx.moveTo(foot.x, foot.y)
  ctx.quadraticCurveTo(foot.x, foot.y - height * 0.6, top.x, top.y)
  ctx.strokeStyle = "#8a4b1c"
  ctx.lineWidth = height * 0.17
  ctx.lineCap = "round"
  ctx.stroke()

  ctx.fillStyle = frond
  for (const [dx, dy] of [
    [-0.72, 0.2],
    [-0.5, -0.3],
    [0.5, -0.3],
    [0.72, 0.2],
    [0.1, 0.45],
  ]) {
    const tip = { x: top.x + dx * height, y: top.y + dy * height }
    ctx.beginPath()
    ctx.moveTo(top.x, top.y)
    ctx.quadraticCurveTo(top.x + dx * height * 0.5, tip.y - height * 0.36, tip.x, tip.y)
    ctx.quadraticCurveTo(top.x + dx * height * 0.5, tip.y - height * 0.02, top.x, top.y)
    ctx.fill()
  }
}
