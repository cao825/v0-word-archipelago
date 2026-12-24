import { configureStore } from "@reduxjs/toolkit"
import { act } from "react"
import { Provider } from "react-redux"
import GameBoard from "../components/game-board"
import { canStepTo, islandsAlong, meantPath } from "../lib/services/swipe"
import gameReducer, { gameSlice, tickTimer, type Island } from "../lib/slices/gameSlice"
import { generateIslands } from "../lib/utils/islandGenerator"
import { seedRandom } from "../lib/utils/seedRandom"
import { mount, pageText, unmountAll } from "./mount"

vi.mock("../lib/hooks/use-reduced-motion", () => ({ useReducedMotion: () => true }))

// C - A - T in an L, S off T, and P in the middle of the link from A to T
const islands: Island[] = [
  { id: "c", letter: "C", position: { x: 100, y: 100 }, size: 36, connections: ["a"] },
  { id: "a", letter: "A", position: { x: 100, y: 300 }, size: 36, connections: ["c", "t", "p", "s", "e"] },
  { id: "p", letter: "P", position: { x: 250, y: 310 }, size: 36, connections: ["a", "t"] },
  { id: "t", letter: "T", position: { x: 400, y: 300 }, size: 36, connections: ["a", "s", "p"] },
  { id: "s", letter: "S", position: { x: 400, y: 100 }, size: 36, connections: ["t", "a"] },
  // In the middle of the link from A to S, and linked to A only
  { id: "e", letter: "E", position: { x: 250, y: 200 }, size: 36, connections: ["a"] },
]
const at = (id: string) => islands.find((island) => island.id === id)!.position

async function startRound() {
  const game = { ...gameSlice.getInitialState(), islands, gameActive: true }
  const store = configureStore({ reducer: { game: gameReducer }, preloadedState: { game } })
  await mount(
    <Provider store={store}>
      <GameBoard />
    </Provider>,
  )
  const canvas = document.querySelector("canvas")!
  // One board unit to a pixel
  canvas.getBoundingClientRect = () => new DOMRect(0, 0, 600, 600)
  const send = (type: string, { x, y }: { x: number; y: number }) =>
    act(async () => {
      const event = new MouseEvent(type, { bubbles: true, clientX: x, clientY: y, button: 0 })
      canvas.dispatchEvent(Object.assign(event, { pointerId: 1, isPrimary: true, pointerType: "touch" }))
    })
  return {
    game: () => store.getState().game,
    press: (point: { x: number; y: number }) => send("pointerdown", point),
    move: (point: { x: number; y: number }) => send("pointermove", point),
    release: (point: { x: number; y: number }) => send("pointerup", point),
    runOut: () =>
      act(async () => {
        while (store.getState().game.gameActive) store.dispatch(tickTimer())
      }),
    cancel: (point: { x: number; y: number }) => send("pointercancel", point),
  }
}

beforeEach(() => window.localStorage.clear())
afterEach(() => {
  unmountAll()
  vi.restoreAllMocks()
})

describe("spelling a word with one swipe", () => {
  it("a swipe across linked islands scores the word when it ends", async () => {
    const { game, press, move, release } = await startRound()
    await press(at("c"))
    await move(at("a"))
    expect(game().selectedIslands).toEqual(["c", "a"])
    await move(at("p"))
    await release(at("p"))

    expect(game().foundWords).toEqual(["cap"])
    expect(game().selectedIslands).toEqual([])
  })

  it("a swipe along a link that runs over another island leaves that island out", async () => {
    const { game, press, move, release } = await startRound()
    await press(at("c"))
    await move(at("a"))
    await move(at("t"))
    await move(at("s"))
    expect(game().selectedIslands).toEqual(["c", "a", "p", "t", "s"])
    await release(at("s"))

    expect(game().foundWords).toEqual(["cats"])
  })

  it("an island on the way that leads nowhere gives up its place to the one that the finger went to", async () => {
    const { game, press, move } = await startRound()
    await press(at("c"))
    await move(at("a"))
    await move(at("e"))
    expect(game().selectedIslands).toEqual(["c", "a", "e"])
    await move(at("s"))

    expect(game().selectedIslands).toEqual(["c", "a", "s"])
  })

  it("going back over the last link takes the letter off, and a swipe back to the start sends nothing", async () => {
    const { game, press, move, release } = await startRound()
    await press(at("c"))
    await move(at("a"))
    await move(at("p"))
    await move(at("a"))
    expect(game().selectedIslands).toEqual(["c", "a"])
    await move(at("c"))
    await release(at("c"))

    expect(game()).toMatchObject({ selectedIslands: [], foundWords: [], invalidSubmission: false })
  })

  it("a swipe from an island that is not linked starts a new word", async () => {
    const { game, press, move, release } = await startRound()
    await press(at("c"))
    await release(at("c"))
    await press(at("s"))
    expect(game().selectedIslands).toEqual(["c"])
    await move(at("t"))

    expect(game().selectedIslands).toEqual(["s", "t"])
  })

  it("a swipe that is still going when time runs out sends nothing", async () => {
    const { game, press, move, release, runOut } = await startRound()
    await press(at("c"))
    await move(at("a"))
    await move(at("p"))
    await runOut()
    await move(at("t"))
    await release(at("p"))

    expect(game()).toMatchObject({ gameActive: false, score: 0, foundWords: [] })
  })

  it("a swipe that the device interrupts is taken back", async () => {
    const { game, press, move, cancel } = await startRound()
    await press(at("c"))
    await move(at("a"))
    await cancel(at("a"))

    expect(game()).toMatchObject({ selectedIslands: [], invalidSubmission: false })
  })
})

describe("spelling a word with taps", () => {
  const tapping = ({ press, release }: Awaited<ReturnType<typeof startRound>>) => async (id: string) => {
    await press(at(id))
    await release(at(id))
  }

  it("taps still pick islands one by one, and two taps on the last one send the word", async () => {
    const round = await startRound()
    const tap = tapping(round)
    await tap("c")
    await tap("a")
    await tap("t")
    expect(round.game().selectedIslands).toEqual(["c", "a", "t"])
    expect(round.game().foundWords).toEqual([])
    await tap("t")

    expect(round.game().foundWords).toEqual(["cat"])
  })

  it("a tap on an island that is not linked is refused", async () => {
    const round = await startRound()
    const tap = tapping(round)
    await tap("c")
    await tap("s")

    expect(round.game()).toMatchObject({ selectedIslands: ["c"], message: "Islands must be connected!" })
    expect(pageText()).toContain("No moves here")
  })
})

it("a tap on the board before a round does not start it", async () => {
  const store = configureStore({ reducer: { game: gameReducer } })
  await mount(
    <Provider store={store}>
      <GameBoard />
    </Provider>,
  )
  await act(async () => document.querySelector("canvas")!.click())

  expect(store.getState().game.gameActive).toBe(false)
  expect(pageText()).toContain("Tap the Play button to start a game!")
})

it("a fast finger misses no island between two reported points", () => {
  expect(islandsAlong(islands, at("a"), at("t")).map(({ id }) => id)).toEqual(["a", "p", "t"])
})

it("a path grows only along links, and each island counts once", () => {
  expect(canStepTo(islands, [], "s")).toBe(true)
  expect(canStepTo(islands, ["c"], "a")).toBe(true)
  expect(canStepTo(islands, ["c"], "t")).toBe(false)
  expect(canStepTo(islands, ["a", "p", "t"], "a")).toBe(false)
  expect(canStepTo(islands, ["a", "p"], "a")).toBe(true)
})

it("a swipe that spells a word is taken as it is, and one that means nothing stays as it was", () => {
  const path = ["c", "a", "p", "t"]

  expect(meantPath(islands, path, (word) => word === "CAPT" || word === "CAT")).toBe(path)
  expect(meantPath(islands, path, (word) => word === "CAT")).toEqual(["c", "a", "t"])
  expect(meantPath(islands, path, () => false)).toBe(path)
})

it("a swipe along the links of a real board picks up the islands of the word and no others", () => {
  for (let hour = 0; hour < 24; hour++) {
    const board = generateIslands(seedRandom(`2026-12-24-${hour}`))
    for (const from of board) {
      for (const id of from.connections) {
        const to = board.find((island) => island.id === id)!
        const there = islandsAlong(board, from.position, to.position).map((island) => island.id)
        const back = islandsAlong(board, to.position, from.position).map((island) => island.id)
        expect(there).toEqual([from.id, to.id])
        expect(back).toEqual([to.id, from.id])
      }
    }
  }
})
