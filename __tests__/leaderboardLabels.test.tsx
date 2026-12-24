import LeaderboardDisplay, { LEADERBOARD_SCOPE } from "../components/leaderboard-display"
import { mount, pageText, unmountAll } from "./mount"

const respond = (ok: boolean, body: unknown) =>
  Promise.resolve({ ok, status: ok ? 200 : 500, json: async () => body } as Response)

describe("leaderboard labels", () => {
  beforeEach(() => {
    vi.useFakeTimers()
    vi.spyOn(console, "error").mockImplementation(() => {})
    window.localStorage.clear()
    global.fetch = vi.fn(() => respond(true, { success: true, data: [] })) as unknown as typeof fetch
    AbortSignal.timeout = vi.fn(() => new AbortController().signal)
  })

  afterEach(() => {
    unmountAll()
    vi.useRealTimers()
    vi.restoreAllMocks()
  })

  it("WORDISLES-T21 the leaderboard names its tabs by the scores they hold", async () => {
    await mount(<LeaderboardDisplay />)

    const tabs = Array.from(document.querySelectorAll("[role=tab]")).map((tab) => tab.textContent)
    expect(tabs).toEqual(["Hourly", "24 Hours", "All Time"])
    expect(tabs).not.toContain("Daily")
    expect(pageText()).toContain(LEADERBOARD_SCOPE)
  })
})
