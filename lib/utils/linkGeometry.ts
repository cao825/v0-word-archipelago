import type { Island } from "../slices/gameSlice"

export interface Point {
  x: number
  y: number
}

/** Whether the straight line between two islands runs over a third one. */
export function runsOver(from: Point, to: Point, island: Pick<Island, "position" | "size">): boolean {
  const way = { x: to.x - from.x, y: to.y - from.y }
  const side = { x: island.position.x - from.x, y: island.position.y - from.y }
  const share = (side.x * way.x + side.y * way.y) / (way.x ** 2 + way.y ** 2)
  const distance = Math.abs(side.x * way.y - side.y * way.x) / Math.hypot(way.x, way.y)
  return share > 0 && share < 1 && distance <= island.size
}

/** Whether an island lies on the way between two linked ones, so that a swipe from one to the other passes it. */
export const isOnTheWay = (from: Island, passed: Island, to: Island): boolean =>
  from.connections.includes(to.id) && runsOver(from.position, to.position, passed)
