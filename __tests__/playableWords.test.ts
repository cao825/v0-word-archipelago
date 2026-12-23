import packageWords from "an-array-of-english-words"
import { ISLAND_COUNT_VARIANCE, MIN_ISLANDS, MIN_WORD_LENGTH } from "../lib/constants"
import { isValidTwoLetterWord, validateWord } from "../lib/services/dictionaryService"
import { decodePlayableWords } from "../lib/services/playable-words"
import { applyValidationRules } from "../lib/services/validation-rules"

const maxWordLength = MIN_ISLANDS + ISLAND_COUNT_VARIANCE - 1

it("WORDISLES-T1 the shipped list equals the package words a board can hold", () => {
  const expected = packageWords.filter((word) => word.length >= 2 && word.length <= maxWordLength).sort()

  expect(decodePlayableWords()).toEqual(expected)
  expect(isValidTwoLetterWord("AT")).toBe(true)
})

it("WORDISLES-T1 words of 3 to 16 letters validate as they did before", () => {
  const originalDictionary = new Set(packageWords.map((word) => word.toLowerCase()))
  const words = packageWords.filter((word) => word.length >= MIN_WORD_LENGTH && word.length <= maxWordLength)
  words.push("QUEEN", "QAT")
  for (let length = MIN_WORD_LENGTH; length <= maxWordLength; length++) {
    words.push("z".repeat(length))
  }

  const mismatches = words.filter((word) => {
    const lowerWord = word.toLowerCase()
    const previouslyValid = originalDictionary.has(lowerWord) && applyValidationRules(lowerWord)
    return validateWord(word) !== previouslyValid
  })

  expect(mismatches).toEqual([])
})
