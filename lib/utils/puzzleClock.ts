/**
 * The puzzle clock. Every player gets the same puzzle at the same moment, so
 * puzzles follow UTC, never the player's own time zone.
 */

export const HOUR_MS = 60 * 60 * 1000

/** When the current hourly puzzle started, in epoch milliseconds. */
export function currentPuzzleStart(now: number = Date.now()): number {
  return Math.floor(now / HOUR_MS) * HOUR_MS
}

/** Milliseconds until the next hourly puzzle. */
export function msUntilNextPuzzle(now: number = Date.now()): number {
  return currentPuzzleStart(now) + HOUR_MS - now
}

/** The current hourly puzzle's id, "YYYY-MM-DD-HH" in UTC. It seeds the board. */
export function currentPuzzleId(now: number = Date.now()): string {
  return new Date(now).toISOString().slice(0, 13).replace("T", "-")
}

/** Time left as two-digit minutes and seconds, for the countdowns. */
export function formatCountdown(ms: number): string {
  const totalSeconds = Math.floor(ms / 1000)
  const pad = (n: number) => String(n).padStart(2, "0")
  return `${pad(Math.floor(totalSeconds / 60))}:${pad(totalSeconds % 60)}`
}
