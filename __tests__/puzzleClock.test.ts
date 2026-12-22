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

      expect(currentPuzzleId("hourly", now)).toBe("2026-12-22-15")
      expect(currentPuzzleStart("hourly", now)).toBe(Date.UTC(2026, 11, 22, 15))
      expect(msUntilNextPuzzle("hourly", now)).toBe((17 * 60 + 30) * 1000)
    },
  )

  it("starts a new puzzle exactly on the hour", () => {
    const hour = Date.UTC(2026, 11, 23, 0)

    expect(currentPuzzleId("hourly", hour - 1)).toBe("2026-12-22-23")
    expect(currentPuzzleId("hourly", hour)).toBe("2026-12-23-00")
  })

  it("starts one daily puzzle for everyone at midnight UTC", () => {
    process.env.TZ = "America/New_York"
    const midnight = Date.UTC(2026, 11, 23)

    expect(currentPuzzleId("daily", midnight - 1)).toBe("2026-12-22")
    expect(currentPuzzleId("daily", midnight)).toBe("2026-12-23")
    expect(msUntilNextPuzzle("daily", midnight - 1)).toBe(1)
  })

  it("formats the countdown", () => {
    expect(formatCountdown(5 * 3_600_000 + 61_000)).toBe("5:01:01")
    expect(formatCountdown(17 * 60_000 + 5_400)).toBe("17:05")
    expect(formatCountdown(0)).toBe("00:00")
  })
})
