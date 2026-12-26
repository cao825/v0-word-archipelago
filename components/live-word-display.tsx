"use client"

import { motion } from "framer-motion"
import { MIN_WORD_LENGTH } from "@/lib/constants"

/** What the last scored word earned: told in the word line until the next letter is picked. */
export interface RoundNews {
  word: string
  points: number
  /** The island mark the word went through (2 or 3); 1 or absent when none. */
  multiplier?: number
  /** Short pills beside the word: a goal reached, a long word, a combo. */
  notes: string[]
}

interface LiveWordDisplayProps {
  currentWord: string
  isValid: boolean
  invalidSubmission: boolean
  duplicateSubmission: boolean
  /** Why the last word was refused. */
  message?: string
  /** A tap on an island that is not joined was just refused: `message` says why. */
  refusedTap?: boolean
  news?: RoundNews | null
}

export default function LiveWordDisplay({
  currentWord,
  isValid,
  invalidSubmission,
  duplicateSubmission,
  message = "",
  refusedTap = false,
  news = null,
}: LiveWordDisplayProps) {
  // `displayWord` is derived directly from the `currentWord` prop — no local
  // state/effect mirror needed (the prop change already re-renders the component).
  const displayWord = currentWord

  // Colour only what the game knows. Letters still being spelled are white:
  // `isValid` means "not already found", not "a word", so it never turns green.
  const getTextColor = () => {
    if (invalidSubmission) return "text-red-500"
    if (duplicateSubmission) return "text-amber-500"
    if (displayWord.length >= 2 && !isValid) return "text-red-400"
    return "text-white"
  }

  // Say why a word was refused. Most are cleared from the board at once, but a
  // single letter stays picked, so the reason must not depend on an empty word.
  const refusal = (invalidSubmission || duplicateSubmission || refusedTap) && message

  // Nothing here waits for an animation: a swipe adds letters faster than one would end
  return (
    <div data-testid="word-line" className="flex h-10 items-center justify-center gap-2">
      {displayWord && (
        <div className={`flex gap-1 font-mono text-xl font-bold ${getTextColor()}`}>
          {[...displayWord].map((letter, index) => (
            <motion.span
              key={index}
              initial={{ scale: 0.6 }}
              animate={{ scale: 1 }}
              transition={{ duration: 0.12 }}
              className="flex h-8 w-7 items-center justify-center rounded-md bg-sky-950/70 ring-1 ring-white/25"
            >
              {letter}
            </motion.span>
          ))}
        </div>
      )}
      {refusal && (
        // The board's own live region already says this to a screen reader
        <p aria-hidden="true" className="rounded-full bg-slate-900/80 px-3 py-0.5 text-sm font-bold text-amber-300">
          {refusal}
        </p>
      )}
      {!displayWord && !refusal && news && (
        <motion.div
          // Keyed on the word, so each scored word scales in once
          key={news.word}
          initial={{ scale: 0.8 }}
          animate={{ scale: 1 }}
          transition={{ duration: 0.15 }}
          className="flex items-center gap-2"
        >
          <span className="font-mono text-xl font-bold text-white">{news.word}</span>
          <span className="font-bold text-emerald-300">+{news.points}</span>
          {news.multiplier !== undefined && news.multiplier > 1 && (
            // The same mark the island wears; the board's live region already says the rest to a screen reader
            <span
              aria-hidden="true"
              className={`rounded-full px-2 py-0.5 text-xs font-bold text-white ${news.multiplier >= 3 ? "bg-red-700" : "bg-orange-700"}`}
            >
              {news.multiplier}×
            </span>
          )}
          {news.notes.map((note) => (
            <span key={note} className="rounded-full bg-amber-500/90 px-2 py-0.5 text-xs font-bold text-white">
              {note}
            </span>
          ))}
        </motion.div>
      )}
      {!displayWord && !refusal && !news && (
        <p className="text-sm text-sky-100">Slide or tap along the lines to spell {MIN_WORD_LENGTH} letters or more</p>
      )}
    </div>
  )
}
