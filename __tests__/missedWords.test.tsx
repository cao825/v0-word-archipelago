import { configureStore } from "@reduxjs/toolkit"
import { act } from "react"
import { Provider } from "react-redux"
import GameBoard from "../components/game-board"
import { longestBoardWords } from "../lib/services/boardSolver"
import gameReducer, { selectIsland, submitWord, tickTimer, type Island } from "../lib/slices/gameSlice"
import { click, findButton, mount, pageText, unmountAll } from "./mount"

vi.mock("../components/island-map", () => ({ default: () => null }))
vi.mock("html2canvas", () => ({ default: async () => ({ toDataURL: () => "data:image/png;base64," }) }))

const createLine = (letters: string): Island[] => Array.from(letters, (letter, index) => ({
  id: `island-${index}`,
  letter,
  position: { x: 90 * (index + 1), y: 90 },
  size: 40,
  connections: [index - 1, index + 1]
    .filter((neighbor) => neighbor >= 0 && neighbor < letters.length)
    .map((neighbor) => `island-${neighbor}`),
}))

afterEach(unmountAll)

it("WORDISLES-T8 the longest board words come first and found ones are marked", () => {
  expect(longestBoardWords(createLine("CARES"), ["cArE"], 5)).toEqual([
    { word: "cares", found: false },
    { word: "serac", found: false },
    { word: "ares", found: false },
    { word: "care", found: true },
    { word: "sera", found: false },
  ])
})

it("WORDISLES-T8 words shorter than the minimum length are left out", () => {
  expect(longestBoardWords(createLine("ATE"), ["AT"], 5)).toEqual([
    { word: "ate", found: false },
    { word: "eta", found: false },
  ])
})

it("WORDISLES-T8 the results screen lists the longest words on this board", async () => {
  const islands = createLine("CARES")
  const store = configureStore({
    reducer: { game: gameReducer },
    preloadedState: {
      game: {
        ...gameReducer(undefined, { type: "test/init" }),
        islands,
        objectives: [],
        gameActive: true,
        timeLeft: 1,
      },
    },
  })
  for (const island of islands.slice(0, 4)) store.dispatch(selectIsland(island.id))
  store.dispatch(submitWord())

  await mount(
    <Provider store={store}>
      <GameBoard />
    </Provider>,
  )
  await act(async () => {
    store.dispatch(tickTimer())
  })
  await act(async () => {
    await vi.dynamicImportSettled()
  })

  const heading = "Longest words on this board"
  await vi.waitFor(() => expect(findButton("Submit Score")).toBeDefined(), { timeout: 5_000 })
  expect(pageText()).not.toContain(heading)
  await click("Skip")
  await vi.waitFor(() => expect(pageText()).toContain(heading))

  const section = [...document.querySelectorAll("h3")].find((element) => element.textContent === heading)?.closest("section")
  const rows = [...section!.querySelectorAll("li")]
  expect(rows.map((row) => [...row.children].map((item) => item.textContent))).toEqual([
    ["CARES", "5 letters"],
    ["SERAC", "5 letters"],
    ["ARES", "4 letters"],
    ["CARE", "4 letters", "found"],
    ["SERA", "4 letters"],
  ])

  await click("Share Results")
  await vi.waitFor(() => expect(pageText()).toContain("Share Your Results"))
  expect(pageText()).not.toContain(heading)
}, 20_000)
