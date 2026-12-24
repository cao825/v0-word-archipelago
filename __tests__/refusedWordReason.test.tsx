import { configureStore } from "@reduxjs/toolkit"
import { act, type ReactNode } from "react"
import { Provider } from "react-redux"
import GameBoard from "../components/game-board"
import LiveWordDisplay from "../components/live-word-display"
import gameReducer, { gameSlice, type Island } from "../lib/slices/gameSlice"
import { click, mount, pageText, unmountAll } from "./mount"

vi.mock("../components/island-map", () => ({ default: () => null }))

// Swap the word line at once, without waiting for the old text to fade out
vi.mock("framer-motion", async (importOriginal) => ({
  ...(await importOriginal<typeof import("framer-motion")>()),
  AnimatePresence: ({ children }: { children?: ReactNode }) => children,
}))

afterEach(() => {
  unmountAll()
  localStorage.clear()
})

const islands: Island[] = "CATXQ".split("").map((letter, index, letters) => ({
  id: letter,
  letter,
  position: { x: 90 * (index + 1), y: 90 },
  size: 40,
  connections: [letters[index - 1], letters[index + 1]].filter(Boolean),
}))

async function playRound() {
  const game = { ...gameSlice.getInitialState(), islands, objectives: [], gameActive: true }
  const store = configureStore({ reducer: { game: gameReducer }, preloadedState: { game } })
  await mount(
    <Provider store={store}>
      <GameBoard />
    </Provider>,
  )
}

async function pick(letters: string) {
  for (const letter of letters) {
    const island = document.querySelector<HTMLButtonElement>(`button[aria-label^="${letter},"]`)!
    await act(async () => island.click())
  }
}

/** What a sighted player reads: the page without its screen reader text. */
function screenText(): string {
  const page = document.body.cloneNode(true) as HTMLElement
  page.querySelectorAll(".sr-only").forEach((element) => element.remove())
  return page.textContent ?? ""
}

const TOO_SHORT = "Words must be at least 3 letters long!"

describe("the word line after a refused word", () => {
  it("a refused word shows why on the screen", async () => {
    await playRound()

    // One letter stays picked after its refusal; the others are cleared
    await pick("C")
    await click("Submit")
    expect(screenText()).toContain(TOO_SHORT)
    expect(document.querySelector("div.font-mono.text-red-500")?.textContent).toBe("C")
    await click("Clear")

    for (const [letters, reason] of [
      ["CA", TOO_SHORT],
      ["TXQ", "Not a valid word!"],
    ]) {
      await pick(letters)
      await click("Submit")
      expect(screenText()).toContain(reason)
    }

    await pick("CAT")
    await click("Submit")
    await pick("CAT")
    await click("Submit")
    expect(screenText()).toContain("You've already found this word!")
  })

  it("picking again or clearing ends a refusal", async () => {
    await playRound()

    await pick("C")
    await click("Submit")
    await pick("A")
    expect(screenText()).not.toContain(TOO_SHORT)
    expect(screenText()).not.toContain("Island selected!")
    expect(document.querySelector("div.font-mono")?.textContent).toBe("CA")

    await click("Submit")
    await pick("C")
    await click("Submit")
    await click("Clear")
    expect(screenText()).not.toContain("Selection cleared!")

    await pick("C")
    await click("Submit")
    await act(async () => {
      window.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape" }))
    })
    expect(screenText()).not.toContain("Selection cleared!")
  })

  it("a word already found shows why on the screen", async () => {
    await mount(
      <LiveWordDisplay
        currentWord=""
        isValid={false}
        invalidSubmission={false}
        duplicateSubmission
        message="You've already found this word!"
      />,
    )
    expect(pageText()).toBe("You've already found this word!")
  })

  it("the word line keeps its hint when no word was refused", async () => {
    await mount(
      <LiveWordDisplay
        currentWord=""
        isValid={false}
        invalidSubmission={false}
        duplicateSubmission={false}
        message="Word found! +10 points"
      />,
    )
    expect(pageText()).toContain("Slide or tap along the lines")
    expect(pageText()).not.toContain("Word found")
  })
})
