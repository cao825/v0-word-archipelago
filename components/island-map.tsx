"use client"

import type React from "react"
import { useEffect, useMemo, useRef } from "react"
import { motion } from "framer-motion"
import { useAppDispatch, useAppSelector, useAppStore } from "@/lib/hooks/hooks"
import { useReducedMotion } from "@/lib/hooks/use-reduced-motion"
import { BOARD_SIZE, MIN_WORD_LENGTH } from "@/lib/constants"
import { nextPicks } from "@/lib/services/boardNavigation"
import { canStepTo, islandAt, islandsAlong, swipeTo, type Crossing } from "@/lib/services/swipe"
import type { GameTheme } from "@/lib/services/themes"
import type { Point } from "@/lib/utils/linkGeometry"
import {
  clearInvalidIslandSelection,
  resetInvalidSubmission,
  resetSelection,
  selectIsland,
  type Island,
} from "@/lib/slices/gameSlice"
import { BoardPainter } from "./board-painter"
import { BOARD_THEMES } from "./board-themes"

interface IslandMapProps {
  islands: Island[]
  selectedIslands: string[]
  /** Submits the word on the given islands. */
  onSubmitWord: (path: string[]) => void
  /** A tap on the board while no round is running. */
  onIdleTap?: () => void
  /** A tap on an island that the last one has no link to, with its place on the board in screen pixels. */
  onRefusedTap?: (position: Point) => void
  theme?: GameTheme
  invalidSubmission?: boolean
  successfulSubmission?: boolean
}

// The board shakes after a refused word and pulses after a scored one.
const SHAKE_DISTANCES = [0, -8, 8, -6, 6, -3, 3, 0]
const SHAKE_SECONDS = 0.4
const PULSE_SCALE = 1.02
const PULSE_SECONDS = 0.25

/**
 * What the board's wrapper animates to. A refused word shakes left and right, smaller each
 * time, and ends at rest; a scored word swells to 1.02 and back to 1. Players who ask their
 * device for less motion always get the board at rest.
 */
export function boardMotion(invalidSubmission: boolean, successfulSubmission: boolean, reduceMotion: boolean) {
  if (reduceMotion) return { animate: { x: 0, scale: 1 }, transition: { duration: 0 } }
  if (invalidSubmission) {
    return {
      animate: { x: SHAKE_DISTANCES, scale: 1 },
      transition: { x: { duration: SHAKE_SECONDS, ease: "easeOut" as const } },
    }
  }
  if (successfulSubmission) {
    return {
      animate: { x: 0, scale: [1, PULSE_SCALE, 1] },
      transition: { scale: { duration: PULSE_SECONDS, ease: "easeOut" as const } },
    }
  }
  return { animate: { x: 0, scale: 1 }, transition: { duration: 0.2 } }
}

/** How long a refused island stays marked. */
const REFUSED_MARK_MS = 500
/** Two taps on the last island within this time submit the word. */
const DOUBLE_TAP_MS = 300
/** A swiping finger that stays this long on an island means its letter. */
const PAUSE_MS = 250
/** How far a finger may tremble and still count as staying, in board units. */
const PAUSE_SLOP = 10

/** One finger or mouse button, from its press to its release. */
interface Gesture {
  pointerId: number
  at: Point
  /** The island under the pointer, so that each one counts once while the pointer is on it. */
  over: string | null
  /** An island that was pressed but can't be added. A swipe from it starts a new word; a tap on it is refused. */
  waiting: string | null
  isSwipe: boolean
  /** The islands that changed the path during this swipe. */
  crossings: Crossing[]
  /** The path as the swipe last left it. Another one means that a key or a button changed it. */
  left: string[]
  /** Where the finger last came to rest, and when. */
  rest: { at: Point; since: number }
}

export default function IslandMap({
  islands,
  selectedIslands,
  onSubmitWord,
  onIdleTap,
  onRefusedTap,
  theme = "tropical",
  invalidSubmission = false,
  successfulSubmission = false,
}: IslandMapProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const painterRef = useRef<BoardPainter | null>(null)
  const gestureRef = useRef<Gesture | null>(null)
  const lastTapRef = useRef<{ id: string; at: number } | null>(null)
  const reduceMotion = useReducedMotion()
  const store = useAppStore()
  const dispatch = useAppDispatch()

  const roundActive = useAppSelector((state) => state.game.gameActive)
  const refusedIsland = useAppSelector((state) => state.game.invalidIslandSelection)
  const foundCount = useAppSelector((state) => state.game.foundWords.length)
  const nextIslands = useMemo(
    () => new Set(roundActive ? nextPicks(islands, selectedIslands) : []),
    [islands, roundActive, selectedIslands],
  )

  // Set up before the effects that draw
  useEffect(() => {
    const canvas = canvasRef.current
    const painter = canvas && BoardPainter.create(canvas)
    if (!canvas || !painter) return
    painterRef.current = painter

    const fit = () => painter.resize(canvas.clientWidth, window.devicePixelRatio || 1)
    fit()
    const observer = typeof ResizeObserver === "undefined" ? null : new ResizeObserver(fit)
    observer?.observe(canvas)
    void document.fonts?.ready.then(() => painter.redraw())

    return () => {
      observer?.disconnect()
      painter.setMoving(false)
      painterRef.current = null
    }
  }, [])

  useEffect(() => {
    painterRef.current?.setMoving(!reduceMotion)
  }, [reduceMotion])

  useEffect(() => {
    painterRef.current?.show({
      islands,
      selectedIslands,
      nextIslands,
      refusedIsland,
      theme: BOARD_THEMES[theme],
    })
  }, [islands, selectedIslands, nextIslands, refusedIsland, theme])

  useEffect(() => {
    if (!refusedIsland) return
    const timer = setTimeout(() => dispatch(clearInvalidIslandSelection()), REFUSED_MARK_MS)
    return () => clearTimeout(timer)
  }, [refusedIsland, dispatch])

  // Mark each new letter, and the way of a word once the game has judged it. A judged word
  // is no longer selected, so remember where it was.
  const pathRef = useRef<Island[]>([])
  useEffect(() => {
    if (selectedIslands.length === 0) return
    const path = selectedIslands.flatMap((id) => islands.find((island) => island.id === id) ?? [])
    const last = path.at(-1)
    if (last && (path.length > pathRef.current.length || path[0] !== pathRef.current[0])) painterRef.current?.ripple(last)
    pathRef.current = path
  }, [selectedIslands, islands])
  const foundBeforeRef = useRef(foundCount)
  useEffect(() => {
    if (foundCount > foundBeforeRef.current) {
      painterRef.current?.flash(pathRef.current, true)
      pathRef.current = []
    }
    foundBeforeRef.current = foundCount
  }, [foundCount])
  useEffect(() => {
    if (!invalidSubmission) return
    painterRef.current?.flash(pathRef.current, false)
    pathRef.current = []
  }, [invalidSubmission])

  // Several islands can be picked before the next render, so always ask the store
  const isRoundActive = () => store.getState().game.gameActive
  const currentPath = () => store.getState().game.selectedIslands
  const pick = (id: string) => {
    // The next pick ends a refusal, or its message would be shown as the reason
    dispatch(resetInvalidSubmission())
    dispatch(selectIsland(id))
  }

  const toBoard = ({ clientX, clientY }: { clientX: number; clientY: number }, canvas: HTMLCanvasElement): Point => {
    const { left, top, width, height } = canvas.getBoundingClientRect()
    return { x: ((clientX - left) / width) * BOARD_SIZE, y: ((clientY - top) / height) * BOARD_SIZE }
  }

  const endGesture = (pointerId: number): Gesture | null => {
    const gesture = gestureRef.current
    if (gesture?.pointerId !== pointerId) return null
    gestureRef.current = null
    painterRef.current?.pointAt(null)
    return gesture
  }

  const handlePointerDown = (event: React.PointerEvent<HTMLCanvasElement>) => {
    if (!roundActive || !event.isPrimary || event.button !== 0) return
    const at = toBoard(event, event.currentTarget)
    const island = islandAt(islands, at)
    const path = currentPath()
    const canPick = island !== undefined && island.id !== path.at(-1) && canStepTo(islands, path, island.id)
    if (canPick) pick(island.id)
    gestureRef.current = {
      pointerId: event.pointerId,
      at,
      over: island?.id ?? null,
      waiting: island && !canPick ? island.id : null,
      isSwipe: false,
      crossings: [],
      left: currentPath(),
      rest: { at, since: event.timeStamp },
    }
    // Keep the swipe when it leaves the board
    event.currentTarget.setPointerCapture?.(event.pointerId)
  }

  /** Takes the swipe on to an island. */
  const swipeOn = (gesture: Gesture, id: string) => {
    let path = currentPath()
    if (path !== gesture.left) gesture.crossings = []
    const next = swipeTo(islands, path, gesture.crossings, id)
    if (next !== path) {
      gesture.crossings.push({ island: id, from: path, isMeant: false })
      // The store takes letters off and adds them one at a time
      while (!path.every((kept, index) => next[index] === kept)) {
        pick(path.at(-2)!)
        path = currentPath()
      }
      next.slice(path.length).forEach(pick)
    }
    gesture.left = currentPath()
  }

  /** Notes a finger that stayed where it was long enough to mean the island under it. */
  const notePause = ({ rest, crossings }: Gesture, at: Point, time: number) => {
    if (time - rest.since >= PAUSE_MS) {
      const id = islandAt(islands, rest.at)?.id
      for (const crossing of crossings) if (crossing.island === id) crossing.isMeant = true
    }
    if (Math.hypot(at.x - rest.at.x, at.y - rest.at.y) > PAUSE_SLOP) Object.assign(rest, { at, since: time })
  }

  const handlePointerMove = (event: React.PointerEvent<HTMLCanvasElement>) => {
    const gesture = gestureRef.current
    if (gesture?.pointerId !== event.pointerId) return
    // Time ran out during the swipe: what it spelled no longer counts
    if (!isRoundActive()) {
      endGesture(event.pointerId)
      return
    }
    const canvas = event.currentTarget
    const samples = event.nativeEvent.getCoalescedEvents?.() ?? []

    for (const sample of samples.length > 0 ? samples : [event]) {
      const at = toBoard(sample, canvas)
      notePause(gesture, at, sample.timeStamp)
      for (const island of islandsAlong(islands, gesture.at, at)) {
        if (island.id === gesture.over) continue
        gesture.over = island.id
        if (!gesture.isSwipe) {
          gesture.isSwipe = true
          const path = currentPath()
          // The swipe goes on from the last letter. From anywhere else it starts a new word.
          if (gesture.waiting && gesture.waiting !== path.at(-1)) {
            dispatch(resetSelection())
            pick(gesture.waiting)
          }
          gesture.left = currentPath()
        }
        swipeOn(gesture, island.id)
      }
      gesture.at = at
    }
    painterRef.current?.pointAt(gesture.at)
  }

  /** Remember the whole word, including an island picked on release, before it is judged. */
  const submitPath = (path: string[]) => {
    pathRef.current = path.flatMap((id) => islands.find((island) => island.id === id) ?? [])
    onSubmitWord(path)
  }

  /** Letting go sends the word. Going back until it is too short to be one takes it back. */
  const finishSwipe = (gesture: Gesture) => {
    // A swipe that stops on an island's shore means that island
    const end = islandAt(islands, gesture.at)
    if (end && end.id !== gesture.over && end.id !== currentPath().at(-2)) swipeOn(gesture, end.id)

    const path = currentPath()
    if (path.length < MIN_WORD_LENGTH) {
      dispatch(resetSelection())
      return
    }
    submitPath(path)
  }

  const handlePointerUp = (event: React.PointerEvent<HTMLCanvasElement>) => {
    const gesture = endGesture(event.pointerId)
    if (!gesture || !isRoundActive()) return

    if (gesture.isSwipe) {
      lastTapRef.current = null
      finishSwipe(gesture)
      return
    }

    const path = currentPath()
    const { waiting, over } = gesture
    const now = Date.now()
    const isDoubleTap = lastTapRef.current?.id === over && now - lastTapRef.current!.at < DOUBLE_TAP_MS
    lastTapRef.current = over ? { id: over, at: now } : null
    if (!waiting) return
    if (waiting === path.at(-1)) {
      if (isDoubleTap) submitPath(path)
      return
    }
    pick(waiting)
    const { left, top } = event.currentTarget.getBoundingClientRect()
    onRefusedTap?.({ x: event.clientX - left, y: event.clientY - top })
  }

  const handlePointerCancel = (event: React.PointerEvent<HTMLCanvasElement>) => {
    if (endGesture(event.pointerId)?.isSwipe) dispatch(resetSelection())
  }

  const { animate, transition } = boardMotion(invalidSubmission, successfulSubmission, reduceMotion)

  return (
    <div className="aspect-square w-full overflow-hidden rounded-2xl bg-sky-950 shadow-lg ring-1 ring-white/15">
      <motion.div className="h-full w-full" animate={animate} transition={transition}>
        <canvas
          ref={canvasRef}
          width={BOARD_SIZE}
          height={BOARD_SIZE}
          role="img"
          aria-label={`A map of ${islands.length} linked letter islands`}
          onPointerDown={handlePointerDown}
          onPointerMove={handlePointerMove}
          onPointerUp={handlePointerUp}
          onPointerCancel={handlePointerCancel}
          onClick={roundActive ? undefined : onIdleTap}
          className={`block h-full w-full select-none ${roundActive ? "cursor-pointer touch-none" : ""}`}
        />
      </motion.div>
    </div>
  )
}
