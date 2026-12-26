import { configureStore } from "@reduxjs/toolkit"
import { Provider } from "react-redux"
import GameOverModal from "../components/game-over-modal"
import gameReducer from "../lib/slices/gameSlice"
import { mount, unmountAll } from "./mount"

beforeEach(() => {
  window.localStorage.clear()
})
afterEach(unmountAll)

it("WORDISLES-T42 the results' buttons sit in a footer pinned to the bottom of the card", async () => {
  await mount(
    <Provider store={configureStore({ reducer: { game: gameReducer } })}>
      <GameOverModal
        score={40}
        foundWords={["islands", "cat"]}
        bestWord={null}
        objectives={[]}
        onResetGame={() => {}}
        onDealRandom={() => {}}
        onChooseAnother={() => {}}
        onShowPastDays={() => {}}
        onShare={() => {}}
        puzzleDate="2026-01-01"
        puzzleMode="random"
      />
    </Provider>,
  )

  const footer = document.querySelector<HTMLElement>("[data-testid=results-actions]")
  expect(footer).not.toBeNull()
  for (const name of ["sticky", "bottom-0", "bg-slate-900"]) expect(footer!.classList.contains(name)).toBe(true)

  const labels = [...footer!.querySelectorAll("button")].map((button) => button.textContent?.trim())
  expect(labels).toEqual(["Play Another Random Puzzle", "Share Results", "Choose Another Puzzle"])

  expect(footer!.parentElement!.lastElementChild).toBe(footer)
})
