"use client"

import type React from "react"
import { useState, useEffect, useRef } from "react"
import { Trophy, Check } from "lucide-react"
import LeaderboardDisplay from "./leaderboard-display"
import { formatInitials, submitLeaderboardEntry, type SubmissionResult } from "@/lib/utils/leaderboardUtils"
import { SHARED_RESULT_DELAY_MS, DEVICE_RESULT_DELAY_MS } from "@/lib/constants"
import { currentPuzzleId } from "@/lib/utils/puzzleClock"

export const LEADERBOARD_CLOSED =
  "This puzzle's hour has ended, so its leaderboard is closed and your score was not sent."

/**
 * The server files a score under the hour it arrives in, so a score from a puzzle
 * whose hour has ended would land on the next hour's board.
 */
export function isLeaderboardOpen(puzzleId: string, now: number = Date.now()): boolean {
  return puzzleId === currentPuzzleId("hourly", now)
}

interface ScoreSubmissionProps {
  score: number
  wordsFound: number
  objectivesCompleted: number
  totalObjectives: number
  onSubmit: () => void
  onSkip: () => void
  playerInitials?: string // Optional prop to pre-fill initials
  leaderboardPuzzleId?: string // The round's puzzle id: its hour's board closes when the hour ends
}

export default function ScoreSubmission({
  score,
  wordsFound,
  objectivesCompleted,
  totalObjectives,
  onSubmit,
  onSkip,
  playerInitials = "",
  leaderboardPuzzleId,
}: ScoreSubmissionProps) {
  const [initials, setInitials] = useState(playerInitials)
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [error, setError] = useState("")
  const [result, setResult] = useState<SubmissionResult | null>(null)
  const [showLeaderboard, setShowLeaderboard] = useState(false)
  const [submittedInitials, setSubmittedInitials] = useState("")
  const [hourEnded, setHourEnded] = useState(false)
  const inputRef = useRef<HTMLInputElement>(null)

  // Auto-focus the input field when component mounts
  useEffect(() => {
    if (inputRef.current && !playerInitials) {
      inputRef.current.focus()
    }
  }, [playerInitials])

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()

    // The hour can turn while the player types
    if (leaderboardPuzzleId !== undefined && !isLeaderboardOpen(leaderboardPuzzleId)) {
      setHourEnded(true)
      return
    }

    if (!initials.trim()) {
      setError("Please enter your initials")
      return
    }

    // Add validation to prevent scores of 0 or negative
    if (score <= 0) {
      setError("Score must be greater than 0 to be submitted")
      return
    }

    setIsSubmitting(true)
    setError("")

    try {
      // The same three letters that are stored, so the player's row is highlighted
      const formattedInitials = formatInitials(initials)

      const submission = await submitLeaderboardEntry({
        playerInitials: formattedInitials,
        score,
        wordsFound,
        objectivesCompleted,
        timestamp: Date.now(),
      })

      if (submission === "rejected") {
        throw new Error("Failed to submit score")
      }

      setSubmittedInitials(formattedInitials)
      setResult(submission)

      // Leave time to read the result before showing the leaderboard
      setTimeout(() => setShowLeaderboard(true), submission === "shared" ? SHARED_RESULT_DELAY_MS : DEVICE_RESULT_DELAY_MS)
    } catch (error) {
      console.error("Error submitting score:", error)
      setError("Failed to submit score. Please try again.")
      setIsSubmitting(false)
    }
  }

  // If showing leaderboard, render it
  if (showLeaderboard) {
    return (
      <div className="space-y-4">
        <h2 className="text-xl font-bold text-white text-center mb-4">Leaderboard</h2>
        <LeaderboardDisplay highlightInitials={submittedInitials} />
        <button
          onClick={onSubmit}
          className="w-full bg-amber-500 hover:bg-amber-600 text-white py-2 px-3 rounded-lg font-medium transition-colors"
        >
          Continue
        </button>
      </div>
    )
  }

  const closed =
    !result && leaderboardPuzzleId !== undefined && (hourEnded || !isLeaderboardOpen(leaderboardPuzzleId))
  if (closed) {
    return (
      <div className="text-center space-y-4">
        <div role="status">
          <p className="text-slate-300">{LEADERBOARD_CLOSED}</p>
        </div>
        <button
          onClick={onSkip}
          className="w-full bg-amber-500 hover:bg-amber-600 text-white py-2 px-3 rounded-lg font-medium transition-colors"
        >
          Continue
        </button>
      </div>
    )
  }

  return (
    <div className="text-center">
      {result ? (
        <div className="flex flex-col items-center justify-center py-6 animate-fadeIn">
          <div className="w-16 h-16 rounded-full bg-green-500/20 flex items-center justify-center mb-4">
            <Check className="w-8 h-8 text-green-400" />
          </div>
          <div role="status">
            <h2 className="text-xl font-bold text-white mb-1">
              {result === "shared" ? "Score Submitted!" : "Saved on this device"}
            </h2>
            <p className="text-slate-300">
              {result === "shared"
                ? "Your score has been added to the leaderboard"
                : "It couldn't be added to the shared leaderboard, so other players can't see it."}
            </p>
          </div>
        </div>
      ) : (
        <>
          <div className="flex justify-center mb-4">
            <div className="w-16 h-16 rounded-full bg-amber-500/20 flex items-center justify-center">
              <Trophy className="w-8 h-8 text-amber-400" />
            </div>
          </div>

          <h2 className="text-xl font-bold text-white mb-1">Save Your Score</h2>
          <p className="text-slate-300 mb-4">
            Add your score of <span className="text-amber-400 font-bold">{score}</span> to the leaderboard
          </p>

          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <label htmlFor="initials" className="block text-sm font-medium text-slate-300 mb-1">
                Enter your initials (3 letters)
              </label>
              <input
                type="text"
                id="initials"
                ref={inputRef}
                maxLength={3}
                value={initials}
                onChange={(e) => setInitials(e.target.value.toUpperCase())}
                className="w-full px-4 py-2 bg-slate-800 border border-slate-600 rounded-md text-center text-xl font-bold text-white focus:ring-2 focus:ring-amber-500 focus:border-amber-500 uppercase"
              />
              {error && <p className="text-red-400 text-sm mt-1">{error}</p>}
            </div>

            <div className="flex gap-2">
              <button
                type="submit"
                disabled={isSubmitting}
                className="flex-1 bg-amber-500 hover:bg-amber-600 text-white py-2 px-3 rounded-lg font-medium transition-colors disabled:opacity-50"
              >
                {isSubmitting ? "Submitting..." : "Submit Score"}
              </button>

              <button
                type="button"
                onClick={onSkip}
                className="bg-slate-700 hover:bg-slate-600 text-white py-2 px-3 rounded-lg font-medium transition-colors"
              >
                Skip
              </button>
            </div>
          </form>
        </>
      )}
    </div>
  )
}
