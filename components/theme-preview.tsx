"use client"

import { useEffect, useRef } from "react"
import type { Island } from "@/lib/slices/gameSlice"
import type { GameTheme } from "@/lib/services/themes"
import { BoardPainter } from "./board-painter"
import { BOARD_THEMES } from "./board-themes"

/** In board units. */
const PREVIEW_ISLAND_SIZE = 125

const island = (id: string, x: number, y: number): Island => ({
  id,
  letter: "",
  position: { x, y },
  size: PREVIEW_ISLAND_SIZE,
  connections: [],
})
/** Three big islands, which still show their shapes at this size. */
const ISLANDS = [island("island-1", 175, 200), island("island-4", 430, 235), island("island-6", 275, 445)]
const NONE: ReadonlySet<string> = new Set()

/** A small picture of a theme's board. */
export default function ThemePreview({ theme }: { theme: GameTheme }) {
  const canvasRef = useRef<HTMLCanvasElement>(null)

  useEffect(() => {
    const canvas = canvasRef.current
    const painter = canvas && BoardPainter.create(canvas)
    if (!canvas || !painter) return
    painter.resize(canvas.clientWidth, window.devicePixelRatio || 1)
    painter.show({ islands: ISLANDS, selectedIslands: [], nextIslands: NONE, refusedIsland: null, theme: BOARD_THEMES[theme] })
  }, [theme])

  return <canvas ref={canvasRef} aria-hidden="true" className="h-14 w-14 shrink-0 rounded-md" />
}
