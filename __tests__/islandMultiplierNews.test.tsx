import { configureStore } from "@reduxjs/toolkit"
import { act } from "react"
import { Provider } from "react-redux"
import GameBoard from "../components/game-board"
import MobileSettingsSheet from "../components/mobile-settings-sheet"
import gameReducer, { selectIsland, submitWord, type Island, type Objective } from "../lib/slices/gameSlice"
import { mount, unmountAll } from "./mount"

vi.mock("../components/island-map", () => ({ default: () => null }))

/** A line of islands; `marks` gives the multiplier of the island at an index. */
const createLine = (letters: string, marks: Record<number, number> = {}): Island[] =>
  Array.from(letters, (letter, index) => ({
    id: `island-${index}`,
    letter,
    position: { x: 90 * (index + 1), y: 90 },
    size: 40,
    connections: [index - 1, index + 1]
      .filter((neighbor) => neighbor >= 0 && neighbor < letters.length)
      .map((neighbor) => `island-${neighbor}`),
    ...(marks[index] ? { multiplier: marks[index] } : {}),
  }))

afterEach(() => {
  unmountAll()
  localStorage.clear()
  sessionStorage.clear()
})

// A round with every goal done is over, so the rounds below keep one goal that no word here reaches
const unreached: Objective = {
  id: "startsWith-z",
  type: "startsWith",
  parameter: "z",
  description: "Find a word starting with 'z'",
  completed: false,
}

async function mountRound(letters: string, marks: Record<number, number> = {}, objectives: Objective[] = [unreached]) {
  const islands = createLine(letters, marks)
  const store = configureStore({
    reducer: { game: gameReducer },
    preloadedState: {
      game: { ...gameReducer(undefined, { type: "test/init" }), islands, objectives, gameActive: true, timeLeft: 60 },
    },
  })
  await mount(
    <Provider store={store}>
      <GameBoard />
    </Provider>,
  )
  const score = async (count: number) => {
    await act(async () => {
      for (const island of islands.slice(0, count)) store.dispatch(selectIsland(island.id))
    })
    await act(async () => {
      store.dispatch(submitWord())
    })
  }
  return { store, score }
}

const wordLine = () => document.querySelector("[data-testid=word-line]")!

it("WORDISLES-T41 a word through a marked island shows the mark beside its points", async () => {
  const two = await mountRound("CARES", { 1: 2 })
  await two.score(4)
  const points = two.store.getState().game.pointsAnimation.points
  expect(points).toBeGreaterThan(0)
  expect(wordLine().textContent).toContain("2×")
  expect(wordLine().textContent).toContain(`+${points}`)
  // A second round of the same puzzle, as if on a fresh page: nothing found yet
  unmountAll()
  localStorage.clear()
  sessionStorage.clear()

  const three = await mountRound("CARES", { 1: 3 })
  await three.score(4)
  expect(wordLine().textContent).toContain("3×")
})

it("WORDISLES-T41 a word through no marked island shows no mark", async () => {
  // Control: the same word through a marked island does show the mark, so the absence below is the
  // mark being withheld, not the mark never being drawn
  const marked = await mountRound("CARES", { 1: 2 })
  await marked.score(4)
  expect(wordLine().textContent).toContain("2×")
  unmountAll()
  localStorage.clear()
  sessionStorage.clear()

  const { store, score } = await mountRound("CARES")
  await score(4)

  expect(store.getState().game.pointsAnimation.points).toBeGreaterThan(0)
  expect(wordLine().textContent).toContain("CARE")
  expect(wordLine().textContent).not.toContain("×")
})

it("WORDISLES-T41 the mark shows beside a reached goal and the first word", async () => {
  const { score } = await mountRound("CARES", { 1: 2 }, [
    {
      id: "startsWith-c",
      type: "startsWith",
      parameter: "c",
      description: "Find a word starting with 'c'",
      completed: false,
    },
    unreached,
  ])
  await score(4)

  expect(wordLine().textContent).toContain("Goal reached +50")
  expect(wordLine().textContent).toContain("First word!")
  expect(wordLine().textContent).toContain("2×")
})

it("WORDISLES-T41 How to Play says what a marked island does", async () => {
  await mount(<MobileSettingsSheet isOpen onClose={() => {}} currentTheme="tropical" onSetTheme={() => {}} />)
  expect(document.body.textContent).toContain("multiplies the points of a word that uses it")
})
