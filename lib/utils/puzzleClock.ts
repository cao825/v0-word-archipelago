/**
 * The puzzle clock. Every player gets the same puzzle at the same moment, so
 * puzzles follow UTC, never the player's own time zone.
 */

export type PuzzleMode = "hourly" | "daily"

export const HOUR_MS = 60 * 60 * 1000

const PUZZLE_LENGTH_MS: Record<PuzzleMode, number> = {
  hourly: HOUR_MS,
  daily: 24 * HOUR_MS,
}

/** When the current puzzle started, in epoch milliseconds. */
export function currentPuzzleStart(mode: PuzzleMode, now: number = Date.now()): number {
  return Math.floor(now / PUZZLE_LENGTH_MS[mode]) * PUZZLE_LENGTH_MS[mode]
}

/** Milliseconds until the next puzzle. */
export function msUntilNextPuzzle(mode: PuzzleMode, now: number = Date.now()): number {
  return currentPuzzleStart(mode, now) + PUZZLE_LENGTH_MS[mode] - now
}

/**
 * The current puzzle's id in UTC, which seeds its board: "YYYY-MM-DD-HH" for an
 * hourly puzzle, "YYYY-MM-DD" for a daily one.
 */
export function currentPuzzleId(mode: PuzzleMode, now: number = Date.now()): string {
  return new Date(now).toISOString().slice(0, mode === "hourly" ? 13 : 10).replace("T", "-")
}

/** Time left as "MM:SS", or "H:MM:SS" from one hour up, for the countdowns. */
export function formatCountdown(ms: number): string {
  const totalSeconds = Math.floor(ms / 1000)
  const hours = Math.floor(totalSeconds / 3600)
  const pad = (n: number) => String(n).padStart(2, "0")
  const minutesAndSeconds = `${pad(Math.floor(totalSeconds / 60) % 60)}:${pad(totalSeconds % 60)}`
  return hours > 0 ? `${hours}:${minutesAndSeconds}` : minutesAndSeconds
}
