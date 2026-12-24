import { configureStore, type UnknownAction } from "@reduxjs/toolkit"
import { act } from "react"
import { Provider } from "react-redux"
import GameBoard from "../components/game-board"
import ScoreSubmission, { isLeaderboardOpen, LEADERBOARD_CLOSED } from "../components/score-submission"
import gameReducer, { tickTimer } from "../lib/slices/gameSlice"
import { click, findButton, mount, pageText, type, unmountAll } from "./mount"

// The board draws on a canvas, which jsdom doesn't have.
vi.mock("../components/island-map", () => ({ default: () => null }))

type GameState = ReturnType<typeof gameReducer>

// Jump to the last second of a round with some points on the board.
const LAST_SECOND = "test/lastSecond"
const createStore = () =>
  configureStore({
    reducer: {
      game: (state: GameState | undefined, action: UnknownAction): GameState =>
        action.type === LAST_SECOND
          ? { ...state!, score: 80, foundWords: ["shes"], timeLeft: 1, roundEndsAt: state!.roundEndsAt && Date.now() }
          : gameReducer(state, action),
    },
  })

const fetchMock = vi.fn()
const posts = () => fetchMock.mock.calls.filter(([url, init]) => url === "/api/leaderboard" && init?.method === "POST")

const form = (
  <ScoreSubmission
    score={80}
    wordsFound={1}
    objectivesCompleted={0}
    totalObjectives={3}
    leaderboardPuzzleId="2026-12-23-12"
    onSubmit={() => {}}
    onSkip={() => {}}
  />
)

describe("the hourly leaderboard closes with its hour", () => {
  // Only the date is fake, so the page's own timers still run
  beforeEach(() => {
    fetchMock.mockReset()
    fetchMock.mockResolvedValue({ ok: true, json: async () => ({}) })
    vi.stubGlobal("fetch", fetchMock)
  })
  afterEach(() => {
    unmountAll()
    vi.useRealTimers()
    vi.unstubAllGlobals()
  })

  it("WORDISLES-T22 a score from an hour that has ended is not sent to the next hour's leaderboard", async () => {
    vi.useFakeTimers({ toFake: ["Date"], now: Date.UTC(2026, 11, 23, 12, 59) })
    const store = createStore()
    await mount(
      <Provider store={store}>
        <GameBoard />
      </Provider>,
    )

    await act(async () => document.querySelector<HTMLButtonElement>("[aria-label='Start Game']")!.click())
    vi.setSystemTime(Date.UTC(2026, 11, 23, 13, 0, 30))
    await act(async () => {
      store.dispatch({ type: LAST_SECOND })
      store.dispatch(tickTimer())
    })

    await vi.waitFor(() => expect(pageText()).toContain(LEADERBOARD_CLOSED))
    expect(findButton("Submit Score")).toBeUndefined()
    expect(findButton("Continue")).toBeDefined()
    expect(posts()).toHaveLength(0)
  }, 20_000)

  it("WORDISLES-T22 a score from the current hour's puzzle is still sent", async () => {
    vi.useFakeTimers({ toFake: ["Date"], now: Date.UTC(2026, 11, 23, 12, 30) })
    await mount(form)

    expect(pageText()).not.toContain(LEADERBOARD_CLOSED)
    await type(document.querySelector<HTMLInputElement>("#initials")!, "ABC")
    await click("Submit Score")

    await vi.waitFor(() => expect(posts()).toHaveLength(1))
  })

  it("closes the form when the hour turns while the player types", async () => {
    vi.useFakeTimers({ toFake: ["Date"], now: Date.UTC(2026, 11, 23, 12, 59, 59) })
    await mount(form)

    await type(document.querySelector<HTMLInputElement>("#initials")!, "ABC")
    vi.setSystemTime(Date.UTC(2026, 11, 23, 13))
    await click("Submit Score")

    expect(pageText()).toContain(LEADERBOARD_CLOSED)
    expect(posts()).toHaveLength(0)
  })

  it("tells the last second of an hour from the first of the next", () => {
    expect(isLeaderboardOpen("2026-12-23-12", Date.UTC(2026, 11, 23, 12, 59, 59))).toBe(true)
    expect(isLeaderboardOpen("2026-12-23-12", Date.UTC(2026, 11, 23, 13, 0, 0))).toBe(false)
  })
})
