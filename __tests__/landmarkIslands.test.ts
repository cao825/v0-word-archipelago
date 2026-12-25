import { ISLAND_KINDS, kindsOf } from "../components/landmark-islands"
import { ISLAND_COUNT_VARIANCE, MIN_ISLANDS } from "../lib/constants"
import type { Island } from "../lib/slices/gameSlice"
import { generateIslands } from "../lib/utils/islandGenerator"

const boardOf = (seed: number): Island[] => {
  let state = seed
  return generateIslands(() => (state = (state * 9301 + 49297) % 233280) / 233280)
}

it("no two islands of a board are of the same kind", () => {
  expect(ISLAND_KINDS.length).toBeGreaterThanOrEqual(MIN_ISLANDS + ISLAND_COUNT_VARIANCE - 1)
  // Every odd step visits all kinds only when their number is a power of two
  expect(Number.isInteger(Math.log2(ISLAND_KINDS.length))).toBe(true)
  for (let seed = 1; seed <= 200; seed++) {
    const islands = boardOf(seed)
    expect(new Set(kindsOf(islands).values()).size).toBe(islands.length)
  }
})

it("every kind has its own coast, ground and landmark", () => {
  for (const part of ["name", "ground", "landmark"] as const) {
    expect(new Set(ISLAND_KINDS.map((kind) => kind[part])).size).toBe(ISLAND_KINDS.length)
  }
  expect(new Set(ISLAND_KINDS.map(({ coast }) => coast.join())).size).toBe(ISLAND_KINDS.length)
  // Half of the islands are turned round, which needs a spot right opposite each other one
  expect(ISLAND_KINDS.filter(({ coast }) => coast.length % 2 !== 0)).toEqual([])
})

it("an island keeps its kind when its letter appears", () => {
  const islands = boardOf(7)
  const hidden = islands.map((island) => ({ ...island, letter: "" }))
  expect(kindsOf(hidden)).toEqual(kindsOf(islands))
})
