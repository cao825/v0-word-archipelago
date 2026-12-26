"use client"

import { useEffect, useState } from "react"
import { useAppSelector } from "@/lib/hooks/hooks"
import { dayOfRound, lastSevenDays } from "@/lib/services/daysPlayed"
import { currentPuzzleId, type PuzzleMode } from "@/lib/utils/puzzleClock"
import { saveDayPlayed } from "@/lib/utils/daysPlayedStorage"

interface DaysPlayedProps {
  mode: PuzzleMode
  puzzleId: string
  /** The round's found words: the same list for the whole round, a new one for the next. */
  roundKey: string[]
}

// The day each round counts for, kept by the round's own list. The results mount this again after
// the score prompt or the share view, perhaps past midnight, and the day must not move.
const countedDays = new WeakMap<string[], string>()

/** Saves the day a round counts for as a day played on this device and shows how many days there are, and which of the last seven. */
export default function DaysPlayed({ mode, puzzleId, roundKey }: DaysPlayedProps) {
  const [days, setDays] = useState<string[] | null>(null)
  const endsAt = useAppSelector((state) => state.game.roundEndsAt)

  useEffect(() => {
    let day = countedDays.get(roundKey)
    if (!day) {
      day = dayOfRound(mode, puzzleId, endsAt, currentPuzzleId("daily"))
      countedDays.set(roundKey, day)
    }
    // Old results count for the day they were played, which is already saved. Saving a day again changes nothing.
    // eslint-disable-next-line react-hooks/set-state-in-effect -- The list comes from the save itself, which must run once the results are really on screen, not during render.
    setDays(saveDayPlayed(day))
  }, [mode, puzzleId, roundKey, endsAt])

  if (!days) return null

  const week = lastSevenDays(days, currentPuzzleId("daily"))
  const played = week.filter(Boolean).length
  return (
    <p className="mb-5 flex items-center justify-center gap-2 text-center text-xs text-slate-200">
      <span>{days.length === 1 ? "Played on 1 day" : `Played on ${days.length} days`}</span>
      <span role="img" aria-label={`Played ${played} of the last 7 days`} className="flex gap-1">
        {week.map((isPlayed, index) => (
          <span
            key={index}
            className={`h-2.5 w-2.5 rounded-sm border ${isPlayed ? "border-emerald-500 bg-emerald-500" : "border-slate-500 bg-transparent"}`}
          />
        ))}
      </span>
    </p>
  )
}
