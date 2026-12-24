"use client"

import { useEffect, useMemo, useState } from "react"
import { useAppSelector } from "@/lib/hooks/hooks"
import { LONGEST_BOARD_WORDS_SHOWN } from "@/lib/constants"
import { longestBoardWords } from "@/lib/services/boardSolver"

type IsFamiliar = (word: string) => boolean

/** The familiar words, loaded once a round is over so that they don't slow the first board. */
function useFamiliarWords(wanted: boolean): IsFamiliar | null {
  const [check, setCheck] = useState<{ isFamiliar: IsFamiliar } | null>(null)

  useEffect(() => {
    if (!wanted || check) return

    let isCurrent = true
    import("@/lib/services/familiarWords")
      .then(({ isFamiliarWord }) => isFamiliarWord)
      // Without the list, the longest words are still worth showing
      .catch((): IsFamiliar => () => true)
      .then((isFamiliar) => {
        if (isCurrent) setCheck({ isFamiliar })
      })
    return () => {
      isCurrent = false
    }
  }, [wanted, check])

  return check?.isFamiliar ?? null
}

export default function MissedWords({ foundWords }: { foundWords: string[] }) {
  const gameOver = useAppSelector((state) => state.game.gameOver)
  const islands = useAppSelector((state) => state.game.islands)
  const isFamiliar = useFamiliarWords(gameOver)
  // The hidden results screen gets every found word, so found must not be an input of the board search.
  const longWords = useMemo(
    () => (isFamiliar ? longestBoardWords(islands, [], LONGEST_BOARD_WORDS_SHOWN, isFamiliar) : []),
    [islands, isFamiliar],
  )
  const found = useMemo(() => new Set(foundWords.map((word) => word.toLowerCase())), [foundWords])

  // The hidden results screen is part of the page during a round, and these are the answers
  if (!gameOver || longWords.length === 0) return null

  return (
    <section className="mb-5 rounded-lg border border-slate-700 bg-slate-800 p-3 text-left">
      <h3 className="mb-2 text-sm font-medium text-white">Long words on this board</h3>
      <ol role="list" className="divide-y divide-slate-700">
        {longWords.map(({ word }) => (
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
