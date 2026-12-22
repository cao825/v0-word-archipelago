"use client"

import { useState, useEffect } from "react"
import { Clock } from "lucide-react"
import { formatCountdown, msUntilNextPuzzle } from "@/lib/utils/puzzleClock"

export default function NextPuzzleCountdown() {
  // Set after mounting: the server's clock would not match the browser's.
  const [msRemaining, setMsRemaining] = useState<number | null>(null)

  // usePuzzleChecker loads the new board when the count reaches zero.
  useEffect(() => {
    const update = () => setMsRemaining(msUntilNextPuzzle())
    const first = setTimeout(update, 0)
    const interval = setInterval(update, 1000)

    return () => {
      clearTimeout(first)
      clearInterval(interval)
    }
  }, [])

  return (
    <div className="flex flex-col items-center justify-center py-4">
      <div className="flex items-center gap-2 text-amber-400 mb-1">
        <Clock size={18} />
        <span className="text-lg font-mono font-bold">{msRemaining === null ? "--:--" : formatCountdown(msRemaining)}</span>
      </div>
      <p className="text-sm text-slate-300">until next puzzle</p>
    </div>
  )
}
