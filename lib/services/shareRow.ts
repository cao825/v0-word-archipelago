import { BONUS_WORD_MIN_LENGTH } from "../constants"

/** Most squares shown in the share row; words past this are counted as "+N". */
const MAX_SQUARES = 15
/** Word length that gets the green square (shorter words are blue, bonus-length words yellow). */
const GREEN_SQUARE_WORD_LENGTH = 5

export function shareRow(foundWords: string[]): string {
  if (foundWords.length === 0) return "⬜"

  const squares = foundWords.slice(0, MAX_SQUARES).map((word) => {
    if (word.length >= BONUS_WORD_MIN_LENGTH) return "🟨"
    return word.length === GREEN_SQUARE_WORD_LENGTH ? "🟩" : "🟦"
  })
  const overflow = foundWords.length - squares.length

  return squares.join("") + (overflow > 0 ? ` +${overflow}` : "")
}
