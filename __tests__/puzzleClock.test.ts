import { currentPuzzleId, currentPuzzleStart, formatCountdown, msUntilNextPuzzle } from "../lib/utils/puzzleClock"

describe("puzzle clock", () => {
  const originalTimeZone = process.env.TZ
  afterEach(() => {
    process.env.TZ = originalTimeZone
  })

  // Kolkata is 5:30 ahead of UTC and Kathmandu 5:45, so their local hours do not
  // start when the puzzle's do.
  it.each(["America/New_York", "Asia/Kolkata", "Asia/Kathmandu", "Pacific/Auckland"])(
    "gives a player in %s the same puzzle as everyone else",
    (timeZone) => {
      process.env.TZ = timeZone
      const now = Date.UTC(2026, 11, 22, 15, 42, 30)
      expect(new Date(now).getHours()).not.toBe(15) // the time zone really changed

      expect(currentPuzzleId(now)).toBe("2026-12-22-15")
      expect(currentPuzzleStart(now)).toBe(Date.UTC(2026, 11, 22, 15))
      expect(msUntilNextPuzzle(now)).toBe((17 * 60 + 30) * 1000)
    },
  )

  it("starts a new puzzle exactly on the hour", () => {
    const hour = Date.UTC(2026, 11, 23, 0)

    expect(currentPuzzleId(hour - 1)).toBe("2026-12-22-23")
    expect(currentPuzzleId(hour)).toBe("2026-12-23-00")
  })

  it("formats the countdown as minutes and seconds", () => {
    expect(formatCountdown(17 * 60_000 + 5_400)).toBe("17:05")
    expect(formatCountdown(0)).toBe("00:00")
  })
})
