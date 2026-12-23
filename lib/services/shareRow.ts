import { BONUS_WORD_MIN_LENGTH } from "../constants"

const MAX_SQUARES = 15

export function shareRow(foundWords: string[]): string {
  if (foundWords.length === 0) return "⬜"

  const squares = foundWords.slice(0, MAX_SQUARES).map((word) => {
    if (word.length >= BONUS_WORD_MIN_LENGTH) return "🟨"
    return word.length === 5 ? "🟩" : "🟦"
  })
  const overflow = foundWords.length - squares.length

  return squares.join("") + (overflow > 0 ? ` +${overflow}` : "")
}
