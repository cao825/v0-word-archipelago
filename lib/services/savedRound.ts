import { GAME_DURATION_SECONDS } from "../constants"
import type { BestWord, GameState } from "../slices/gameSlice"

/**
 * The one round of a puzzle, as saved on the device. The board is not
 * saved: the puzzle id builds it again. Pure: storage lives in
 * lib/utils/roundStorage.ts.
 */
export interface SavedRound {
  puzzleId: string
  /** "daily" when it was played on its own day, which is what counts for the streak. */
  mode: "hourly" | "daily" | "past"
  /**
   * When the clock runs out, in epoch milliseconds. It keeps running while the page
   * is closed. 0 for a finished hourly round saved before hourly rounds kept their end.
   */
  endsAt: number
  /** True once the player has reached the results. */
  finished: boolean
  score: number
  foundWords: string[]
  /** The highest-scoring word, absent on rounds saved before this field existed. */
  bestWord?: BestWord | null
  completedObjectives: string[]
  bonusWords: string[]
  comboCount: number
  lastWordTime: number
}

/**
 * The round to save, or null for none. A shared puzzle's round is saved from its start,
 * so it can't be restarted. A random one never is, because its board doesn't come back.
 */
export function toSavedRound(game: GameState): SavedRound | null {
  if (game.puzzleMode === "random") return null
  if (!game.gameOver && !game.gameActive) return null

  return {
    puzzleId: game.gameTimestamp,
    mode: game.puzzleMode,
    endsAt: game.roundEndsAt ?? 0,
    finished: game.gameOver,
    score: game.score,
    foundWords: game.foundWords,
    bestWord: game.bestWord,
    completedObjectives: game.completedObjectives,
    bonusWords: game.bonusWords,
    comboCount: game.comboCount,
    lastWordTime: game.lastWordTime,
  }
}

/** Whole seconds left on the round's clock. Setting the device clock back can't add to a full round. */
export function secondsLeft(endsAt: number, now: number = Date.now()): number {
  return Math.min(GAME_DURATION_SECONDS, Math.max(0, Math.ceil((endsAt - now) / 1000)))
}

/** Whether the round is over, even if the player left before the results. */
export const isOver = (round: SavedRound, now: number = Date.now()): boolean =>
  round.finished || secondsLeft(round.endsAt, now) === 0

/**
 * The round that opening the game should go straight back to: its clock is still
 * running, or it is a current puzzle's and ran out before the player saw the results.
 * When there are several, the one that this tab was playing comes first.
 */
export function roundToResume(
  rounds: SavedRound[],
  currentIds: string[],
  now: number = Date.now(),
  tabPuzzleId: string | null = null,
): SavedRound | undefined {
  const unfinished = rounds
    .filter((round) => !round.finished && (!isOver(round, now) || currentIds.includes(round.puzzleId)))
    .sort((a, b) => b.endsAt - a.endsAt)
  return unfinished.find((round) => round.puzzleId === tabPuzzleId) ?? unfinished[0]
}

const isCount = (value: unknown): boolean => Number.isFinite(value) && (value as number) >= 0
const isTextList = (value: unknown): boolean => Array.isArray(value) && value.every((item) => typeof item === "string")
const isBestWord = (value: unknown): value is BestWord | null =>
  value === null ||
  (typeof value === "object" &&
    value !== null &&
    typeof (value as Record<string, unknown>).word === "string" &&
    (value as Record<string, unknown>).word !== "" &&
    isCount((value as Record<string, unknown>).points))

/** Check data read from storage, which may be damaged or from another version. */
export function isSavedRound(value: unknown): value is SavedRound {
  if (typeof value !== "object" || value === null) return false

  const round = value as Record<keyof SavedRound, unknown>
  return (
    typeof round.puzzleId === "string" &&
    (round.mode === "hourly"
      ? /^\d{4}-\d{2}-\d{2}-\d{2}$/.test(round.puzzleId)
      : (round.mode === "daily" || round.mode === "past") && /^\d{4}-\d{2}-\d{2}$/.test(round.puzzleId)) &&
    typeof round.finished === "boolean" &&
    [round.endsAt, round.score, round.comboCount, round.lastWordTime].every(isCount) &&
    [round.foundWords, round.completedObjectives, round.bonusWords].every(isTextList) &&
    (round.bestWord === undefined || isBestWord(round.bestWord))
  )
}
