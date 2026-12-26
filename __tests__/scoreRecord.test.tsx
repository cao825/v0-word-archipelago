import { configureStore } from "@reduxjs/toolkit"
import { Provider } from "react-redux"
import GameOverModal from "../components/game-over-modal"
import { NO_SCORE_RECORD, recordBestScore } from "../lib/services/scoreRecord"
import gameReducer from "../lib/slices/gameSlice"
import { currentPuzzleId, type PuzzleMode } from "../lib/utils/puzzleClock"
import { loadScoreRecord, saveRoundScore } from "../lib/utils/scoreRecordStorage"
import { click, findButton, mount, pageText, unmountAll } from "./mount"

const RECORD_KEY = "wordArchipelago_scoreRecord"

beforeEach(() => {
  window.localStorage.clear()
})
afterEach(unmountAll)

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

const saveRecord = (record: unknown) => window.localStorage.setItem(RECORD_KEY, JSON.stringify(record))

it("WORDISLES-T33 a random round that beats the best random score says it is a new best", async () => {
  saveRecord({ hourly: 0, past: 0, random: 300 })

  await showResults("random", 450)

  expect(pageText()).toContain("New best random board score! 450 beats your 300")
  expect(loadScoreRecord().random).toBe(450)
})

it("WORDISLES-T33 an hourly round below the best shows the best hourly score so far", async () => {
  saveRecord({ hourly: 900, past: 0, random: 0 })

  await showResults("hourly", 600)
  await vi.waitFor(() => expect(findButton("Submit Score")).toBeDefined(), { timeout: 5_000 })
  await click("Skip")

  // The line comes from an effect, which can run just after the results appear.
  await vi.waitFor(() => expect(pageText()).toContain("Your best hourly score: 900"))
  expect(pageText()).toContain("Game Over")
  expect(pageText()).not.toContain("New best")
  expect(loadScoreRecord()).toEqual({ hourly: 900, past: 0, random: 0 })
})

it("WORDISLES-T33 the first round of a kind, a zero score and a damaged record are not called a record", () => {
  const first = recordBestScore(NO_SCORE_RECORD, "past", 200)
  expect(first.isNew).toBe(false)
  expect(first.record).toEqual({ hourly: 0, past: 200, random: 0 })

  expect(recordBestScore(NO_SCORE_RECORD, "hourly", 0)).toEqual({ record: NO_SCORE_RECORD, isNew: false, previous: 0 })
  expect(recordBestScore({ hourly: 5, past: 0, random: 0 }, "hourly", 0).record).toEqual({ hourly: 5, past: 0, random: 0 })

  window.localStorage.setItem(RECORD_KEY, "{oops")
  expect(loadScoreRecord()).toEqual(NO_SCORE_RECORD)
  saveRecord({ hourly: "x", past: -3, random: 50 })
  expect(loadScoreRecord()).toEqual({ hourly: 0, past: 0, random: 50 })

  window.localStorage.clear()
  expect(saveRoundScore("random", 120).isNew).toBe(false)
  const again = saveRoundScore("random", 120)
  expect(again.isNew).toBe(false)
  expect(again.record).toEqual({ hourly: 0, past: 0, random: 120 })
  expect(loadScoreRecord()).toEqual({ hourly: 0, past: 0, random: 120 })
})

it("WORDISLES-T33 a daily round shows no best-score line and the saved games keep their entries and format", async () => {
  const round = JSON.stringify({ "2025-12-31": { foundWords: ["cat"], score: 5 } })
  const daily = JSON.stringify({ lastPlayed: "2025-12-31", streak: 1, longestStreak: 1, bestScore: 5 })
  window.localStorage.setItem("wordArchipelago_dailyRound", round)
  window.localStorage.setItem("wordArchipelago_daily", daily)

  vi.mocked(window.localStorage.setItem).mockClear()
  await showResults("daily", 500)

  expect(pageText()).toContain("Best score")
  expect(pageText()).not.toContain("best hourly")
  expect(pageText()).not.toContain("best past day")
  expect(pageText()).not.toContain("best random board")

  expect(window.localStorage.getItem("wordArchipelago_dailyRound")).toBe(round)
  const stats = JSON.parse(window.localStorage.getItem("wordArchipelago_daily")!)
  expect(Object.keys(stats).sort()).toEqual(["bestScore", "lastPlayed", "longestStreak", "streak"])
  expect(stats.bestScore).toBe(500)
  expect(window.localStorage.getItem(RECORD_KEY)).toBeNull()
  const written = vi.mocked(window.localStorage.setItem).mock.calls.map(([key]) => key)
  expect([...new Set(written)].sort()).toEqual(["wordArchipelago_daily", "wordArchipelago_themeProgress", "wordArchipelago_wordRecord"])
})
