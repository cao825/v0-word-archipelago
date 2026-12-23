"use client"

import { useEffect, useEffectEvent, useMemo } from "react"
import { useAppDispatch, useAppSelector } from "./hooks"
import { restoreDailyRound } from "../slices/gameSlice"
import { isOver, roundToResume, toDailyRound, type DailyRound } from "../services/dailyRound"
import { DAILY_ROUND_KEY, loadDailyRounds, saveDailyRound } from "../utils/dailyRoundStorage"
import { saveDailyResult } from "../utils/dailyStatsStorage"
import { currentPuzzleId } from "../utils/puzzleClock"

/**
 * Keeps a day's round on this device while it is played, returns to it after a
 * reload, and copies it between open tabs, so that each day has only one round.
 *
 * @param onResume called with a round that the player was in when the page closed
 */
export function useDailyRound(onResume: (round: DailyRound) => void) {
  const dispatch = useAppDispatch()
  const game = useAppSelector((state) => state.game)
  // Text, so that ticks of the clock do not count as a change
  const roundJson = useMemo(() => JSON.stringify(toDailyRound(game)), [game])

  const onOpenPage = useEffectEvent(() => {
    const rounds = Object.values(loadDailyRounds()).sort((a, b) => a.puzzleId.localeCompare(b.puzzleId))
    // The player may have left before the results, which is where the streak is saved
    for (const round of rounds) {
      if (round.mode === "daily" && !round.finished && isOver(round) && round.score > 0) {
        saveDailyResult(round.puzzleId, round.score)
      }
    }

    const unfinished = roundToResume(rounds, currentPuzzleId("daily"))
    if (unfinished) onResume(unfinished)
  })

  const onOtherTabSaved = useEffectEvent((event: StorageEvent) => {
    if (event.key !== DAILY_ROUND_KEY) return

    // An hourly puzzle has another kind of id, so it never matches
    const saved = loadDailyRounds()[game.gameTimestamp]
    if (saved) dispatch(restoreDailyRound(saved))
  })

  useEffect(() => {
    onOpenPage()

    const handleStorage = (event: StorageEvent) => onOtherTabSaved(event)
    window.addEventListener("storage", handleStorage)
    return () => window.removeEventListener("storage", handleStorage)
  }, [])

  useEffect(() => {
    const round: DailyRound | null = JSON.parse(roundJson)
    if (round) saveDailyRound(round)
  }, [roundJson])
}
