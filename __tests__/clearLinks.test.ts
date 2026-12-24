import gameReducer, { openPastDay, openRandomPuzzle, type Island } from "../lib/slices/gameSlice"
import { CLEAR_LINKS_FROM } from "../lib/constants"
import { runsOver } from "../lib/utils/linkGeometry"
import { createRandomPuzzleId } from "../lib/utils/puzzleDate"

const linksOverIslands = (islands: Island[]) =>
  islands.flatMap((from) =>
    from.connections.filter((id) => {
      const to = islands.find((island) => island.id === id)!
      return islands.some((other) => other !== from && other !== to && runsOver(from.position, to.position, other))
    }),
  ).length
const openDay = (day: string) => gameReducer(undefined, openPastDay(day)).islands

beforeEach(() => vi.useFakeTimers({ toFake: ["Date"], now: Date.parse(CLEAR_LINKS_FROM) + 36 * 3_600_000 }))
afterEach(() => vi.useRealTimers())

it("a puzzle from before the new links keeps the board that it was played with", () => {
  const links = openDay("2026-12-24").map(({ letter, connections }) => `${letter}:${connections.map((id) => id.slice(7)).join(" ")}`)

  expect(links).toEqual([
    "R:12 10 8 15 6", "K:10 4 8 6 11 12 13 14 15", "S:7 11 9 14 15", "E:15 5 12", "N:1 11 14 13 8", "I:3 15 12",
    "O:10 1 0 12", "M:2 9 14 11 15", "M:0 1 4 15 11 10 12 14", "S:2 7 14 11 13", "N:0 1 6 12 8 15",
    "I:2 4 7 8 9 14 13 1 15", "G:0 5 6 10 15 8 1 3", "P:4 11 14 9 1", "O:4 7 9 11 13 2 8 1 15",
    "S:0 3 5 8 11 12 14 2 10 1 7",
  ])
})

it("the new links start with a new day, and at once on random boards", () => {
  expect(linksOverIslands(openDay("2026-12-26"))).toBeGreaterThan(0)
  expect(linksOverIslands(openDay(CLEAR_LINKS_FROM))).toBe(0)

  const { islands } = gameReducer(undefined, openRandomPuzzle(createRandomPuzzleId()))
  expect(linksOverIslands(islands)).toBe(0)
})
