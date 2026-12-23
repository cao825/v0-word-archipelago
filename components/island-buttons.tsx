"use client"

import { useEffect, useMemo, useRef, useState, type KeyboardEvent } from "react"
import { BOARD_SIZE } from "@/lib/constants"
import { isArrowKey, nextIsland, nextPicks } from "@/lib/services/boardNavigation"
import type { Island } from "@/lib/slices/gameSlice"

interface IslandButtonsProps {
  islands: Island[]
  selectedIslands: string[]
  onPick: (id: string) => void
  onSubmit: () => void
}

/** The keys that play a word, shown on the start screen and in How to Play, and read out on the board. */
export const KEYBOARD_HELP =
  "On a keyboard, the arrow keys move between islands, Space or Enter picks one, Enter on the last letter submits the word, and Escape clears it."

const describe = (island: Island, islands: Island[]) => {
  const links = island.connections.map((id) => islands.find((other) => other.id === id)?.letter).filter(Boolean)
  const multiplier = island.multiplier && island.multiplier > 1 ? `, ${island.multiplier} times points` : ""
  return `${island.letter}${multiplier}, linked to ${links.join(", ")}`
}

/**
 * Real buttons over the islands on the canvas, for keyboards and screen readers.
 * The arrow keys move between islands; Space or Enter picks one, and Enter on
 * the last picked island submits the word. Taps and clicks go through to the canvas.
 */
export default function IslandButtons({ islands, selectedIslands, onPick, onSubmit }: IslandButtonsProps) {
  const buttonsRef = useRef(new Map<string, HTMLButtonElement>())
  const [currentId, setCurrentId] = useState<string | null>(null)
  // The board can change under us, so fall back to its first island
  const tabStop = islands.some((island) => island.id === currentId) ? currentId : islands[0]?.id
  const lastPicked = selectedIslands[selectedIslands.length - 1]
  const availablePicks = useMemo(() => new Set(nextPicks(islands, selectedIslands)), [islands, selectedIslands])

  // The Start button that had the focus is gone once the round begins
  useEffect(() => {
    if (document.activeElement === document.body) {
      buttonsRef.current.values().next().value?.focus({ preventScroll: true })
    }
  }, [])

  const handleKeyDown = (event: KeyboardEvent, id: string) => {
    if (isArrowKey(event.key)) {
      event.preventDefault()
      const next = nextIsland(islands, id, event.key)
      if (next) buttonsRef.current.get(next.id)?.focus()
    } else if (event.key === "Enter" && id === lastPicked) {
      event.preventDefault()
      if (!event.repeat) onSubmit()
    }
  }

  return (
    <div
      role="group"
      aria-label="Letter islands"
      aria-describedby="island-keyboard-help"
      className="pointer-events-none absolute inset-0"
    >
      <span id="island-keyboard-help" className="sr-only">
        {KEYBOARD_HELP}
      </span>
      {islands.map((island) => (
        <button
          key={island.id}
          ref={(button) => {
            if (!button) return
            buttonsRef.current.set(island.id, button)
            return () => {
              buttonsRef.current.delete(island.id)
            }
          }}
          type="button"
          tabIndex={island.id === tabStop ? 0 : -1}
          aria-label={`${describe(island, islands)}${availablePicks.has(island.id) ? ", can come next" : ""}`}
          aria-pressed={selectedIslands.includes(island.id)}
          onFocus={() => setCurrentId(island.id)}
          onKeyDown={(event) => handleKeyDown(event, island.id)}
          onClick={() => onPick(island.id)}
          className="absolute -translate-x-1/2 -translate-y-1/2 rounded-full outline-none focus-visible:ring-4 focus-visible:ring-white"
          style={{
            left: `${(island.position.x / BOARD_SIZE) * 100}%`,
            top: `${(island.position.y / BOARD_SIZE) * 100}%`,
            width: `${((island.size * 2) / BOARD_SIZE) * 100}%`,
            height: `${((island.size * 2) / BOARD_SIZE) * 100}%`,
          }}
        />
      ))}
    </div>
  )
}
