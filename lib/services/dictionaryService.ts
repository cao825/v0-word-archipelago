// Dictionary Service - Handles word validation and dictionary operations
import { canFormWord, getWordDifficulty } from "./word-utils"
import { MIN_WORD_LENGTH } from "../constants"
import { decodePlayableWords } from "./playable-words"
import { applyValidationRules, validationRules } from "./validation-rules"

// Decoding preserves the alphabetical order needed by hasWordStartingWith.
const dictionary: string[] = []
const twoLetterWords = new Set<string>()
for (const word of decodePlayableWords()) {
  if (word.length >= MIN_WORD_LENGTH) dictionary.push(word)
  if (word.length === 2) twoLetterWords.add(word)
}
const dictionarySet = new Set(dictionary)

/**
 * Whether any dictionary word starts with these lowercase letters.
 *
 * A binary search needs no index, so nothing has to be built while the page loads.
 */
export function hasWordStartingWith(prefix: string): boolean {
  let low = 0
  let high = dictionary.length
  while (low < high) {
    const middle = (low + high) >>> 1
    if (dictionary[middle] < prefix) low = middle + 1
    else high = middle
  }
  return low < dictionary.length && dictionary[low].startsWith(prefix)
}

/**
 * Validate if a word is valid according to game rules
 */
export function validateWord(word: string): boolean {
  if (!word) return false

  const lowerWord = word.toLowerCase()

  // Minimum length check
  if (lowerWord.length < MIN_WORD_LENGTH) return false

  // Apply validation rules (handles patterns like Q without U, etc.)
  if (!applyValidationRules(lowerWord)) return false

  // Check dictionary
  return dictionarySet.has(lowerWord)
}

/**
 * Check if a prefix could potentially form a valid word
 */
export function couldBeValidWord(prefix: string): boolean {
  if (!prefix) return true

  const lowerPrefix = prefix.toLowerCase()

  // Apply prefix validation rules
  if (!validationRules.qRequiresU(lowerPrefix)) return false

  return hasWordStartingWith(lowerPrefix)
}

/**
 * Find all possible words that can be formed with given letters
 */
export function getPossibleWords(letters: string[]): string[] {
  const possibleWords: string[] = []

  for (const word of dictionarySet) {
    if (canFormWord(word, letters)) {
      possibleWords.push(word)
    }
  }

  return possibleWords
}

/**
 * Check if a 2-letter word is valid (for special game modes)
 */
export function isValidTwoLetterWord(word: string): boolean {
  if (!word || word.length !== 2) return false
  return twoLetterWords.has(word.toLowerCase())
}

export { dictionary, dictionarySet, getWordDifficulty }
