import { Provider } from "react-redux"
import ShareResults from "../components/share-results"
import { store } from "../lib/store"
import { SITE_URL } from "../lib/site-config"
import { formatPuzzleDate } from "../lib/utils/puzzleDate"
import { click, findButton, mount, unmountAll } from "./mount"

// Drawing the share image is slow in jsdom and is not what these tests check.
vi.mock("html2canvas", () => ({ default: async () => ({ toDataURL: () => "data:image/png;base64," }) }))

const setNavigator = (key: "clipboard" | "share", value: unknown) =>
  Object.defineProperty(navigator, key, { value, configurable: true })

const renderResults = () =>
  mount(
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

describe("ShareResults", () => {
  const copied: string[] = []

  beforeEach(() => {
    copied.length = 0
    setNavigator("clipboard", { writeText: async (text: string) => void copied.push(text) })
  })

  afterEach(() => {
    unmountAll()
    delete (navigator as { share?: unknown }).share
  })

  it("copies text and a link that lead to the real site", async () => {
    await renderResults()

    await click("Copy Results")
    await click("Copy Game Link")

    expect(copied[0]).toContain(`Play now at ${SITE_URL}`)
    expect(copied[1]).toBe(SITE_URL)
    expect(copied.join()).not.toContain("vercel.app")
  })

  it("offers the share sheet only where the browser has one", async () => {
    await renderResults()
    expect(findButton("Share")).toBeUndefined()
    unmountAll()

    const shared: ShareData[] = []
    setNavigator("share", async (data: ShareData) => void shared.push(data))
    await renderResults()
    await click("Share")

    expect(shared[0].text).toContain(SITE_URL)
  })
})

describe("formatPuzzleDate", () => {
  it("names the hour on the player's own clock", () => {
    const local = new Date("2026-12-22T15:00:00Z").toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit" })

    expect(formatPuzzleDate("2026-12-22-15")).toContain(local)
  })

  it("shows a daily puzzle's date the same everywhere", () => {
    expect(formatPuzzleDate("2026-12-22")).toBe("Dec 22, 2026")
  })

  it("shows nothing for a timestamp it can't read", () => {
    expect(formatPuzzleDate("")).toBe("")
  })
})
