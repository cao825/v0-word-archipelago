import { ISLAND_COUNT_VARIANCE, MIN_ISLANDS, MIN_WORD_LENGTH } from "../lib/constants"
import { validateWord, couldBeValidWord, getWordDifficulty, dictionary } from "../lib/services/dictionaryService"

describe("Dictionary Service", () => {
  describe("validateWord", () => {
    it("should validate common words correctly", () => {
      // Test a variety of common words (3+ letters)
      expect(validateWord("the")).toBe(true)
      expect(validateWord("and")).toBe(true)
      expect(validateWord("loud")).toBe(true)
      expect(validateWord("water")).toBe(true)
      expect(validateWord("computer")).toBe(true)
      expect(validateWord("nods")).toBe(true) // Ensure plurals work
    })

    it("should be case insensitive", () => {
      expect(validateWord("LOUD")).toBe(true)
      expect(validateWord("Loud")).toBe(true)
      expect(validateWord("lOuD")).toBe(true)
    })

    it("should reject words that are not in the dictionary", () => {
      expect(validateWord("xyzabc")).toBe(false)
      expect(validateWord("qwerty")).toBe(false)
      expect(validateWord("asdfgh")).toBe(false)
    })

    it("should reject words less than 3 characters (game rule)", () => {
      expect(validateWord("at")).toBe(false)
      expect(validateWord("a")).toBe(false)
      expect(validateWord("")).toBe(false)
    })

    it("should enforce Q must be followed by U rule", () => {
      expect(validateWord("queen")).toBe(true)
      expect(validateWord("quiet")).toBe(true)
      expect(validateWord("qat")).toBe(false) // Q not followed by U
      expect(validateWord("qoph")).toBe(false) // Q not followed by U
    })
  })

  describe("couldBeValidWord", () => {
    it("should return true for prefixes of valid words", () => {
      expect(couldBeValidWord("l")).toBe(true) // Could be "loud", "love", etc.
      expect(couldBeValidWord("lo")).toBe(true) // Could be "loud", "love", etc.
      expect(couldBeValidWord("lou")).toBe(true) // Could be "loud"
      expect(couldBeValidWord("wa")).toBe(true) // Could be "water", "was", etc.
    })

    it("should return false for prefixes that cannot form valid words", () => {
      expect(couldBeValidWord("zq")).toBe(false)
      expect(couldBeValidWord("xz")).toBe(false)
    })

    it("should enforce Q must be followed by U rule for prefixes", () => {
      expect(couldBeValidWord("qu")).toBe(true)
      expect(couldBeValidWord("q")).toBe(false) // Q must be followed by U
      expect(couldBeValidWord("qa")).toBe(false) // Q must be followed by U
    })

    it("should handle empty input", () => {
      expect(couldBeValidWord("")).toBe(true) // Empty string could start any word
    })
  })

  describe("getWordDifficulty", () => {
    it("should assign higher difficulty to longer words", () => {
      const shortWordDifficulty = getWordDifficulty("cat")
      const mediumWordDifficulty = getWordDifficulty("loud")
      const longWordDifficulty = getWordDifficulty("computer")

      expect(shortWordDifficulty).toBeLessThan(mediumWordDifficulty)
      expect(mediumWordDifficulty).toBeLessThan(longWordDifficulty)
    })

    it("should assign higher difficulty to words with uncommon letters", () => {
      const commonLettersWord = getWordDifficulty("ate")
      const uncommonLettersWord = getWordDifficulty("jazz")

      expect(commonLettersWord).toBeLessThan(uncommonLettersWord)
    })

    it("should return a value between 1 and 10", () => {
      const words = ["cat", "loud", "water", "computer", "xylophone", "quizzical"]

      words.forEach((word) => {
        const difficulty = getWordDifficulty(word)
        expect(difficulty).toBeGreaterThanOrEqual(1)
        expect(difficulty).toBeLessThanOrEqual(10)
      })
    })
  })

  describe("Dictionary Content", () => {
    it("should contain common English words (3+ letters)", () => {
      const commonWords = [
        "the",
        "and",
        "that",
        "have",
        "for",
        "not",
        "with",
        "you",
        "this",
        "but",
        "his",
        "from",
        "they",
        "say",
        "her",
        "she",
        "will",
        "one",
        "all",
        "would",
        "there",
        "their",
        "what",
        "out",
        "about",
        "who",
        "get",
        "which",
        "when",
        "make",
        "can",
        "like",
        "time",
        "just",
        "him",
        "know",
        "take",
        "people",
        "into",
        "year",
        "your",
        "good",
        "some",
        "could",
        "them",
        "see",
        "other",
        "than",
        "then",
        "now",
        "look",
        "only",
        "come",
        "its",
        "over",
        "think",
        "also",
        "back",
        "after",
        "use",
        "two",
        "how",
        "our",
        "work",
        "first",
        "well",
        "way",
        "even",
        "new",
        "want",
        "because",
        "any",
        "these",
        "give",
        "day",
        "most",
        "loud",
        "sound",
        "noise",
        "hear",
        "voice",
        "speak",
        "shout",
        "quiet",
        "silent",
        "nods", // Ensure plurals are included
      ]

      commonWords.forEach((word) => {
        expect(dictionary.includes(word.toLowerCase())).toBe(true)
      })
    })

    it("should contain at least 10000 words (comprehensive dictionary)", () => {
      expect(dictionary.length).toBeGreaterThanOrEqual(10000)
    })

    it("should not contain duplicate words", () => {
      const uniqueWords = new Set(dictionary)
      expect(uniqueWords.size).toBe(dictionary.length)
    })

    it("should only contain lowercase letters", () => {
      expect(dictionary.find((word) => /[^a-z]/.test(word))).toBeUndefined()
    })

    it("should only contain words long enough to score and short enough to fit the board", () => {
      const maxWordLength = MIN_ISLANDS + ISLAND_COUNT_VARIANCE - 1
      const outOfRange = dictionary.find((word) => word.length < MIN_WORD_LENGTH || word.length > maxWordLength)

      expect(outOfRange).toBeUndefined()
    })
  })
})
