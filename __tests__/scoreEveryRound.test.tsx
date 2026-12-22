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
          ? { ...state!, score: 80, foundWords: ["shes"], timeLeft: 1 }
          : gameReducer(state, action),
    },
  })

describe("finishing a round", () => {
  afterEach(unmountAll)

  it("offers to save the score every time, not only after the first round", async () => {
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
    await vi.waitFor(() => expect(pageText()).toContain("Play Again"))
    await click("Play Again")

    await playRound()
  }, 20_000)
})
