import { GAME_DURATION_SECONDS } from "../constants"
import type { GameState } from "../slices/gameSlice"

/**
 * The one round of a daily puzzle, as saved on the device. The board is not
 * saved: the puzzle id builds it again. Pure: storage lives in
 * lib/utils/dailyRoundStorage.ts.
 */
export interface DailyRound {
  puzzleId: string
  /** When the clock runs out, in epoch milliseconds. It keeps running while the page is closed. */
  endsAt: number
  /** True once the player has reached the results. */
  finished: boolean
  score: number
  foundWords: string[]
  completedObjectives: string[]
  bonusWords: string[]
  comboCount: number
  lastWordTime: number
}

/** The round to save, or null when no daily round is on the board. */
export function toDailyRound(game: GameState): DailyRound | null {
  if (game.roundEndsAt === null || !(game.gameActive || game.gameOver)) return null

  return {
    puzzleId: game.gameTimestamp,
    endsAt: game.roundEndsAt,
    finished: game.gameOver,
    score: game.score,
    foundWords: game.foundWords,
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

/**
 * Whether opening the game should go straight back to this round: its clock is
 * still running, or it ran out today before the player saw the results.
 */
export function shouldResume(round: DailyRound, todayId: string, now: number = Date.now()): boolean {
  if (round.finished) return false
  return secondsLeft(round.endsAt, now) > 0 || round.puzzleId === todayId
}

const isCount = (value: unknown): boolean => Number.isFinite(value) && (value as number) >= 0
const isTextList = (value: unknown): boolean => Array.isArray(value) && value.every((item) => typeof item === "string")

/** Check data read from storage, which may be damaged or from another version. */
export function isDailyRound(value: unknown): value is DailyRound {
  if (typeof value !== "object" || value === null) return false

  const round = value as Record<keyof DailyRound, unknown>
  return (
    typeof round.puzzleId === "string" &&
    /^\d{4}-\d{2}-\d{2}$/.test(round.puzzleId) &&
    typeof round.finished === "boolean" &&
    [round.endsAt, round.score, round.comboCount, round.lastWordTime].every(isCount) &&
    [round.foundWords, round.completedObjectives, round.bonusWords].every(isTextList)
  )
}
