import { configureStore } from "@reduxjs/toolkit"
import { act } from "react"
import { jsx } from "react/jsx-runtime"
import { Provider } from "react-redux"
import { BoardPainter, scoredBurst } from "../components/board-painter"
import GameBoard from "../components/game-board"
import gameReducer, { gameSlice } from "../lib/slices/gameSlice"
import { mount, unmountAll } from "./mount"
import { BOARD_PALETTES } from "../components/board-palettes"
import type { Island } from "../lib/slices/gameSlice"

const line = (count: number): Island[] =>
  Array.from({ length: count }, (_, index) => ({
    id: `i${index}`,
    letter: "a",
    position: { x: 40 + index * 60, y: 100 },
    size: 20,
    connections: [],
  }))

function setup(moving = true) {
  const canvas = document.createElement("canvas")
  const painter = BoardPainter.create(canvas)!
  // The first context handed out belongs to the visible canvas
  const results = (HTMLCanvasElement.prototype.getContext as unknown as { mock: { results: { value: any }[] } }).mock
    .results
  const ctx = results[results.length - 2].value
  painter.resize(500, 1)
  painter.show({
    islands: line(7),
    selectedIslands: [],
    nextIslands: new Set(),
    refusedIsland: null,
    palette: BOARD_PALETTES.tropical,
  })
  painter.setMoving(moving)
  return { painter, ctx }
}

let time = 0
beforeEach(() => {
  time = 1000
  vi.spyOn(performance, "now").mockImplementation(() => time)
})
afterEach(() => vi.restoreAllMocks())

const arcsAfter = (ctx: any, painter: BoardPainter, wait: number) => {
  ctx.arc.mockClear()
  time += wait
  painter.redraw()
  return ctx.arc.mock.calls.length
}

/** Swipes a chain of islands spelling the word, ends the swipe on the last island's shore, and
 *  returns the length of the path that the board lit up for the scored word. */
async function lightOfShoreRelease(word: string): Promise<{ lit: number; found: string[] }> {
  const board: Island[] = [...word].map((letter, index, all) => ({
    id: `s${index}`,
    letter: letter.toUpperCase(),
    position: { x: 60 + index * 90, y: 300 },
    size: 36,
    connections: [index - 1, index + 1].filter((n) => n >= 0 && n < all.length).map((n) => `s${n}`),
  }))
  const flash = vi.spyOn(BoardPainter.prototype, "flash")
  window.localStorage.clear()
  const game = { ...gameSlice.getInitialState(), islands: board, gameActive: true }
  const store = configureStore({ reducer: { game: gameReducer }, preloadedState: { game } })
  // What <Provider store={store}><GameBoard /></Provider> compiles to in a .tsx file
  await mount(jsx(Provider, { store, children: jsx(GameBoard, {}) }))
  const canvas = document.querySelector("canvas")!
  canvas.getBoundingClientRect = () => new DOMRect(0, 0, 600, 600)
  let clock = 1000
  const send = (type: string, x: number, y: number) =>
    act(async () => {
      const event = new MouseEvent(type, { bubbles: true, clientX: x, clientY: y, button: 0 })
      Object.defineProperty(event, "timeStamp", { value: (clock += 10) })
      canvas.dispatchEvent(Object.assign(event, { pointerId: 1, isPrimary: true, pointerType: "touch" }))
    })
  await send("pointerdown", board[0].position.x, 300)
  for (const island of board.slice(1, -1)) await send("pointermove", island.position.x, 300)
  // Short of the last island's swipe reach, but on its shore: letting go adds it
  await send("pointermove", board.at(-1)!.position.x - 30, 300)
  await send("pointerup", board.at(-1)!.position.x - 30, 300)
  const found = store.getState().game.foundWords
  const scored = flash.mock.calls.find(([, isGood]) => isGood)
  unmountAll()
  return { lit: scored ? scored[0].length : 0, found }
}

it("WORDISLES-T29 a longer scored word gets bigger rings and a wider trail", async () => {
  expect(scoredBurst(3)).toEqual({ ringScale: 1.2, growth: 0.8, waves: 1, trailWidth: 9 })
  const long = scoredBurst(7)
  expect(long.ringScale).toBeGreaterThan(1.2)
  expect(long.growth).toBeGreaterThan(0.8)
  expect(long.trailWidth).toBeGreaterThan(9)

  // A swipe that ends on the shore of the last island scores it, and lights up the whole word
  const { lit, found } = await lightOfShoreRelease("cats")
  expect(found).toEqual(["cats"])
  expect(lit).toBe(4)
  expect(scoredBurst(lit).trailWidth).toBeGreaterThan(9)
})

it("WORDISLES-T29 a word of six letters or more sends a second wave of rings", async () => {
  // A six-letter word that ends on the sixth island's shore flashes all six islands
  const shore = await lightOfShoreRelease("island")
  expect(shore.found).toEqual(["island"])
  expect(shore.lit).toBe(6)
  expect(scoredBurst(shore.lit).waves).toBe(2)

  const six = setup()
  six.painter.flash(line(6), true)
  expect(arcsAfter(six.ctx, six.painter, 6 * 50 + 450 + 10)).toBeGreaterThan(0)
  six.painter.setMoving(false)

  const five = setup()
  five.painter.flash(line(5), true)
  expect(arcsAfter(five.ctx, five.painter, 6 * 50 + 450 + 10)).toBe(0)
  five.painter.setMoving(false)
})

it("WORDISLES-T29 a refused word still draws its red way without rings", () => {
  const { painter, ctx } = setup()
  const widths: number[] = []
  const styles: string[] = []
  const baseline = arcsAfter(ctx, painter, 0)
  painter.flash(line(4), false)
  ctx.stroke.mockImplementation(() => {
    widths.push(ctx.lineWidth)
    styles.push(ctx.strokeStyle)
  })
  const arcs = arcsAfter(ctx, painter, 10)
  expect(widths).toContain(9)
  expect(styles).toContain("#fca5a5")
  expect(arcs).toBeLessThanOrEqual(baseline)
  painter.setMoving(false)
})

it("WORDISLES-T29 the board stays still for players who ask for less motion", () => {
  const { painter, ctx } = setup(false)
  const baseline = arcsAfter(ctx, painter, 0)
  painter.flash(line(6), true)
  expect(arcsAfter(ctx, painter, 10)).toBeLessThanOrEqual(baseline)
})
