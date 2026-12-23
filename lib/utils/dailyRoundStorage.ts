import { PAST_DAYS_SHOWN } from "../constants"
import { isDailyRound, type DailyRound } from "../services/dailyRound"
import { pastDailyIds } from "./puzzleClock"

export const DAILY_ROUND_KEY = "wordArchipelago_dailyRound"

/** Read the rounds saved on this device, by puzzle id. Damaged ones are left out. */
export function loadDailyRounds(): Record<string, DailyRound> {
  if (typeof window === "undefined") return {}

  try {
    const saved = JSON.parse(localStorage.getItem(DAILY_ROUND_KEY) ?? "{}")
    // The first version kept one round, of a daily puzzle, and not a list by day
    const rounds: unknown[] = typeof saved.puzzleId === "string" ? [{ ...saved, mode: "daily" }] : Object.values(saved)
    return Object.fromEntries(rounds.filter(isDailyRound).map((round) => [round.puzzleId, round]))
  } catch {
    return {}
  }
}

/** Save a round, so a reload or another tab finds it. Drops days that can't be opened any more. */
export function saveDailyRound(round: DailyRound): void {
  // "" sorts before every day, so nothing is dropped if the list were ever empty
  const oldestDay = pastDailyIds(PAST_DAYS_SHOWN).at(-1) ?? ""
  const rounds = Object.entries({ ...loadDailyRounds(), [round.puzzleId]: round })
  try {
    localStorage.setItem(DAILY_ROUND_KEY, JSON.stringify(Object.fromEntries(rounds.filter(([day]) => day >= oldestDay))))
  } catch (error) {
    console.error("Could not save the daily puzzle:", error)
  }
}
