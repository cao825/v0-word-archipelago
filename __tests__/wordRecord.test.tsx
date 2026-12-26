import { configureStore } from "@reduxjs/toolkit"
import { Provider } from "react-redux"
import GameOverModal from "../components/game-over-modal"
import { NO_WORD_RECORD, recordLongestWord } from "../lib/services/wordRecord"
import gameReducer from "../lib/slices/gameSlice"
import { currentPuzzleId, type PuzzleMode } from "../lib/utils/puzzleClock"
import { loadWordRecord, saveRoundWords } from "../lib/utils/wordRecordStorage"
import { click, findButton, mount, pageText, unmountAll } from "./mount"

const RECORD_KEY = "wordArchipelago_wordRecord"

beforeEach(() => {
  window.localStorage.clear()
})
afterEach(unmountAll)

const showResults = (foundWords: string[], puzzleMode: PuzzleMode = "random", score = 40) =>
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

const saveRecord = (longestWord: string) => window.localStorage.setItem(RECORD_KEY, JSON.stringify({ longestWord }))

it("WORDISLES-T31 a round with a longer word than any before says it is a new longest word", async () => {
  saveRecord("cat")

  await showResults(["islands", "cat"])

  expect(pageText()).toContain("New longest word!")
  expect(pageText()).toContain("ISLANDS beats your CAT")
  expect(loadWordRecord()).toEqual({ longestWord: "islands" })

  // An hourly round: the score prompt takes the place of the results, and Skip brings the results
  // back. The record was saved when the results first opened, and it is still called new.
  unmountAll()
  saveRecord("cat")
  await showResults(["islands", "cat"], "hourly")
  await vi.waitFor(() => expect(findButton("Submit Score")).toBeDefined(), { timeout: 5_000 })
  await click("Skip")

  // The line comes from an effect, which can run just after the results appear.
  await vi.waitFor(() => expect(pageText()).toContain("New longest word!"))
  expect(pageText()).toContain("Game Over")
  expect(pageText()).toContain("ISLANDS beats your CAT")
  expect(pageText()).not.toContain("Your longest word so far")
  expect(loadWordRecord()).toEqual({ longestWord: "islands" })
})

it("WORDISLES-T31 a round without a longer word shows the longest word so far", async () => {
  saveRecord("islands")

  await showResults(["cat"])

  expect(pageText()).toContain("Your longest word so far: ISLANDS (7 letters)")
  expect(pageText()).not.toContain("New longest word")
  expect(loadWordRecord()).toEqual({ longestWord: "islands" })
})

it("WORDISLES-T31 the first round and a damaged record are not called a record", () => {
  const first = recordLongestWord(NO_WORD_RECORD, ["sea"])
  expect(first.isNew).toBe(false)
  expect(first.record).toEqual({ longestWord: "sea" })

  // The first word of the greatest length wins a tie.
  expect(recordLongestWord(NO_WORD_RECORD, ["sea", "bay", "reef"]).record.longestWord).toBe("reef")
  expect(recordLongestWord(NO_WORD_RECORD, ["sea", "bay"]).record.longestWord).toBe("sea")
  expect(recordLongestWord({ longestWord: "bay" }, ["sea"]).record).toEqual({ longestWord: "bay" })

  window.localStorage.setItem(RECORD_KEY, "{oops")
  expect(loadWordRecord()).toEqual(NO_WORD_RECORD)
  window.localStorage.setItem(RECORD_KEY, JSON.stringify({ longestWord: 7 }))
  expect(loadWordRecord()).toEqual(NO_WORD_RECORD)

  window.localStorage.clear()
  expect(saveRoundWords(["sea"]).isNew).toBe(false)
  const again = saveRoundWords(["sea"])
  expect(again.isNew).toBe(false)
  expect(again.record).toEqual({ longestWord: "sea" })
  expect(loadWordRecord()).toEqual({ longestWord: "sea" })
})

it("WORDISLES-T31 the saved games and the daily stats keep their entries and format", async () => {
  const round = JSON.stringify({ "2025-12-31": { foundWords: ["cat"], score: 5 } })
  const daily = JSON.stringify({ lastPlayed: "2025-12-31", streak: 1, longestStreak: 1, bestScore: 5 })
  window.localStorage.setItem("wordArchipelago_dailyRound", round)
  window.localStorage.setItem("wordArchipelago_daily", daily)

  vi.mocked(window.localStorage.setItem).mockClear()
  await showResults(["islands"], "daily", 40)

  // Only the daily stats' own save changes, and the only new key is the word record.
  expect(window.localStorage.getItem("wordArchipelago_dailyRound")).toBe(round)
  const stats = JSON.parse(window.localStorage.getItem("wordArchipelago_daily")!)
  expect(Object.keys(stats).sort()).toEqual(["bestScore", "lastPlayed", "longestStreak", "streak"])
  expect(stats.bestScore).toBe(40)
  const written = vi.mocked(window.localStorage.setItem).mock.calls.map(([key]) => key)
  expect([...new Set(written)].sort()).toEqual(["wordArchipelago_daily", "wordArchipelago_daysPlayed", "wordArchipelago_themeProgress", RECORD_KEY])
})
