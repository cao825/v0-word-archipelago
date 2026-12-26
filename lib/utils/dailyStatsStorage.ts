import { MAX_STREAK_DAYS } from "../constants"
import { NO_DAILY_STATS, recordDailyResult, type DailyStats } from "../services/dailyStats"
import { isDayId } from "../services/daysPlayed"

const DAILY_STATS_KEY = "wordArchipelago_daily"

const isCount = (value: unknown): value is number => Number.isInteger(value) && (value as number) >= 0

/**
 * Read the stats saved on this device. Anything missing or damaged counts as none. That includes a
 * day that is not a date and a streak too long to be real: the days played are counted back from both.
 */
export function loadDailyStats(): DailyStats {
  if (typeof window === "undefined") return NO_DAILY_STATS

  try {
    const saved = JSON.parse(localStorage.getItem(DAILY_STATS_KEY) ?? "null")
    const valid =
      saved &&
      isDayId(saved.lastPlayed) &&
      isCount(saved.streak) &&
      saved.streak <= MAX_STREAK_DAYS &&
      isCount(saved.longestStreak) &&
      isCount(saved.bestScore)
    return valid ? saved : NO_DAILY_STATS
  } catch {
    return NO_DAILY_STATS
  }
}

/** Save a finished daily puzzle on this device and return the new stats. */
export function saveDailyResult(puzzleId: string, score: number): DailyStats {
  const stats = recordDailyResult(loadDailyStats(), puzzleId, score)
  try {
    localStorage.setItem(DAILY_STATS_KEY, JSON.stringify(stats))
  } catch (error) {
    console.error("Could not save the daily puzzle result:", error)
  }
  return stats
}
