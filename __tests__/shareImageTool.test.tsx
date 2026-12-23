import { configureStore } from "@reduxjs/toolkit"
import { act } from "react"
import { Provider } from "react-redux"
import GameBoard from "../components/game-board"
import ShareResults from "../components/share-results"
import { store } from "../lib/store"
import gameReducer from "../lib/slices/gameSlice"
import { mount, unmountAll } from "./mount"

// The board draws on a canvas, which jsdom doesn't have.
vi.mock("../components/island-map", () => ({ default: () => null }))

// Records that the library was loaded; the factory runs only when something imports it.
const tool = vi.hoisted(() => ({ loaded: false }))
vi.mock("html2canvas", () => {
  tool.loaded = true
  return { default: async () => ({ toDataURL: () => "data:image/png;base64," }) }
})

const downloadLink = () =>
  [...document.querySelectorAll("a")].find((link) => link.textContent?.trim() === "Download Image")

beforeEach(() => window.localStorage.clear())
afterEach(unmountAll)

it("WORDISLES-T11 the page opens without loading the share image tool", async () => {
  await mount(
    <Provider store={configureStore({ reducer: { game: gameReducer } })}>
      <GameBoard />
    </Provider>,
  )
  await act(async () => {
    await vi.dynamicImportSettled()
  })

  expect(document.querySelector("[aria-label='Start Game']")).not.toBeNull()
  expect(tool.loaded).toBe(false)
})

it("WORDISLES-T11 the share view still offers Download Image", async () => {
  await mount(
    <Provider store={store}>
      <ShareResults
        score={120}
        foundWordsCount={4}
        completedObjectives={1}
        totalObjectives={3}
        puzzleDate="2026-12-22-15"
      />
    </Provider>,
  )
  await vi.waitFor(() => expect(downloadLink()).toBeDefined())

  expect(tool.loaded).toBe(true)
  expect(downloadLink()!.getAttribute("href")).toBe("data:image/png;base64,")
})
