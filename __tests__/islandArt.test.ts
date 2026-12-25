import { BoardPainter } from "../components/board-painter"
import { BOARD_THEMES, type BoardTheme } from "../components/board-themes"
import { coastOf } from "../components/island-art"
import { nextPicks } from "../lib/services/boardNavigation"
import type { Island } from "../lib/slices/gameSlice"
import { generateIslands } from "../lib/utils/islandGenerator"

const boardOf = (seed: number): Island[] => {
  let state = seed
  return generateIslands(() => (state = (state * 9301 + 49297) % 233280) / 233280)
}

/** Draws a board and tells what was drawn on the layer that holds the islands. */
function paint(islands: Island[], selectedIslands: string[], refusedIsland: string | null, theme: BoardTheme) {
  const getContext = vi.mocked(HTMLCanvasElement.prototype.getContext)
  const painter = BoardPainter.create(document.createElement("canvas"))!
  // The second canvas is the layer
  const land = getContext.mock.results.at(-1)!.value
  const lines: string[] = []
  // Lines that go all the way round something
  const outlines: string[] = []
  let isClosed = false
  land.beginPath.mockImplementation(() => (isClosed = false))
  land.closePath.mockImplementation(() => (isClosed = true))
  land.stroke.mockImplementation(() => {
    lines.push(land.strokeStyle)
    if (isClosed) outlines.push(land.strokeStyle)
  })
  painter.resize(600, 1)
  painter.show({
    islands,
    selectedIslands,
    nextIslands: new Set(nextPicks(islands, selectedIslands)),
    refusedIsland,
    theme,
  })
  return { land, lines, outlines }
}

it("every island of a board has a coast of its own", () => {
  for (let seed = 1; seed <= 200; seed++) {
    const islands = boardOf(seed)
    expect(new Set(islands.map((island) => JSON.stringify(coastOf(island)))).size).toBe(islands.length)
  }
})

it("an island keeps its coast when its letter appears or it moves", () => {
  for (const island of boardOf(7)) {
    expect(coastOf({ ...island, letter: "", position: { x: 0, y: 0 } })).toEqual(coastOf(island))
  }
})

it.each(Object.entries(BOARD_THEMES))("no island has a halo, and only a picked, a possible next or a refused island has a line around it: %s", (_, theme) => {
  const islands = boardOf(7)
  const linesIn = (lines: string[], color: string) => lines.filter((line) => line === color).length

  const atRest = paint(islands, [], null, theme)
  expect(atRest.land.createRadialGradient).not.toHaveBeenCalled()
  expect(atRest.land.shadowBlur ?? 0).toBe(0)
  expect(atRest.outlines).toEqual([])
  expect(linesIn(atRest.lines, "#fcd34d")).toBe(0)
  expect(linesIn(atRest.lines, "rgba(255, 255, 255, 0.95)")).toBe(0)
  expect(linesIn(atRest.lines, "#ef4444")).toBe(0)

  const picked = paint(islands, [islands[0].id], null, theme)
  expect(picked.land.createRadialGradient).not.toHaveBeenCalled()
  expect(linesIn(picked.lines, "#fcd34d")).toBe(1)
  expect(linesIn(picked.lines, "rgba(255, 255, 255, 0.95)")).toBe(islands[0].connections.length)
  expect(linesIn(picked.lines, "#ef4444")).toBe(0)

  const unlinked = islands.find(({ id }) => id !== islands[0].id && !islands[0].connections.includes(id))!
  const refused = paint(islands, [islands[0].id], unlinked.id, theme)
  expect(refused.land.createRadialGradient).not.toHaveBeenCalled()
  expect(linesIn(refused.lines, "#ef4444")).toBe(1)
  expect(linesIn(refused.lines, "#fcd34d")).toBe(1)
  expect(linesIn(refused.lines, "rgba(255, 255, 255, 0.95)")).toBe(islands[0].connections.length)
})
