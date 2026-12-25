"use client"

import { useEffect, useState } from "react"
import { NO_WORD_RECORD, type RecordedWords } from "@/lib/services/wordRecord"
import { saveRoundWords } from "@/lib/utils/wordRecordStorage"

interface WordRecordProps {
  foundWords: string[]
}

const NOTHING_RECORDED: RecordedWords = { record: NO_WORD_RECORD, isNew: false, previous: "" }

// What each round's words did to the record, kept by the round's own list. The results mount this
// again after the score prompt or the share view, and saving again would find nothing longer and
// turn "new" into "so far". A new round has a new list, so it is saved afresh.
const savedRounds = new WeakMap<string[], RecordedWords>()

/** Saves a round's longest word on this device and says how it compares with the earlier rounds. */
export default function WordRecord({ foundWords }: WordRecordProps) {
  const [result, setResult] = useState<RecordedWords>(NOTHING_RECORDED)

  useEffect(() => {
    let saved = savedRounds.get(foundWords)
    if (!saved) {
      saved = saveRoundWords(foundWords)
      savedRounds.set(foundWords, saved)
    }
    // eslint-disable-next-line react-hooks/set-state-in-effect -- The result comes from the save itself, which must run once the results are really on screen, not during render.
    setResult(saved)
  }, [foundWords])

  const { record, isNew, previous } = result
  if (record.longestWord === "") return null

  const word = record.longestWord.toUpperCase()
  return (
    <p className="mt-2 text-xs text-slate-200">
      {isNew
        ? `New longest word! ${word} beats your ${previous.toUpperCase()} (${word.length} letters)`
        : `Your longest word so far: ${word} (${word.length} letters)`}
    </p>
  )
}
