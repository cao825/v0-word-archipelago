"use client"

import { useEffect, useRef, useState } from "react"
import { NO_WORD_RECORD, type RecordedWords } from "@/lib/services/wordRecord"
import { saveRoundWords } from "@/lib/utils/wordRecordStorage"

interface WordRecordProps {
  foundWords: string[]
}

const NOTHING_RECORDED: RecordedWords = { record: NO_WORD_RECORD, isNew: false, previous: "" }

/** Saves a round's longest word on this device and says how it compares with the earlier rounds. */
export default function WordRecord({ foundWords }: WordRecordProps) {
  const [result, setResult] = useState<RecordedWords>(NOTHING_RECORDED)
  const saved = useRef(false)

  useEffect(() => {
    // Saving again would find nothing longer and turn "new" into "so far", so it runs once.
    if (saved.current) return
    saved.current = true
    setResult(saveRoundWords(foundWords))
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
