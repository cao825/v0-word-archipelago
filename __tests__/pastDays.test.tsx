import { configureStore } from "@reduxjs/toolkit"
import { act } from "react"
import { Provider } from "react-redux"
import GameBoard from "../components/game-board"
import type { DailyRound } from "../lib/services/dailyRound"
import gameReducer, { openPastDay, startGame } from "../lib/slices/gameSlice"
import { DAILY_ROUND_KEY, loadDailyRounds, saveDailyRound } from "../lib/utils/dailyRoundStorage"
import { loadDailyStats, saveDailyResult } from "../lib/utils/dailyStatsStorage"
import { pastDailyIds } from "../lib/utils/puzzleClock"
import { click, mount, pageText, unmountAll } from "./mount"

// The board draws on a canvas, which jsdom doesn't have.
vi.mock("../components/island-map", () => ({ default: () => null }))

const NOON = Date.UTC(2026, 11, 23, 12)

const createFinishedRound = (puzzleId: string, score: number, mode: DailyRound["mode"] = "past"): DailyRound => ({
  puzzleId,
  mode,
  endsAt: NOON - 60_000,
  finished: true,
  score,
  foundWords: ["tide"],
  completedObjectives: [],
  bonusWords: [],
  comboCount: 0,
  lastWordTime: 0,
})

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

describe("past days", () => {
  it("lists earlier days only, newest first", () => {
    expect(pastDailyIds(3, NOON)).toEqual(["2026-12-22", "2026-12-21", "2026-12-20"])
  })

  it("plays an earlier day once, and leaves the streak alone", async () => {
    saveDailyResult("2026-12-22", 90)
    const before = loadDailyStats()
    const store = await openPage()

    await click("Past Days")
    await click("Dec 20, 2026 Play")
    expect(pageText()).toContain("Daily puzzle for Dec 20, 2026")
    await pressStart()
    expect(store.getState().game).toMatchObject({ puzzleMode: "past", gameTimestamp: "2026-12-20", gameActive: true })
    expect(document.querySelector("[aria-label='Reset game']")).toBeNull()

    // Jump to the end: playing two minutes of animation frames takes seconds
    vi.setSystemTime(NOON + 120_000)
    await passTime(1000)
    expect(store.getState().game.gameOver).toBe(true)
    expect(loadDailyStats()).toEqual(before)

    await click("Play Another Day")
    await click("Dec 20, 2026 0 points")
    expect(store.getState().game).toMatchObject({ gameTimestamp: "2026-12-20", gameOver: true, gameActive: false })
  })

  it("opens the saved result of a day that was played", async () => {
    saveDailyRound(createFinishedRound("2026-12-21", 140))
    saveDailyRound(createFinishedRound("2026-12-22", 70, "daily"))
    const store = await openPage()

    await click("Past Days")
    await click("Dec 21, 2026 140 points")

    expect(store.getState().game).toMatchObject({ gameTimestamp: "2026-12-21", gameOver: true, score: 140 })
    await click("Play Another Day")
    await click("Dec 22, 2026 70 points")
    expect(store.getState().game).toMatchObject({ puzzleMode: "past", gameOver: true, score: 70 })
  })

  it("closes a day played before results were saved", async () => {
    saveDailyResult("2026-12-22", 90)
    await openPage()

    await click("Past Days")

    const day = [...document.querySelectorAll("button")].find((button) => button.textContent === "Dec 22, 2026 Played")
    expect(day?.disabled).toBe(true)
  })

  it("carries on a past day after a reload", async () => {
    saveDailyRound({ ...createFinishedRound("2026-12-20", 30), finished: false, endsAt: NOON + 50_000 })
    const store = await openPage()

    expect(store.getState().game).toMatchObject({ puzzleMode: "past", gameActive: true, timeLeft: 50, score: 30 })
  })

  it("starts with no points or words, whatever was on the board before", () => {
    const board = gameReducer(undefined, openPastDay("2026-12-20"))

    expect(gameReducer({ ...board, score: 50, foundWords: ["tide"] }, startGame())).toMatchObject({ score: 0, foundWords: [] })
  })

  it.each(["2026-12-23", "2026-12-24"])("does not open %s as a past day", (day) => {
    const start = gameReducer(undefined, { type: "init" })

    expect(gameReducer(start, openPastDay(day))).toEqual(start)
  })
})

describe("saved rounds", () => {
  it("keep one result for each day, and drop days that can't be opened any more", () => {
    saveDailyRound(createFinishedRound("2026-11-20", 10))
    saveDailyRound(createFinishedRound("2026-12-21", 20))
    saveDailyRound(createFinishedRound("2026-12-22", 30))

    expect(Object.keys(loadDailyRounds())).toEqual(["2026-12-21", "2026-12-22"])
  })

  it("include the one round that the first version kept", () => {
    const { mode: _mode, ...oldRound } = createFinishedRound("2026-12-23", 60)
    window.localStorage.setItem(DAILY_ROUND_KEY, JSON.stringify(oldRound))

    expect(loadDailyRounds()["2026-12-23"]).toMatchObject({ mode: "daily", score: 60 })
  })

  it.each(["not json", "null", "[1]", '{"2026-12-22":{"score":5}}'])("treat damaged data as none: %s", (damaged) => {
    window.localStorage.setItem(DAILY_ROUND_KEY, damaged)

    expect(loadDailyRounds()).toEqual({})
  })
})
