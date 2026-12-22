import { dictionary, hasWordStartingWith } from "../lib/services/dictionaryService"

describe("hasWordStartingWith", () => {
  it("has a sorted dictionary to search", () => {
    const firstOutOfOrder = dictionary.findIndex((word, index) => index > 0 && dictionary[index - 1] >= word)

    expect(firstOutOfOrder).toBe(-1)
  })

  it("agrees with the word list for every one- to three-letter start", () => {
    const letters = [..."abcdefghijklmnopqrstuvwxyz"]
    const realStarts = new Set(dictionary.flatMap((word) => [word.slice(0, 1), word.slice(0, 2), word.slice(0, 3)]))
    const pairs = letters.flatMap((first) => letters.map((second) => first + second))
    const starts = [...letters, ...pairs, ...pairs.flatMap((pair) => letters.map((third) => pair + third))]

    expect(starts.filter((start) => hasWordStartingWith(start) !== realStarts.has(start))).toEqual([])
  })

  it("finds the first and last words, and nothing past them", () => {
    const last = dictionary[dictionary.length - 1]

    expect(hasWordStartingWith(dictionary[0])).toBe(true)
    expect(hasWordStartingWith(last)).toBe(true)
    expect(hasWordStartingWith(`${last}z`)).toBe(false)
  })
})
