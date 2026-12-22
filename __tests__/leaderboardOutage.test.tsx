import { act } from "react"
import LeaderboardDisplay from "../components/leaderboard-display"
import ScoreSubmission from "../components/score-submission"
import { LEADERBOARD_REQUEST_TIMEOUT_MS } from "../lib/constants"
import { click, mount, pageText, type, unmountAll } from "./mount"

const UNAVAILABLE = /shared leaderboard is unavailable/i

const respond = (ok: boolean, body: unknown) =>
  Promise.resolve({ ok, status: ok ? 200 : 500, json: async () => body } as Response)

const fetchMock = vi.fn()
const requests = (method: string) =>
  fetchMock.mock.calls.filter(([, init]) => (init?.method ?? "GET") === method).length

const submitScore = async (initials: string) => {
  await mount(
    <ScoreSubmission
      score={120}
      wordsFound={4}
      objectivesCompleted={1}
      totalObjectives={3}
      onSubmit={() => {}}
      onSkip={() => {}}
    />,
  )
  await type(document.querySelector<HTMLInputElement>("#initials")!, initials)
  await click("Submit Score")
}

describe("shared leaderboard", () => {
  beforeEach(() => {
    vi.useFakeTimers()
    vi.spyOn(console, "error").mockImplementation(() => {})
    window.localStorage.clear()
    fetchMock.mockReset()
    global.fetch = fetchMock as unknown as typeof fetch
    AbortSignal.timeout = vi.fn(() => new AbortController().signal)
  })

  afterEach(() => {
    unmountAll()
    vi.useRealTimers()
    vi.restoreAllMocks()
  })

  describe("when it is down", () => {
    beforeEach(() => fetchMock.mockImplementation(() => respond(false, { error: "Internal server error" })))

    it("says so and still shows this device's scores", async () => {
      window.localStorage.setItem(
        "wordArchipelago_leaderboard",
        JSON.stringify([
          { playerInitials: "ZOE", score: 90, timestamp: Date.now(), objectivesCompleted: 1, wordsFound: 3 },
        ]),
      )

      await mount(<LeaderboardDisplay />)

      expect(document.querySelector("[role=status]")?.textContent).toMatch(UNAVAILABLE)
      expect(pageText()).toContain("ZOE")
    })

    it("tells the player the score was saved only on this device", async () => {
      await submitScore("zoe")

      expect(pageText()).toContain("Saved on this device")
      expect(pageText()).not.toContain("Score Submitted!")
      expect(JSON.parse(window.localStorage.getItem("wordArchipelago_leaderboard")!)).toHaveLength(1)
    })

    it("does not wait for ever for an answer", async () => {
      await submitScore("zoe")

      expect(AbortSignal.timeout).toHaveBeenCalledWith(LEADERBOARD_REQUEST_TIMEOUT_MS)
    })
  })

  describe("when it is up", () => {
    beforeEach(() => fetchMock.mockImplementation(() => respond(true, { success: true, data: [] })))

    it("shows no warning", async () => {
      await mount(<LeaderboardDisplay />)

      expect(document.querySelector("[role=status]")).toBeNull()
    })

    it("sends one score and one set of requests, even for short initials", async () => {
      // "zo" is stored as "ZOA". Looking for "ZO" used to refresh without end.
      await submitScore("zo")
      expect(pageText()).toContain("Score Submitted!")

      await act(async () => {
        await vi.advanceTimersByTimeAsync(5000)
      })

      expect(pageText()).toContain("ZOA")
      expect(requests("POST")).toBe(1)
      expect(requests("GET")).toBe(3)
    })
  })
})
