import gameReducer, {
  resetGameAfterReview,
  restoreRound,
  selectIsland,
  startGame,
  submitWord,
  tickTimer,
} from "../lib/slices/gameSlice"
import { isSavedRound, toSavedRound } from "../lib/services/savedRound"

type GameState = ReturnType<typeof gameReducer>

const startRound = (): GameState => ({
  ...gameReducer(undefined, startGame()),
  islands: [
    { id: "c", letter: "C", position: { x: 100, y: 100 }, size: 30, connections: ["a", "t"] },
    { id: "a", letter: "A", position: { x: 200, y: 100 }, size: 30, connections: ["c", "r", "t"] },
    { id: "r", letter: "R", position: { x: 300, y: 100 }, size: 30, connections: ["a", "e"] },
    { id: "e", letter: "E", position: { x: 400, y: 100 }, size: 30, connections: ["r"] },
    { id: "t", letter: "T", position: { x: 150, y: 200 }, size: 30, connections: ["a", "c"], multiplier: 2 },
  ],
  objectives: [
    { id: "length-4", type: "length", description: "Find a 4-letter word", parameter: 4, completed: false },
  ],
})

const playWord = (state: GameState, word: string) => {
  const selected = [...word].reduce((game, id) => gameReducer(game, selectIsland(id)), state)
  return gameReducer(selected, submitWord())
}

beforeEach(() => {
  vi.useFakeTimers()
  vi.setSystemTime(new Date("2026-12-22T14:00:00Z"))
})

afterEach(() => vi.useRealTimers())

it("WORDISLES-T3 a shorter word that scores more is the best word", () => {
  const longWord = playWord(startRound(), "care")
  expect(longWord.completedObjectives).toEqual(["length-4"])
  expect(longWord.bestWord).toEqual({ word: "care", points: 40 })

  const shortWord = playWord(longWord, "cat")
  expect(shortWord.foundWords).toEqual(["care", "cat"])
  expect(shortWord.bestWord).toEqual({ word: "cat", points: 60 })

  const combo = playWord(shortWord, "act")
  expect(combo.bestWord).toEqual({ word: "act", points: 75 })
})

it("keeps the earlier word when the points tie", () => {
  const first = playWord(startRound(), "cat")
  const second = playWord(first, "act")

  expect(second.pointsAnimation.points).toBe(60)
  expect(second.bestWord).toEqual({ word: "cat", points: 60 })
})

it("WORDISLES-T3 a new round clears the best word", () => {
  const playing = playWord(startRound(), "cat")
  const finished = gameReducer({ ...playing, timeLeft: 1 }, tickTimer())
  expect(finished.bestWord).toEqual({ word: "cat", points: 60 })

  const nextRound = gameReducer(finished, startGame())
  expect(nextRound.foundWords).toEqual([])
  expect(nextRound.bestWord).toBeNull()

  const reset = gameReducer(finished, resetGameAfterReview())
  expect(reset.bestWord).toBeNull()
})

it("WORDISLES-T3 the best word survives a reload and never comes from another round", () => {
  const played = playWord(startRound(), "cat")
  const saved = toSavedRound({ ...played, gameOver: true })
  expect(saved?.bestWord).toEqual({ word: "cat", points: 60 })

  const otherRound = playWord(startRound(), "care")
  const restored = gameReducer(otherRound, restoreRound(saved!))
  expect(restored.bestWord).toEqual({ word: "cat", points: 60 })
  expect(restored.foundWords).toEqual(["cat"])

  const { bestWord: _bestWord, ...legacyRound } = saved!
  expect(isSavedRound(legacyRound)).toBe(true)
  expect(gameReducer(otherRound, restoreRound(legacyRound)).bestWord).toBeNull()

  for (const damaged of [
    { word: "", points: 60 },
    { word: "cat", points: -1 },
    { word: "cat", points: Number.NaN },
    { word: 3, points: 60 },
    "cat",
  ]) {
    expect(isSavedRound({ ...saved, bestWord: damaged })).toBe(false)
  }
})

it("WORDISLES-T3 the total score does not change", () => {
  const goal = playWord(startRound(), "care")
  const multiplier = playWord(goal, "cat")
  const combo = playWord(multiplier, "act")

  expect(goal.score).toBe(90)
  expect(multiplier.score).toBe(150)
  expect(combo.score).toBe(225)
})
