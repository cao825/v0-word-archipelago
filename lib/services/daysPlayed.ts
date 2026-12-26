import type { DailyStats } from "./dailyStats"
import { isOver, type SavedRound } from "./savedRound"
import type { PuzzleMode } from "../utils/puzzleClock"

/**
 * The days on which the player played a round, as UTC day ids "YYYY-MM-DD", the
 * day of the daily puzzle. Pure: storage lives in lib/utils/daysPlayedStorage.ts.
 */
const DAY_MS = 24 * 60 * 60 * 1000

/** Whether this is the id of a real day. "2026-99-99" has the right shape, but no date can be made from it. */
export const isDayId = (value: unknown): value is string =>
  typeof value === "string" && /^\d{4}-\d{2}-\d{2}$/.test(value) && !Number.isNaN(Date.parse(value))

const dayBefore = (day: string, count: number): string => new Date(Date.parse(day) - count * DAY_MS).toISOString().slice(0, 10)

/** The days plus this one, without repeats, oldest first. Adding a day already there changes nothing. */
export function addDay(days: string[], day: string): string[] {
  return [...new Set([...days, day])].sort()
}

/** Seven entries, oldest first and today last: whether each of those days was played. */
export function lastSevenDays(days: string[], today: string): boolean[] {
  return Array.from({ length: 7 }, (_, index) => days.includes(dayBefore(today, 6 - index)))
}

/**
 * The days known from before this record: the days of the finished daily and hourly rounds
 * saved on the device, and the days of the daily streak. A past day's round is left out,
 * because its id is the day of the puzzle, not the day it was played.
 */
export function earlierDays(rounds: SavedRound[], stats: DailyStats, now: number = Date.now()): string[] {
  const days: string[] = []
  for (const round of rounds) {
    if (!(round.score > 0) || !isOver(round, now)) continue
    if (round.mode === "daily") days.push(round.puzzleId)
    else if (round.mode === "hourly") days.push(round.puzzleId.slice(0, 10))
  }
  if (isDayId(stats.lastPlayed)) {
    for (let back = 0; back < stats.streak; back++) days.push(dayBefore(stats.lastPlayed, back))
  }
  return [...new Set(days)].sort()
}

/**
 * The day a round counts for. A daily or an hourly round counts for its puzzle's own day, as the
 * streak does. A past day's puzzle counts for the day its clock ran out, because its id is the day
 * of the puzzle. A random board has no clock, so it counts for today.
 */
export function dayOfRound(mode: PuzzleMode, puzzleId: string, endsAt: number | null, today: string): string {
  if (mode === "daily" || mode === "hourly") return puzzleId.slice(0, 10)
  return mode === "past" && endsAt ? new Date(endsAt).toISOString().slice(0, 10) : today
}
