"use client"

import { useEffect, useEffectEvent } from "react"
import { useAppDispatch } from "./hooks"
import { checkForNewPuzzle } from "../slices/gameSlice"
import { msUntilNextPuzzle } from "../utils/puzzleClock"

/** Longest wait between checks, so a phone waking from sleep catches up. */
const MAX_WAIT_MS = 60_000

export function usePuzzleChecker() {
  const dispatch = useAppDispatch()

  const onCheckPuzzle = useEffectEvent(() => {
    dispatch(checkForNewPuzzle())
  })

  useEffect(() => {
    let timer: ReturnType<typeof setTimeout>

    const check = () => {
      onCheckPuzzle()
      timer = setTimeout(check, Math.min(MAX_WAIT_MS, msUntilNextPuzzle()))
    }

    check()

    return () => clearTimeout(timer)
  }, [])
}
