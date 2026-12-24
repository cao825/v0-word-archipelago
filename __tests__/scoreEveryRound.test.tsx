import { configureStore, type UnknownAction } from "@reduxjs/toolkit"
import { act } from "react"
import { Provider } from "react-redux"
import GameBoard from "../components/game-board"
import gameReducer, { tickTimer } from "../lib/slices/gameSlice"
import { click, findButton, mount, pageText, unmountAll } from "./mount"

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

describe("finishing a round", () => {
  // Only the date is fake, so the page's own timers still run
  beforeEach(() => {
    vi.useFakeTimers({ toFake: ["Date"], now: Date.UTC(2026, 11, 23, 12, 30) })
  })
  afterEach(() => {
    unmountAll()
    vi.useRealTimers()
  })

  it("offers to save the score of every hour's puzzle, not only the first", async () => {
    const store = createStore()
    await mount(
      <Provider store={store}>
        <GameBoard />
      </Provider>,
    )

    const playRound = async () => {
      await act(async () => document.querySelector<HTMLButtonElement>("[aria-label='Start Game']")!.click())
      await act(async () => {
        store.dispatch({ type: LAST_SECOND })
        store.dispatch(tickTimer())
      })
      await vi.waitFor(() => expect(findButton("Submit Score")).toBeDefined())
    }

    await playRound()
    await click("Skip")
    await vi.waitFor(() => expect(pageText()).toContain("Play a Random Puzzle"))
    vi.setSystemTime(Date.UTC(2026, 11, 23, 13))
    await vi.waitFor(() => expect(pageText()).toContain("Play Again"), { timeout: 5_000 })
    await click("Play Again")

    await playRound()
  }, 20_000)
})
