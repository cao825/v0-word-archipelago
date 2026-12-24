"use client"

import { useEffect, useEffectEvent, useMemo } from "react"
import { useAppDispatch, useAppSelector } from "./hooks"
import { restoreRound } from "../slices/gameSlice"
import { isOver, roundToResume, toSavedRound, type SavedRound } from "../services/savedRound"
import { ROUNDS_KEY, loadRounds, loadTabPuzzle, saveRound, saveTabPuzzle } from "../utils/roundStorage"
import { saveDailyResult } from "../utils/dailyStatsStorage"
import { currentPuzzleId } from "../utils/puzzleClock"

/**
 * Keeps rounds on this device, returns to a running round after a reload, and copies
 * rounds between open tabs, so that no board is played again once its answers were shown.
 *
 * @param onResume called with a round that the player was in when the page closed
 */
export function useSavedRound(onResume: (round: SavedRound) => void) {
  const dispatch = useAppDispatch()
  const game = useAppSelector((state) => state.game)
  // Text, so that ticks of the clock do not count as a change
  const roundJson = useMemo(() => JSON.stringify(toSavedRound(game)), [game])

  const onOpenPage = useEffectEvent(() => {
    const rounds = Object.values(loadRounds()).sort((a, b) => a.puzzleId.localeCompare(b.puzzleId))
    // The player may have left before the results, which is where the streak is saved
    for (const round of rounds) {
      if (round.mode === "daily" && !round.finished && isOver(round) && round.score > 0) {
        saveDailyResult(round.puzzleId, round.score)
      }
    }

    const unfinished = roundToResume(
      rounds,
      [currentPuzzleId("daily"), currentPuzzleId("hourly")],
      Date.now(),
      loadTabPuzzle(),
    )
    if (unfinished) onResume(unfinished)
  })

  const onOtherTabSaved = useEffectEvent((event: StorageEvent) => {
    // The results on screen are already this puzzle's last word
    if (event.key !== ROUNDS_KEY || game.gameOver) return

    const saved = loadRounds()[game.gameTimestamp]
    if (saved) dispatch(restoreRound(saved))
  })

  useEffect(() => {
    onOpenPage()

    const handleStorage = (event: StorageEvent) => onOtherTabSaved(event)
    window.addEventListener("storage", handleStorage)
    return () => window.removeEventListener("storage", handleStorage)
  }, [])

  useEffect(() => {
    const round: SavedRound | null = JSON.parse(roundJson)
    if (!round) return
    saveRound(round)
    saveTabPuzzle(round.puzzleId)
  }, [roundJson])
}
