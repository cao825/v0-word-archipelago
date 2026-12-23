/**
 * The puzzle clock. Every player gets the same puzzle at the same moment, so
 * puzzles follow UTC, never the player's own time zone.
 */

/** Puzzles that the clock replaces. */
export type ClockMode = "hourly" | "daily"

<<<<<<< HEAD
/**
 * "past" is the daily puzzle of an earlier day, chosen by the player. "random"
 * is a board that nobody else gets.
 */
export type PuzzleMode = ClockMode | "past" | "random"

export const isClockMode = (mode: PuzzleMode): mode is ClockMode => mode === "hourly" || mode === "daily"

/** A day's puzzle, which is played in one go: no reset, and a clock that keeps running. */
export const isDayMode = (mode: PuzzleMode): mode is "daily" | "past" => mode === "daily" || mode === "past"
=======
/** "past" is the daily puzzle of an earlier day, chosen by the player. */
export type PuzzleMode = ClockMode | "past"

export const isClockMode = (mode: PuzzleMode): mode is ClockMode => mode !== "past"
>>>>>>> origin/main

export const HOUR_MS = 60 * 60 * 1000

const PUZZLE_LENGTH_MS: Record<ClockMode, number> = {
  hourly: HOUR_MS,
  daily: 24 * HOUR_MS,
}

/** When the current puzzle started, in epoch milliseconds. */
export function currentPuzzleStart(mode: ClockMode, now: number = Date.now()): number {
  return Math.floor(now / PUZZLE_LENGTH_MS[mode]) * PUZZLE_LENGTH_MS[mode]
}

/** Milliseconds until the next puzzle. */
export function msUntilNextPuzzle(mode: ClockMode, now: number = Date.now()): number {
  return currentPuzzleStart(mode, now) + PUZZLE_LENGTH_MS[mode] - now
}

/**
 * The current puzzle's id in UTC, which seeds its board: "YYYY-MM-DD-HH" for an
 * hourly puzzle, "YYYY-MM-DD" for a daily one.
 */
export function currentPuzzleId(mode: ClockMode, now: number = Date.now()): string {
  return new Date(now).toISOString().slice(0, mode === "hourly" ? 13 : 10).replace("T", "-")
}

/** The ids of the daily puzzles before today's, newest first. */
export function pastDailyIds(count: number, now: number = Date.now()): string[] {
  return Array.from({ length: count }, (_, index) => currentPuzzleId("daily", now - (index + 1) * PUZZLE_LENGTH_MS.daily))
}

/** Time left as "MM:SS", or "H:MM:SS" from one hour up, for the countdowns. */
export function formatCountdown(ms: number): string {
  const totalSeconds = Math.floor(ms / 1000)
  const hours = Math.floor(totalSeconds / 3600)
  const pad = (n: number) => String(n).padStart(2, "0")
  const minutesAndSeconds = `${pad(Math.floor(totalSeconds / 60) % 60)}:${pad(totalSeconds % 60)}`
  return hours > 0 ? `${hours}:${minutesAndSeconds}` : minutesAndSeconds
}
