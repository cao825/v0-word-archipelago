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

/**
 * The path that a swipe meant. Links keep clear of other islands, but a finger that strays
 * from one can pick up the letter beside it. If the letters make no word, leave out as few
 * of such islands as it takes to make one. Without one, the path stays as it was swiped.
 */
export function meantPath(islands: readonly Island[], path: string[], isWord: (word: string) => boolean): string[] {
  const byId = new Map(islands.map((island) => [island.id, island]))
  const spells = (ids: string[]) => isWord(ids.map((id) => byId.get(id)?.letter ?? "").join(""))

  let paths = [path]
  while (paths.length > 0) {
    const word = paths.find(spells)
    if (word) return word
    paths = paths.flatMap((ids) =>
      ids.flatMap((id, index) => {
        const [from, passed, to] = [byId.get(ids[index - 1]), byId.get(id), byId.get(ids[index + 1])]
        return from && passed && to && isOnTheWay(from, passed, to) ? [ids.filter((other) => other !== id)] : []
      }),
    )
  }
  return path
}
