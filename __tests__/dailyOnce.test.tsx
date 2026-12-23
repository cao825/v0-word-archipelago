import { configureStore } from "@reduxjs/toolkit"
import { act } from "react"
import { Provider } from "react-redux"
import GameBoard from "../components/game-board"
<<<<<<< HEAD
import { isSavedRound, roundToResume, secondsLeft, type SavedRound } from "../lib/services/savedRound"
import gameReducer, { resetGame, setPuzzleMode, startGame, tickTimer } from "../lib/slices/gameSlice"
import { ROUNDS_KEY, loadRounds, saveRound } from "../lib/utils/roundStorage"
=======
import { isDailyRound, roundToResume, secondsLeft, type DailyRound } from "../lib/services/dailyRound"
import gameReducer, { resetGame, setPuzzleMode, startGame, tickTimer } from "../lib/slices/gameSlice"
import { DAILY_ROUND_KEY, loadDailyRounds, saveDailyRound } from "../lib/utils/dailyRoundStorage"
>>>>>>> origin/main
import { loadDailyStats, saveDailyResult } from "../lib/utils/dailyStatsStorage"
import { click, findButton, mount, pageText, unmountAll } from "./mount"

// The board draws on a canvas, which jsdom doesn't have.
vi.mock("../components/island-map", () => ({ default: () => null }))

const NOON = Date.UTC(2026, 11, 23, 12)
const TODAY = "2026-12-23"

const createRound = (changes: Partial<SavedRound> = {}): SavedRound => ({
  puzzleId: TODAY,
  mode: "daily",
  endsAt: NOON + 80_000,
  finished: false,
  score: 70,
  foundWords: ["tide", "sea"],
  completedObjectives: [],
  bonusWords: [],
  comboCount: 0,
  lastWordTime: 0,
  ...changes,
})
const finishedRound = createRound({ endsAt: NOON - 60_000, finished: true })

async function openPage() {
  const store = configureStore({ reducer: { game: gameReducer } })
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

const pressStart = () =>
  act(async () => document.querySelector<HTMLButtonElement>("[aria-label='Start Game']")!.click())

const passTime = (ms: number) =>
  act(async () => {
    await vi.advanceTimersByTimeAsync(ms)
  })

beforeEach(() => {
  window.localStorage.clear()
  vi.useFakeTimers()
  vi.setSystemTime(NOON)
})
afterEach(() => {
  unmountAll()
  vi.useRealTimers()
})

describe("the daily puzzle is played once a day", () => {
  it("offers no reset during the daily round, but does during an hourly one", async () => {
    await openPage()
    await click("Daily")
    await pressStart()
    expect(document.querySelector("[role=timer]")).not.toBeNull()
    expect(document.querySelector("[aria-label='Reset game']")).toBeNull()

    unmountAll()
    window.localStorage.clear()
    await openPage()
    await pressStart()
    expect(document.querySelector("[aria-label='Reset game']")).not.toBeNull()
  })

  it("goes from the results to the hourly puzzle, and Daily leads back to the results", async () => {
    const store = await openPage()
    await click("Daily")
    await pressStart()
    // Jump to the end: playing two minutes of animation frames takes seconds
    vi.setSystemTime(NOON + 120_000)
    await passTime(2000)

    expect(findButton("Play Again")).toBeUndefined()
    expect(pageText()).toContain("Next daily puzzle in 11:57:")
    await click("Choose Another Puzzle")
    expect(store.getState().game).toMatchObject({ puzzleMode: "hourly", gameActive: false, gameOver: false })

    await click("Daily")
    expect(store.getState().game).toMatchObject({ puzzleMode: "daily", gameActive: false, gameOver: true })
  })

  it("shows the saved result again after a reload", async () => {
    saveRound(finishedRound)
    const store = await openPage()
    expect(store.getState().game).toMatchObject({ puzzleMode: "hourly", gameOver: false })

    await click("Daily")

    expect(store.getState().game).toMatchObject({ gameTimestamp: TODAY, gameOver: true, score: 70, timeLeft: 0 })
    expect(store.getState().game.foundWords).toEqual(["tide", "sea"])
    await vi.waitFor(() => expect(pageText()).toContain("Longest words on this board"))
  })

  it("carries on after a reload with only the time that is left", async () => {
    saveRound(createRound())
    const store = await openPage()

    expect(store.getState().game).toMatchObject({ puzzleMode: "daily", gameActive: true, score: 70, timeLeft: 80 })
  })

  it("shows the results when the clock ran out while the page was closed, and counts the day", async () => {
    saveRound(createRound({ endsAt: NOON - 1 }))
    const store = await openPage()

    expect(store.getState().game).toMatchObject({ gameOver: true, score: 70 })
<<<<<<< HEAD
    expect(loadRounds()[TODAY].finished).toBe(true)
=======
    expect(loadDailyRounds()[TODAY].finished).toBe(true)
>>>>>>> origin/main
    expect(loadDailyStats()).toMatchObject({ lastPlayed: TODAY, streak: 1, bestScore: 70 })
  })

  it("counts yesterday's unfinished round, and leaves today's puzzle open", async () => {
    saveRound(createRound({ puzzleId: "2026-12-22", endsAt: NOON - 86_400_000 }))
    const store = await openPage()
    expect(loadDailyStats()).toMatchObject({ lastPlayed: "2026-12-22", streak: 1 })

    await click("Daily")
    await pressStart()

    expect(store.getState().game).toMatchObject({ gameTimestamp: TODAY, gameActive: true, score: 0, timeLeft: 120 })
  })

  it("does not start a second round when another tab played it first", async () => {
    const store = await openPage()
    await click("Daily")
    saveRound(finishedRound)

    await pressStart()

    expect(store.getState().game).toMatchObject({ gameActive: false, gameOver: true, score: 70 })
  })

  it("follows the round while another tab plays it", async () => {
    const store = await openPage()
    await click("Daily")
    await pressStart()
<<<<<<< HEAD
    const words = createRound({ ...loadRounds()[TODAY], foundWords: ["reef"], score: 40 })
=======
    const words = createRound({ ...loadDailyRounds()[TODAY], foundWords: ["reef"], score: 40 })
>>>>>>> origin/main

    saveRound(words)
    await act(async () => window.dispatchEvent(new StorageEvent("storage", { key: ROUNDS_KEY })))

    expect(store.getState().game).toMatchObject({ gameActive: true, foundWords: ["reef"], score: 40 })
  })

  it("turns away a player whose game today was saved before rounds were", async () => {
    saveDailyResult(TODAY, 90)
    const store = await openPage()

    await click("Daily")

    expect(store.getState().game.puzzleMode).toBe("hourly")
    expect(pageText()).toContain("You have already played the daily puzzle for Dec 23, 2026.")
  })

  it("opens the new puzzle from the results once the day is over", async () => {
    saveRound(finishedRound)
    const store = await openPage()
    await click("Daily")
    vi.setSystemTime(Date.UTC(2026, 11, 24, 0, 0, 5))
    await passTime(1000)

    await click("Play Again")

    expect(store.getState().game).toMatchObject({ puzzleMode: "daily", gameTimestamp: "2026-12-24", gameOver: false })
  })
})

describe("daily round rules", () => {
  it("ignores a reset during the daily round", () => {
    const playing = gameReducer(gameReducer(undefined, setPuzzleMode("daily")), startGame())

    expect(gameReducer(playing, resetGame())).toEqual(playing)
  })

  it("counts real time, so a sleeping page gains nothing", () => {
    const playing = gameReducer(gameReducer(undefined, setPuzzleMode("daily")), startGame())
    vi.setSystemTime(NOON + 50_000)

    expect(gameReducer(playing, tickTimer()).timeLeft).toBe(70)
  })

  it("never gives more than a full round when the device clock goes back", () => {
    expect(secondsLeft(NOON + 120_000, NOON - 3_600_000)).toBe(120)
  })

  it("resumes a round that runs past midnight, but not one from an earlier day", () => {
    const midnight = Date.UTC(2026, 11, 24)
    const late = createRound({ endsAt: midnight + 30_000 })

    expect(roundToResume([late], "2026-12-24", midnight + 5_000)).toBe(late)
    expect(roundToResume([late], "2026-12-24", midnight + 40_000)).toBeUndefined()
  })

  it.each([null, "text", {}, { ...finishedRound, foundWords: [1] }, { ...finishedRound, puzzleId: "today" }])(
    "treats damaged data as no round: %j",
    (damaged) => expect(isSavedRound(damaged)).toBe(false),
  )
})
