import { POST as sendScore } from "../app/api/leaderboard/route"
import { POST as startRound } from "../app/api/round/route"
import { newRoundTicket, readRoundTicket, ROUND_COOKIE, writeRoundTicket } from "../lib/server/roundTicket"
import gameReducer, { alignRoundStart, startGame } from "../lib/slices/gameSlice"

const redis = vi.hoisted(() => {
  const flags = new Set<string>()
  const exec = vi.fn(async () => [])
  const transaction = { hset: () => transaction, zadd: () => transaction, expire: () => transaction, exec }
  return {
    flags,
    exec,
    set: vi.fn(async (key: string) => (flags.has(key) ? null : (flags.add(key), "OK"))),
    del: vi.fn(async (key: string) => Number(flags.delete(key))),
    multi: () => transaction,
  }
})
vi.mock("@upstash/redis", () => ({
  Redis: class {
    constructor() {
      return redis
    }
  },
}))
vi.mock("@upstash/ratelimit", () => ({
  Ratelimit: class {
    static slidingWindow = () => null
    limit = async () => ({ success: true })
  },
}))

const NOON = Date.UTC(2026, 11, 24, 12, 30)
const PUZZLE = "2026-12-24-12"

const start = async (cookie?: string, puzzleId: string = PUZZLE) => {
  const response = await startRound(
    new Request("https://example.test/api/round", {
      method: "POST",
      body: JSON.stringify({ puzzle_id: puzzleId }),
      headers: cookie ? { cookie } : {},
    }),
  )
  const setCookie = response.headers.get("set-cookie")
  return { status: response.status, body: await response.json(), setCookie, cookie: setCookie?.split(";")[0] }
}

const send = async (cookie?: string) => {
  const response = await sendScore(
    new Request("https://example.test/api/leaderboard", {
      method: "POST",
      body: JSON.stringify({ player_initials: "ABC", score: 80 }),
      headers: cookie ? { cookie } : {},
    }),
  )
  return response.status
}

beforeEach(() => {
  vi.stubEnv("KV_REST_API_TOKEN", "test-token")
  vi.useFakeTimers({ toFake: ["Date"], now: NOON })
  vi.spyOn(console, "log").mockImplementation(() => {})
  redis.flags.clear()
  redis.exec.mockReset().mockResolvedValue([])
})
afterEach(() => {
  vi.useRealTimers()
  vi.restoreAllMocks()
  vi.unstubAllEnvs()
})

describe("the server notes when an hourly round started", () => {
  it("a second start of the same puzzle keeps the first start", async () => {
    const first = await start()
    expect(first.body).toEqual({ elapsed_ms: 0 })
    expect(first.setCookie).toMatch(/HttpOnly/i)
    expect(first.setCookie).toMatch(/SameSite=strict/i)

    vi.setSystemTime(NOON + 90_000)
    const second = await start(first.cookie)

    expect(second.body).toEqual({ elapsed_ms: 90_000 })
    expect(second.setCookie).toBeNull()
  })

  it("the next hour's puzzle gets a start of its own", async () => {
    const { cookie } = await start()
    vi.setSystemTime(NOON + 3_600_000)

    const next = await start(cookie, "2026-12-24-13")

    expect(next.body).toEqual({ elapsed_ms: 0 })
    expect(next.cookie).not.toBe(cookie)
  })

  it.each(["2026-12-24-09", "2026-12-24", "", "x".repeat(500)])("refuses %j, which is not this hour's puzzle", async (id) => {
    expect((await start(undefined, id)).status).toBe(400)
  })

  it("lets a round start where there is no leaderboard", async () => {
    vi.stubEnv("KV_REST_API_TOKEN", "")

    expect(await start()).toMatchObject({ status: 200, body: { elapsed_ms: 0 }, setCookie: null })
  })
})

describe("a score needs a round that the server saw start", () => {
  it("one round puts one score on the leaderboard", async () => {
    const { cookie } = await start()
    vi.setSystemTime(NOON + 125_000)

    expect(await send(cookie)).toBe(200)
    expect(await send(cookie)).toBe(409)
    expect(redis.exec).toHaveBeenCalledOnce()
  })

  it("a score without a round, too soon, or from another hour is refused", async () => {
    expect(await send()).toBe(409)

    const { cookie } = await start()
    vi.setSystemTime(NOON + 60_000)
    expect(await send(cookie)).toBe(409)

    vi.setSystemTime(NOON + 3_600_000)
    expect(await send(cookie)).toBe(409)
    expect(redis.exec).not.toHaveBeenCalled()
  })

  it("a round whose start was changed is refused", async () => {
    const { cookie } = await start()
    const forged = cookie!.replace(`.${NOON}.`, `.${NOON - 120_000}.`)
    expect(forged).not.toBe(cookie)

    expect(readRoundTicket(forged)).toBeNull()
    expect(await send(forged)).toBe(409)
  })

  it("a score can be sent again when the database failed", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {})
    const { cookie } = await start()
    vi.setSystemTime(NOON + 125_000)
    redis.exec.mockRejectedValueOnce(new Error("down"))

    expect(await send(cookie)).toBe(500)
    expect(await send(cookie)).toBe(200)
  })

  it("reads its own ticket among other cookies", () => {
    const ticket = newRoundTicket(PUZZLE, NOON)

    expect(readRoundTicket(`a=1; ${ROUND_COOKIE}=${writeRoundTicket(ticket)}; b=2`)).toEqual(ticket)
  })
})

describe("a second try in the same browser", () => {
  const playing = () => gameReducer(undefined, startGame())

  it("a second try gets only the time that the first one had left", () => {
    const aligned = gameReducer(playing(), alignRoundStart({ puzzleId: PUZZLE, elapsedMs: 90_000 }))

    expect(aligned).toMatchObject({ roundEndsAt: NOON + 30_000, timeLeft: 30, gameActive: true })
  })

  it("a second try after the first clock ran out ends at once", () => {
    const aligned = gameReducer(playing(), alignRoundStart({ puzzleId: PUZZLE, elapsedMs: 300_000 }))

    expect(aligned).toMatchObject({ timeLeft: 0, gameActive: false, gameOver: true })
  })

  it("a slow connection takes no time from a first try", () => {
    const first = playing()
    vi.setSystemTime(NOON + 9_000)

    expect(gameReducer(first, alignRoundStart({ puzzleId: PUZZLE, elapsedMs: 0 }))).toEqual(first)
  })

  it("an answer about another puzzle changes nothing", () => {
    const first = playing()

    expect(gameReducer(first, alignRoundStart({ puzzleId: "2026-12-24-11", elapsedMs: 90_000 }))).toEqual(first)
  })
})
