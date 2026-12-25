import { configureStore } from "@reduxjs/toolkit"
import { act } from "react"
import { Provider } from "react-redux"
import GameBoard from "../components/game-board"
import IslandButtons from "../components/island-buttons"
import { nextPicks } from "../lib/services/boardNavigation"
import gameReducer, { gameSlice, selectIsland, type Island } from "../lib/slices/gameSlice"
import { mount, unmountAll } from "./mount"

vi.mock("../lib/hooks/use-reduced-motion", () => ({ useReducedMotion: () => true }))

const islands: Island[] = [
  { id: "c", letter: "C", position: { x: 100, y: 100 }, size: 30, connections: ["a"] },
  { id: "t", letter: "T", position: { x: 200, y: 100 }, size: 30, connections: ["a", "s"] },
  { id: "a", letter: "A", position: { x: 100, y: 200 }, size: 30, connections: ["s", "c", "t"], multiplier: 2 },
  { id: "s", letter: "S", position: { x: 200, y: 200 }, size: 30, connections: ["a", "t"] },
]
const activeGame = { ...gameSlice.getInitialState(), islands, gameActive: true }

afterEach(() => {
  unmountAll()
  vi.restoreAllMocks()
  vi.useRealTimers()
})

it("WORDISLES-T7 the next picks are the unused islands linked to the last pick", () => {
  expect(nextPicks(islands, ["c", "a"])).toEqual(["s", "t"])
})

it("WORDISLES-T7 no island is marked before the first pick", async () => {
  expect(nextPicks(islands, [])).toEqual([])
  await mount(<IslandButtons islands={islands} selectedIslands={[]} onPick={vi.fn()} onSubmit={vi.fn()} />)
  expect(document.querySelectorAll('button[aria-label*="can come next"]')).toHaveLength(0)
})

it("WORDISLES-T7 a linked island's button says it can come next", async () => {
  await mount(<IslandButtons islands={islands} selectedIslands={["c"]} onPick={vi.fn()} onSubmit={vi.fn()} />)
  const marks = document.querySelectorAll('button[aria-label*="can come next"]')
  expect([...marks].map((button) => button.getAttribute("aria-label"))).toEqual([
    "A, 2 times points, linked to S, C, T, can come next",
  ])
})

it("WORDISLES-T7 a pick that is not linked is still refused", () => {
  const selected = gameReducer(activeGame, selectIsland("c"))
  const refused = gameReducer(selected, selectIsland("t"))

  expect(refused.selectedIslands).toEqual(["c"])
  expect(refused.message).toBe("Islands must be connected!")
  expect(refused.invalidIslandSelection).toBe("t")
})

it("WORDISLES-T7 the canvas marks the available islands and links only during play", async () => {
  vi.useFakeTimers({ toFake: ["setInterval", "clearInterval"] })
  const canvas = document.createElement("canvas")
  const context = canvas.getContext("2d")!
  vi.spyOn(HTMLCanvasElement.prototype, "getContext").mockReturnValue(context)

  const rings: number[][] = []
  const brightLinks: number[][] = []
  vi.mocked(context.clearRect).mockImplementation(() => {
    rings.length = 0
    brightLinks.length = 0
  })
  // The ring follows the coast, so the island is the one in the middle of the line
  let line: number[][] = []
  vi.mocked(context.beginPath).mockImplementation(() => void (line = []))
  for (const step of ["moveTo", "lineTo"] as const) {
    vi.mocked(context[step]).mockImplementation((x, y) => void line.push([x, y]))
  }
  vi.mocked(context.quadraticCurveTo).mockImplementation((x, y) => void line.push([x, y]))
  const middle = (axis: 0 | 1) => line.reduce((sum, point) => sum + point[axis], 0) / line.length
  vi.mocked(context.stroke).mockImplementation(() => {
    if (context.strokeStyle === "rgba(255, 255, 255, 0.95)") {
      rings.push(...islands.map(({ position: { x, y } }) => [x, y]).filter(([x, y]) => Math.hypot(x - middle(0), y - middle(1)) < 10))
    }
    if (context.strokeStyle === "rgba(255, 255, 255, 0.85)") {
      expect(vi.mocked(context.setLineDash).mock.lastCall?.[0]).toEqual([3, 3])
      brightLinks.push([...vi.mocked(context.moveTo).mock.lastCall!, ...vi.mocked(context.lineTo).mock.lastCall!])
    }
  })

  const game = { ...activeGame, timeLeft: 1 }
  const store = configureStore({ reducer: { game: gameReducer }, preloadedState: { game } })
  await mount(
    <Provider store={store}>
      <GameBoard />
    </Provider>,
  )
  expect(rings).toEqual([])
  expect(brightLinks).toEqual([])

  const pick = (label: string) =>
    act(async () => document.querySelector<HTMLButtonElement>(`button[aria-label="${label}"]`)!.click())
  await pick("C, linked to A")
  expect(rings).toEqual([[100, 200]])
  expect(brightLinks).toEqual([[100, 100, 100, 200]])

  await pick("A, 2 times points, linked to S, C, T, can come next")
  expect(store.getState().game.selectedIslands).toEqual(["c", "a"])
  expect(rings).toEqual([[200, 100], [200, 200]])
  expect(brightLinks).toEqual([[200, 100, 100, 200], [100, 200, 200, 200]])

  await act(async () => {
    await vi.advanceTimersByTimeAsync(1000)
  })
  expect(store.getState().game.gameActive).toBe(false)
  expect(store.getState().game.selectedIslands).toEqual(["c", "a"])
  expect(rings).toEqual([])
  expect(brightLinks).toEqual([])
})
