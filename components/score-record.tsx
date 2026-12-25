"use client"

import { useEffect, useState } from "react"
import type { RecordedMode, RecordedScore } from "@/lib/services/scoreRecord"
import { saveRoundScore } from "@/lib/utils/scoreRecordStorage"

interface ScoreRecordProps {
  mode: RecordedMode
  score: number
  /** The round's found words: the same list for the whole round, a new one for the next. */
  roundKey: string[]
}

const KIND: Record<RecordedMode, string> = { hourly: "hourly", past: "past day", random: "random board" }

// What each round's score did to the record, kept by the round's own list. The results mount this
// again after the score prompt or the share view, and saving again would find nothing greater and
// turn "new" into "so far". A new round has a new list, so it is saved afresh.
const savedRounds = new WeakMap<string[], RecordedScore>()

/** Saves a round's score on this device and says how it compares with the earlier rounds of its kind. */
export default function ScoreRecord({ mode, score, roundKey }: ScoreRecordProps) {
  const [result, setResult] = useState<RecordedScore | null>(null)

  useEffect(() => {
    if (!(score > 0)) return
    let saved = savedRounds.get(roundKey)
    if (!saved) {
      saved = saveRoundScore(mode, score)
      savedRounds.set(roundKey, saved)
    }
    // eslint-disable-next-line react-hooks/set-state-in-effect -- The result comes from the save itself, which must run once the results are really on screen, not during render.
    setResult(saved)
  }, [mode, score, roundKey])

  if (!(score > 0) || !result) return null

  const kind = KIND[mode]
  return (
    <p className="mb-5 text-center text-xs text-slate-200">
      {result.isNew
        ? `New best ${kind} score! ${score} beats your ${result.previous}`
        : `Your best ${kind} score: ${result.record[mode]}`}
    </p>
  )
}
