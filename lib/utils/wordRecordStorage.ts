import { NO_WORD_RECORD, recordLongestWord, type RecordedWords, type WordRecord } from "../services/wordRecord"

const WORD_RECORD_KEY = "wordArchipelago_wordRecord"

/** Read the record saved on this device. Anything missing or damaged counts as none. */
export function loadWordRecord(): WordRecord {
  if (typeof window === "undefined") return NO_WORD_RECORD

  try {
    const saved = JSON.parse(localStorage.getItem(WORD_RECORD_KEY) ?? "null")
    const valid = saved && typeof saved.longestWord === "string" && /^[a-z]*$/.test(saved.longestWord)
    return valid ? { longestWord: saved.longestWord } : NO_WORD_RECORD
  } catch {
    return NO_WORD_RECORD
  }
}

/** Save a round's words on this device and return what they did to the record. */
export function saveRoundWords(foundWords: string[]): RecordedWords {
  const result = recordLongestWord(loadWordRecord(), foundWords)
  try {
    localStorage.setItem(WORD_RECORD_KEY, JSON.stringify(result.record))
  } catch (error) {
    console.error("Could not save the longest word:", error)
  }
  return result
}
