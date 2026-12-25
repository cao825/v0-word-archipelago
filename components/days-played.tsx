"use client"

import { useEffect, useState } from "react"
import { lastSevenDays } from "@/lib/services/daysPlayed"
import { currentPuzzleId } from "@/lib/utils/puzzleClock"
import { saveDayPlayed } from "@/lib/utils/daysPlayedStorage"

interface DaysPlayedProps {
  /** The round's found words: the same list for the whole round, a new one for the next. */
  roundKey: string[]
}

/** Saves today as a day played on this device and shows how many days there are, and which of the last seven. */
export default function DaysPlayed({ roundKey }: DaysPlayedProps) {
  const [days, setDays] = useState<string[] | null>(null)

  useEffect(() => {
    // Saving again is harmless: a day is never counted twice.
    // eslint-disable-next-line react-hooks/set-state-in-effect -- The list comes from the save itself, which must run once the results are really on screen, not during render.
    setDays(saveDayPlayed())
  }, [roundKey])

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
