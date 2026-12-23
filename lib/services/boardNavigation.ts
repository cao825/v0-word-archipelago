import type { Island } from "../slices/gameSlice"

export function nextPicks(islands: readonly Island[], selectedIslands: readonly string[]): string[] {
  const lastPickedId = selectedIslands.at(-1)
  if (lastPickedId === undefined) return []

  const lastPicked = islands.find((island) => island.id === lastPickedId)
  return lastPicked?.connections.filter((id) => !selectedIslands.includes(id)) ?? []
}

const DIRECTIONS = {
  ArrowUp: { x: 0, y: -1 },
  ArrowDown: { x: 0, y: 1 },
  ArrowLeft: { x: -1, y: 0 },
  ArrowRight: { x: 1, y: 0 },
}

export type ArrowKey = keyof typeof DIRECTIONS

export const isArrowKey = (key: string): key is ArrowKey => Object.hasOwn(DIRECTIONS, key)

// Bigger than any distance on the board
const OUT_OF_LINE = 10_000

/**
 * The island an arrow key moves to: the closest one that is more in the arrow's
 * direction than to either side, or failing that the closest one on that side
 * at all. Null at the edge.
 *
 * Simpler rules, such as the closest one on that side, leave islands that no
 * arrow can reach on up to 1 board in 7.
 */
export function nextIsland(islands: Island[], fromId: string, key: ArrowKey): Island | null {
  const from = islands.find((island) => island.id === fromId)
  if (!from) return null

  const direction = DIRECTIONS[key]
  let best: Island | null = null
  let bestCost = Infinity
  for (const island of islands) {
    const dx = island.position.x - from.position.x
    const dy = island.position.y - from.position.y
    const ahead = dx * direction.x + dy * direction.y
    if (ahead <= 0) continue

    const aside = Math.abs(dx * direction.y + dy * direction.x)
    const cost = Math.hypot(ahead, aside) + (aside > ahead ? OUT_OF_LINE : 0)
    if (cost < bestCost) {
      best = island
      bestCost = cost
    }
  }
  return best
}
