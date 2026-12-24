import { configureStore } from "@reduxjs/toolkit"
import { act, type ReactNode } from "react"
import { Provider } from "react-redux"
import GameBoard from "../components/game-board"
import gameReducer, { gameSlice, submitWord, type Island } from "../lib/slices/gameSlice"
import { mount, unmountAll } from "./mount"

const board = vi.hoisted(() => ({ animate: undefined as unknown }))

// Record what the board's wrapper is told to animate to, without running the animation
vi.mock("framer-motion", async (importOriginal) => {
  const original = await importOriginal<typeof import("framer-motion")>()
  const Wrapper = ({ animate, children }: { animate?: unknown; children?: ReactNode }) => {
    if (animate && typeof animate === "object" && "x" in animate && "scale" in animate) board.animate = animate
    return <div>{children}</div>
  }
  return { ...original, motion: new Proxy(original.motion, { get: (target, key) => (key === "div" ? Wrapper : Reflect.get(target, key)) }) }
})

const islands: Island[] = [
  { id: "c", letter: "C", position: { x: 100, y: 100 }, size: 30, connections: ["a"] },
  { id: "a", letter: "A", position: { x: 100, y: 200 }, size: 30, connections: ["c"] },
]

afterEach(() => {
  unmountAll()
  vi.unstubAllGlobals()
})

it("a refused word leaves the board still when less motion is asked for during the round", async () => {
  const listeners = new Set<() => void>()
  let matches = false
  vi.stubGlobal("matchMedia", () => ({
    get matches() {
      return matches
    },
    addEventListener: (_: string, listener: () => void) => listeners.add(listener),
    removeEventListener: (_: string, listener: () => void) => listeners.delete(listener),
  }))

  const game = { ...gameSlice.getInitialState(), islands, gameActive: true, selectedIslands: ["c"], currentWord: "C" }
  const store = configureStore({ reducer: { game: gameReducer }, preloadedState: { game } })
  await mount(
    <Provider store={store}>
      <GameBoard />
    </Provider>,
  )

  await act(async () => {
    store.dispatch(submitWord())
  })
  expect(store.getState().game.invalidSubmission).toBe(true)
  expect(board.animate).toMatchObject({ x: expect.any(Array) })

  await act(async () => {
    matches = true
    listeners.forEach((listener) => listener())
  })
  expect(board.animate).toEqual({ x: 0, scale: 1 })
})
