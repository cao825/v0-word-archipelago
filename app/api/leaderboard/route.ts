import { NextResponse } from "next/server"
import { Ratelimit } from "@upstash/ratelimit"
import {
  redis,
  hourBucketKey,
  HOUR_BUCKET_LIFETIME_SECONDS,
  LEADERBOARD_KEY,
  LEADERBOARD_DATA_KEY,
  roundScoredKey,
  type LeaderboardRecord,
} from "@/lib/redis/client"
import type { LeaderboardEntry } from "@/lib/utils/leaderboardUtils"
import { validateLeaderboardSubmission } from "@/lib/services/leaderboardValidation"
import { readRoundTicket } from "@/lib/server/roundTicket"
import { HOUR_MS, currentPuzzleId } from "@/lib/utils/puzzleClock"
import { LEADERBOARD_RATE_LIMIT, LEADERBOARD_RATE_WINDOW_SECONDS, MIN_SECONDS_TO_A_SCORE } from "@/lib/constants"

// Redis-backed sliding-window rate limit (R2). MUST be Redis-backed: this runs on Vercel
// serverless, where in-memory counters do NOT persist across invocations, so a per-process
// counter would be useless. Keyed by client IP. Module-level singleton (reused across warm
// invocations); the @upstash/ratelimit slidingWindow is atomic (no INCR/EXPIRE race).
const ratelimit = new Ratelimit({
  redis,
  limiter: Ratelimit.slidingWindow(LEADERBOARD_RATE_LIMIT, `${LEADERBOARD_RATE_WINDOW_SECONDS} s`),
  prefix: "ratelimit:leaderboard",
  analytics: false,
})

// On Vercel the client IP arrives via x-forwarded-for (first hop) / x-real-ip.
function getClientIp(request: Request): string {
  const xff = request.headers.get("x-forwarded-for")
  if (xff) return xff.split(",")[0].trim()
  return request.headers.get("x-real-ip") ?? "unknown"
}

// Returns true if the write is ALLOWED. Fails OPEN on a Redis error — a rate-limit
// backend hiccup must not block legitimate score submissions (logged, not surfaced).
async function isWithinRateLimit(ip: string): Promise<boolean> {
  try {
    const { success } = await ratelimit.limit(ip)
    return success
  } catch (err) {
    console.error("Leaderboard rate-limit check failed; failing open:", err)
    return true
  }
}

// Helper to generate unique entry ID
function generateEntryId(): string {
  return `${Date.now()}-${Math.random().toString(36).substring(2, 9)}`
}

// Convert Redis data to LeaderboardEntry
function recordToEntry(record: LeaderboardRecord & { id: string }): LeaderboardEntry {
  return {
    playerInitials: record.player_initials,
    score: record.score,
    timestamp: new Date(record.timestamp).getTime(),
    objectivesCompleted: record.objectives_completed,
    wordsFound: record.words_found,
  }
}

const DAILY_BUCKETS = 24
const MAX_ENTRIES = 100

// The best entries of a timeframe, highest first. The shorter boards read their own
// hours, so a score shows there even when the all-time board is full of better ones.
async function readTopEntryIds(timeframe: string): Promise<string[]> {
  const now = Date.now()

  if (timeframe === "daily") {
    const buckets = Array.from({ length: DAILY_BUCKETS }, (_, hoursAgo) => hourBucketKey(now - hoursAgo * HOUR_MS))
    // ZUNION can't limit or reverse its result: it lists every member, lowest first
    const entryIds: string[] = await redis.zunion(buckets.length, buckets)
    return entryIds.slice(-MAX_ENTRIES).reverse()
  }

  const key = timeframe === "hourly" ? hourBucketKey(now) : LEADERBOARD_KEY
  return redis.zrange<string[]>(key, 0, MAX_ENTRIES - 1, { rev: true })
}

export async function GET(request: Request) {
  try {
    const { searchParams } = new URL(request.url)
    const timeframe = searchParams.get("timeframe") || "all"

    const topEntryIds = await readTopEntryIds(timeframe)

    if (!topEntryIds || topEntryIds.length === 0) {
      return NextResponse.json({ data: [] })
    }

    // Read every entry in one command. One read per entry cost up to 100 commands
    // a request, against a monthly command allowance.
    const records = await redis.hmget<Record<string, LeaderboardRecord | string | null>>(
      LEADERBOARD_DATA_KEY,
      ...topEntryIds,
    )
    const entries: LeaderboardEntry[] = []

    for (const entryId of topEntryIds) {
      const entryData = records?.[entryId]
      if (entryData) {
        const record = typeof entryData === "string" ? JSON.parse(entryData) : entryData
        entries.push(recordToEntry({ ...record, id: entryId }))
      }
    }

    // Sort by score (should already be sorted, but ensure consistency)
    entries.sort((a, b) => b.score - a.score)

    return NextResponse.json({ data: entries })
  } catch (error) {
    console.error("Error in leaderboard API:", error)
    return NextResponse.json({ error: "Internal server error" }, { status: 500 })
  }
}

export async function POST(request: Request) {
  try {
    const body = await request.json()

    // R1 + R3 — strict, credential-free validation (pure; rejects rather than truncates).
    const result = validateLeaderboardSubmission(body)
    if (!result.ok) {
      return NextResponse.json({ error: result.error }, { status: 400 })
    }
    const submission = result.value

    // R2 — server-side rate limit (Redis-backed), keyed by client IP. Done after the
    // cheap validation so malformed floods are rejected without consuming a slot.
    const allowed = await isWithinRateLimit(getClientIp(request))
    if (!allowed) {
      return NextResponse.json({ error: "Too many submissions, please slow down." }, { status: 429 })
    }

    // One score for each hourly puzzle and browser, from the round that the server saw start
    const now = Date.now()
    const ticket = readRoundTicket(request.headers.get("cookie"))
    if (!ticket || ticket.puzzleId !== currentPuzzleId("hourly", now)) {
      return NextResponse.json({ error: "No round of this hour's puzzle was started here" }, { status: 409 })
    }
    if (now - ticket.startedAt < MIN_SECONDS_TO_A_SCORE * 1000) {
      return NextResponse.json({ error: "This round is still running" }, { status: 409 })
    }
    const scoredKey = roundScoredKey(ticket.roundId)
    const isFirstScore = await redis.set(scoredKey, 1, { nx: true, ex: HOUR_MS / 1000 })
    if (!isFirstScore) {
      return NextResponse.json({ error: "This round's score is already on the leaderboard" }, { status: 409 })
    }

    // Create the record from the validated, normalized submission.
    const entryId = generateEntryId()
    const record: LeaderboardRecord = {
      player_initials: submission.player_initials,
      score: submission.score,
      words_found: submission.words_found,
      objectives_completed: submission.objectives_completed,
      timestamp: submission.timestamp ?? new Date().toISOString(),
    }

    // Save everything in one transaction, so a failure can't leave half an entry. The hour
    // comes from the server's clock: a client can't choose which board it lands on.
    const hourKey = hourBucketKey(now)
    const save = redis
      .multi()
      .hset(LEADERBOARD_DATA_KEY, { [entryId]: JSON.stringify(record) })
      .zadd(LEADERBOARD_KEY, { score: submission.score, member: entryId })
      .zadd(hourKey, { score: submission.score, member: entryId })
      .expire(hourKey, HOUR_BUCKET_LIFETIME_SECONDS)
    try {
      await save.exec()
    } catch (error) {
      // The score is not on the board, so let the player send it again
      await redis.del(scoredKey).catch(() => {})
      throw error
    }

    // Log only the server-made id: request text never reaches the log (CWE-117).
    console.log("Added leaderboard entry", entryId)
    return NextResponse.json({ success: true, message: "Leaderboard entry added successfully" })
  } catch (error) {
    console.error("Error in leaderboard API:", error)
    return NextResponse.json({ error: "Internal server error" }, { status: 500 })
  }
}
