/**
 * The longest word found on this device. Pure: storage lives in
 * lib/utils/wordRecordStorage.ts.
 */
export interface WordRecord {
  /** The longest word found in any round, lower case, or "" for none yet. */
  longestWord: string
}

export const NO_WORD_RECORD: WordRecord = { longestWord: "" }

export interface RecordedWords {
  record: WordRecord
  /** Whether this round beat an earlier longest word. A player's first round is not a record. */
  isNew: boolean
  /** The longest word before this round, "" for none. */
  previous: string
}

/**
 * Add a round's words. The round's longest word is the first, in the order found,
 * of the greatest length. The record takes it only when it is strictly longer, so
 * adding the same round again changes nothing.
 */
export function recordLongestWord(record: WordRecord, foundWords: string[]): RecordedWords {
  const previous = record.longestWord
  let longest = ""
  for (const word of foundWords) if (word.length > longest.length) longest = word

  if (longest.length <= previous.length) return { record, isNew: false, previous }
  return { record: { longestWord: longest }, isNew: previous !== "", previous }
}
