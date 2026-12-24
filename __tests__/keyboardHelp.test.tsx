import { configureStore } from "@reduxjs/toolkit"
import { act } from "react"
import { Provider } from "react-redux"
import GameBoard from "../components/game-board"
import IslandButtons, { KEYBOARD_HELP } from "../components/island-buttons"
import MobileSettingsSheet from "../components/mobile-settings-sheet"
import gameReducer, { type Island } from "../lib/slices/gameSlice"
import { mount, pageText, unmountAll } from "./mount"

// The board draws on a canvas, which jsdom doesn't have.
vi.mock("../components/island-map", () => ({ default: () => null }))

const islands: Island[] = [
  { id: "c", letter: "C", position: { x: 100, y: 100 }, connections: ["a"], size: 30, multiplier: 1 },
  { id: "a", letter: "A", position: { x: 300, y: 110 }, connections: ["c"], size: 30, multiplier: 1 },
]

afterEach(unmountAll)

describe("keyboard help", () => {
  it("WORDISLES-T10 the island group is described by the keyboard help", async () => {
    await mount(<IslandButtons islands={islands} selectedIslands={[]} onPick={() => {}} onSubmit={() => {}} />)
    const group = document.querySelector("[role='group'][aria-label='Letter islands']")!
    const describedBy = group.getAttribute("aria-describedby")
    expect(describedBy).toBeTruthy()
    expect(document.getElementById(describedBy!)?.textContent).toBe(KEYBOARD_HELP)
  })

  it("WORDISLES-T10 the start screen shows the keyboard help", async () => {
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
    expect(pageText()).toContain("Slide along the dotted lines")
    expect(pageText()).toContain(KEYBOARD_HELP)
  })

  it("WORDISLES-T10 How to Play lists the keyboard help", async () => {
    await mount(<MobileSettingsSheet isOpen onClose={() => {}} currentTheme="tropical" onSetTheme={() => {}} />)
    const items = [...document.querySelectorAll("li")].map((item) => item.textContent)
    expect(items).toContain(KEYBOARD_HELP)
  })
})
