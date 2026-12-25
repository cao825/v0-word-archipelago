import { act } from "react"
import { configureStore } from "@reduxjs/toolkit"
import { Provider } from "react-redux"
import { BOARD_THEMES } from "../components/board-themes"
import GameOverModal from "../components/game-over-modal"
import ThemePicker from "../components/theme-picker"
import { NO_DAILY_STATS } from "../lib/services/dailyStats"
import type { SavedRound } from "../lib/services/savedRound"
import { NO_SCORE_RECORD } from "../lib/services/scoreRecord"
import { countRound, earlierProgress, nextTheme, THEMES, type ThemeProgress } from "../lib/services/themes"
import gameReducer from "../lib/slices/gameSlice"
import { loadTheme, loadThemeProgress, saveTheme, saveThemeRound, startThemeProgress } from "../lib/utils/themeStorage"
import { click, findButton, mount, pageText, unmountAll } from "./mount"

beforeEach(() => window.localStorage.clear())
afterEach(unmountAll)

const NOTHING: ThemeProgress = { rounds: 0, toldRounds: 0, counted: [] }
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
const showResults = (puzzleId: string, score = 40, store = makeStore()) =>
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
        puzzleMode="random"
      />
    </Provider>,
  )

it("the basic look is the default, and every theme that was free stays free", () => {
  expect(loadTheme()).toBe("tropical")
  expect(THEMES.filter(({ rounds }) => rounds === 0).map(({ id }) => id)).toEqual(["tropical", "sunset", "stormy", "volcanic"])
  expect(Object.keys(BOARD_THEMES).sort()).toEqual(THEMES.map(({ id }) => id).sort())
})

it("a round counts once towards the themes, also when its results are opened again", () => {
  const once = countRound(NOTHING, "random-1")
  expect(once.progress.rounds).toBe(1)
  expect(countRound(once.progress, "random-1").progress.rounds).toBe(1)
  expect(countRound(once.progress, "random-2").progress.rounds).toBe(2)
})

it("a theme unlocks at its number of rounds, and the player hears it once", () => {
  const before = { ...NOTHING, rounds: first.rounds - 1, toldRounds: first.rounds - 1 }
  expect(nextTheme(before)?.id).toBe(first.id)

  const reached = countRound(before, "random-1")
  expect(reached.unlocked.map(({ id }) => id)).toContain(first.id)
  expect(countRound(reached.progress, "random-2").unlocked.map(({ id }) => id)).not.toContain(first.id)
})

it("rounds from before themes count, and the first results tell what they unlocked", () => {
  const daily = { ...NO_DAILY_STATS, lastPlayed: "2026-12-24", streak: 2, longestStreak: 4 }
  const rounds = [round("2026-12-23", "daily"), round("2026-12-24", "daily"), round("2026-12-01", "past"), round("2026-12-02", "past", 0)]
  const progress = earlierProgress(rounds, daily, { ...NO_SCORE_RECORD, random: 90 })

  // Four daily puzzles in a row, one past day with a score and at least one random board
  expect(progress.rounds).toBe(6)
  expect(countRound(progress, "2026-12-24").progress.rounds).toBe(6)
  expect(countRound(progress, "random-1").unlocked.map(({ id }) => id)).toContain(first.id)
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
