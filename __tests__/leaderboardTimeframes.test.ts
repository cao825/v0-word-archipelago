import { GET, POST } from "../app/api/leaderboard/route"
import { hourBucketKey } from "../lib/redis/client"
import { newRoundTicket, ROUND_COOKIE, writeRoundTicket } from "../lib/server/roundTicket"
import { currentPuzzleId } from "../lib/utils/puzzleClock"

// A small in-memory Redis with only the commands the route sends
const store = vi.hoisted(() => {
  const sets = new Map<string, Map<string, number>>()
  const hash: Record<string, string> = {}
  const lifetimes = new Map<string, number>()
  const ranked = (keys: string[]) =>
    keys
      .flatMap((key) => [...(sets.get(key) ?? [])])
      .sort((a, b) => a[1] - b[1])
      .map(([member]) => member)
  const zadd = (key: string, { score, member }: { score: number; member: string }) =>
    void sets.set(key, (sets.get(key) ?? new Map()).set(member, score))

  const flags = new Set<string>()

  return {
    sets,
    hash,
    lifetimes,
    zadd,
    redis: {
      zrange: vi.fn(async (key: string, start: number, stop: number) => ranked([key]).reverse().slice(start, stop + 1)),
      zunion: vi.fn(async (_count: number, keys: string[]) => ranked(keys)),
      hmget: vi.fn(async (_key: string, ...ids: string[]) => Object.fromEntries(ids.map((id) => [id, hash[id] ?? null]))),
      set: vi.fn(async (key: string) => (flags.has(key) ? null : (flags.add(key), "OK"))),
      del: vi.fn(async (key: string) => Number(flags.delete(key))),
      multi: () => {
        const queue: (() => void)[] = []
        const add = (run: () => void) => (queue.push(run), transaction)
        const transaction = {
          hset: (_key: string, fields: Record<string, string>) => add(() => Object.assign(hash, fields)),
          zadd: (key: string, entry: { score: number; member: string }) => add(() => zadd(key, entry)),
          expire: (key: string, seconds: number) => add(() => lifetimes.set(key, seconds)),
          exec: async () => queue.forEach((run) => run()),
        }
        return transaction
      },
    },
  }
})

vi.mock("@upstash/redis", () => ({
  Redis: class {
    constructor() {
      return store.redis
    }
  },
}))
vi.mock("@upstash/ratelimit", () => ({
  Ratelimit: class {
    static slidingWindow = () => null
    limit = async () => ({ success: true })
  },
}))

const HOUR = 3_600_000
const NOW = Date.UTC(2026, 11, 22, 14, 30)

const save = async (player_initials: string, score: number, timestamp?: string) => {
  const body = JSON.stringify({ player_initials, score, words_found: 1, objectives_completed: 0, timestamp })
  // A new player each time, whose round of this hour's puzzle has just ended
  const ticket = writeRoundTicket(newRoundTicket(currentPuzzleId("hourly"), Date.now() - 120_000))
  const headers = { cookie: `${ROUND_COOKIE}=${ticket}` }
  const response = await POST(new Request("https://example.test/api/leaderboard", { method: "POST", body, headers }))
  expect(response.status).toBe(200)
}

const board = async (timeframe: string): Promise<string[]> => {
  const response = await GET(new Request(`https://example.test/api/leaderboard?timeframe=${timeframe}`))
  return (await response.json()).data.map((entry: { playerInitials: string }) => entry.playerInitials)
}

describe("leaderboard timeframes", () => {
  beforeEach(() => {
    vi.stubEnv("KV_REST_API_TOKEN", "test-token")
    vi.useFakeTimers()
    vi.setSystemTime(NOW)
    vi.spyOn(console, "log").mockImplementation(() => {})
    store.sets.clear()
    store.lifetimes.clear()
  })
  afterEach(() => {
    vi.useRealTimers()
    vi.restoreAllMocks()
    vi.unstubAllEnvs()
  })

  it("WORDISLES-T2 a score outside the all-time top 100 shows on the hourly board", async () => {
    vi.setSystemTime(NOW - 48 * HOUR)
    for (let i = 0; i < 100; i++) await save("OLD", 1000 + i)
    vi.setSystemTime(NOW)
    await save("LOW", 20)
    await save("TOP", 30)

    expect(await board("all")).not.toContain("LOW")
    expect(await board("hourly")).toEqual(["TOP", "LOW"])
    expect(await board("daily")).toEqual(["TOP", "LOW"])
  })

  it("WORDISLES-T2 the daily board joins the last 24 hourly buckets", async () => {
    for (const [initials, hoursAgo, score] of [["NOW", 0, 10], ["OLD", 23, 90], ["OUT", 24, 99]] as const) {
      vi.setSystemTime(NOW - hoursAgo * HOUR)
      await save(initials, score)
    }
    vi.setSystemTime(NOW)

    expect(await board("daily")).toEqual(["OLD", "NOW"])
    expect(await board("hourly")).toEqual(["NOW"])
    expect(await board("all")).toEqual(["OUT", "OLD", "NOW"])
  })

  it("WORDISLES-T2 each hourly bucket gets a lifetime", async () => {
    await save("AAA", 50)

    expect([...store.lifetimes]).toEqual([[hourBucketKey(NOW), 26 * 60 * 60]])
  })

  it("shows at most the best 100 scores of the day", async () => {
    for (let i = 1; i <= 101; i++) store.zadd(hourBucketKey(NOW), { score: i, member: `id-${i}` })
    await board("daily")

    const asked = store.redis.hmget.mock.lastCall!.slice(1)
    expect(asked).toHaveLength(100)
    expect(asked[0]).toBe("id-101")
    expect(asked).not.toContain("id-1")
  })

  it("files a score under the server's hour, whatever time the client sends", async () => {
    await save("LAT", 50, new Date(NOW - 5 * HOUR).toISOString())

    expect(await board("hourly")).toEqual(["LAT"])
  })

  it.each(["all", "hourly", "daily"])("reads the database for an empty %s board, which keeps it active", async (timeframe) => {
    store.redis.zrange.mockClear()
    store.redis.zunion.mockClear()

    expect(await board(timeframe)).toEqual([])
    expect(store.redis.zrange.mock.calls.length + store.redis.zunion.mock.calls.length).toBe(1)
  })
})
