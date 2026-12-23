"use client"

import { useEffect, useState } from "react"
import { Flame } from "lucide-react"
import type { ClockMode, PuzzleMode } from "@/lib/utils/puzzleClock"
import { currentPuzzleId } from "@/lib/utils/puzzleClock"
import { currentStreak } from "@/lib/services/dailyStats"
import { loadDailyStats } from "@/lib/utils/dailyStatsStorage"

const MODES: { mode: ClockMode; label: string }[] = [
  { mode: "hourly", label: "Hourly" },
  { mode: "daily", label: "Daily" },
]

const buttonStyle = (isChosen: boolean): string =>
<<<<<<< HEAD
  `min-h-11 min-w-16 rounded-md px-2 text-sm font-medium transition-colors sm:min-w-24 sm:px-4 ${
=======
  `min-h-11 min-w-20 rounded-md px-3 text-sm font-medium transition-colors sm:min-w-24 sm:px-4 ${
>>>>>>> origin/main
    isChosen ? "bg-amber-600 text-white" : "text-sky-100 hover:bg-sky-800"
  }`

interface PuzzleModePickerProps {
  mode: PuzzleMode
  onChange: (mode: ClockMode) => void
  onShowPastDays: () => void
<<<<<<< HEAD
  onDealRandom: () => void
=======
>>>>>>> origin/main
  /** Said under the buttons, such as why the daily puzzle did not open. */
  notice?: string
}

/** Chooses the puzzle before a round, and shows the daily streak. */
<<<<<<< HEAD
export default function PuzzleModePicker({ mode, onChange, onShowPastDays, onDealRandom, notice }: PuzzleModePickerProps) {
=======
export default function PuzzleModePicker({ mode, onChange, onShowPastDays, notice }: PuzzleModePickerProps) {
>>>>>>> origin/main
  const [streak, setStreak] = useState(0)

  // Read after mounting: the server has no saved stats to render.
  useEffect(() => {
    const timer = setTimeout(() => setStreak(currentStreak(loadDailyStats(), currentPuzzleId("daily"))), 0)
    return () => clearTimeout(timer)
  }, [])

  return (
    <div className="flex flex-col items-center gap-2 pt-3">
      <div role="group" aria-label="Puzzle" className="flex rounded-lg bg-sky-900 p-1">
        {MODES.map(({ mode: option, label }) => (
          <button
            key={option}
            type="button"
            aria-pressed={mode === option}
            onClick={() => onChange(option)}
            className={buttonStyle(mode === option)}
          >
            {label}
          </button>
        ))}
        <button
          type="button"
          aria-haspopup="dialog"
          aria-pressed={mode === "past"}
          onClick={onShowPastDays}
          className={buttonStyle(mode === "past")}
        >
          Past Days
        </button>
<<<<<<< HEAD
        <button
          type="button"
          aria-pressed={mode === "random"}
          onClick={onDealRandom}
          className={buttonStyle(mode === "random")}
        >
          Random
        </button>
=======
>>>>>>> origin/main
      </div>
      <p role="status" className="px-4 text-center text-sm text-amber-300 empty:hidden">
        {notice}
      </p>
      {streak > 0 && (
        <p className="flex items-center gap-1 text-sm text-amber-300">
          <Flame size={16} aria-hidden="true" />
          {streak}-day daily streak
        </p>
      )}
    </div>
  )
}
