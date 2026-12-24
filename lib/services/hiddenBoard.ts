import type { Island } from "../slices/gameSlice"

/** The board as shown before a round: the islands and their links, without letters or multipliers. */
export function hideLetters(islands: Island[]): Island[] {
  return islands.map((island) => ({ ...island, letter: "", multiplier: undefined }))
}
