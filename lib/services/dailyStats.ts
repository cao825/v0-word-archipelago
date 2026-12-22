/**
 * The daily puzzle's streak and best score. Pure: storage lives in
 * lib/utils/dailyStatsStorage.ts.
 */
export interface DailyStats {
  /** Id of the last daily puzzle finished, "YYYY-MM-DD", or "" for none. */
  lastPlayed: string
  streak: number
  longestStreak: number
  bestScore: number
}

export const NO_DAILY_STATS: DailyStats = { lastPlayed: "", streak: 0, longestStreak: 0, bestScore: 0 }

const DAY_MS = 24 * 60 * 60 * 1000

const daysBetween = (from: string, to: string): number => (Date.parse(to) - Date.parse(from)) / DAY_MS

/** Add a finished daily puzzle. Replaying the same day can only raise the best score. */
export function recordDailyResult(stats: DailyStats, puzzleId: string, score: number): DailyStats {
  const bestScore = Math.max(stats.bestScore, score)
  const daysSinceLast = stats.lastPlayed ? daysBetween(stats.lastPlayed, puzzleId) : Infinity
  if (daysSinceLast <= 0) return { ...stats, bestScore }

  const streak = daysSinceLast === 1 ? stats.streak + 1 : 1
  return { lastPlayed: puzzleId, streak, longestStreak: Math.max(stats.longestStreak, streak), bestScore }
}

/** The streak to show today. It survives until a whole day passes without playing. */
export function currentStreak(stats: DailyStats, todayId: string): number {
  return stats.lastPlayed && daysBetween(stats.lastPlayed, todayId) <= 1 ? stats.streak : 0
}
