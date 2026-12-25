"use client"

import { useEffect } from "react"
import { setGameTheme } from "../slices/gameSlice"
import type { GameTheme } from "../services/themes"
import { loadTheme, saveTheme, startThemeProgress } from "../utils/themeStorage"
import { useAppDispatch } from "./hooks"

/** Puts the theme chosen on this device on the board when the game opens. */
export function useSavedTheme(): void {
  const dispatch = useAppDispatch()
  useEffect(() => {
    startThemeProgress()
    dispatch(setGameTheme(loadTheme()))
  }, [dispatch])
}

/** Changes the theme, and keeps the choice on this device. */
export function useChooseTheme(): (theme: GameTheme) => void {
  const dispatch = useAppDispatch()
  return (theme) => {
    saveTheme(theme)
    dispatch(setGameTheme(theme))
  }
}
