const loadKeys = async (environment: string | undefined) => {
  vi.resetModules()
  vi.stubEnv("VERCEL_ENV", environment)
  const { LEADERBOARD_KEY, LEADERBOARD_DATA_KEY, hourBucketKey } = await import("../lib/redis/client")
  return [LEADERBOARD_KEY, LEADERBOARD_DATA_KEY, hourBucketKey(7_200_000)]
}

describe("leaderboard keys", () => {
  beforeEach(() => vi.spyOn(console, "warn").mockImplementation(() => {}))
  afterEach(() => {
    vi.unstubAllEnvs()
    vi.restoreAllMocks()
  })

  it("keep their names in production, where the existing scores are", async () => {
    expect(await loadKeys("production")).toEqual(["leaderboard", "leaderboard:data", "leaderboard:hour:2"])
  })

  it("are separate for previews, so test scores never reach the live board", async () => {
    expect(await loadKeys("preview")).toEqual(["preview:leaderboard", "preview:leaderboard:data", "preview:leaderboard:hour:2"])
  })
})
