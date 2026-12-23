import { configureStore, type UnknownAction } from "@reduxjs/toolkit"
import { act } from "react"
import { Provider } from "react-redux"
import GameBoard from "../components/game-board"
import gameReducer, { tickTimer } from "../lib/slices/gameSlice"
import { loadRounds, ROUNDS_KEY } from "../lib/utils/roundStorage"
import { createRandomPuzzleId, formatPuzzleDate } from "../lib/utils/puzzleDate"
import { click, findButton, mount, pageText, unmountAll } from "./mount"

// The board draws on a canvas, which jsdom doesn't have.
vi.mock("../components/island-map", () => ({ default: () => null }))

type GameState = ReturnType<typeof gameReducer>

const HOUR_ID = "2026-12-23-12"
// Jump to the last second of a round with some points on the board.
const LAST_SECOND = "test/lastSecond"

async function openPage() {
  const store = configureStore({
    reducer: {
      game: (state: GameState | undefined, action: UnknownAction): GameState =>
        action.type === LAST_SECOND
          ? { ...state!, score: 80, foundWords: ["shes"], timeLeft: 1 }
          : gameReducer(state, action),
    },
  })
  await mount(
    <Provider store={store}>
      <GameBoard />
    </Provider>,
  )
  await act(async () => {
    await vi.dynamicImportSettled()
  })
  return store
}
type Store = Awaited<ReturnType<typeof openPage>>

const pressStart = () =>
  act(async () => document.querySelector<HTMLButtonElement>("[aria-label='Start Game']")!.click())

const playRound = async (store: Store) => {
  await pressStart()
  await act(async () => {
    store.dispatch({ type: LAST_SECOND })
    store.dispatch(tickTimer())
  })
}

beforeEach(() => {
  window.localStorage.clear()
  // Only the date is fake, so the page's own timers still run
  vi.useFakeTimers({ toFake: ["Date"], now: Date.UTC(2026, 11, 23, 12, 30) })
})
afterEach(() => {
  unmountAll()
  vi.useRealTimers()
})

describe("a finished hourly puzzle", () => {
  it("can't be played again, and its score can be sent only once", async () => {
    const store = await openPage()
    await playRound(store)
    await vi.waitFor(() => expect(findButton("Submit Score")).toBeDefined())
    await click("Skip")
    await vi.waitFor(() => expect(findButton("Choose Another Puzzle")).toBeDefined())
    expect(findButton("Play Again")).toBeUndefined()

    await click("Choose Another Puzzle")
    expect(pageText()).toContain("You have finished this hour's puzzle.")
    await pressStart()

    expect(store.getState().game).toMatchObject({ gameActive: false, gameOver: true, score: 80 })
    await vi.waitFor(() => expect(findButton("Choose Another Puzzle")).toBeDefined())
    expect(findButton("Submit Score")).toBeUndefined()
  })

  it("opens its result after a reload", async () => {
    await playRound(await openPage())
    unmountAll()
    const store = await openPage()

    await pressStart()

    expect(store.getState().game).toMatchObject({ puzzleMode: "hourly", gameOver: true, foundWords: ["shes"] })
  })

  it("can be reset and started again before its answers are shown", async () => {
    const store = await openPage()
    await pressStart()
    expect(loadRounds()).toEqual({})

    await act(async () => document.querySelector<HTMLButtonElement>("[aria-label='Reset game']")!.click())
    await pressStart()

    expect(store.getState().game).toMatchObject({ gameTimestamp: HOUR_ID, gameActive: true })
  })

  it("ends the round in a tab that is still playing it", async () => {
    await playRound(await openPage())
    const saved = window.localStorage.getItem(ROUNDS_KEY)!
    unmountAll()
    window.localStorage.clear()
    const store = await openPage()
    await pressStart()

    window.localStorage.setItem(ROUNDS_KEY, saved)
    await act(async () => window.dispatchEvent(new StorageEvent("storage", { key: ROUNDS_KEY })))

    expect(store.getState().game).toMatchObject({ gameActive: false, gameOver: true, resultsReopened: true })
  })

  it("makes way for the next hour's puzzle", async () => {
    await playRound(await openPage())
    unmountAll()
    vi.setSystemTime(Date.UTC(2026, 11, 23, 13))
    const store = await openPage()

    await pressStart()

    expect(store.getState().game).toMatchObject({ gameTimestamp: "2026-12-23-13", gameActive: true, score: 0 })
  })
})

describe("random puzzles", () => {
  it("deal a new board each time, and keep nothing", async () => {
    const store = await openPage()
    await click("Random")
    const first = store.getState().game.gameTimestamp
    expect(store.getState().game.puzzleMode).toBe("random")
    expect(pageText()).toContain("Random puzzle")

    await playRound(store)
    await vi.waitFor(() => expect(pageText()).toContain("Game Over"))
    expect(findButton("Submit Score")).toBeUndefined()
    await click("Play Another Random Puzzle")

    expect(store.getState().game).toMatchObject({ puzzleMode: "random", gameActive: false, gameOver: false, score: 0 })
    expect(store.getState().game.gameTimestamp).not.toBe(first)
    expect(loadRounds()).toEqual({})
  })

  it("have a name in place of a date", () => {
    expect(formatPuzzleDate(createRandomPuzzleId())).toBe("Random puzzle")
  })
})
