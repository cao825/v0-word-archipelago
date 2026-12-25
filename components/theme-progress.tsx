"use client"

import { useEffect, useState } from "react"
import { useAppSelector } from "@/lib/hooks/hooks"
import { useChooseTheme } from "@/lib/hooks/use-theme"
import { nextTheme, type ThemeInfo } from "@/lib/services/themes"
import { saveThemeNewsSeen, saveThemeRound } from "@/lib/utils/themeStorage"
import ThemePreview from "./theme-preview"

interface ThemeProgressProps {
  puzzleId: string
  /** The round's found words: the same list for the whole round, a new one for the next. */
  roundKey: string[]
  /** False while the results wait behind the leaderboard question: the round counts, but its news is not seen yet. */
  isOnScreen: boolean
}

type Counted = ReturnType<typeof saveThemeRound>

// What each round unlocked, kept by the round's own list. The results mount this again after the
// score prompt or the share view, and the news must still be there.
const countedRounds = new WeakMap<string[], Counted>()

/** Rounds left until a theme is unlocked, in words. */
export const roundsLeft = (theme: ThemeInfo, rounds: number): string => {
  const left = theme.rounds - rounds
  return left === 1 ? "1 more round" : `${left} more rounds`
}

/** Counts a round towards the themes, and says what it unlocked or what comes next. */
export default function ThemeProgress({ puzzleId, roundKey, isOnScreen }: ThemeProgressProps) {
  const [counted, setCounted] = useState<Counted | null>(null)
  const current = useAppSelector((state) => state.game.theme)
  const chooseTheme = useChooseTheme()

  useEffect(() => {
    let saved = countedRounds.get(roundKey)
    if (!saved) {
      saved = saveThemeRound(puzzleId)
      countedRounds.set(roundKey, saved)
    }
    if (isOnScreen) saveThemeNewsSeen(saved.unlocked)
    // eslint-disable-next-line react-hooks/set-state-in-effect -- The result comes from the save itself, which must run once the results are really on screen, not during render.
    setCounted(saved)
  }, [puzzleId, roundKey, isOnScreen])

  if (!counted) return null

  const next = nextTheme(counted.progress)
  // One round can unlock several themes for a player from before. The newest gets the button.
  const newest = counted.unlocked.at(-1)
  const others = counted.unlocked.slice(0, -1)
  return (
    <>
      {newest && (
        <div className="mb-5 flex items-center gap-3 rounded-lg border border-amber-400/60 bg-slate-800 p-3 text-left">
          <ThemePreview theme={newest.id} />
          <p className="flex-1 text-sm text-white">
            New theme unlocked: <span className="font-bold text-amber-300">{newest.name}</span>
            {others.length > 0 && (
              <span className="mt-1 block text-xs text-slate-200">
                Also unlocked: {others.map(({ name }) => name).join(", ")}. Choose them in the settings.
              </span>
            )}
          </p>
          <button
            onClick={() => chooseTheme(newest.id)}
            disabled={current === newest.id}
            className="min-h-11 rounded-md bg-amber-400 px-4 py-2 text-sm font-bold text-slate-900 hover:bg-amber-300 disabled:bg-slate-700 disabled:text-slate-200"
          >
            {current === newest.id ? "In use" : "Use it"}
          </button>
        </div>
      )}
      {next && (
        <p className="mb-5 text-center text-xs text-slate-200">
          {roundsLeft(next, counted.progress.rounds)} to unlock the {next.name} theme
        </p>
      )}
    </>
  )
}
