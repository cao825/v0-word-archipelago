"use client"

import { motion, AnimatePresence } from "framer-motion"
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

  // A refused word is cleared from the board at once, so say why in its place
  const refusal = (invalidSubmission || duplicateSubmission) && message

  return (
    <div className="h-8 flex items-center justify-center transition-all duration-300">
      <AnimatePresence mode="wait">
        {displayWord ? (
          <motion.div
            key={displayWord}
            initial={{ opacity: 0, y: -5 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 5 }}
            className={`font-mono font-bold text-lg tracking-wider ${getTextColor()}`}
          >
            {displayWord}
          </motion.div>
        ) : refusal ? (
          <motion.div
            key={refusal}
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.1 }}
            // The board's own live region already says this to a screen reader
            aria-hidden="true"
            className="rounded-full bg-slate-900/80 px-3 py-0.5 text-sm font-bold text-amber-300"
          >
            {refusal}
          </motion.div>
        ) : (
          <motion.div
            key="empty"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="text-sm text-sky-100"
          >
            Link islands to spell words of {MIN_WORD_LENGTH} letters or more
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  )
}
