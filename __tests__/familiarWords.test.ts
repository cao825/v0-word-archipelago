import { longestBoardWords } from "../lib/services/boardSolver"
import { validateWord } from "../lib/services/dictionaryService"
import { encodedFamiliarWords } from "../lib/services/familiar-words"
import { isFamiliarWord } from "../lib/services/familiarWords"
import { decodePlayableWords } from "../lib/services/playable-words"
import type { Island } from "../lib/slices/gameSlice"

const line = (letters: string): Island[] =>
  Array.from(letters, (letter, index) => ({
    id: `island-${index}`,
    letter,
    position: { x: 90 * (index + 1), y: 90 },
    size: 40,
    connections: [index - 1, index + 1].filter((n) => n >= 0 && n < letters.length).map((n) => `island-${n}`),
  }))

describe("familiar words", () => {
  it("knows everyday words in both spellings, and not the obscure ones", () => {
    for (const word of ["care", "PLANET", "tides", "color", "colour"]) expect(isFamiliarWord(word)).toBe(true)
    for (const word of ["torpefies", "hirples", "prithee", "serac"]) expect(isFamiliarWord(word)).toBe(false)
  })

  it("holds only words that the game accepts", () => {
    const words = decodePlayableWords(encodedFamiliarWords)

    expect(words.length).toBeGreaterThan(30_000)
    expect(words.every(validateWord)).toBe(true)
  })

  it("the results list familiar words before obscure ones, however long those are", () => {
    const words = longestBoardWords(line("CARES"), [], 20, isFamiliarWord).map(({ word }) => word)

    // SERAC is longer than CARE. Everyday words of three letters are not worth a place before it.
    expect(words.slice(0, 5)).toEqual(["cares", "ares", "care", "serac", "sera"])
    expect(words.indexOf("are")).toBeGreaterThan(4)
  })
})
