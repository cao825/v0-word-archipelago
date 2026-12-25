import { BoardPainter } from "../components/board-painter"
import { BOARD_PALETTES } from "../components/board-palettes"
import { ISLAND_KINDS, kindsOf } from "../components/island-art"
import { ISLAND_COUNT_VARIANCE, MIN_ISLANDS } from "../lib/constants"
import { nextPicks } from "../lib/services/boardNavigation"
import type { Island } from "../lib/slices/gameSlice"
import { generateIslands } from "../lib/utils/islandGenerator"

const boardOf = (seed: number): Island[] => {
  let state = seed
  return generateIslands(() => (state = (state * 9301 + 49297) % 233280) / 233280)
}

/** Draws a board and tells what was drawn on the layer that holds the islands. */
function paint(islands: Island[], selectedIslands: string[]) {
  const getContext = vi.mocked(HTMLCanvasElement.prototype.getContext)
  const painter = BoardPainter.create(document.createElement("canvas"))!
  // The second canvas is the layer
  const land = getContext.mock.results.at(-1)!.value
  const lines: string[] = []
  land.stroke.mockImplementation(() => lines.push(land.strokeStyle))
  painter.resize(600, 1)
  painter.show({
    islands,
    selectedIslands,
    nextIslands: new Set(nextPicks(islands, selectedIslands)),
    refusedIsland: null,
    palette: BOARD_PALETTES.tropical,
  })
  return { land, lines }
}

it("no two islands of a board are of the same kind", () => {
  expect(ISLAND_KINDS.length).toBeGreaterThanOrEqual(MIN_ISLANDS + ISLAND_COUNT_VARIANCE - 1)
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

it("no island has a halo, and only islands that matter now have a line around them", () => {
  const islands = boardOf(7)
  const linesIn = (lines: string[], color: string) => lines.filter((line) => line === color).length

  const atRest = paint(islands, [])
  expect(atRest.land.createRadialGradient).not.toHaveBeenCalled()
  expect(atRest.land.shadowBlur ?? 0).toBe(0)
  expect(linesIn(atRest.lines, "#fcd34d")).toBe(0)
  expect(linesIn(atRest.lines, "rgba(255, 255, 255, 0.95)")).toBe(0)

  const picked = paint(islands, [islands[0].id])
  expect(picked.land.createRadialGradient).not.toHaveBeenCalled()
  expect(linesIn(picked.lines, "#fcd34d")).toBe(1)
  expect(linesIn(picked.lines, "rgba(255, 255, 255, 0.95)")).toBe(islands[0].connections.length)
})
