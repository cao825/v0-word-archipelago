import { configureStore } from "@reduxjs/toolkit"
import { act } from "react"
import { Provider } from "react-redux"
import GameBoard from "../components/game-board"
import gameReducer, { gameSlice, type Island } from "../lib/slices/gameSlice"
import { mount, unmountAll } from "./mount"

vi.mock("../lib/hooks/use-reduced-motion", () => ({ useReducedMotion: () => true }))

const REASON = "Islands must be connected!"

// C - A - T in an L, and S linked to T only, so S is not joined to C
const islands: Island[] = [
  { id: "c", letter: "C", position: { x: 100, y: 100 }, size: 36, connections: ["a"] },
  { id: "a", letter: "A", position: { x: 100, y: 300 }, size: 36, connections: ["c", "t"] },
  { id: "t", letter: "T", position: { x: 400, y: 300 }, size: 36, connections: ["a", "s"] },
  { id: "s", letter: "S", position: { x: 400, y: 100 }, size: 36, connections: ["t"] },
]
const at = (id: string) => islands.find((island) => island.id === id)!.position

async function startRound() {
  unmountAll()
  window.localStorage.clear()
  let clock = 1000
  const game = { ...gameSlice.getInitialState(), islands, gameActive: true }
  const store = configureStore({ reducer: { game: gameReducer }, preloadedState: { game } })
  await mount(
    <Provider store={store}>
      <GameBoard />
    </Provider>,
  )
  const canvas = document.querySelector("canvas")!
  canvas.getBoundingClientRect = () => new DOMRect(0, 0, 600, 600)
  const send = (type: string, { x, y }: { x: number; y: number }) =>
    act(async () => {
      const event = new MouseEvent(type, { bubbles: true, clientX: x, clientY: y, button: 0 })
      Object.defineProperty(event, "timeStamp", { value: (clock += 10) })
      canvas.dispatchEvent(Object.assign(event, { pointerId: 1, isPrimary: true, pointerType: "touch" }))
    })
  const tap = async (id: string) => {
    await send("pointerdown", at(id))
    await send("pointerup", at(id))
  }
  return { canvas, tap, game: () => store.getState().game }
}

const wordLine = () => document.querySelector('[data-testid="word-line"]')!.textContent ?? ""

afterEach(() => unmountAll())

describe("a refused tap", () => {
  it("WORDISLES-T30 a tap on an island that is not joined says why in the line above the board", async () => {
    const { tap, game } = await startRound()
    await tap("c")
    await tap("s")

    expect(game().selectedIslands).toEqual(["c"])
    expect(wordLine()).toContain(REASON)
  })

  it("WORDISLES-T30 no message about a refused tap is placed over the board", async () => {
    const { canvas, tap } = await startRound()
    await tap("c")
    await tap("s")

    // The box around the whole board: a label over the letters is drawn there, next to the canvas's own wrappers
    const board = canvas.closest(".relative")!.textContent ?? ""
    expect(board).not.toContain(REASON)
    expect(board).not.toContain("No moves here")
  })

  it("WORDISLES-T30 the next pick ends the refused-tap message", async () => {
    const { tap } = await startRound()
    await tap("c")
    await tap("s")
    expect(wordLine()).toContain(REASON)
    await tap("a")

    expect(wordLine()).not.toContain(REASON)
  })
})
