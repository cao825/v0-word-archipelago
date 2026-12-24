import { configureStore } from "@reduxjs/toolkit"
import { act } from "react"
import { Provider } from "react-redux"
import GameBoard from "../components/game-board"
import gameReducer, { selectIsland, submitWord, type Island, type Objective } from "../lib/slices/gameSlice"
import { mount, unmountAll } from "./mount"

vi.mock("../components/island-map", () => ({ default: () => null }))

const createLine = (letters: string): Island[] =>
  Array.from(letters, (letter, index) => ({
    id: `island-${index}`,
    letter,
    position: { x: 90 * (index + 1), y: 90 },
    size: 40,
    connections: [index - 1, index + 1]
      .filter((neighbor) => neighbor >= 0 && neighbor < letters.length)
      .map((neighbor) => `island-${neighbor}`),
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

async function mountRound(letters: string, objectives: Objective[] = [unreached]) {
  const islands = createLine(letters)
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
  return { store, islands, score }
}

/** On the screen: not inside anything hidden, such as the results that wait for the round to end. */
const isShown = (element: Element | null): boolean =>
  element === null || (getComputedStyle(element).display !== "none" && isShown(element.parentElement))

const wordLine = () => document.querySelector("[data-testid=word-line]")!

it("WORDISLES-T28 a scored word shows with its points in the line above the board", async () => {
  const { store, score } = await mountRound("CARES")
  await score(4)

  const points = store.getState().game.pointsAnimation.points
  expect(points).toBeGreaterThan(0)
  expect(wordLine().textContent).toContain("CARE")
  expect(wordLine().textContent).toContain(`+${points}`)
})

it("WORDISLES-T28 no message about a scored word is pinned over the board or the clock", async () => {
  const { store, score } = await mountRound("CARES")
  await score(4)

  const points = store.getState().game.pointsAnimation.points
  const pinned = [...document.querySelectorAll(".fixed")].filter(isShown).map((element) => element.textContent ?? "")
  for (const text of pinned) {
    expect(text).not.toContain("CARE")
    expect(text).not.toContain(`+${points}`)
  }
})

it("WORDISLES-T28 a long word and a reached goal are named beside the scored word", async () => {
  const { score } = await mountRound("CARESS", [
    { id: "length-6", type: "length", parameter: 6, description: "Find a word with 6 letters", completed: false },
    unreached,
  ])
  await score(6)

  expect(wordLine().textContent).toContain("Goal reached +50")
  expect(wordLine().textContent).toContain("6-letter word!")
})

it("WORDISLES-T28 the next letter takes the place of the news", async () => {
  const { store, islands, score } = await mountRound("CARES")
  await score(4)
  const points = store.getState().game.pointsAnimation.points
  expect(wordLine().textContent).toContain(`+${points}`)

  await act(async () => {
    store.dispatch(selectIsland(islands[0].id))
  })
  expect(wordLine().textContent).not.toContain(`+${points}`)
  expect(wordLine().textContent).toContain("C")
})
