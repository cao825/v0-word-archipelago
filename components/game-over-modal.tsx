"use client"

import { useState, useEffect, useMemo, useRef } from "react"
import { Trophy, Clock, ArrowLeft } from "lucide-react"
import type { Objective } from "@/lib/slices/gameSlice"
import { motion, AnimatePresence } from "framer-motion"
import ScoreSubmission from "./score-submission"
import ShareResults from "./share-results"
import DailyResult from "./daily-result"
import MissedWords from "./missed-words"
import { useSelector, useDispatch } from "react-redux"
import type { RootState } from "@/lib/store"
import { resetGameAfterReview } from "@/lib/slices/gameSlice"
import { useDialogFocus } from "@/lib/hooks/use-dialog-focus"
import { currentPuzzleId, formatCountdown, isClockMode, msUntilNextPuzzle, type PuzzleMode } from "@/lib/utils/puzzleClock"
import { formatPuzzleDate } from "@/lib/utils/puzzleDate"

interface GameOverModalProps {
  score: number
  foundWords: string[]
  objectives: Objective[]
  onResetGame: () => void
<<<<<<< HEAD
  onDealRandom: () => void
  onChooseAnother: () => void
=======
  onPlayHourly: () => void
>>>>>>> origin/main
  onShowPastDays: () => void
  onShare: () => void
  puzzleDate: string
  puzzleMode: PuzzleMode
}

export default function GameOverModal({
  score,
  foundWords,
  objectives,
  onResetGame,
<<<<<<< HEAD
  onDealRandom,
  onChooseAnother,
=======
  onPlayHourly,
>>>>>>> origin/main
  onShowPastDays,
  onShare,
  puzzleDate,
  puzzleMode,
}: GameOverModalProps) {
  const [msRemaining, setMsRemaining] = useState(() => (isClockMode(puzzleMode) ? msUntilNextPuzzle(puzzleMode) : 0))

  // The answers are on screen, so this board can't be played again. The countdown
  // renders this every second, so it changes when the next puzzle is out.
  const isPlayedOut = isClockMode(puzzleMode) && puzzleDate === currentPuzzleId(puzzleMode)

  const [isVisible, setIsVisible] = useState(false)
  const [showScoreSubmission, setShowScoreSubmission] = useState(false)
  const [scoreSubmitted, setScoreSubmitted] = useState(false)
  const [showShareResults, setShowShareResults] = useState(false)

  const dispatch = useDispatch()

  // This is only mounted for real, with effects, while the results are on screen
  const dialogRef = useRef<HTMLDivElement>(null)
  useDialogFocus(dialogRef, true)

  // Get the completed objectives directly from the Redux store to ensure accuracy
  const completedObjectives = useSelector((state: RootState) => state.game.completedObjectives)
  const completedObjectivesCount = completedObjectives.length
  const resultsReopened = useSelector((state: RootState) => state.game.resultsReopened)

  // Get the found words count directly from the prop or Redux store
  const foundWordsCount = foundWords.length

  // Animation delay for modal appearance
  useEffect(() => {
    const timer = setTimeout(() => {
      setIsVisible(true)
    }, 300) // Reduced delay for better UX

    return () => clearTimeout(timer)
  }, [])

  // Count down to the next puzzle. Nothing reloads at zero: that would throw away
  // the results and any initials being typed. "Play Again" loads the new puzzle.
  useEffect(() => {
    if (!isClockMode(puzzleMode)) return

    const interval = setInterval(() => setMsRemaining(msUntilNextPuzzle(puzzleMode)), 1000)
    return () => clearInterval(interval)
  }, [puzzleMode])

  // Find longest word and highest scoring word
  const gameStats = useMemo(() => {
    if (foundWords.length === 0) return { longestWord: "", highestScoringWord: "" }

    const longestWord = [...foundWords].sort((a, b) => b.length - a.length)[0]

    // Simple scoring: word length * 10 (this is a simplification)
    const highestScoringWord = [...foundWords].sort((a, b) => b.length - a.length)[0]

    return {
      longestWord: longestWord.toUpperCase(),
      highestScoringWord: highestScoringWord.toUpperCase(),
      wordLength: longestWord.length,
    }
  }, [foundWords])

  // Check if score qualifies for leaderboard - only check once when component mounts
  useEffect(() => {
    // The shared leaderboard compares hourly boards, so other scores stay on this device.
    // Results opened again already had their chance to be saved there.
    if (puzzleMode === "hourly" && !resultsReopened && score > 0 && !scoreSubmitted) {
      // eslint-disable-next-line react-hooks/set-state-in-effect -- One-time reveal gated by (score > 0 && !scoreSubmitted): fires at most once when the modal opens with a qualifying score; the guard prevents a re-render loop.
      setShowScoreSubmission(true)
    }
  }, [puzzleMode, resultsReopened, score, scoreSubmitted])

  // Update the onShare function to show the share results
  const handleShare = () => {
    setShowShareResults(true)
    // IMPORTANT: Remove this call to prevent duplicate share modals
    // if (onShare) onShare()
  }

  // Handle when score submission is complete
  const handleScoreSubmitted = () => {
    setScoreSubmitted(true)
    setShowScoreSubmission(false)
  }

  // Handle going back from share results to game over screen
  const handleBackFromShare = () => {
    setShowShareResults(false)
    // Important: Don't reset scoreSubmitted state here
  }

  // Handle play again with proper reset
  const handlePlayAgain = () => {
    // Dispatch the resetGameAfterReview action to properly reset the game
    dispatch(resetGameAfterReview())
    // Then call the original onResetGame function
    onResetGame()
  }

<<<<<<< HEAD
  const mainAction =
    puzzleMode === "past"
      ? { label: "Play Another Day", onClick: onShowPastDays }
      : puzzleMode === "random"
        ? { label: "Play Another Random Puzzle", onClick: onDealRandom }
        : isPlayedOut
          ? { label: "Play a Random Puzzle", onClick: onDealRandom }
          : { label: "Play Again", onClick: handlePlayAgain }
=======
  // A day's puzzle is played once, so its results lead to another puzzle
  const mainAction =
    puzzleMode === "past"
      ? { label: "Play Another Day", onClick: onShowPastDays }
      : isPlayedOut
        ? { label: "Play the Hourly Puzzle", onClick: onPlayHourly }
        : { label: "Play Again", onClick: handlePlayAgain }
>>>>>>> origin/main

  return (
    <div
      ref={dialogRef}
      role="dialog"
      aria-modal="true"
      aria-label="Round results"
      tabIndex={-1}
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 outline-none"
    >
      <AnimatePresence mode="wait">
        <motion.div
          key={showShareResults ? "share" : showScoreSubmission && !scoreSubmitted ? "submit" : "results"}
          initial={{ scale: 0.9, opacity: 0 }}
          animate={{
            scale: isVisible ? 1 : 0.9,
            opacity: isVisible ? 1 : 0,
          }}
          exit={{ scale: 0.9, opacity: 0 }}
          transition={{ type: "spring", damping: 25, stiffness: 300 }}
          className="bg-slate-900 rounded-lg shadow-xl w-[90%] max-w-md m-4 max-h-[calc(100dvh-2rem)] overflow-y-auto"
        >
          {showScoreSubmission && !scoreSubmitted ? (
            <div className="p-5">
              <ScoreSubmission
                score={score}
                wordsFound={foundWordsCount}
                objectivesCompleted={completedObjectivesCount}
                totalObjectives={objectives.length}
                onSubmit={handleScoreSubmitted}
                onSkip={() => {
                  setScoreSubmitted(true) // Mark as submitted even if skipped
                  setShowScoreSubmission(false)
                }}
              />
            </div>
          ) : showShareResults ? (
            <div className="p-5">
              <div className="flex items-center mb-4">
                <button
                  onClick={handleBackFromShare}
                  className="mr-2 p-1 rounded-full hover:bg-slate-800 transition-colors"
                  aria-label="Back to results"
                >
                  <ArrowLeft size={20} className="text-slate-300" />
                </button>
                <h3 className="text-xl font-bold text-white">Share Your Results</h3>
              </div>
              <ShareResults
                score={score}
                foundWordsCount={foundWordsCount}
                completedObjectives={completedObjectivesCount}
                totalObjectives={objectives.length}
                puzzleDate={puzzleDate}
              />
            </div>
          ) : (
            <div className="p-5 text-center">
              <div className="mb-4">
                <h2 className="text-2xl font-bold text-white">Game Over</h2>
<<<<<<< HEAD
                {!isClockMode(puzzleMode) ? (
                  <p className="text-sm text-white">
                    {puzzleMode === "past" && "Daily puzzle for "}
                    {formatPuzzleDate(puzzleDate)}
                  </p>
=======
                {puzzleMode === "past" ? (
                  <p className="text-sm text-white">Daily puzzle for {formatPuzzleDate(puzzleDate)}</p>
>>>>>>> origin/main
                ) : (
                  <div className="flex items-center justify-center gap-2 text-white text-sm">
                    <Clock size={14} className="text-amber-400" />
                    <p>
<<<<<<< HEAD
                      Next {puzzleMode} puzzle in {formatCountdown(msRemaining)}
=======
                      {isPlayedOut ? "Next daily puzzle in" : "Next puzzle in"} {formatCountdown(msRemaining)}
>>>>>>> origin/main
                    </p>
                  </div>
                )}
              </div>

              <motion.div
                initial={{ scale: 0.8, opacity: 0 }}
                animate={{ scale: 1, opacity: 1 }}
                transition={{ delay: 0.2, type: "spring" }}
                className="flex justify-center mb-4"
              >
                <div className="w-20 h-20 rounded-full bg-amber-500/30 flex items-center justify-center">
                  <Trophy className="w-10 h-10 text-amber-400" />
                </div>
              </motion.div>

              <motion.div
                initial={{ y: 10, opacity: 0 }}
                animate={{ y: 0, opacity: 1 }}
                transition={{ delay: 0.3 }}
                className="mb-4"
              >
                <div className="text-4xl font-bold text-amber-400">{score}</div>
                <p className="text-white text-sm">Final Score</p>
              </motion.div>

              <motion.div
                initial={{ y: 10, opacity: 0 }}
                animate={{ y: 0, opacity: 1 }}
                transition={{ delay: 0.4 }}
                className="grid grid-cols-2 gap-3 mb-5"
              >
                <div className="bg-slate-800 p-2 rounded-lg border border-slate-700">
                  <div className="text-xl font-bold text-white">{foundWordsCount}</div>
                  <div className="text-slate-200 text-xs">Words Found</div>
                </div>
                <div className="bg-slate-800 p-2 rounded-lg border border-slate-700">
                  <div className="text-xl font-bold text-white">
                    {completedObjectivesCount}/{objectives.length}
                  </div>
                  <div className="text-slate-200 text-xs">Objectives</div>
                </div>
              </motion.div>

              {puzzleMode === "daily" && score > 0 && <DailyResult puzzleId={puzzleDate} score={score} />}

              {/* Game highlights section */}
              {foundWords.length > 0 && (
                <motion.div
                  initial={{ y: 10, opacity: 0 }}
                  animate={{ y: 0, opacity: 1 }}
                  transition={{ delay: 0.5 }}
                  className="mb-5 bg-slate-800 p-3 rounded-lg border border-slate-700"
                >
                  <h3 className="text-sm font-medium text-white mb-2">Game Highlights</h3>
                  <div className="grid grid-cols-2 gap-2 text-sm">
                    <div className="bg-slate-700/70 p-2 rounded">
                      <div className="text-amber-300 font-bold">{gameStats.longestWord}</div>
                      <div className="text-slate-200 text-xs">Longest Word ({gameStats.wordLength} letters)</div>
                    </div>
                    <div className="bg-slate-700/70 p-2 rounded">
                      <div className="text-amber-300 font-bold">{gameStats.highestScoringWord}</div>
                      <div className="text-slate-200 text-xs">Highest Points</div>
                    </div>
                  </div>
                </motion.div>
              )}

              <MissedWords foundWords={foundWords} />

              <div className="flex flex-col gap-4 mt-6">
                <button
                  onClick={mainAction.onClick}
                  className="w-full py-3 px-4 bg-emerald-600 hover:bg-emerald-700 text-white font-bold rounded-md transition-colors duration-200 flex items-center justify-center"
                >
                  <span className="mr-2">{mainAction.label}</span>
                  <svg
                    xmlns="http://www.w3.org/2000/svg"
                    width="20"
                    height="20"
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="2"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  >
                    <path d="M3 12a9 9 0 1 0 9-9 9.75 9.75 0 0 0-6.74 2.74L3 8"></path>
                    <path d="M3 3v5h5"></path>
                  </svg>
                </button>

                <button
                  onClick={handleShare}
                  className="w-full py-2 px-4 bg-slate-700 hover:bg-slate-600 text-white font-medium rounded-md transition-colors duration-200"
                >
                  Share Results
                </button>

                <button
                  onClick={onChooseAnother}
                  className="w-full py-2 px-4 text-sky-200 hover:text-white font-medium underline underline-offset-4"
                >
                  Choose Another Puzzle
                </button>
              </div>
            </div>
          )}
        </motion.div>
      </AnimatePresence>
    </div>
  )
}
