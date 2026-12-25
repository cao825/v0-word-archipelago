import type { Island } from "@/lib/slices/gameSlice"
import type { Point } from "@/lib/utils/linkGeometry"

/** How a theme draws the islands of a board. Where they are and how big they are is the same in every theme. */
export interface IslandArt {
  /** Shares of the island's size, but for the colour. */
  letter: { drop: number; scale: number; edge: number; edgeColor: string; badge: Point }
  forBoard: (islands: readonly Island[]) => BoardIslands
}

export interface BoardIslands {
  /** Anything that lies in the water, under the links. */
  drawWater?: (ctx: CanvasRenderingContext2D) => void
  /** Makes a line along the coast the path, this many board units outside it. */
  traceMark: (ctx: CanvasRenderingContext2D, island: Island, margin: number) => void
  draw: (ctx: CanvasRenderingContext2D, island: Island, isPicked: boolean) => void
}

/** The colours of the basic islands. */
export interface IslandColors {
  sand: [string, string]
  /** The shaded side of the land. */
  side: string
  /** Each island takes one of these, lit side first. */
  grass: [string, string][]
  frond: string
}

/** The ground's share of the coast. The rest is beach. */
const GROUND_REACH = 0.86
/** How far the shaded side of the land shows under the coast, as a share of the island's size. */
const LAND_DEPTH = 0.09
const PICKED_GROUND = ["#fde047", "#f59e0b"] as const
const LETTER = { drop: 0, scale: 0.86, edge: 0.13, edgeColor: "rgba(5, 46, 22, 0.75)", badge: { x: 0.72, y: -0.62 } }

const FEWEST_CORNERS = 10
const CORNER_COUNTS = 7
/** How much of an island's size its corners can lose: from this much, to this much more. */
const LEAST_JAGGED = 0.15
const JAGGED_RANGE = 0.2

/** Shares of the island's size. */
const PALM_DISTANCE = 0.8
const PALM_HEIGHT = 0.34
const PALM_HEIGHT_RANGE = 0.125
/** The arc at the back of the island where palms grow, in half turns. */
const PALM_ARC = { start: 1.06, length: 0.88 }
/** Shares of the palm's height. */
const PALM_SINK = 0.4
const PALM_LEAN = 0.3
const TRUNK_WIDTH = 0.17
const TRUNK_COLOR = "#8a4b1c"
const FROND_BEND = 0.36
const FRONDS = [
  [-0.72, 0.2],
  [-0.5, -0.3],
  [0.5, -0.3],
  [0.72, 0.2],
  [0.1, 0.45],
] as const

const idSum = ({ id }: Island): number => [...id].reduce((sum, char) => sum + char.charCodeAt(0), 0)

/**
 * The corners of an island's coast, as shares of its size around its middle. The id decides them, so each
 * island of a board has an outline of its own: 10 to 16 corners, some nearly round and some jagged.
 */
export function coastOf(island: Island): Point[] {
  const sum = idSum(island)
  const count = FEWEST_CORNERS + (sum % CORNER_COUNTS)
  const irregularity = LEAST_JAGGED + ((sum % 10) / 10) * JAGGED_RANGE
  return Array.from({ length: count }, (_, index) => {
    const angle = (index / count) * Math.PI * 2
    const bend = Math.sin(((sum * (index + 1)) % 100) + ((sum * (index + 2)) % 100))
    const reach = 1 - irregularity + (bend * 0.5 + 0.5) * irregularity
    return { x: Math.cos(angle) * reach, y: Math.sin(angle) * reach }
  })
}

/** Makes an island's coast the path. Reach is a share of the coast, and margin adds board units all round. */
function traceCoast(ctx: CanvasRenderingContext2D, island: Island, reach: number, margin = 0, drop = 0): void {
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

function drawIsland(ctx: CanvasRenderingContext2D, island: Island, colors: IslandColors, isPicked: boolean): void {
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
  ctx.fillStyle = colors.side
  ctx.fill()
  traceCoast(ctx, island, 1)
  fill(colors.sand)
  traceCoast(ctx, island, GROUND_REACH)
  fill(isPicked ? PICKED_GROUND : colors.grass[idSum(island) % colors.grass.length])

  drawPalms(ctx, island, colors.frond)
}

/** One to three palms on the beach at the back and the sides, so that none stands in front of the letter. */
function drawPalms(ctx: CanvasRenderingContext2D, island: Island, frond: string): void {
  const sum = idSum(island)
  const count = 1 + (sum % 3)
  for (let index = 0; index < count; index++) {
    // Spread over the upper half, each island's in another place
    const angle = Math.PI * (PALM_ARC.start + PALM_ARC.length * ((((sum * 37) % 100) / 100 + index) / count))
    const height = island.size * (PALM_HEIGHT + (((sum * (index + 1)) % 10) / 10) * PALM_HEIGHT_RANGE)
    drawPalm(
      ctx,
      {
        x: island.position.x + Math.cos(angle) * island.size * PALM_DISTANCE,
        y: island.position.y + Math.sin(angle) * island.size * PALM_DISTANCE + height * PALM_SINK,
      },
      height,
      Math.cos(angle) * height * PALM_LEAN,
      frond,
    )
  }
}

function drawPalm(ctx: CanvasRenderingContext2D, foot: Point, height: number, lean: number, frond: string): void {
  const top = { x: foot.x + lean, y: foot.y - height }
  ctx.beginPath()
  ctx.moveTo(foot.x, foot.y)
  ctx.quadraticCurveTo(foot.x, foot.y - height * 0.6, top.x, top.y)
  ctx.strokeStyle = TRUNK_COLOR
  ctx.lineWidth = height * TRUNK_WIDTH
  ctx.lineCap = "round"
  ctx.stroke()

  ctx.fillStyle = frond
  for (const [dx, dy] of FRONDS) {
    const tip = { x: top.x + dx * height, y: top.y + dy * height }
    ctx.beginPath()
    ctx.moveTo(top.x, top.y)
    ctx.quadraticCurveTo(top.x + dx * height * 0.5, tip.y - height * FROND_BEND, tip.x, tip.y)
    ctx.quadraticCurveTo(top.x + dx * height * 0.5, tip.y - height * 0.02, top.x, top.y)
    ctx.fill()
  }
}

/** The islands of the basic look, in a theme's colours. */
export const greenIslands = (colors: IslandColors): IslandArt => ({
  letter: LETTER,
  forBoard: () => ({
    traceMark: (ctx, island, margin) => traceCoast(ctx, island, 1, margin),
    draw: (ctx, island, isPicked) => drawIsland(ctx, island, colors, isPicked),
  }),
})
