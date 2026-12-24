import { createHmac, randomUUID, timingSafeEqual } from "node:crypto"
import { keyPrefix } from "../redis/client"

/**
 * Proof of when a browser first started an hourly puzzle. It lives in a cookie that page
 * scripts can't read, signed so that it can't be changed, and names no player: the server
 * keeps nothing about a round until its score is sent.
 *
 * It holds for one browser. Someone who clears their cookies or opens another browser is a
 * new player to the game, because there are no accounts.
 */
export interface RoundTicket {
  puzzleId: string
  roundId: string
  /** When the server first heard of the round, in epoch milliseconds. */
  startedAt: number
}

export const ROUND_COOKIE = "wordisles_round"

const TICKET = /^(\d{4}-\d{2}-\d{2}-\d{2})\.([0-9a-f-]{36})\.(\d{1,15})\.([0-9a-f]{64})$/

// The leaderboard's own secret signs the ticket, so without a leaderboard there are no tickets.
// The prefix keeps a preview site's tickets off the live board.
function sign(text: string): string | null {
  const secret = process.env.KV_REST_API_TOKEN
  if (!secret) return null
  return createHmac("sha256", secret).update(`${keyPrefix}round-ticket:${text}`).digest("hex")
}

export const newRoundTicket = (puzzleId: string, now: number): RoundTicket => ({
  puzzleId,
  roundId: randomUUID(),
  startedAt: now,
})

/** The cookie's value, or null when this server has no leaderboard. */
export function writeRoundTicket({ puzzleId, roundId, startedAt }: RoundTicket): string | null {
  const text = `${puzzleId}.${roundId}.${startedAt}`
  const signature = sign(text)
  return signature && `${text}.${signature}`
}

/** The ticket in a Cookie header, or null when there is none or it was changed. */
export function readRoundTicket(cookieHeader: string | null): RoundTicket | null {
  const value = cookieHeader
    ?.split(";")
    .map((cookie) => cookie.trim())
    .find((cookie) => cookie.startsWith(`${ROUND_COOKIE}=`))
    ?.slice(ROUND_COOKIE.length + 1)
  const parts = value && TICKET.exec(value)
  if (!parts) return null

  const [, puzzleId, roundId, startedAt, signature] = parts
  const expected = sign(`${puzzleId}.${roundId}.${startedAt}`)
  if (!expected || !timingSafeEqual(Buffer.from(signature), Buffer.from(expected))) return null

  return { puzzleId, roundId, startedAt: Number(startedAt) }
}
