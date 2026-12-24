import type { Island } from "../slices/gameSlice"
import { isOnTheWay, type Point } from "../utils/linkGeometry"

/** How much of an island a swipe must cross. Less than a tap, so that passing its shore does not pick it. */
const SWIPE_REACH = 0.65
/** The distance between the points that are checked on a swipe, in board units: well inside the smallest island. */
const SWIPE_STEP = 10

/** The island within reach of a point, or undefined over open sea. Reach is a share of the island's size. */
export const islandAt = (islands: readonly Island[], point: Point, reach = 1): Island | undefined =>
  islands.find(({ position, size }) => Math.hypot(point.x - position.x, point.y - position.y) <= size * reach)

/**
 * The islands that a swipe crosses between two points, in order. A fast finger reports
 * points that are further apart than an island is wide, so check the way between them too.
 */
export function islandsAlong(islands: readonly Island[], from: Point, to: Point): Island[] {
  const steps = Math.max(1, Math.ceil(Math.hypot(to.x - from.x, to.y - from.y) / SWIPE_STEP))
  const crossed: Island[] = []
  for (let step = 1; step <= steps; step++) {
    const share = step / steps
    const point = { x: from.x + (to.x - from.x) * share, y: from.y + (to.y - from.y) * share }
    const island = islandAt(islands, point, SWIPE_REACH)
    if (island && island !== crossed.at(-1)) crossed.push(island)
  }
  return crossed
}

/** Whether an island can be added to the path, or is the one before the last, which takes the last one off. */
export function canStepTo(islands: readonly Island[], path: readonly string[], id: string): boolean {
  if (path.length === 0 || id === path.at(-2)) return true
  if (path.includes(id)) return false
  return islands.find((island) => island.id === path.at(-1))?.connections.includes(id) ?? false
}

/** An island that changed the path during a swipe. */
export interface Crossing {
  island: string
  /** The path as it was before the finger reached the island. */
  from: readonly string[]
  /** The finger stopped on the island, so it means its letter. */
  isMeant: boolean
}

/**
 * The path once a swipe reaches an island. Older boards have links that run over other
 * islands, and a finger on such a link adds or takes off their letters. When it gets to
 * the far end, all that it did on the way is undone. An island that the finger stopped
 * on stays, unless the path can't go on from it. Returns the same path when nothing changes.
 */
export function swipeTo(
  islands: readonly Island[],
  path: readonly string[],
  crossings: readonly Crossing[],
  id: string,
): readonly string[] {
  if (id === path.at(-1)) return path
  const byId = new Map(islands.map((island) => [island.id, island]))
  const to = byId.get(id)!
  const isStuck = !canStepTo(islands, path, id)
  const start = crossings.find(({ from }, index) => {
    const near = byId.get(from.at(-1) ?? "")
    if (!near || !canStepTo(islands, from, id)) return false
    return crossings
      .slice(index)
      .every(({ island, isMeant }) => (isStuck || !isMeant) && isOnTheWay(near, byId.get(island)!, to))
  })

  const from = start?.from ?? path
  if (!canStepTo(islands, from, id)) return path
  return id === from.at(-2) ? from.slice(0, -1) : [...from, id]
}
