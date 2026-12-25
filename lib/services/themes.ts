import type { DailyStats } from "./dailyStats"
import type { SavedRound } from "./savedRound"
import type { ScoreRecord } from "./scoreRecord"

/**
 * The looks of the game, and the rounds that unlock them. A theme changes only the look. Pure:
 * storage lives in lib/utils/themeStorage.ts.
 */
export type GameTheme = "tropical" | "sunset" | "stormy" | "volcanic" | "landmarks"

export interface ThemeInfo {
  id: GameTheme
  name: string
  /** How many rounds a player must have scored in to use it, 0 for a theme that everyone has. */
  rounds: number
}

/** In the order in which they are shown and unlocked. The first one is the default. */
export const THEMES: readonly ThemeInfo[] = [
  { id: "tropical", name: "Tropical", rounds: 0 },
  { id: "sunset", name: "Sunset", rounds: 0 },
  { id: "stormy", name: "Stormy", rounds: 0 },
  { id: "volcanic", name: "Volcanic", rounds: 0 },
  { id: "landmarks", name: "Landmarks", rounds: 3 },
]

export const DEFAULT_THEME: GameTheme = THEMES[0].id

/** What the player did towards themes, as saved on the device. */
export interface ThemeProgress {
  /** Rounds with a score. */
  rounds: number
  /** Up to which number of rounds the player was told what they unlocked. */
  toldRounds: number
  /** The puzzles counted last, so that results opened again do not count twice. */
  counted: string[]
}

/** More than the number of past days that can be opened, so that none of them counts twice. */
const COUNTED_KEPT = 60

export const isUnlocked = (theme: ThemeInfo, progress: ThemeProgress): boolean => progress.rounds >= theme.rounds

/** The theme that the player unlocks next, or undefined when they have them all. */
export const nextTheme = (progress: ThemeProgress): ThemeInfo | undefined =>
  THEMES.filter((theme) => !isUnlocked(theme, progress)).sort((a, b) => a.rounds - b.rounds)[0]

/**
 * What a player who was here before themes had done already, as far as the device tells. It counts
 * low: rounds that left no trace are not guessed.
 */
export function earlierProgress(rounds: SavedRound[], daily: DailyStats, record: ScoreRecord): ThemeProgress {
  const scored = rounds.filter(({ finished, score }) => finished && score > 0)
  const count = (mode: SavedRound["mode"]) => scored.filter((round) => round.mode === mode).length
  return {
    rounds:
      Math.max(count("daily"), daily.longestStreak) +
      Math.max(count("past"), record.past > 0 ? 1 : 0) +
      Math.max(count("hourly"), record.hourly > 0 ? 1 : 0) +
      (record.random > 0 ? 1 : 0),
    toldRounds: 0,
    counted: scored.map(({ puzzleId }) => puzzleId).slice(-COUNTED_KEPT),
  }
}

/** Add a round with a score, once for each puzzle, and say which themes the player should hear about. */
export function countRound(progress: ThemeProgress, puzzleId: string): { progress: ThemeProgress; unlocked: ThemeInfo[] } {
  const isNew = !progress.counted.includes(puzzleId)
  const rounds = progress.rounds + (isNew ? 1 : 0)
  return {
    progress: {
      rounds,
      toldRounds: rounds,
      counted: isNew ? [...progress.counted, puzzleId].slice(-COUNTED_KEPT) : progress.counted,
    },
    unlocked: THEMES.filter((theme) => theme.rounds > progress.toldRounds && theme.rounds <= rounds),
  }
}
