import { addDay, earlierDays, isDayId } from "../services/daysPlayed"
import { loadDailyStats } from "./dailyStatsStorage"
import { loadRounds } from "./roundStorage"

const DAYS_PLAYED_KEY = "wordArchipelago_daysPlayed"

/**
 * Read the days played on this device. With no record, or a damaged one, they are the days
 * known from the saved rounds and the streak. Damaged entries in a list are left out.
 */
export function loadDaysPlayed(): string[] {
  if (typeof window === "undefined") return []

  let saved: unknown
  try {
    saved = JSON.parse(localStorage.getItem(DAYS_PLAYED_KEY) ?? "null")
  } catch {
    saved = null
  }
  if (!Array.isArray(saved)) return earlierDays(Object.values(loadRounds()), loadDailyStats())
  return [...new Set(saved.filter(isDayId))].sort()
}

function saveDays(days: string[]): void {
  try {
    localStorage.setItem(DAYS_PLAYED_KEY, JSON.stringify(days))
  } catch (error) {
    console.error("Could not save the days played:", error)
  }
}

/** Save a day as played on this device and return the days played. Saving a day again changes nothing. */
export function saveDayPlayed(day: string): string[] {
  const days = addDay(loadDaysPlayed(), day)
  saveDays(days)
  return days
}

/**
 * Add the days known from the saved rounds and the streak. Run when the page opens, before anything
 * can clear them: a new daily restarts the streak, and a new round drops old hourly rounds.
 */
export function keepEarlierDays(): void {
  const saved = loadDaysPlayed()
  const days = earlierDays(Object.values(loadRounds()), loadDailyStats()).reduce(addDay, saved)
  if (days.length > 0) saveDays(days)
}
