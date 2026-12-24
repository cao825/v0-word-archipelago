import { LEADERBOARD_REQUEST_TIMEOUT_MS, ROUND_CLAIM_RETRY_MS } from "../constants"

/**
 * Tell the server that this browser has started the hourly puzzle, which its score needs
 * to reach the shared leaderboard. Resolves to how long ago the browser first started it,
 * in milliseconds, or null when the server can't be reached: the round is played anyway.
 */
export async function claimRound(puzzleId: string): Promise<number | null> {
  for (const wait of [0, ...ROUND_CLAIM_RETRY_MS]) {
    if (wait > 0) await new Promise((resolve) => setTimeout(resolve, wait))
    try {
      const response = await fetch("/api/round", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ puzzle_id: puzzleId }),
        signal: AbortSignal.timeout(LEADERBOARD_REQUEST_TIMEOUT_MS),
      })
      if (response.ok) {
        const { elapsed_ms: elapsedMs } = await response.json()
        return typeof elapsedMs === "number" && elapsedMs >= 0 ? elapsedMs : null
      }
      // The server understood and said no: asking again won't change that
      if (response.status < 500) return null
    } catch {
      // Offline or too slow: try again
    }
  }
  return null
}
