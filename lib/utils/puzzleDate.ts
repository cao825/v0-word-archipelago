/**
 * The date and hour of a puzzle in the player's own time zone, for people to read.
 * @param timestamp - A puzzle timestamp, "YYYY-MM-DD-HH" in UTC. `new Date()` can't parse this.
 */
export function formatPuzzleDate(timestamp: string): string {
  const match = /^(\d{4})-(\d{2})-(\d{2})-(\d{2})$/.exec(timestamp)
  if (!match) return ""

  const [year, month, day, hour] = match.slice(1).map(Number)
  return new Date(Date.UTC(year, month - 1, day, hour)).toLocaleString("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
    hour: "numeric",
    minute: "2-digit",
  })
}
