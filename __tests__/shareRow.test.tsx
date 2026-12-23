import { configureStore } from "@reduxjs/toolkit"
import { Provider } from "react-redux"
import ShareResults from "../components/share-results"
import { shareRow } from "../lib/services/shareRow"
import { SITE_URL } from "../lib/site-config"
import gameReducer from "../lib/slices/gameSlice"
import { formatPuzzleDate } from "../lib/utils/puzzleDate"
import { click, mount, pageText, unmountAll } from "./mount"

vi.mock("html2canvas", () => ({ default: async () => ({ toDataURL: () => "data:image/png;base64," }) }))

const foundWords = ["planet", "plan", "plane", "ant"]

async function renderResults(puzzleDate: string) {
  const store = configureStore({
    reducer: { game: gameReducer },
    preloadedState: { game: { ...gameReducer(undefined, { type: "init" }), foundWords } },
  })
  const writeText = vi.fn(async (_text: string) => {})
  const share = vi.fn(async (_data: ShareData) => {})
  vi.stubGlobal("navigator", { clipboard: { writeText }, share })

  await mount(
    <Provider store={store}>
      <ShareResults
        score={120}
        foundWordsCount={foundWords.length}
        completedObjectives={0}
        totalObjectives={3}
        puzzleDate={puzzleDate}
      />
    </Provider>,
  )
  return { share, writeText }
}

afterEach(() => {
  unmountAll()
  vi.unstubAllGlobals()
})

it("WORDISLES-T9 the row has one square per word coloured by its length", () => {
  expect(shareRow(foundWords)).toBe("🟨🟦🟩🟦")
  expect(shareRow(["islands"])).toBe("🟨")
  expect(shareRow([])).toBe("⬜")
})

it("WORDISLES-T9 the row stops at 15 squares and counts the rest", () => {
  const firstFifteen = Array(15).fill("tide")

  expect(shareRow(firstFifteen)).toBe("🟦".repeat(15))
  expect(shareRow([...firstFifteen, "plane", "planet"])).toBe(`${"🟦".repeat(15)} +2`)
})

it("WORDISLES-T9 the daily share text has the row and no found word", async () => {
  const { share, writeText } = await renderResults("2026-12-22")
  const row = "🟨🟦🟩🟦"
  const expected = [
    "🏝️ Word Isles Daily: Dec 22, 2026",
    row,
    "",
    "🏆 Score: 120",
    "📚 Words: 4",
    "🎯 Objectives: 0/3",
    "",
    `Play now at ${SITE_URL}`,
  ].join("\n")

  const date = [...document.querySelectorAll("p")].find((paragraph) => paragraph.textContent === "Dec 22, 2026")
  expect(date?.nextElementSibling?.textContent).toBe(row)
  await click("Share")
  await click("Copy Results")
  expect(share).toHaveBeenCalledWith({ text: expected })
  expect(writeText).toHaveBeenNthCalledWith(1, expected)

  await click("Copy Game Link")
  expect(writeText).toHaveBeenNthCalledWith(2, SITE_URL)
})

it("WORDISLES-T9 the hourly share text has no row", async () => {
  const puzzleDate = "2026-12-22-15"
  const { share, writeText } = await renderResults(puzzleDate)
  const expected = [
    `🏝️ Word Isles: ${formatPuzzleDate(puzzleDate)}`,
    "",
    "🏆 Score: 120",
    "📚 Words: 4",
    "🎯 Objectives: 0/3",
    "",
    `Play now at ${SITE_URL}`,
  ].join("\n")

  expect(pageText()).not.toMatch(/[🟦🟩🟨⬜]/u)
  await click("Share")
  await click("Copy Results")
  expect(share).toHaveBeenCalledWith({ text: expected })
  expect(writeText).toHaveBeenCalledWith(expected)
})
