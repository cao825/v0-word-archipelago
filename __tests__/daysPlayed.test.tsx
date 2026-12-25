import { configureStore } from "@reduxjs/toolkit"
import { Provider } from "react-redux"
import GameOverModal from "../components/game-over-modal"
import { lastSevenDays } from "../lib/services/daysPlayed"
import type { SavedRound } from "../lib/services/savedRound"
import gameReducer from "../lib/slices/gameSlice"
import { loadDaysPlayed } from "../lib/utils/daysPlayedStorage"
import { currentPuzzleId, type PuzzleMode } from "../lib/utils/puzzleClock"
import { saveRound } from "../lib/utils/roundStorage"
import { click, findButton, mount, pageText, unmountAll } from "./mount"

const DAYS_KEY = "wordArchipelago_daysPlayed"
const ROUNDS_KEY = "wordArchipelago_dailyRound"
const DAILY_KEY = "wordArchipelago_daily"
const SCORE_RECORD_KEY = "wordArchipelago_scoreRecord"

beforeEach(() => {
  window.localStorage.clear()
  // Only the date is fake, so the page's own timers still run
  vi.useFakeTimers({ toFake: ["Date"], now: Date.UTC(2026, 11, 25, 12) })
})
afterEach(() => {
  unmountAll()
  vi.useRealTimers()
})

const showResults = (puzzleMode: PuzzleMode, score: number) =>
  mount(
    <Provider store={configureStore({ reducer: { game: gameReducer } })}>
      <GameOverModal
        score={score}
        foundWords={["islands"]}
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

  await vi.waitFor(() => expect(pageText()).toContain("Game Over"))
  expect(pageText()).toContain("Played on 1 day")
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
