import type { Island } from "@/lib/slices/gameSlice"
import type { Point } from "@/lib/utils/linkGeometry"
import type { Plant } from "./plants"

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

/** The colours of the islands, and what grows on them. */
export interface IslandColors {
  sand: [string, string]
  /** The shaded side of the land. */
  side: string
  /** Each island takes one of these, lit side first. */
  grass: [string, string][]
  plant: Plant
}

/** The ground's share of the coast. The rest is beach. */
const GROUND_REACH = 0.86
/** How far the shaded side of the land shows under the coast, as a share of the island's size. */
const LAND_DEPTH = 0.09
export const PICKED_GROUND = ["#fde047", "#f59e0b"] as const
export const CLASSIC_LETTER = { drop: 0, scale: 0.86, edge: 0.13, edgeColor: "rgba(5, 46, 22, 0.75)", badge: { x: 0.72, y: -0.62 } }

const FEWEST_CORNERS = 10
const CORNER_COUNTS = 7
/** How much of an island's size its corners can lose: from this much, to this much more. */
const LEAST_JAGGED = 0.15
const JAGGED_RANGE = 0.2

/** Shares of the island's size. */
const PLANT_DISTANCE = 0.8
const PLANT_HEIGHT = 0.34
const PLANT_HEIGHT_RANGE = 0.125
/** The arc at the back of the island where plants grow, in half turns. */
const PLANT_ARC = { start: 1.06, length: 0.88 }
/** Shares of the plant's height. */
const PLANT_SINK = 0.4
const PLANT_LEAN = 0.3

export const idSum = ({ id }: Island): number => [...id].reduce((sum, char) => sum + char.charCodeAt(0), 0)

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

  drawPlants(ctx, island, colors.plant)
}

/** One to three plants on the beach at the back and the sides, so that none stands in front of the letter. */
export function drawPlants(ctx: CanvasRenderingContext2D, island: Island, plant: Plant): void {
  const sum = idSum(island)
  const count = 1 + (sum % 3)
  for (let index = 0; index < count; index++) {
    // Spread over the upper half, each island's in another place
    const angle = Math.PI * (PLANT_ARC.start + PLANT_ARC.length * ((((sum * 37) % 100) / 100 + index) / count))
    const height = island.size * (PLANT_HEIGHT + (((sum * (index + 1)) % 10) / 10) * PLANT_HEIGHT_RANGE)
    plant(
      ctx,
      {
        x: island.position.x + Math.cos(angle) * island.size * PLANT_DISTANCE,
        y: island.position.y + Math.sin(angle) * island.size * PLANT_DISTANCE + height * PLANT_SINK,
      },
      height,
      Math.cos(angle) * height * PLANT_LEAN,
    )
  }
}

/** The islands of the basic look, in a theme's colours and with its plants. */
export const classicIslands = (colors: IslandColors): IslandArt => ({
  letter: CLASSIC_LETTER,
  forBoard: () => ({
    traceMark: (ctx, island, margin) => traceCoast(ctx, island, 1, margin),
    draw: (ctx, island, isPicked) => drawIsland(ctx, island, colors, isPicked),
  }),
})
