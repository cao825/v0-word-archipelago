import { MIN_WORD_LENGTH } from "../constants"
import type { Island } from "../slices/gameSlice"
import { hasWordStartingWith, validateWord } from "./dictionaryService"

/**
 * Every word the game would accept on this board: each island used at most
 * once, moving only along connections.
 *
 * Runs while the page loads, so it stops a path as soon as no word starts with
 * its letters.
 */
export function findBoardWords(islands: Island[]): string[] {
  const islandsById = new Map(islands.map((island) => [island.id, island]))
  const visited = new Set<string>()
  const words = new Set<string>()

  const visit = (island: Island, prefix: string): void => {
    const word = prefix + (island.letter ?? "").toLowerCase()
    if (word === prefix || !hasWordStartingWith(word)) return
    if (validateWord(word)) words.add(word)

    visited.add(island.id)
    for (const nextId of island.connections) {
      const next = islandsById.get(nextId)
      if (next && !visited.has(nextId)) visit(next, word)
    }
    visited.delete(island.id)
  }

  for (const island of islands) visit(island, "")

  return [...words]
}

/**
 * The longest words on the board, those a player is likely to know first. The rest only
 * fill the places that are left. The shortest words count as the rest: everyone finds ARE.
 */
export function longestBoardWords(
  islands: Island[],
  foundWords: string[],
  count: number,
  isFamiliar: (word: string) => boolean = () => true,
): { word: string; found: boolean }[] {
  const found = new Set(foundWords.map((word) => word.toLowerCase()))

  return findBoardWords(islands)
    .filter((word) => word.length >= MIN_WORD_LENGTH)
    .map((word) => ({ word, known: Number(word.length > MIN_WORD_LENGTH && isFamiliar(word)) }))
    .sort((a, b) => b.known - a.known || b.word.length - a.word.length || a.word.localeCompare(b.word))
    .slice(0, count)
    .map(({ word }) => ({ word, found: found.has(word) }))
}
