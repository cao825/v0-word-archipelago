import gameReducer, { checkForNewPuzzle, endGame, setPuzzleMode, startGame } from "../lib/slices/gameSlice"
import { currentStreak, NO_DAILY_STATS, recordDailyResult } from "../lib/services/dailyStats"
import { loadDailyStats, saveDailyResult } from "../lib/utils/dailyStatsStorage"

const play = (...days: string[]) => days.reduce((stats, day) => recordDailyResult(stats, day, 100), NO_DAILY_STATS)

describe("daily streak", () => {
  it("grows on consecutive days, across months and years", () => {
    expect(play("2026-12-30", "2026-12-31", "2027-01-01").streak).toBe(3)
  })

  it("starts again after a missed day but remembers the longest", () => {
    expect(play("2026-12-20", "2026-12-21", "2026-12-23")).toMatchObject({ streak: 1, longestStreak: 2 })
  })

  it("counts a day once, however often it is replayed", () => {
    const replayed = recordDailyResult(play("2026-12-22"), "2026-12-22", 250)

    expect(replayed).toMatchObject({ streak: 1, bestScore: 250 })
    expect(recordDailyResult(replayed, "2026-12-22", 10).bestScore).toBe(250)
  })

  it("ignores an older day, such as after the device clock moves back", () => {
    expect(recordDailyResult(play("2026-12-22"), "2026-12-01", 5)).toMatchObject({ lastPlayed: "2026-12-22", streak: 1 })
  })

  it("is still alive the day after, and gone the day after that", () => {
    const stats = play("2026-12-21", "2026-12-22")

    expect(currentStreak(stats, "2026-12-22")).toBe(2)
    expect(currentStreak(stats, "2026-12-23")).toBe(2)
    expect(currentStreak(stats, "2026-12-24")).toBe(0)
    expect(currentStreak(NO_DAILY_STATS, "2026-12-22")).toBe(0)
  })
})

describe("saved daily stats", () => {
  beforeEach(() => window.localStorage.clear())

  it("survive a reload", () => {
    saveDailyResult("2026-12-21", 90)
    saveDailyResult("2026-12-22", 70)

    expect(loadDailyStats()).toEqual({ lastPlayed: "2026-12-22", streak: 2, longestStreak: 2, bestScore: 90 })
  })

  it.each(["not json", "null", '{"streak":5}', '{"lastPlayed":"2026-12-22","streak":"9","longestStreak":1,"bestScore":1}'])(
    "treat damaged data as none: %s",
    (damaged) => {
      window.localStorage.setItem("wordArchipelago_daily", damaged)

      expect(loadDailyStats()).toEqual(NO_DAILY_STATS)
    },
  )
})

describe("choosing the daily puzzle", () => {
  const letters = (state: ReturnType<typeof gameReducer>) => state.islands.map((i) => i.letter).join("")

  beforeEach(() => {
    vi.useFakeTimers()
    vi.setSystemTime(Date.UTC(2026, 11, 22, 14, 30))
  })
  afterEach(() => vi.useRealTimers())

  it("shows one board all day", () => {
    const morning = gameReducer(undefined, setPuzzleMode("daily"))
    expect(morning.gameTimestamp).toBe("2026-12-22")

    vi.setSystemTime(Date.UTC(2026, 11, 22, 23, 30))
    expect(gameReducer(morning, checkForNewPuzzle())).toEqual(morning)

    vi.setSystemTime(Date.UTC(2026, 11, 23, 0, 0))
    const nextDay = gameReducer(morning, checkForNewPuzzle())
    expect(nextDay.gameTimestamp).toBe("2026-12-23")
    expect(letters(nextDay)).not.toBe(letters(morning))
  })

  it("goes back to the hourly board", () => {
    const daily = gameReducer(undefined, setPuzzleMode("daily"))

    expect(gameReducer(daily, setPuzzleMode("hourly")).gameTimestamp).toBe("2026-12-22-14")
  })

  it("can't change during a round or on the results screen", () => {
    const playing = gameReducer(undefined, startGame())
    const finished = gameReducer(playing, endGame())

    expect(gameReducer(playing, setPuzzleMode("daily"))).toEqual(playing)
    expect(gameReducer(finished, setPuzzleMode("daily"))).toEqual(finished)
  })
})
