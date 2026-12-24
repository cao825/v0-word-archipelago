import gameReducer, {
  checkForNewPuzzle,
  endGame,
  resetGameAfterReview,
  startGame,
  tickTimer,
} from "../lib/slices/gameSlice"

// The puzzle changes every hour. These tests pin what may happen to a player
// who is mid-round, or reading their results, when it does. They use the real
// generators so "the board" is the board the player sees.
describe("when the hour changes", () => {
  const BEFORE = new Date(Date.UTC(2026, 11, 22, 14, 59, 0))
  const AFTER = new Date(Date.UTC(2026, 11, 22, 15, 0, 5))

  const letters = (state: ReturnType<typeof gameReducer>) => state.islands.map((i) => i.letter).join("")

  // The reducer's initial state is built at import time, on the real clock, so
  // start a round to put it on the 14:00 puzzle.
  const startRoundBeforeTheHour = () => {
    vi.setSystemTime(BEFORE)
    const state = gameReducer(undefined, startGame())
    return { ...state, foundWords: ["tea"], score: 30 }
  }

  beforeEach(() => vi.useFakeTimers())
  afterEach(() => vi.useRealTimers())

  it("keeps the board, objectives, words and score during a round", () => {
    const playing = startRoundBeforeTheHour()
    vi.setSystemTime(AFTER)

    const state = gameReducer(playing, checkForNewPuzzle())

    expect(state).toEqual(playing)
  })

  it("keeps the results on screen after time runs out", () => {
    const finished = gameReducer({ ...startRoundBeforeTheHour(), roundEndsAt: BEFORE.getTime() }, tickTimer())
    expect(finished.gameOver).toBe(true)
    vi.setSystemTime(AFTER)

    const state = gameReducer(finished, checkForNewPuzzle())

    expect(state).toEqual(finished)
  })

  it("loads the new puzzle when the player leaves the results", () => {
    const finished = gameReducer(startRoundBeforeTheHour(), endGame())
    vi.setSystemTime(AFTER)

    const state = gameReducer(finished, resetGameAfterReview())

    expect(state.gameTimestamp).toBe("2026-12-22-15")
    expect(letters(state)).not.toBe(letters(finished))
    expect(state.score).toBe(0)
    expect(state.foundWords).toEqual([])
  })

  it("loads the new puzzle straight away when nobody is playing", () => {
    const waiting = gameReducer(gameReducer(startRoundBeforeTheHour(), endGame()), resetGameAfterReview())
    expect(waiting.gameTimestamp).toBe("2026-12-22-14")
    vi.setSystemTime(AFTER)

    const state = gameReducer(waiting, checkForNewPuzzle())

    expect(state.gameTimestamp).toBe("2026-12-22-15")
    expect(letters(state)).not.toBe(letters(waiting))
    expect(state.message).toBe("New puzzle available! Press Start to play.")
  })
})
