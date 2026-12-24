"use client"

import { motion } from "framer-motion"
import { MIN_WORD_LENGTH } from "@/lib/constants"

interface LiveWordDisplayProps {
  currentWord: string
  isValid: boolean
  invalidSubmission: boolean
  duplicateSubmission: boolean
  /** Why the last word was refused. */
  message?: string
}

export default function LiveWordDisplay({
  currentWord,
  isValid,
  invalidSubmission,
  duplicateSubmission,
  message = "",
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
  const refusal = (invalidSubmission || duplicateSubmission) && message

  // Nothing here waits for an animation: a swipe adds letters faster than one would end
  return (
    <div className="flex h-10 items-center justify-center gap-2">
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
      {!displayWord && !refusal && (
        <p className="text-sm text-sky-100">Slide or tap along the lines to spell {MIN_WORD_LENGTH} letters or more</p>
      )}
    </div>
  )
}
