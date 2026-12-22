"use client"

import { useEffect, useState } from "react"
import { Flame } from "lucide-react"
import { NO_DAILY_STATS, type DailyStats } from "@/lib/services/dailyStats"
import { saveDailyResult } from "@/lib/utils/dailyStatsStorage"

interface DailyResultProps {
  puzzleId: string
  score: number
}

/** Saves a finished daily puzzle on this device and shows the streak. */
export default function DailyResult({ puzzleId, score }: DailyResultProps) {
  const [stats, setStats] = useState<DailyStats>(NO_DAILY_STATS)

  useEffect(() => {
    // Saving the same day twice changes nothing, so a repeated effect is harmless.
    // eslint-disable-next-line react-hooks/set-state-in-effect -- The new stats come from the save itself, which must run once the results are really on screen, not during render.
    setStats(saveDailyResult(puzzleId, score))
  }, [puzzleId, score])

  return (
    <div className="mb-5 rounded-lg border border-slate-700 bg-slate-800 p-3">
      <p className="flex items-center justify-center gap-1 font-bold text-amber-300">
        <Flame size={18} aria-hidden="true" />
        {stats.streak}-day streak
      </p>
      <p className="mt-1 text-xs text-slate-200">
        Longest {stats.longestStreak} · Best score {stats.bestScore} · Saved on this device
      </p>
    </div>
  )
}
