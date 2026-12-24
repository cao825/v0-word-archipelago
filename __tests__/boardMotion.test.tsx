import { configureStore } from "@reduxjs/toolkit"
import { Provider } from "react-redux"
import GameBoard from "../components/game-board"
import { boardMotion } from "../components/island-map"
import gameReducer, { gameSlice, type Island } from "../lib/slices/gameSlice"
import { mount, unmountAll } from "./mount"

const spring = vi.hoisted(() => ({ loaded: false }))

vi.mock("@react-spring/web", () => {
  spring.loaded = true
  return { useSpring: () => ({}), animated: { div: "div" } }
})

vi.mock("framer-motion", async (importOriginal) => ({
  ...(await importOriginal<typeof import("framer-motion")>()),
  useReducedMotion: () => true,
}))

const islands: Island[] = [
  { id: "c", letter: "C", position: { x: 100, y: 100 }, size: 30, connections: ["a"] },
  { id: "a", letter: "A", position: { x: 100, y: 200 }, size: 30, connections: ["c"] },
]

afterEach(() => {
  unmountAll()
  vi.restoreAllMocks()
})

it("WORDISLES-T13 the board loads without a second animation library", async () => {
  const game = { ...gameSlice.getInitialState(), islands, gameActive: true }
  const store = configureStore({ reducer: { game: gameReducer }, preloadedState: { game } })
  await mount(
    <Provider store={store}>
      <GameBoard />
    </Provider>,
  )

  expect(document.querySelector("canvas")).not.toBeNull()
  expect(spring.loaded).toBe(false)
})

it("WORDISLES-T13 a refused word leaves the board still for players who ask for less motion", () => {
  for (const [invalid, success] of [[true, false], [false, true], [true, true], [false, false]]) {
    expect(boardMotion(invalid, success, true).animate).toEqual({ x: 0, scale: 1 })
  }
})

it("WORDISLES-T13 a refused word shakes the board when motion is allowed", () => {
  const refused = boardMotion(true, false, false)
  const shake = refused.animate.x as number[]

  expect(Array.isArray(shake)).toBe(true)
  expect(shake.at(-1)).toBe(0)
  expect(shake.some((x) => x < 0)).toBe(true)
  expect(shake.some((x) => x > 0)).toBe(true)
  const swings = shake.map(Math.abs).filter((x) => x > 0)
  expect(swings).toEqual([...swings].sort((a, b) => b - a))
  expect(refused.transition).toMatchObject({ x: { duration: 0.4 } })

  expect(boardMotion(false, true, false).animate).toEqual({ x: 0, scale: [1, 1.02, 1] })
  expect(boardMotion(false, false, false).animate).toEqual({ x: 0, scale: 1 })
})
