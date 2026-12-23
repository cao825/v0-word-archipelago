"use client"

import { useEffect, useEffectEvent, useMemo } from "react"
import { useAppDispatch, useAppSelector } from "./hooks"
import { restoreDailyRound } from "../slices/gameSlice"
import { secondsLeft, shouldResume, toDailyRound, type DailyRound } from "../services/dailyRound"
import { DAILY_ROUND_KEY, loadDailyRound, saveDailyRound } from "../utils/dailyRoundStorage"
import { saveDailyResult } from "../utils/dailyStatsStorage"
import { currentPuzzleId } from "../utils/puzzleClock"

/**
 * Keeps the daily round on this device while it is played, returns to it after a
 * reload, and copies it between open tabs, so that there is only one round a day.
 *
 * @param onResume called with a round that the player was in when the page closed
 */
export function useDailyRound(onResume: (round: DailyRound) => void) {
  const dispatch = useAppDispatch()
  const game = useAppSelector((state) => state.game)
  // Text, so that ticks of the clock do not count as a change
  const roundJson = useMemo(() => JSON.stringify(toDailyRound(game)), [game])

  const onOpenPage = useEffectEvent(() => {
    const saved = loadDailyRound()
    if (!saved) return

    // The player may have left before the results, which is where the streak is saved
    if (saved.score > 0 && secondsLeft(saved.endsAt) === 0) saveDailyResult(saved.puzzleId, saved.score)
    if (shouldResume(saved, currentPuzzleId("daily"))) onResume(saved)
  })

  const onOtherTabSaved = useEffectEvent((event: StorageEvent) => {
    if (event.key !== DAILY_ROUND_KEY || game.puzzleMode !== "daily") return

    const saved = loadDailyRound()
    if (saved?.puzzleId === game.gameTimestamp) dispatch(restoreDailyRound(saved))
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
