import { GET } from "../app/api/leaderboard/route"

const redis = vi.hoisted(() => ({ zrange: vi.fn(), hmget: vi.fn(), hget: vi.fn() }))

vi.mock("@/lib/redis/client", () => ({
  redis,
  LEADERBOARD_KEY: "leaderboard",
  LEADERBOARD_DATA_KEY: "leaderboard:data",
}))

const record = (initials: string, score: number, ageHours = 0) => ({
  player_initials: initials,
  score,
  words_found: 3,
  objectives_completed: 1,
  timestamp: new Date(Date.now() - ageHours * 3_600_000).toISOString(),
})

const get = async (timeframe: string) => {
  const response = await GET(new Request(`https://example.test/api/leaderboard?timeframe=${timeframe}`))
  return { status: response.status, body: await response.json() }
}

describe("GET /api/leaderboard", () => {
  beforeEach(() => {
    redis.zrange.mockResolvedValue(["a", "b", "gone"])
    redis.hmget.mockResolvedValue({ a: record("AAA", 90, 48), b: JSON.stringify(record("BBB", 50)), gone: null })
  })

  afterEach(() => vi.clearAllMocks())

  it("reads all entries with one command and skips missing ones", async () => {
    const { body } = await get("all")

    expect(body.data.map((e: { playerInitials: string }) => e.playerInitials)).toEqual(["AAA", "BBB"])
    expect(redis.hmget).toHaveBeenCalledExactlyOnceWith("leaderboard:data", "a", "b", "gone")
    expect(redis.hget).not.toHaveBeenCalled()
  })

  it("keeps only the last day for the daily list", async () => {
    const { body } = await get("daily")

    expect(body.data.map((e: { playerInitials: string }) => e.playerInitials)).toEqual(["BBB"])
  })

  it("answers an empty board without asking for entries", async () => {
    redis.zrange.mockResolvedValue([])

    expect((await get("all")).body).toEqual({ data: [] })
    expect(redis.hmget).not.toHaveBeenCalled()
  })

  it("reports a database failure as an error", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {})
    redis.zrange.mockRejectedValue(new Error("ENOTFOUND"))

    expect((await get("all")).status).toBe(500)
  })
})
