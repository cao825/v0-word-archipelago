"use client"

import { useMemo } from "react"
import { useAppSelector } from "@/lib/hooks/hooks"
import { LONGEST_BOARD_WORDS_SHOWN } from "@/lib/constants"
import { longestBoardWords } from "@/lib/services/boardSolver"

export default function MissedWords({ foundWords }: { foundWords: string[] }) {
  const gameOver = useAppSelector((state) => state.game.gameOver)
  const islands = useAppSelector((state) => state.game.islands)
  // The hidden results screen gets every found word, so found must not be an input of the board search.
  const longestWords = useMemo(() => longestBoardWords(islands, [], LONGEST_BOARD_WORDS_SHOWN), [islands])
  const found = useMemo(() => new Set(foundWords.map((word) => word.toLowerCase())), [foundWords])

  // The hidden results screen is part of the page during a round, and these are the answers
  if (!gameOver || longestWords.length === 0) return null

  return (
    <section className="mb-5 rounded-lg border border-slate-700 bg-slate-800 p-3 text-left">
      <h3 className="mb-2 text-sm font-medium text-white">Longest words on this board</h3>
      <ol role="list" className="divide-y divide-slate-700">
        {longestWords.map(({ word }) => (
          <li key={word} className="flex items-baseline gap-3 py-1 text-sm">
            <span className="font-bold text-amber-300">{word.toUpperCase()}</span>
            <span className="ml-auto text-xs text-slate-200">{word.length} letters</span>
            {found.has(word) && <span className="text-xs text-emerald-300">found</span>}
          </li>
        ))}
      </ol>
    </section>
  )
}
