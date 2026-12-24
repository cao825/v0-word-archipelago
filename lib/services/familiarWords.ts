import { encodedFamiliarWords } from "./familiar-words"
import { decodePlayableWords } from "./playable-words"

const familiarWords = new Set(decodePlayableWords(encodedFamiliarWords))

/** Whether most adults who speak English know the word. */
export const isFamiliarWord = (word: string): boolean => familiarWords.has(word.toLowerCase())
