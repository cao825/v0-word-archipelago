"use client"

import { useState } from "react"
import { PAST_DAYS_SHOWN } from "@/lib/constants"
<<<<<<< HEAD
import { isOver } from "@/lib/services/savedRound"
import { isDayInStreak } from "@/lib/services/dailyStats"
import { loadRounds } from "@/lib/utils/roundStorage"
=======
import { isOver } from "@/lib/services/dailyRound"
import { isDayInStreak } from "@/lib/services/dailyStats"
import { loadDailyRounds } from "@/lib/utils/dailyRoundStorage"
>>>>>>> origin/main
import { loadDailyStats } from "@/lib/utils/dailyStatsStorage"
import { pastDailyIds } from "@/lib/utils/puzzleClock"
import { formatPuzzleDate } from "@/lib/utils/puzzleDate"

/** The daily puzzles of earlier days, with the player's result for each one played. */
export default function PastDaysList({ onChoose }: { onChoose: (day: string) => void }) {
  // Read once: this is mounted each time the list opens, and only in the browser
<<<<<<< HEAD
  const [rounds] = useState(loadRounds)
=======
  const [rounds] = useState(loadDailyRounds)
>>>>>>> origin/main
  const [stats] = useState(loadDailyStats)
  const [days] = useState(() => pastDailyIds(PAST_DAYS_SHOWN))

  const describeDay = (day: string): string => {
    const round = rounds[day]
    if (round) return isOver(round) ? `${round.score} points` : "Playing"
    return isDayInStreak(stats, day) ? "Played" : "Play"
  }

  return (
    <div>
      <p className="mb-3 text-sm text-sky-100">You can play each day once. Past days do not change your streak.</p>
      <ul role="list" className="max-h-[50dvh] divide-y divide-sky-700 overflow-y-auto">
        {days.map((day) => {
          const status = describeDay(day)
          return (
            <li key={day}>
              <button
                type="button"
                // Its result was not saved, so there is nothing to open
                disabled={status === "Played"}
                onClick={() => onChoose(day)}
                className="flex min-h-11 w-full items-center justify-between gap-3 px-2 text-left text-sm text-white hover:bg-sky-700 disabled:text-sky-300 disabled:hover:bg-transparent"
              >
                <span>{formatPuzzleDate(day)}</span>{" "}
                <span className={status === "Play" ? "font-bold text-emerald-300" : ""}>{status}</span>
              </button>
            </li>
          )
        })}
      </ul>
    </div>
  )
}
