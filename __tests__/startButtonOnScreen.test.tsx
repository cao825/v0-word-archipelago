import { configureStore } from "@reduxjs/toolkit"
import { act } from "react"
import { Provider } from "react-redux"
import GameBoard from "../components/game-board"
import gameReducer from "../lib/slices/gameSlice"
import { mount, unmountAll } from "./mount"

// The board draws on a canvas, which jsdom doesn't have.
vi.mock("../components/island-map", () => ({ default: () => null }))

afterEach(() => {
  unmountAll()
})

describe("start screen", () => {
  it("WORDISLES-T23 the Start button is pinned to the screen, outside every box of the board", async () => {
    window.localStorage.clear()
    window.sessionStorage.clear()
    const store = configureStore({ reducer: { game: gameReducer } })
    await mount(
      <Provider store={store}>
        <GameBoard />
      </Provider>,
    )
    await act(async () => {
      await vi.dynamicImportSettled()
    })

    const start = document.querySelector<HTMLElement>("[aria-label='Start Game']")
    expect(start).not.toBeNull()
    const pinned = start!.closest<HTMLElement>(".fixed")
    expect(pinned).not.toBeNull()
    expect(pinned!.parentElement).toBe(document.body)
    // The board's own box (the div mount() made) must not hold the button.
    const boardBoxes = [...document.body.children].filter((child) => child !== pinned)
    expect(boardBoxes.length).toBeGreaterThan(0)
    for (const box of boardBoxes) expect(box.contains(start)).toBe(false)
  })
})
