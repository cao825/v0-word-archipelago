import { isDailyRound, type DailyRound } from "../services/dailyRound"

export const DAILY_ROUND_KEY = "wordArchipelago_dailyRound"

/** Read the last daily round played on this device, or null if there is none. */
export function loadDailyRound(): DailyRound | null {
  if (typeof window === "undefined") return null

  try {
    const saved: unknown = JSON.parse(localStorage.getItem(DAILY_ROUND_KEY) ?? "null")
    return isDailyRound(saved) ? saved : null
  } catch {
    return null
  }
}

/** Save the round, so a reload or another tab finds it. */
export function saveDailyRound(round: DailyRound): void {
  try {
    localStorage.setItem(DAILY_ROUND_KEY, JSON.stringify(round))
  } catch (error) {
    console.error("Could not save the daily puzzle:", error)
  }
}
