import { configureStore } from "@reduxjs/toolkit"
import { act } from "react"
import { Provider } from "react-redux"
import GameBoard from "../components/game-board"
import gameReducer, { type Island } from "../lib/slices/gameSlice"
import { click, mount, unmountAll } from "./mount"

// Shows what the canvas would be given to draw
const drawn = vi.hoisted(() => ({ islands: [] as Island[] }))
vi.mock("../components/island-map", () => ({
  default: ({ islands }: { islands: Island[] }) => {
    drawn.islands = islands
    return null
  },
}))

beforeEach(() => window.localStorage.clear())
afterEach(unmountAll)

describe("the board before a round", () => {
  it.each(["Hourly", "Daily", "Random"])("the %s board shows no letters until the clock starts", async (mode) => {
    const store = configureStore({ reducer: { game: gameReducer } })
    await mount(
      <Provider store={store}>
        <GameBoard />
      </Provider>,
    )
    await click(mode)

    const { islands } = store.getState().game
    expect(drawn.islands).toHaveLength(islands.length)
    expect(drawn.islands.every((island) => island.letter === "" && island.multiplier === undefined)).toBe(true)
    // The buttons that name each island to a screen reader are not there either
    expect(document.querySelector("[aria-label='Letter islands']")).toBeNull()
    expect(document.body.innerHTML).not.toContain("linked to")

    await act(async () => document.querySelector<HTMLButtonElement>("[aria-label='Start Game']")!.click())

    expect(drawn.islands.map((island) => island.letter)).toEqual(store.getState().game.islands.map((island) => island.letter))
    expect(document.querySelector("[aria-label='Letter islands']")).not.toBeNull()
  })
})
