import { addDay, earlierDays, isDayId } from "../services/daysPlayed"
import { loadDailyStats } from "./dailyStatsStorage"
import { currentPuzzleId } from "./puzzleClock"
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

/** Save today as played on this device and return the days played. Saving a day again changes nothing. */
export function saveDayPlayed(day: string = currentPuzzleId("daily")): string[] {
  const days = addDay(loadDaysPlayed(), day)
  try {
    localStorage.setItem(DAYS_PLAYED_KEY, JSON.stringify(days))
  } catch (error) {
    console.error("Could not save the days played:", error)
  }
  return days
}
