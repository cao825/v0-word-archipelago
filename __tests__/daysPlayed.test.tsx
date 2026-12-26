import { configureStore, type UnknownAction } from "@reduxjs/toolkit"
import { act } from "react"
import { Provider } from "react-redux"
import GameBoard from "../components/game-board"
import GameOverModal from "../components/game-over-modal"
import { dayOfRound, lastSevenDays } from "../lib/services/daysPlayed"
import { MAX_STREAK_DAYS } from "../lib/constants"
import { NO_DAILY_STATS } from "../lib/services/dailyStats"
import type { SavedRound } from "../lib/services/savedRound"
import gameReducer, { restoreRound, tickTimer } from "../lib/slices/gameSlice"
import { loadDailyStats } from "../lib/utils/dailyStatsStorage"
import { loadDaysPlayed } from "../lib/utils/daysPlayedStorage"
import { currentPuzzleId, type PuzzleMode } from "../lib/utils/puzzleClock"
import { saveRound } from "../lib/utils/roundStorage"
import { click, findButton, mount, pageText, unmountAll } from "./mount"

// The board draws on a canvas, which jsdom doesn't have.
vi.mock("../components/island-map", () => ({ default: () => null }))

const DAYS_KEY = "wordArchipelago_daysPlayed"
const ROUNDS_KEY = "wordArchipelago_dailyRound"
const DAILY_KEY = "wordArchipelago_daily"
const SCORE_RECORD_KEY = "wordArchipelago_scoreRecord"

beforeEach(() => {
  window.localStorage.clear()
  window.sessionStorage.clear()
  // Only the date is fake, so the page's own timers still run
  vi.useFakeTimers({ toFake: ["Date"], now: Date.UTC(2026, 11, 25, 12) })
})
afterEach(() => {
  unmountAll()
  vi.useRealTimers()
})

const showResults = (puzzleMode: PuzzleMode, score: number, foundWords: string[] = ["islands"]) =>
  mount(
    <Provider store={configureStore({ reducer: { game: gameReducer } })}>
      <GameOverModal
        score={score}
        foundWords={foundWords}
        bestWord={null}
        objectives={[]}
        onResetGame={() => {}}
        onDealRandom={() => {}}
        onChooseAnother={() => {}}
        onShowPastDays={() => {}}
        onShare={() => {}}
        puzzleDate={puzzleMode === "daily" || puzzleMode === "hourly" ? currentPuzzleId(puzzleMode) : "2026-01-01"}
        puzzleMode={puzzleMode}
      />
    </Provider>,
  )

type GameState = ReturnType<typeof gameReducer>

// Jump to the last second of a round with some points on the board.
const LAST_SECOND = "test/lastSecond"

async function openPage() {
  const store = configureStore({
    reducer: {
      game: (state: GameState | undefined, action: UnknownAction): GameState =>
        action.type === LAST_SECOND
          ? { ...state!, score: 80, foundWords: ["shes"], timeLeft: 1, roundEndsAt: state!.roundEndsAt && Date.now() }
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

const pressStart = () =>
  act(async () => document.querySelector<HTMLButtonElement>("[aria-label='Start Game']")!.click())

const saveDays = (days: unknown) => window.localStorage.setItem(DAYS_KEY, JSON.stringify(days))

const round = (puzzleId: string, mode: SavedRound["mode"], score: number): SavedRound => ({
  puzzleId,
  mode,
  endsAt: 0,
  finished: true,
  score,
  foundWords: [],
  completedObjectives: [],
  bonusWords: [],
  comboCount: 0,
  lastWordTime: 0,
})

const weekRow = (): Element | null => document.querySelector('[role="img"][aria-label^="Played "]')

it("WORDISLES-T34 a round on a new day adds the day and marks it on the week row", async () => {
  saveDays(["2026-12-20", "2026-12-23"])

  await showResults("random", 300)

  expect(pageText()).toContain("Played on 3 days")
  expect(weekRow()?.getAttribute("aria-label")).toBe("Played 3 of the last 7 days")
  expect(weekRow()?.children).toHaveLength(7)
  expect(lastSevenDays(["2026-12-20", "2026-12-23", "2026-12-25"], "2026-12-25")).toEqual([false, true, false, false, true, false, true])
  expect(loadDaysPlayed()).toEqual(["2026-12-20", "2026-12-23", "2026-12-25"])
})

it("WORDISLES-T34 a second round on the same day does not count the day twice", async () => {
  saveDays(["2026-12-25"])

  await showResults("hourly", 200)
  await vi.waitFor(() => expect(findButton("Submit Score")).toBeDefined(), { timeout: 5_000 })
  await click("Skip")

  // The line comes from an effect, which can run just after the results appear.
  await vi.waitFor(() => expect(pageText()).toContain("Played on 1 day"))
  expect(pageText()).toContain("Game Over")
  expect(pageText()).not.toContain("Played on 1 days")
  expect(loadDaysPlayed()).toEqual(["2026-12-25"])
})

it("WORDISLES-T34 without a record the days come from the saved daily and hourly rounds and the streak", async () => {
  saveRound(round("2026-12-22", "daily", 100))
  // saveRound drops a finished hourly round of an earlier hour, so the saved games are written whole
  const rounds = JSON.parse(window.localStorage.getItem(ROUNDS_KEY)!)
  const hourly = round("2026-12-24-09", "hourly", 50)
  const past = round("2026-12-01", "past", 80)
  window.localStorage.setItem(ROUNDS_KEY, JSON.stringify({ ...rounds, [hourly.puzzleId]: hourly, [past.puzzleId]: past }))
  window.localStorage.setItem(DAILY_KEY, JSON.stringify({ lastPlayed: "2026-12-22", streak: 2, longestStreak: 2, bestScore: 100 }))
  expect(window.localStorage.getItem(DAYS_KEY)).toBeNull()

  await showResults("random", 300)

  expect(loadDaysPlayed()).toEqual(["2026-12-21", "2026-12-22", "2026-12-24", "2026-12-25"])
  expect(pageText()).toContain("Played on 4 days")

  window.localStorage.setItem(DAYS_KEY, "{oops")
  expect(loadDaysPlayed()).toEqual(["2026-12-21", "2026-12-22", "2026-12-24"])

  saveDays(["2026-12-24", 7, "x", "2026-12-24"])
  expect(loadDaysPlayed()).toEqual(["2026-12-24"])
})

it("WORDISLES-T34 the saved games and the other records keep their entries and format", async () => {
  const saved = JSON.stringify({ "2025-12-31": { foundWords: ["cat"], score: 5 } })
  const daily = JSON.stringify({ lastPlayed: "2025-12-31", streak: 1, longestStreak: 1, bestScore: 5 })
  const scoreRecord = JSON.stringify({ hourly: 900, past: 0, random: 0 })
  window.localStorage.setItem(ROUNDS_KEY, saved)
  window.localStorage.setItem(DAILY_KEY, daily)
  window.localStorage.setItem(SCORE_RECORD_KEY, scoreRecord)

  vi.mocked(window.localStorage.setItem).mockClear()
  await showResults("daily", 500)

  expect(window.localStorage.getItem(ROUNDS_KEY)).toBe(saved)
  const stats = JSON.parse(window.localStorage.getItem(DAILY_KEY)!)
  expect(Object.keys(stats).sort()).toEqual(["bestScore", "lastPlayed", "longestStreak", "streak"])
  expect(window.localStorage.getItem(SCORE_RECORD_KEY)).toBe(scoreRecord)
  const written = vi.mocked(window.localStorage.setItem).mock.calls.map(([key]) => key)
  expect([...new Set(written)].sort()).toEqual([
    "wordArchipelago_daily",
    "wordArchipelago_daysPlayed",
    "wordArchipelago_themeProgress",
    "wordArchipelago_wordRecord",
  ])
})

it("WORDISLES-T34 opening old results adds no day", async () => {
  saveDays(["2026-12-22"])
  const old = { ...round("2026-12-22", "daily", 100), endsAt: Date.UTC(2026, 11, 22, 12, 10) }
  saveRound(old)

  const store = await openPage()
  await act(async () => {
    store.dispatch(restoreRound(old))
  })
  await act(async () => {
    await vi.dynamicImportSettled()
  })

  await vi.waitFor(() => expect(pageText()).toContain("Played on 1 day"))
  expect(loadDaysPlayed()).toEqual(["2026-12-22"])
})

it("WORDISLES-T34 a daily after a gap keeps the days of the old streak and the old hourly round", async () => {
  window.localStorage.setItem(DAILY_KEY, JSON.stringify({ lastPlayed: "2026-12-20", streak: 40, longestStreak: 40, bestScore: 100 }))
  const hourly = round("2026-12-23-09", "hourly", 50)
  window.localStorage.setItem(ROUNDS_KEY, JSON.stringify({ [hourly.puzzleId]: hourly }))

  const store = await openPage()
  await click("Daily")
  await pressStart()
  await act(async () => {
    store.dispatch({ type: LAST_SECOND })
    store.dispatch(tickTimer())
  })

  await vi.waitFor(() => expect(pageText()).toContain("Played on 42 days"))
  expect(JSON.parse(window.localStorage.getItem(DAILY_KEY)!)).toMatchObject({ lastPlayed: "2026-12-25", streak: 1 })
  expect(loadDaysPlayed()).toHaveLength(42)
})

it("WORDISLES-T34 a daily left before its results keeps the days of the streak it ends", async () => {
  window.localStorage.setItem(DAILY_KEY, JSON.stringify({ lastPlayed: "2026-12-20", streak: 3, longestStreak: 3, bestScore: 100 }))
  const left = { ...round("2026-12-24", "daily", 60), finished: false, endsAt: Date.UTC(2026, 11, 24, 12, 10) }
  window.localStorage.setItem(ROUNDS_KEY, JSON.stringify({ [left.puzzleId]: left }))

  await openPage()

  expect(loadDaysPlayed()).toEqual(["2026-12-18", "2026-12-19", "2026-12-20", "2026-12-24"])
  expect(JSON.parse(window.localStorage.getItem(DAILY_KEY)!)).toMatchObject({ lastPlayed: "2026-12-24", streak: 1 })
})

it("WORDISLES-T34 results shown again after midnight add no day", async () => {
  const foundWords = ["islands"]
  await showResults("random", 300, foundWords)
  expect(loadDaysPlayed()).toEqual(["2026-12-25"])
  unmountAll()

  vi.setSystemTime(Date.UTC(2026, 11, 26, 0, 5))
  await showResults("random", 300, foundWords)

  expect(loadDaysPlayed()).toEqual(["2026-12-25"])
  expect(pageText()).toContain("Played on 1 day")
})

it("WORDISLES-T34 a round counts for the day it was played", () => {
  const today = "2026-12-25"
  expect(dayOfRound("daily", "2026-12-22", Date.UTC(2026, 11, 22, 12), today)).toBe("2026-12-22")
  expect(dayOfRound("hourly", "2026-12-24-09", Date.UTC(2026, 11, 24, 9, 10), today)).toBe("2026-12-24")
  expect(dayOfRound("past", "2026-12-01", Date.UTC(2026, 11, 23, 8), today)).toBe("2026-12-23")
  expect(dayOfRound("past", "2026-12-01", null, today)).toBe(today)
  expect(dayOfRound("random", "random-1", null, today)).toBe(today)
})

const saveStreak = (lastPlayed: string, streak: number) =>
  window.localStorage.setItem(DAILY_KEY, JSON.stringify({ lastPlayed, streak, longestStreak: 1, bestScore: 5 }))

it("a saved streak that ends on an impossible date does not stop the page from opening", async () => {
  saveStreak("2026-99-99", 1)

  await openPage()

  expect(findButton("Daily")).toBeTruthy()
  expect(loadDaysPlayed()).toEqual([])
})

it("a saved streak too long to be real counts as damaged, and the longest one allowed is kept", () => {
  saveStreak("2026-12-24", MAX_STREAK_DAYS + 1)
  expect(loadDailyStats()).toEqual(NO_DAILY_STATS)
  expect(loadDaysPlayed()).toEqual([])

  saveStreak("2026-12-24", MAX_STREAK_DAYS)
  expect(loadDaysPlayed()).toHaveLength(MAX_STREAK_DAYS)
})
