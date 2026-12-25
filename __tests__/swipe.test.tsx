import { configureStore } from "@reduxjs/toolkit"
import { act } from "react"
import { Provider } from "react-redux"
import GameBoard from "../components/game-board"
import { canStepTo, islandsAlong, swipeTo, type Crossing } from "../lib/services/swipe"
import gameReducer, { gameSlice, startGame, tickTimer, type Island } from "../lib/slices/gameSlice"
import { generateIslands } from "../lib/utils/islandGenerator"
import { isOnTheWay } from "../lib/utils/linkGeometry"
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
const at = (id: string, board = islands) => board.find((island) => island.id === id)!.position

// Two links, C to A and A to T, both run over S, which is linked to all three
const crossedTwice: Island[] = [
  { id: "c", letter: "C", position: { x: 100, y: 300 }, size: 36, connections: ["a", "s"] },
  { id: "a", letter: "A", position: { x: 500, y: 300 }, size: 36, connections: ["c", "s", "t"] },
  { id: "t", letter: "T", position: { x: 100, y: 420 }, size: 36, connections: ["a", "s"] },
  { id: "s", letter: "S", position: { x: 420, y: 310 }, size: 36, connections: ["c", "a", "t"] },
]

async function startRound(board = islands) {
  unmountAll()
  window.localStorage.clear()
  // The time of each pointer event, in milliseconds
  let clock = 1000
  const game = { ...gameSlice.getInitialState(), islands: board, gameActive: true }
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
      Object.defineProperty(event, "timeStamp", { value: (clock += 10) })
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
    /** The finger stays where it is until the next event. */
    rest: () => {
      clock += 300
    },
  }
}

/** The board that the game itself puts on for an hour of 2026-12-24, when links still ran over islands. */
function hourlyBoard(hour: string): Island[] {
  const clock = vi.spyOn(Date, "now").mockReturnValue(Date.parse(`2026-12-24T${hour}:00:00Z`))
  const game = gameReducer(undefined, startGame())
  clock.mockRestore()
  expect(game.gameTimestamp).toBe(`2026-12-24-${hour}`)
  return game.islands
}

const spell = (board: readonly Island[], ids: string[]) =>
  ids.map((id) => board.find((island) => island.id === id)?.letter).join("")

const idsAlong = (board: Island[], from: string, to: string) =>
  islandsAlong(board, at(from, board), at(to, board)).map(({ id }) => id)

/** Starts a round and swipes straight from each island to the next, without letting go. */
async function swipeOver(board: Island[], [first, ...others]: string[]) {
  const round = await startRound(board)
  await round.press(at(first, board))
  for (const id of others) await round.move(at(id, board))
  return round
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

    // An island that two links of the word run over takes no letter away, either time
    const twice = await startRound(crossedTwice)
    await twice.press(at("c", crossedTwice))
    await twice.move(at("a", crossedTwice))
    await twice.move(at("t", crossedTwice))
    await twice.release(at("t", crossedTwice))

    expect(twice.game().foundWords).toEqual(["cat"])

    // The same on a board that was played: U to D and D to O both run over a T that is linked to all three
    const board = hourlyBoard("01")
    const [u, d, o, passed] = ["island-6", "island-10", "island-9", "island-2"]
    expect(spell(board, [u, d, o, passed])).toBe("UDOT")
    expect(idsAlong(board, u, d)).toEqual([u, passed, d])
    expect(idsAlong(board, d, o)).toEqual([d, passed, o])
    const played = await swipeOver(board, [u, d, o])
    expect(played.game().selectedIslands).toEqual([u, d, o])
    await played.release(at(o, board))

    expect(played.game().foundWords).toEqual(["udo"])
  })

  it("a swipe along a link that runs over another island leaves that island out", async () => {
    const { game, press, move, release } = await startRound()
    await press(at("c"))
    await move(at("a"))
    await move(at("t"))
    await move(at("s"))
    expect(game().selectedIslands).toEqual(["c", "a", "t", "s"])
    await release(at("s"))

    expect(game().foundWords).toEqual(["cats"])

    // It is left out even when its letter would still make a word
    const cart = islands.map((island) => (island.id === "p" ? { ...island, letter: "R" } : island))
    const round = await startRound(cart)
    await round.press(at("c"))
    await round.move(at("a"))
    await round.move(at("t"))
    await round.release(at("t"))

    expect(round.game().foundWords).toEqual(["cat"])

    // The same on a board that was played: A to S runs over another linked S, and "hass" is a word too
    const board = hourlyBoard("02")
    const [h, a, s, passed] = ["island-12", "island-3", "island-11", "island-2"]
    expect(spell(board, [h, a, passed, s])).toBe("HASS")
    expect(idsAlong(board, a, s)).toEqual([a, passed, s])
    const played = await swipeOver(board, [h, a, s])
    expect(played.game().selectedIslands).toEqual([h, a, s])
    await played.release(at(s, board))

    expect(played.game().foundWords).toEqual(["has"])
  })

  it("an island on a link keeps its letter when the finger stops on it", async () => {
    const { game, press, move, rest } = await startRound()
    await press(at("c"))
    await move(at("a"))
    await move(at("p"))
    rest()
    await move(at("t"))

    expect(game().selectedIslands).toEqual(["c", "a", "p", "t"])
  })

  it("an island on the way that leads nowhere gives up its place to the one that the finger went to", async () => {
    const { game, press, move, rest } = await startRound()
    await press(at("c"))
    await move(at("a"))
    await move(at("e"))
    expect(game().selectedIslands).toEqual(["c", "a", "e"])
    rest()
    await move(at("s"))

    expect(game().selectedIslands).toEqual(["c", "a", "s"])
  })

  it("going back over the last link takes the letter off, and a swipe back to the start sends nothing", async () => {
    const { game, press, move, release } = await startRound()
    await press(at("c"))
    await move(at("a"))
    // The link back from T to A runs over P, which is linked to T
    await move(at("t"))
    await move(at("a"))
    expect(game().selectedIslands).toEqual(["c", "a"])
    await move(at("p"))
    await move(at("a"))
    expect(game().selectedIslands).toEqual(["c", "a"])
    await move(at("c"))
    await release(at("c"))

    expect(game()).toMatchObject({ selectedIslands: [], foundWords: [], invalidSubmission: false })

    // The same on a board that was played: the way back from T to S runs over an E that is linked to T
    const board = hourlyBoard("07")
    const [e, a, s, t, passed] = ["island-6", "island-4", "island-0", "island-10", "island-5"]
    expect(spell(board, [e, a, s, t, passed])).toBe("EASTE")
    expect(idsAlong(board, t, s)).toEqual([t, passed, s])
    const played = await swipeOver(board, [e, a, s, t])
    expect(played.game().selectedIslands).toEqual([e, a, s, t])
    await played.move(at(s, board))
    expect(played.game().selectedIslands).toEqual([e, a, s])
    await played.move(at(a, board))
    expect(played.game().selectedIslands).toEqual([e, a])
    await played.move(at(e, board))
    await played.release(at(e, board))

    expect(played.game()).toMatchObject({ selectedIslands: [], foundWords: [], invalidSubmission: false })
  })

  it("a link that runs over the letter before keeps the last one", async () => {
    const { game, press, move } = await startRound()
    await press(at("p"))
    await move(at("t"))
    expect(game().selectedIslands).toEqual(["p", "t"])
    await move(at("a"))

    expect(game().selectedIslands).toEqual(["p", "t", "a"])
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
    expect(document.querySelector('[data-testid="word-line"]')!.textContent).toContain("Islands must be connected!")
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

/** The path that a finger makes by going straight from each island to the next without stopping. */
function swipePath(board: readonly Island[], stops: readonly Island[]): readonly string[] {
  let path: readonly string[] = [stops[0].id]
  const crossings: Crossing[] = []
  for (let stop = 1; stop < stops.length; stop++) {
    for (const { id } of islandsAlong(board, stops[stop - 1].position, stops[stop].position)) {
      const next = swipeTo(board, path, crossings, id)
      if (next !== path) crossings.push({ island: id, from: path, isMeant: false })
      path = next
    }
  }
  return path
}

it("on an older board, a swipe along two links spells its three islands, and back over one spells two", () => {
  let walksOverIslands = 0
  const wrong: string[] = []
  for (let hour = 0; hour < 24; hour++) {
    const puzzle = `2026-12-24-${String(hour).padStart(2, "0")}`
    const board = generateIslands(seedRandom(puzzle), false)
    const linked = (island: Island) => island.connections.map((other) => board.find(({ id }) => id === other)!)
    // A straight swipe can't tell a stop on a link from an island passed over, so leave those stops out
    const isOnNoLink = (island: Island) =>
      board.every((from) => linked(from).every((to) => from === island || to === island || !isOnTheWay(from, island, to)))

    for (const a of board) {
      for (const b of linked(a).filter(isOnNoLink)) {
        for (const c of linked(b).filter((island) => island !== a)) {
          if (islandsAlong(board, a.position, b.position).length + islandsAlong(board, b.position, c.position).length > 4) {
            walksOverIslands++
          }
          const there = swipePath(board, [a, b, c]).join(" ")
          if (there !== `${a.id} ${b.id} ${c.id}`) wrong.push(`${puzzle}: ${a.id} ${b.id} ${c.id} spelled ${there}`)
          if (!isOnNoLink(c)) continue
          const back = swipePath(board, [a, b, c, b]).join(" ")
          if (back !== `${a.id} ${b.id}`) wrong.push(`${puzzle}: back from ${c.id} to ${b.id} after ${a.id} spelled ${back}`)
        }
      }
    }
  }

  expect(wrong).toEqual([])
  expect(walksOverIslands).toBeGreaterThan(0)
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
