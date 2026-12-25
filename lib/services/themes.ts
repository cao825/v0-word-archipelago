import { PAST_DAYS_SHOWN } from "../constants"
import { isDayInStreak, type DailyStats } from "./dailyStats"
import { isOver, type SavedRound } from "./savedRound"
import type { ScoreRecord } from "./scoreRecord"

/**
 * The looks of the game, and the rounds that unlock them. A theme changes only the look. Pure:
 * storage lives in lib/utils/themeStorage.ts.
 */
export type GameTheme =
  | "tropical"
  | "sunset"
  | "stormy"
  | "volcanic"
  | "landmarks"
  | "neon"
  | "festive"
  | "winter"
  | "spring"
  | "summer"
  | "autumn"
  | "spooky"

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
  { id: "neon", name: "Neon", rounds: 7 },
  { id: "festive", name: "Festive", rounds: 10 },
  { id: "winter", name: "Winter", rounds: 14 },
  { id: "spring", name: "Spring", rounds: 18 },
  { id: "summer", name: "Summer", rounds: 22 },
  { id: "autumn", name: "Autumn", rounds: 26 },
  { id: "spooky", name: "Spooky", rounds: 30 },
]

/** The first version saved a number of rounds instead of names, and had one theme to unlock. */
export const toldByFirstVersion = (toldRounds: number): GameTheme[] => (toldRounds >= 3 ? ["landmarks"] : [])

export const DEFAULT_THEME: GameTheme = THEMES[0].id

/** What the player did towards themes, as saved on the device. */
export interface ThemeProgress {
  /** Rounds with a score. */
  rounds: number
  /** The unlocked themes that the player was told about. By name, so that a theme added later is news too. */
  told: GameTheme[]
  /** The puzzles counted last, so that results opened again do not count twice. */
  counted: string[]
}

/** Only the newest days can be opened again, and of the hourly puzzles only the one of this hour. */
const DAYS_KEPT = PAST_DAYS_SHOWN + 10
const HOURS_KEPT = 5
const RANDOM_KEPT = 5

const isDay = (puzzleId: string) => /^\d{4}-\d{2}-\d{2}$/.test(puzzleId)
const isHour = (puzzleId: string) => /^\d{4}-\d{2}-\d{2}-\d{2}$/.test(puzzleId)

/** The counted puzzles to remember. Each kind has its own places, so that no other kind can push it out. */
function toRemember(puzzleIds: string[]): string[] {
  return [
    ...puzzleIds.filter(isDay).sort().slice(-DAYS_KEPT),
    ...puzzleIds.filter(isHour).sort().slice(-HOURS_KEPT),
    ...puzzleIds.filter((id) => !isDay(id) && !isHour(id)).slice(-RANDOM_KEPT),
  ]
}

export const isUnlocked = (theme: ThemeInfo, progress: ThemeProgress): boolean => progress.rounds >= theme.rounds

/** The theme that the player unlocks next, or undefined when they have them all. */
export const nextTheme = (progress: ThemeProgress): ThemeInfo | undefined =>
  THEMES.filter((theme) => !isUnlocked(theme, progress)).sort((a, b) => a.rounds - b.rounds)[0]

/**
 * What a player who was here before themes had done already, as far as the device tells. It counts
 * low: rounds that left no trace are not guessed.
 */
export function earlierProgress(
  rounds: SavedRound[],
  daily: DailyStats,
  record: ScoreRecord,
  now: number = Date.now(),
): ThemeProgress {
  // The player may have left before the results, so the clock decides whether a round is over
  const counted = rounds.filter((round) => isOver(round, now) && round.score > 0).map(({ puzzleId }) => puzzleId)
  // A daily puzzle opened again on a later day is saved as a past one, and is still part of the streak
  const daysOutsideStreak = counted.filter((id) => isDay(id) && !isDayInStreak(daily, id)).length
  const atLeastOne = (best: number) => (best > 0 ? 1 : 0)
  return {
    rounds:
      Math.max(daily.streak + daysOutsideStreak, daily.longestStreak, atLeastOne(record.past)) +
      Math.max(counted.filter(isHour).length, atLeastOne(record.hourly)) +
      atLeastOne(record.random),
    told: [],
    counted: toRemember(counted),
  }
}

/** Add a round with a score, once for each puzzle. */
export function countRound(progress: ThemeProgress, puzzleId: string): ThemeProgress {
  if (progress.counted.includes(puzzleId)) return progress
  return { ...progress, rounds: progress.rounds + 1, counted: toRemember([...progress.counted, puzzleId]) }
}

/** The themes that the player has unlocked and was not told about yet. */
export const unlockedNews = (progress: ThemeProgress): ThemeInfo[] =>
  THEMES.filter((theme) => theme.rounds > 0 && isUnlocked(theme, progress) && !progress.told.includes(theme.id))

/** The player was told about these themes. */
export const tellNews = (progress: ThemeProgress, themes: ThemeInfo[]): ThemeProgress => ({
  ...progress,
  told: [...new Set([...progress.told, ...themes.map(({ id }) => id)])],
})
