import { Redis } from "@upstash/redis"
import { HOUR_MS } from "../utils/puzzleClock"

// Create a singleton instance of the Redis client
export const redis = new Redis({
  url: process.env.KV_REST_API_URL!,
  token: process.env.KV_REST_API_TOKEN!,
})

// Define the type for our leaderboard records
export interface LeaderboardRecord {
  player_initials: string
  score: number
  words_found: number
  objectives_completed: number
  timestamp: string
}

// Preview deployments share the production database, so they get their own keys.
// Without this, a score saved while testing a preview appears on the live site.
export const keyPrefix = process.env.VERCEL_ENV === "preview" ? "preview:" : ""

export const LEADERBOARD_KEY = `${keyPrefix}leaderboard` // Sorted set for all-time scores
export const LEADERBOARD_DATA_KEY = `${keyPrefix}leaderboard:data` // Hash for entry metadata

/** Sorted set for the scores the server received in one clock hour (UTC). */
export const hourBucketKey = (ms: number): string => `${keyPrefix}leaderboard:hour:${Math.floor(ms / HOUR_MS)}`

/** Marks a round whose score is on the board, so that it is sent only once. */
export const roundScoredKey = (roundId: string): string => `${keyPrefix}round:scored:${roundId}`

/** The daily board reads 24 buckets, so each is kept a little longer, then removed. */
export const HOUR_BUCKET_LIFETIME_SECONDS = 26 * 60 * 60
