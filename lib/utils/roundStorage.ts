import { PAST_DAYS_SHOWN } from "../constants"
import { isOver, isSavedRound, type SavedRound } from "../services/savedRound"
import { currentPuzzleId, pastDailyIds } from "./puzzleClock"

export const ROUNDS_KEY = "wordArchipelago_dailyRound"
const TAB_PUZZLE_KEY = "wordArchipelago_tabPuzzle"

/** The puzzle that this tab played last. It outlives a reload, and other tabs have their own. */
export function loadTabPuzzle(): string | null {
  try {
    return sessionStorage.getItem(TAB_PUZZLE_KEY)
  } catch {
    return null
  }
}

export function saveTabPuzzle(puzzleId: string): void {
  try {
    sessionStorage.setItem(TAB_PUZZLE_KEY, puzzleId)
  } catch (error) {
    console.error("Could not note this tab's puzzle:", error)
  }
}

/** Read the rounds saved on this device, by puzzle id. Damaged ones are left out. */
export function loadRounds(): Record<string, SavedRound> {
  if (typeof window === "undefined") return {}

  try {
    const saved = JSON.parse(localStorage.getItem(ROUNDS_KEY) ?? "{}")
    // The first version kept one round, of a daily puzzle, and not a list by day
    const rounds: unknown[] = typeof saved.puzzleId === "string" ? [{ ...saved, mode: "daily" }] : Object.values(saved)
    return Object.fromEntries(rounds.filter(isSavedRound).map((round) => [round.puzzleId, round]))
  } catch {
    return {}
  }
}

/** Save a round, so a reload or another tab finds it. Drops puzzles that can't be opened any more. */
export function saveRound(round: SavedRound): void {
  // "" sorts before every day, so nothing is dropped if the list were ever empty
  const oldestDay = pastDailyIds(PAST_DAYS_SHOWN).at(-1) ?? ""
  const hour = currentPuzzleId("hourly")
  const rounds = Object.entries({ ...loadRounds(), [round.puzzleId]: round }).filter(([id, saved]) =>
    // A round started just before the hour turned is still being played
    saved.mode === "hourly" ? id === hour || !isOver(saved) : id >= oldestDay,
  )
  try {
    localStorage.setItem(ROUNDS_KEY, JSON.stringify(Object.fromEntries(rounds)))
  } catch (error) {
    console.error("Could not save the round:", error)
  }
}
