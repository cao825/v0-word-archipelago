import PuzzleModePicker from "../components/puzzle-mode-picker"
import type { SavedRound } from "../lib/services/savedRound"
import { saveDailyResult } from "../lib/utils/dailyStatsStorage"
import { saveRound } from "../lib/utils/roundStorage"
import { mount, unmountAll } from "./mount"

const DAY_ID = "2026-12-23"
const HOUR_ID = "2026-12-23-12"

const round = (puzzleId: string, overrides: Partial<SavedRound>): SavedRound => ({
  puzzleId,
  mode: puzzleId.length > DAY_ID.length ? "hourly" : "daily",
  endsAt: Date.now() + 60_000,
  finished: false,
  score: 0,
  foundWords: [],
  completedObjectives: [],
  bonusWords: [],
  comboCount: 0,
  lastWordTime: 0,
  ...overrides,
})

async function openPicker(): Promise<string> {
  await mount(<PuzzleModePicker mode="hourly" onChange={() => {}} onShowPastDays={() => {}} onDealRandom={() => {}} />)
  await vi.waitFor(() => expect(document.querySelector("[data-testid='puzzle-status']")).not.toBeNull())
  return document.querySelector("[data-testid='puzzle-status']")!.textContent ?? ""
}

const buttonTexts = (): string[] => [...document.querySelectorAll("button")].map((button) => button.textContent!.trim())

beforeEach(() => {
  window.localStorage.clear()
  // Only the date is fake, so the page's own timers still run
  vi.useFakeTimers({ toFake: ["Date"], now: Date.UTC(2026, 11, 23, 12, 30) })
})
afterEach(() => {
  unmountAll()
  vi.useRealTimers()
})

describe("the first screen's puzzle status", () => {
  it("WORDISLES-T32 with nothing played the first screen says both puzzles are open and to play the Daily next", async () => {
    expect(await openPicker()).toBe("Daily: open · Hourly: open · Play next: Daily")
  })

  it("WORDISLES-T32 a finished daily says it is done with its points and sends the player to the hourly", async () => {
    saveRound(round(DAY_ID, { finished: true, score: 6455 }))

    const line = await openPicker()

    expect(line).toContain("Daily: done, 6455 points")
    expect(line).toContain("Play next: Hourly")
  })

  it("WORDISLES-T32 a daily counted only by the streak is done, and an unfinished hourly shows as being played", async () => {
    saveDailyResult(DAY_ID, 100)
    saveRound(round(HOUR_ID, { finished: false }))

    const line = await openPicker()

    expect(line).toContain("Daily: done ·")
    expect(line).toContain("Hourly: in play")
    expect(line).toContain("Play next: Hourly")
  })

  it("WORDISLES-T32 with both played the first screen points to a past day or Random", async () => {
    saveRound(round(DAY_ID, { finished: true, score: 6455 }))
    saveRound(round(HOUR_ID, { finished: true, score: 900 }))

    const line = await openPicker()

    expect(line.endsWith("Play next: a past day or Random")).toBe(true)
    expect(buttonTexts()).toEqual(["Hourly", "Daily", "Past Days", "Random"])

    // One line on a 390px phone: the type shrinks until the widest line (both done, with icons) fits
    const status = document.querySelector<HTMLElement>("[data-testid='puzzle-status']")!
    const widthEm = Number(status.style.getPropertyValue("--status-em"))
    const fontPx = Math.min(12, (390 - 24) / widthEm)
    const arialEmPerCharacter = 0.45
    expect(status.className).toContain("var(--status-em)")
    expect(line.length * arialEmPerCharacter * fontPx).toBeLessThanOrEqual(390 - 24)
    expect(status.className).toContain("whitespace-nowrap")
  })
})
