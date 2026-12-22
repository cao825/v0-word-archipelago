import { act, fireEvent, render, screen } from "@testing-library/react"
import LeaderboardDisplay from "../components/leaderboard-display"
import ScoreSubmission from "../components/score-submission"
import { LEADERBOARD_REQUEST_TIMEOUT_MS } from "../lib/constants"

const UNAVAILABLE = /shared leaderboard is unavailable/i

const respond = (ok: boolean, body: unknown) =>
  Promise.resolve({ ok, status: ok ? 200 : 500, json: async () => body } as Response)

const fetchMock = jest.fn()
const requests = (method: string) =>
  fetchMock.mock.calls.filter(([, init]) => (init?.method ?? "GET") === method).length

const submitScore = async (initials: string) => {
  render(
    <ScoreSubmission
      score={120}
      wordsFound={4}
      objectivesCompleted={1}
      totalObjectives={3}
      onSubmit={() => {}}
      onSkip={() => {}}
    />,
  )
  fireEvent.change(screen.getByLabelText(/initials/i), { target: { value: initials } })
  await act(async () => {
    fireEvent.click(screen.getByRole("button", { name: "Submit Score" }))
  })
}

describe("shared leaderboard", () => {
  beforeEach(() => {
    jest.useFakeTimers()
    jest.spyOn(console, "error").mockImplementation(() => {})
    window.localStorage.clear()
    fetchMock.mockReset()
    global.fetch = fetchMock as unknown as typeof fetch
    AbortSignal.timeout = jest.fn(() => new AbortController().signal)
  })

  afterEach(() => {
    jest.useRealTimers()
    jest.restoreAllMocks()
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

      await act(async () => {
        render(<LeaderboardDisplay />)
      })

      expect(screen.getByRole("status").textContent).toMatch(UNAVAILABLE)
      expect(screen.getByText("ZOE")).toBeTruthy()
    })

    it("tells the player the score was saved only on this device", async () => {
      await submitScore("zoe")

      expect(screen.getByText("Saved on this device")).toBeTruthy()
      expect(screen.queryByText("Score Submitted!")).toBeNull()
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
      await act(async () => {
        render(<LeaderboardDisplay />)
      })

      expect(screen.queryByRole("status")).toBeNull()
    })

    it("sends one score and one set of requests, even for short initials", async () => {
      // "zo" is stored as "ZOA". Looking for "ZO" used to refresh without end.
      await submitScore("zo")
      expect(screen.getByText("Score Submitted!")).toBeTruthy()

      await act(async () => {
        await jest.advanceTimersByTimeAsync(5000)
      })

      expect(screen.getByText("ZOA")).toBeTruthy()
      expect(requests("POST")).toBe(1)
      expect(requests("GET")).toBe(3)
    })
  })
})
