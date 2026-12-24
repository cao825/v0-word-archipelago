import { NextResponse } from "next/server"
import { newRoundTicket, readRoundTicket, ROUND_COOKIE, writeRoundTicket } from "@/lib/server/roundTicket"
import { HOUR_MS, currentPuzzleId } from "@/lib/utils/puzzleClock"

/** How far a player's clock may be from the server's when the hour turns. */
const CLOCK_DIFFERENCE_MS = 60_000
/** Long enough for a round that starts just before the hour turns; an older ticket proves nothing. */
const ROUND_COOKIE_LIFETIME_MS = 2 * HOUR_MS

/**
 * Notes the start of an hourly round, and answers how long ago this browser first started
 * it. A second try at the same puzzle keeps the first start.
 */
export async function POST(request: Request) {
  const body: unknown = await request.json().catch(() => null)
  const puzzleId = (body as { puzzle_id?: unknown } | null)?.puzzle_id
  const now = Date.now()
  const openPuzzles = [-CLOCK_DIFFERENCE_MS, 0, CLOCK_DIFFERENCE_MS].map((ms) => currentPuzzleId("hourly", now + ms))
  if (typeof puzzleId !== "string" || !openPuzzles.includes(puzzleId)) {
    return NextResponse.json({ error: "puzzle_id must be the current hourly puzzle" }, { status: 400 })
  }

  const earlier = readRoundTicket(request.headers.get("cookie"))
  if (earlier?.puzzleId === puzzleId) {
    return NextResponse.json({ elapsed_ms: Math.max(0, now - earlier.startedAt) })
  }

  const ticket = writeRoundTicket(newRoundTicket(puzzleId, now))
  // No leaderboard here, as on a developer's computer: the round needs no ticket
  if (ticket === null) return NextResponse.json({ elapsed_ms: 0 })

  const response = NextResponse.json({ elapsed_ms: 0 })
  response.cookies.set(ROUND_COOKIE, ticket, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "strict",
    path: "/api",
    maxAge: ROUND_COOKIE_LIFETIME_MS / 1000,
  })
  return response
}
