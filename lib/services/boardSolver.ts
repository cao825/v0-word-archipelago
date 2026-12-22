import type { Island } from "../slices/gameSlice"
import { dictionaryTrie, validateWord } from "./dictionaryService"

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
    if (word === prefix || !dictionaryTrie.startsWith(word)) return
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
