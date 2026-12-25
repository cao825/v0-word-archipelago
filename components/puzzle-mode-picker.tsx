"use client"

import { useEffect, useState, type CSSProperties } from "react"
import { Check, Flame } from "lucide-react"
import type { ClockMode, PuzzleMode } from "@/lib/utils/puzzleClock"
import { currentPuzzleId, msUntilNextPuzzle } from "@/lib/utils/puzzleClock"
import { currentStreak, isDayInStreak } from "@/lib/services/dailyStats"
import { isOver } from "@/lib/services/savedRound"
import { loadDailyStats } from "@/lib/utils/dailyStatsStorage"
import { loadRounds } from "@/lib/utils/roundStorage"

const MODES: { mode: ClockMode; label: string }[] = [
  { mode: "hourly", label: "Hourly" },
  { mode: "daily", label: "Daily" },
]

const buttonStyle = (isChosen: boolean): string =>
  `min-h-11 min-w-16 rounded-md px-2 text-sm font-medium transition-colors sm:min-w-24 sm:px-4 ${
    isChosen ? "bg-amber-600 text-white" : "text-sky-100 hover:bg-sky-800"
  }`

interface PuzzleModePickerProps {
  mode: PuzzleMode
  onChange: (mode: ClockMode) => void
  onShowPastDays: () => void
  onDealRandom: () => void
  /** Said under the buttons, such as why the daily puzzle did not open. */
  notice?: string
}

interface PuzzleState {
  kind: "open" | "playing" | "done"
  text: string
}

interface PuzzleStatus {
  daily: PuzzleState
  hourly: PuzzleState
}

/** Where the current puzzle of a clock stands on this device. */
function readState(mode: ClockMode): PuzzleState {
  const id = currentPuzzleId(mode)
  const round = loadRounds()[id]
  if (round) {
    return isOver(round) ? { kind: "done", text: `done, ${round.score} points` } : { kind: "playing", text: "in play" }
  }
  // A daily played before rounds were saved is known only from the streak
  if (mode === "daily" && isDayInStreak(loadDailyStats(), id)) return { kind: "done", text: "done" }
  return { kind: "open", text: "open" }
}

const readStatus = (): PuzzleStatus => ({ daily: readState("daily"), hourly: readState("hourly") })

/** What to play next: the Daily first, then the hourly puzzle, then a day or board that is not today's. */
const playNext = ({ daily, hourly }: PuzzleStatus): string =>
  daily.kind !== "done" ? "Daily" : hourly.kind !== "done" ? "Hourly" : "a past day or Random"

/**
 * The status is one line, so its type shrinks from text-xs only as far as the whole line needs to fit
 * the viewport (a 390px phone, whatever its fallback font): each character is counted at 0.5em, wider
 * than Arial's measured average, and each done state adds a one-em Check icon with its margin.
 */
function lineWidthEm({ daily, hourly }: PuzzleStatus): string {
  const length = `Daily: ${daily.text} · Hourly: ${hourly.text} · Play next: ${playNext({ daily, hourly })}`.length
  const icons = [daily, hourly].filter((state) => state.kind === "done").length
  return String(length * 0.5 + icons * 1.2)
}

function StateText({ state }: { state: PuzzleState }) {
  return (
    <span className={state.kind === "done" ? "text-sky-300" : "text-emerald-300"}>
      {state.kind === "done" && <Check size="1em" aria-hidden="true" className="mr-0.5 inline align-[-1px]" />}
      {state.text}
    </span>
  )
}

/** Chooses the puzzle before a round, says which are done, and shows the daily streak. */
export default function PuzzleModePicker({ mode, onChange, onShowPastDays, onDealRandom, notice }: PuzzleModePickerProps) {
  const [streak, setStreak] = useState(0)
  const [status, setStatus] = useState<PuzzleStatus | null>(null)

  // Read after mounting: the server has no saved stats to render.
  useEffect(() => {
    const timer = setTimeout(() => setStreak(currentStreak(loadDailyStats(), currentPuzzleId("daily"))), 0)
    return () => clearTimeout(timer)
  }, [])

  // Read after mounting too, again when the tab changes, and again when the hour turns.
  useEffect(() => {
    let hourTimer: ReturnType<typeof setTimeout> | undefined
    const read = () => {
      setStatus(readStatus())
      hourTimer = setTimeout(read, msUntilNextPuzzle("hourly") + 1000)
    }
    const timer = setTimeout(read, 0)
    return () => {
      clearTimeout(timer)
      clearTimeout(hourTimer)
    }
  }, [mode])

  return (
    <div className="flex flex-col items-center gap-2 pt-3">
      <div role="group" aria-label="Puzzle" className="flex rounded-lg bg-sky-900 p-1">
        {MODES.map(({ mode: option, label }) => (
          <button
            key={option}
            type="button"
            aria-pressed={mode === option}
            onClick={() => onChange(option)}
            className={buttonStyle(mode === option)}
          >
            {label}
          </button>
        ))}
        <button
          type="button"
          aria-haspopup="dialog"
          aria-pressed={mode === "past"}
          onClick={onShowPastDays}
          className={buttonStyle(mode === "past")}
        >
          Past Days
        </button>
        <button
          type="button"
          aria-pressed={mode === "random"}
          onClick={onDealRandom}
          className={buttonStyle(mode === "random")}
        >
          Random
        </button>
      </div>
      {status && (
        <p
          data-testid="puzzle-status"
          className="whitespace-nowrap text-center text-xs text-sky-100 [font-size:min(0.75rem,calc((100vw_-_1.5rem)_/_var(--status-em)))]!"
          style={{ "--status-em": lineWidthEm(status) } as CSSProperties}
        >
          Daily: <StateText state={status.daily} /> · Hourly: <StateText state={status.hourly} /> · Play next:{" "}
          {playNext(status)}
        </p>
      )}
      <p role="status" className="px-4 text-center text-sm text-amber-300 empty:hidden">
        {notice}
      </p>
      {streak > 0 && (
        <p className="flex items-center gap-1 text-sm text-amber-300">
          <Flame size={16} aria-hidden="true" />
          {streak}-day daily streak
        </p>
      )}
    </div>
  )
}
