import { act } from "react"
import { configureStore } from "@reduxjs/toolkit"
import { Provider } from "react-redux"
import { BOARD_THEMES } from "../components/board-themes"
import GameOverModal from "../components/game-over-modal"
import ThemePicker from "../components/theme-picker"
import { NO_DAILY_STATS } from "../lib/services/dailyStats"
import type { SavedRound } from "../lib/services/savedRound"
import { NO_SCORE_RECORD } from "../lib/services/scoreRecord"
import { countRound, earlierProgress, nextTheme, tellNews, THEMES, unlockedNews, type ThemeProgress } from "../lib/services/themes"
import gameReducer, { restoreRound } from "../lib/slices/gameSlice"
import { loadTheme, loadThemeProgress, saveTheme, saveThemeRound, startThemeProgress } from "../lib/utils/themeStorage"
import type { PuzzleMode } from "../lib/utils/puzzleClock"
import { click, findButton, mount, pageText, unmountAll } from "./mount"

beforeEach(() => window.localStorage.clear())
afterEach(unmountAll)

const NOTHING: ThemeProgress = { rounds: 0, told: [], counted: [] }
const locked = THEMES.filter(({ rounds }) => rounds > 0)
const first = [...locked].sort((a, b) => a.rounds - b.rounds)[0]

const round = (puzzleId: string, mode: SavedRound["mode"], score = 50): SavedRound => ({
  puzzleId,
  mode,
  score,
  endsAt: 0,
  finished: true,
  foundWords: [],
  completedObjectives: [],
  bonusWords: [],
  comboCount: 0,
  lastWordTime: 0,
})

const makeStore = () => configureStore({ reducer: { game: gameReducer } })
const showResults = (puzzleId: string, score = 40, store = makeStore(), puzzleMode: PuzzleMode = "random") =>
  mount(
    <Provider store={store}>
      <GameOverModal
        score={score}
        foundWords={["cat"]}
        bestWord={null}
        objectives={[]}
        onResetGame={() => {}}
        onDealRandom={() => {}}
        onChooseAnother={() => {}}
        onShowPastDays={() => {}}
        onShare={() => {}}
        puzzleDate={puzzleId}
        puzzleMode={puzzleMode}
      />
    </Provider>,
  )

it("the basic look is the default, and every theme that was free stays free", () => {
  expect(loadTheme()).toBe("tropical")
  expect(THEMES.filter(({ rounds }) => rounds === 0).map(({ id }) => id)).toEqual(["tropical", "sunset", "stormy", "volcanic"])
  expect(Object.keys(BOARD_THEMES).sort()).toEqual(THEMES.map(({ id }) => id).sort())
})

it("neon, every season and two holidays unlock one after the other, and the last by round 30", () => {
  expect(locked.map(({ id }) => id)).toEqual(["landmarks", "neon", "festive", "winter", "spring", "summer", "autumn", "spooky"])
  const steps = locked.map(({ rounds }, index) => rounds - (locked[index - 1]?.rounds ?? 0))
  // Never a long wait for the next one
  expect(steps.every((step) => step >= 1 && step <= 4)).toBe(true)
  expect(locked.at(-1)!.rounds).toBe(30)
})

it("a round counts once towards the themes, also when its results are opened again", () => {
  const once = countRound(NOTHING, "random-1")
  expect(once.rounds).toBe(1)
  expect(countRound(once, "random-1").rounds).toBe(1)
  expect(countRound(once, "random-2").rounds).toBe(2)

  // A past day and this hour's puzzle can still be opened after many random boards
  let progress = countRound(countRound(NOTHING, "2026-12-01"), "2026-12-25-14")
  for (let index = 0; index < 100; index++) progress = countRound(progress, `random-${index}`)
  expect(countRound(progress, "2026-12-01").rounds).toBe(102)
  expect(countRound(progress, "2026-12-25-14").rounds).toBe(102)
})

it("a theme unlocks at its number of rounds, and the player hears it once", () => {
  const before = { ...NOTHING, rounds: first.rounds - 1 }
  expect(nextTheme(before)?.id).toBe(first.id)
  expect(unlockedNews(before)).toEqual([])

  const reached = countRound(before, "random-1")
  expect(unlockedNews(reached).map(({ id }) => id)).toEqual([first.id])
  expect(unlockedNews(countRound(tellNews(reached, unlockedNews(reached)), "random-2"))).toEqual([])

  // Two daily puzzles in a row are two rounds, also when one was opened again as a past day
  const daily = { ...NO_DAILY_STATS, lastPlayed: "2026-12-24", streak: 2, longestStreak: 2 }
  const reopened = [round("2026-12-23", "past"), round("2026-12-24", "daily")]
  expect(earlierProgress(reopened, daily, { ...NO_SCORE_RECORD, past: 50 }).rounds).toBe(2)
})

it("rounds from before themes count, and the first results tell what they unlocked", () => {
  const daily = { ...NO_DAILY_STATS, lastPlayed: "2026-12-24", streak: 4, longestStreak: 4 }
  const rounds = [round("2026-12-23", "daily"), round("2026-12-24", "daily"), round("2026-12-01", "past"), round("2026-12-02", "past", 0)]
  const progress = earlierProgress(rounds, daily, { ...NO_SCORE_RECORD, random: 90 })

  // Four daily puzzles in a row, one past day with a score and at least one random board
  expect(progress.rounds).toBe(6)
  expect(countRound(progress, "2026-12-24").rounds).toBe(6)
  expect(unlockedNews(countRound(progress, "random-1")).map(({ id }) => id)).toContain(first.id)

  // The clock ran out while the page was closed, so the results never came. The other round still runs.
  const now = Date.parse("2026-12-25T12:00:00Z")
  const left = { ...round("2026-12-03", "past"), finished: false, endsAt: now - 1000 }
  const running = { ...round("2026-12-04", "past"), finished: false, endsAt: now + 60_000 }
  expect(earlierProgress([left, running], NO_DAILY_STATS, NO_SCORE_RECORD, now).rounds).toBe(1)
})

it("the progress is noted when the game opens, so a new round is not taken for an earlier one", () => {
  startThemeProgress()
  window.localStorage.setItem(
    "wordArchipelago_dailyRound",
    JSON.stringify({ "2026-12-24": { ...round("2026-12-24", "past") } }),
  )
  expect(loadThemeProgress().rounds).toBe(0)
  expect(saveThemeRound("2026-12-24").progress.rounds).toBe(1)
})

it("damaged progress starts again, and a theme that is not unlocked is not used", () => {
  window.localStorage.setItem("wordArchipelago_themeProgress", '{"rounds":"many"}')
  expect(loadThemeProgress()).toEqual(NOTHING)

  saveTheme(first.id)
  expect(loadTheme()).toBe("tropical")
  for (let index = 0; index < first.rounds; index++) saveThemeRound(`random-${index}`)
  expect(loadTheme()).toBe(first.id)
})

it("the results say how many rounds are left, then offer the theme that was unlocked", async () => {
  for (let index = 0; index < first.rounds - 2; index++) saveThemeRound(`random-${index}`)
  await showResults("random-a")
  expect(pageText()).toContain(`1 more round to unlock the ${first.name} theme`)
  unmountAll()

  // A round without a score does not count
  await showResults("random-b", 0)
  expect(pageText()).not.toContain("unlock")
  unmountAll()

  const store = makeStore()
  await showResults("random-c", 40, store)
  expect(pageText()).toContain(`New theme unlocked: ${first.name}`)
  await click("Use it")
  expect(store.getState().game.theme).toBe(first.id)
  expect(loadTheme()).toBe(first.id)
  expect(findButton("In use")?.disabled).toBe(true)
})

it("news that waits behind the leaderboard question is told when the results are opened again", async () => {
  for (let index = 0; index < first.rounds - 1; index++) saveThemeRound(`random-${index}`)
  const hourly = "2026-12-25-14"
  const news = `New theme unlocked: ${first.name}`

  // The player closes the page at the question: the round counts, but nobody saw the news
  await showResults(hourly, 40, makeStore(), "hourly")
  unmountAll()
  expect(loadThemeProgress()).toMatchObject({ rounds: first.rounds, told: [] })

  const store = makeStore()
  store.dispatch(restoreRound({ ...round(hourly, "hourly", 40), foundWords: ["cat"] }))
  await showResults(hourly, 40, store, "hourly")
  expect(pageText()).toContain(news)
  expect(loadThemeProgress().told).toEqual([first.id])
})

it("a theme added later is news for a player who has enough rounds already", async () => {
  // Saved by the first version, which had no list of themes and has told about Landmarks, the only one then
  window.localStorage.setItem("wordArchipelago_themeProgress", '{"rounds":11,"toldRounds":11,"counted":["random-1"]}')
  await showResults("random-2")
  expect(pageText()).toContain("New theme unlocked: Festive")
  expect(pageText()).toContain("Also unlocked: Neon.")
  expect(loadThemeProgress()).toMatchObject({ rounds: 12, told: ["landmarks", "neon", "festive"] })
  unmountAll()

  await showResults("random-3")
  expect(pageText()).not.toContain("unlocked:")

  // The player closed the first version before its news was on screen
  window.localStorage.setItem("wordArchipelago_themeProgress", '{"rounds":3,"toldRounds":0,"counted":["random-1"]}')
  expect(unlockedNews(loadThemeProgress()).map(({ id }) => id)).toEqual(["landmarks"])
})

it("the picker shows locked themes with what they take, and only unlocked ones can be chosen", async () => {
  const onChoose = vi.fn()
  await mount(<ThemePicker isOpen current="tropical" onChoose={onChoose} />)
  const radio = (id: string) => document.getElementById(`theme-${id}`) as HTMLButtonElement

  for (const { id, name, rounds } of THEMES) {
    expect(pageText()).toContain(name)
    expect(radio(id).disabled).toBe(rounds > 0)
  }
  expect(pageText()).toContain(`${first.rounds} more rounds`)

  await act(async () => radio(first.id).click())
  expect(onChoose).not.toHaveBeenCalled()
  await act(async () => radio("sunset").click())
  expect(onChoose).toHaveBeenCalledWith("sunset")
})
