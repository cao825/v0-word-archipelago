import { configureStore } from "@reduxjs/toolkit"
import { act } from "react"
import { Provider } from "react-redux"
import GameBoard from "../components/game-board"
import gameReducer, { gameSlice, type Island } from "../lib/slices/gameSlice"
import { mount, unmountAll } from "./mount"

vi.mock("../lib/hooks/use-reduced-motion", () => ({ useReducedMotion: () => true }))

// S is not linked to C
const islands: Island[] = [
  { id: "c", letter: "C", position: { x: 100, y: 100 }, size: 36, connections: ["a"] },
  { id: "a", letter: "A", position: { x: 100, y: 300 }, size: 36, connections: ["c"] },
  { id: "s", letter: "S", position: { x: 400, y: 100 }, size: 36, connections: [] },
]

afterEach(() => {
  unmountAll()
  vi.restoreAllMocks()
})

it("the highlight timer of a refused tap is cleared when the board goes away", async () => {
  window.localStorage.clear()
  const game = { ...gameSlice.getInitialState(), islands, gameActive: true }
  const store = configureStore({ reducer: { game: gameReducer }, preloadedState: { game } })
  await mount(
    <Provider store={store}>
      <GameBoard />
    </Provider>,
  )
  const canvas = document.querySelector("canvas")!
  canvas.getBoundingClientRect = () => new DOMRect(0, 0, 600, 600)
  let clock = 1000
  const send = (type: string, { x, y }: { x: number; y: number }) =>
    act(async () => {
      const event = new MouseEvent(type, { bubbles: true, clientX: x, clientY: y, button: 0 })
      Object.defineProperty(event, "timeStamp", { value: (clock += 10) })
      canvas.dispatchEvent(Object.assign(event, { pointerId: 1, isPrimary: true, pointerType: "touch" }))
    })
  const tap = async (point: { x: number; y: number }) => {
    await send("pointerdown", point)
    await send("pointerup", point)
  }

  const started: { id: unknown; delay: number | undefined }[] = []
  const realSetTimeout = globalThis.setTimeout
  vi.spyOn(globalThis, "setTimeout").mockImplementation(((fn: () => void, delay?: number, ...rest: unknown[]) => {
    const id = realSetTimeout(fn, delay, ...rest)
    started.push({ id, delay })
    return id
  }) as typeof setTimeout)
  const cleared = vi.spyOn(globalThis, "clearTimeout")

  await tap(islands[0].position)
  await tap(islands[2].position)
  const highlight = started.find(({ delay }) => delay === 1000)
  expect(highlight).toBeDefined()

  unmountAll()
  expect(cleared).toHaveBeenCalledWith(highlight!.id)
})
