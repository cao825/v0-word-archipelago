import { configureStore } from "@reduxjs/toolkit"
import { act } from "react"
import { Provider } from "react-redux"
import GameBoard from "../components/game-board"
import gameReducer from "../lib/slices/gameSlice"
import { mount, unmountAll } from "./mount"

// The board draws on a canvas, which jsdom doesn't have.
vi.mock("../components/island-map", () => ({ default: () => null }))

afterEach(unmountAll)

describe("How to Play before the first round", () => {
  it("WORDISLES-T15 How to Play opens before the first round without starting it", async () => {
    window.localStorage.clear()
    const store = configureStore({ reducer: { game: gameReducer } })
    await mount(
      <Provider store={store}>
        <GameBoard />
      </Provider>,
    )
    await act(async () => {
      await vi.dynamicImportSettled()
    })
    expect(store.getState().game.gameActive).toBe(false)
    expect(document.querySelector("[role='dialog'][aria-label='Settings']")).toBeNull()

    const button = document.querySelector<HTMLButtonElement>("button[aria-label='How to play and settings']")
    expect(button).not.toBeNull()
    await act(async () => button!.click())
    await act(async () => {
      await vi.dynamicImportSettled()
    })

    const dialog = document.querySelector("[role='dialog'][aria-label='Settings']")
    expect(dialog).not.toBeNull()
    expect(dialog!.textContent).toContain("How to Play")
    expect(store.getState().game.gameActive).toBe(false)
    expect(document.querySelector("[role='timer']")).toBeNull()
  })
})
