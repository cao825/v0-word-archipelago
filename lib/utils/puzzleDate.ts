const RANDOM_ID_PREFIX = "random-"

/** An id that no board has had, for a random puzzle. */
export const createRandomPuzzleId = (): string => RANDOM_ID_PREFIX + crypto.randomUUID()

/**
 * A puzzle's date for people to read, or "Random puzzle", which has none. An hourly puzzle's time is shown in the
 * player's own time zone. A daily puzzle keeps its UTC date everywhere, so
 * friends comparing results see the same date.
 * @param puzzleId - "YYYY-MM-DD-HH" or "YYYY-MM-DD", in UTC, or a random puzzle's id. `new Date()` can't parse the first.
 */
export function formatPuzzleDate(puzzleId: string): string {
  if (puzzleId.startsWith(RANDOM_ID_PREFIX)) return "Random puzzle"

  const match = /^(\d{4})-(\d{2})-(\d{2})(?:-(\d{2}))?$/.exec(puzzleId)
  if (!match) return ""

  const [year, month, day, hour] = match.slice(1).map(Number)
  const date: Intl.DateTimeFormatOptions = { month: "short", day: "numeric", year: "numeric" }
  if (match[4] === undefined) {
    return new Date(Date.UTC(year, month - 1, day)).toLocaleDateString("en-US", { ...date, timeZone: "UTC" })
  }
  return new Date(Date.UTC(year, month - 1, day, hour)).toLocaleString("en-US", {
    ...date,
    hour: "numeric",
    minute: "2-digit",
  })
}
