"use client"

import type React from "react"
import { useState, useEffect, useMemo, useRef, lazy, Suspense, useEffectEvent } from "react"
import { useAppDispatch, useAppSelector } from "@/lib/hooks/hooks"
import {
  selectIsland,
  submitWord,
  resetSelection,
  alignRoundStart,
  startGame,
  restoreRound,
  resetGame,
  resetGameAfterReview,
  setGameTheme,
  setPuzzleMode,
  openPastDay,
  openRandomPuzzle,
  type GameTheme,
  resetInvalidSubmission,
  hidePointsAnimation,
} from "@/lib/slices/gameSlice"
import { useGameTimer } from "@/lib/hooks/use-game-timer"
import { usePuzzleChecker } from "@/lib/hooks/use-puzzle-checker"
import { useSavedRound } from "@/lib/hooks/use-saved-round"
import { useViewport } from "@/lib/hooks/use-viewport"
import { isOver, type SavedRound } from "@/lib/services/savedRound"
import { hideLetters } from "@/lib/services/hiddenBoard"
import { claimRound } from "@/lib/utils/claimRound"
import { loadRounds } from "@/lib/utils/roundStorage"
import { isDayInStreak } from "@/lib/services/dailyStats"
import { loadDailyStats } from "@/lib/utils/dailyStatsStorage"
import { createRandomPuzzleId, formatPuzzleDate } from "@/lib/utils/puzzleDate"
import { currentPuzzleId, isClockMode, isPlayedOnce, type ClockMode } from "@/lib/utils/puzzleClock"
import {
  BONUS_WORD_MIN_LENGTH,
  COMBO_BONUS_THRESHOLD,
  GAME_DURATION_SECONDS,
  ISLAND_SELECTED_MESSAGE,
  MIN_WORD_LENGTH,
} from "@/lib/constants"
import { Activity } from "react"

import IslandButtons, { KEYBOARD_HELP } from "./island-buttons"
import IslandMap from "./island-map"
import ObjectivesList from "./objectives-list"
import FoundWordsList from "./found-words-list"
import WordControls from "./word-controls"
import NoticeStack from "./notice-stack"
import LiveWordDisplay from "./live-word-display"
import AudioManager from "./audio-manager"
import PointsAnimation from "./points-animation"
import NextPuzzleCountdown from "./next-puzzle-countdown"
import PastDaysList from "./past-days-list"
import { RoundGoals, RoundWords } from "./round-progress"
import PuzzleModePicker from "./puzzle-mode-picker"
import CompactTopBar from "./compact-top-bar"
import FloatingGameControls from "./floating-game-controls"
import ModalOverlay from "./modal-overlay"
import WordFoundToast from "./word-found-toast"
import GameNotification from "./game-notification"
import ObjectiveCompleteNotification from "./objective-complete-notification"
import ShareResults from "./share-results"
import MiniAchievement from "./mini-achievement"
import LeaderboardButton from "./leaderboard-button"
import { IslandFeedback } from "./island-feedback"

const GameOverModal = lazy(() => import("./game-over-modal"))
const MobileSettingsSheet = lazy(() => import("./mobile-settings-sheet"))

/** Shown on the start screen when this hour's puzzle was already finished. */
export const FINISHED_HOUR_NOTICE =
  "You have finished this hour's puzzle. Press Start to see your result, or choose another puzzle."

export default function GameBoard() {
  const dispatch = useAppDispatch()

  const { isMobile, viewportHeight } = useViewport()

  // Selective state extraction
  const islands = useAppSelector((state) => state.game.islands)
  const selectedIslands = useAppSelector((state) => state.game.selectedIslands)
  const foundWords = useAppSelector((state) => state.game.foundWords)
  const bestWord = useAppSelector((state) => state.game.bestWord)
  const score = useAppSelector((state) => state.game.score)
  const timeLeft = useAppSelector((state) => state.game.timeLeft)
  const gameActive = useAppSelector((state) => state.game.gameActive)
  const gameOver = useAppSelector((state) => state.game.gameOver)
  const objectives = useAppSelector((state) => state.game.objectives)
  const completedObjectives = useAppSelector((state) => state.game.completedObjectives)
  const theme = useAppSelector((state) => state.game.theme)
  const invalidSubmission = useAppSelector((state) => state.game.invalidSubmission)
  const duplicateSubmission = useAppSelector((state) => state.game.duplicateSubmission)
  const successfulSubmission = useAppSelector((state) => state.game.successfulSubmission)
  const comboCount = useAppSelector((state) => state.game.comboCount)
  const puzzleDate = useAppSelector((state) => state.game.gameTimestamp)
  const message = useAppSelector((state) => state.game.message)
  const puzzleMode = useAppSelector((state) => state.game.puzzleMode)
  const pointsAnimation = useAppSelector((state) => state.game.pointsAnimation)
  const bonusWords = useAppSelector((state) => state.game.bonusWords || [])

  useGameTimer(gameActive)
  usePuzzleChecker()

  // Local state
  const [showSettings, setShowSettings] = useState(false)
  const [showObjectivesModal, setShowObjectivesModal] = useState(false)
  const [showFoundWordsModal, setShowFoundWordsModal] = useState(false)
  const [showShareModal, setShowShareModal] = useState(false)
  const [wordFoundToast, setWordFoundToast] = useState({ word: "", points: 0, visible: false })
  const [showGameNotification, setShowGameNotification] = useState(false)
  const [miniAchievement, setMiniAchievement] = useState({ title: "", visible: false })
  const [invalidIslandClick, setInvalidIslandClick] = useState(false)
  const [invalidClickPosition, setInvalidClickPosition] = useState({ x: 0, y: 0 })
  const [round, setRound] = useState(0)
  const [showPastDays, setShowPastDays] = useState(false)
  const [pickerNotice, setPickerNotice] = useState("")
  const [allObjectivesNotificationShown, setAllObjectivesNotificationShown] = useState(false)

  // Refs
  const gameAreaRef = useRef<HTMLDivElement>(null)
  const lastFoundWordRef = useRef<string>("")
  const lastScoreRef = useRef<number>(0)
  // Whether the page went back to a round when it opened, and the puzzle that the start screen's finished notice is for
  const openedRoundRef = useRef(false)
  const finishedNoticeForRef = useRef<string | null>(null)
  const currentWordRef = useRef<string>("")
  const prevCompletedObjectivesCountRef = useRef<number>(0)
  const refusedTapTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null)

  const onShowWordFoundToast = useEffectEvent((word: string, points: number) => {
    setWordFoundToast({
      word: word.toUpperCase(),
      points,
      visible: true,
    })
    lastFoundWordRef.current = word
    lastScoreRef.current = score
  })

  const onResetInvalidSubmission = useEffectEvent(() => {
    dispatch(resetInvalidSubmission())
  })

  const onShowMiniAchievement = useEffectEvent((title: string) => {
    setMiniAchievement({ title, visible: true })
  })

  // Show toast when a new word is found
  useEffect(() => {
    if (successfulSubmission && foundWords.length > 0) {
      const newWord = currentWordRef.current || foundWords[foundWords.length - 1]
      const pointsEarned = pointsAnimation.points > 0 ? pointsAnimation.points : score - lastScoreRef.current
      onShowWordFoundToast(newWord, pointsEarned)
    }
  }, [successfulSubmission, foundWords, score, pointsAnimation.points])

  // Handle invalid submission feedback
  useEffect(() => {
    if (invalidSubmission || duplicateSubmission) {
      const timer = setTimeout(() => {
        onResetInvalidSubmission()
      }, 1500)

      return () => clearTimeout(timer)
    }
  }, [invalidSubmission, duplicateSubmission])

  const handlePointsAnimationComplete = () => {
    dispatch(hidePointsAnimation())
  }

  // A swipe can end before the next render, so it says which islands it picked
  const handleSubmitWord = (path: string[] = selectedIslands) => {
    currentWordRef.current = path
      .map((id) => islands.find((island) => island.id === id)?.letter ?? "")
      .join("")
      .toLowerCase()
    dispatch(submitWord())
  }

  // Keyboard handlers
  const handleKeyDown = useEffectEvent((e: KeyboardEvent) => {
    const target = e.target instanceof Element ? e.target : null
    // An open dialog handles its own keys
    if (target?.closest("[role=dialog]")) return

    if (e.key === "Enter" && selectedIslands.length > 0 && !target?.closest("button, a, input")) {
      handleSubmitWord()
    } else if (e.key === "Escape") {
      dispatch(resetInvalidSubmission())
      dispatch(resetSelection())
    }
  })

  useEffect(() => {
    if (typeof window !== "undefined") {
      const keyHandler = (e: KeyboardEvent) => handleKeyDown(e)
      window.addEventListener("keydown", keyHandler)
      return () => window.removeEventListener("keydown", keyHandler)
    }
  }, [])

  // Event handlers - React Compiler will optimize these
  const handleIslandClick = (id: string) => {
    if (gameActive) {
      // The next pick ends a refusal, or its message would be shown as the reason
      dispatch(resetInvalidSubmission())
      dispatch(selectIsland(id))
    }
  }

  const handleResetSelection = () => {
    dispatch(resetInvalidSubmission())
    dispatch(resetSelection())
  }

  // The answer can come after the round has ended or another was opened: the reducer checks
  const noteRoundStart = (puzzleId: string) => {
    void claimRound(puzzleId).then((elapsedMs) => {
      if (elapsedMs !== null) dispatch(alignRoundStart({ puzzleId, elapsedMs }))
    })
  }

  const handleOpenRound = (saved: SavedRound) => {
    dispatch(restoreRound(saved))
    // The page may have closed before the server answered, and without its answer the score is not shared
    if (saved.mode === "hourly" && !isOver(saved)) noteRoundStart(saved.puzzleId)
    setRound((previous) => previous + 1)
    openedRoundRef.current = true
    lastScoreRef.current = saved.score
    prevCompletedObjectivesCountRef.current = saved.completedObjectives.length
  }

  useSavedRound(handleOpenRound)

  // The notice belongs to the puzzle it was set for: when the next hour's board comes in, it goes.
  // Declared before the check below, so that it does not see the id that check has just recorded.
  useEffect(() => {
    if (finishedNoticeForRef.current !== null && finishedNoticeForRef.current !== puzzleDate) {
      finishedNoticeForRef.current = null
      setPickerNotice((notice) => (notice === FINISHED_HOUR_NOTICE ? "" : notice))
    }
  }, [puzzleDate])

  // The page-open check of useSavedRound has run by now. A finished round is not resumed, so
  // when it did not open a round and this hour's puzzle is finished, say so before Start.
  useEffect(() => {
    if (openedRoundRef.current) return
    const hourId = currentPuzzleId("hourly")
    if (loadRounds()[hourId]?.finished) {
      finishedNoticeForRef.current = hourId
      // eslint-disable-next-line react-hooks/set-state-in-effect -- One-time check when the page opens, in the same effect pass as the saved-round check.
      setPickerNotice(FINISHED_HOUR_NOTICE)
    }
  }, [])

  // No board is played again once its answers were shown: go back to its round if
  // there is one. Returns false when the player may still play it.
  const openPlayedPuzzle = (puzzleId: string): boolean => {
    const saved = loadRounds()[puzzleId]
    if (saved) {
      handleOpenRound(saved)
      return true
    }
    // Played before rounds were saved: only the day is known
    if (isDayInStreak(loadDailyStats(), puzzleId)) {
      dispatch(setPuzzleMode("hourly"))
      setPickerNotice(`You have already played the daily puzzle for ${formatPuzzleDate(puzzleId)}.`)
      return true
    }
    return false
  }

  const handleChangePuzzleMode = (mode: ClockMode) => {
    setPickerNotice("")
    if (openPlayedPuzzle(currentPuzzleId(mode))) return
    dispatch(setPuzzleMode(mode))
  }

  const handleChoosePastDay = (day: string) => {
    setShowPastDays(false)
    setPickerNotice("")
    if (!openPlayedPuzzle(day)) dispatch(openPastDay(day))
  }

  const handleStartGame = () => {
    // Another tab may have played it since this one opened
    if (openPlayedPuzzle(isClockMode(puzzleMode) ? currentPuzzleId(puzzleMode) : puzzleDate)) return

    setPickerNotice("")
    setShowGameNotification(false)
    dispatch(startGame())
    if (puzzleMode === "hourly") noteRoundStart(currentPuzzleId("hourly"))
    setRound((previous) => previous + 1)
    lastScoreRef.current = 0
    lastFoundWordRef.current = ""
    currentWordRef.current = ""
    setAllObjectivesNotificationShown(false)
    prevCompletedObjectivesCountRef.current = 0
  }

  const handleResetGame = () => {
    dispatch(resetGame())
    lastScoreRef.current = 0
    lastFoundWordRef.current = ""
    currentWordRef.current = ""
    setAllObjectivesNotificationShown(false)
    prevCompletedObjectivesCountRef.current = 0
  }

  const handleResetGameAfterReview = () => {
    dispatch(resetGameAfterReview())
    lastScoreRef.current = 0
    lastFoundWordRef.current = ""
    currentWordRef.current = ""
    setAllObjectivesNotificationShown(false)
    prevCompletedObjectivesCountRef.current = 0
  }

  const handleDealRandom = () => {
    setPickerNotice("")
    dispatch(openRandomPuzzle(createRandomPuzzleId()))
  }

  const handleDealRandomAfterReview = () => {
    handleResetGameAfterReview()
    handleDealRandom()
  }

  const handleChooseAnother = () => {
    handleResetGameAfterReview()
    dispatch(setPuzzleMode("hourly"))
    if (loadRounds()[currentPuzzleId("hourly")]) {
      setPickerNotice(FINISHED_HOUR_NOTICE)
    }
  }

  const handlePlayAnotherDay = () => {
    handleChooseAnother()
    setShowPastDays(true)
  }

  const handleSetGameTheme = (theme: GameTheme) => {
    dispatch(setGameTheme(theme))
  }

  const handleToggleSettings = () => {
    setShowSettings((prev) => !prev)
  }

  const handleShowObjectives = () => {
    setShowObjectivesModal(true)
  }

  const handleShowFoundWords = () => {
    setShowFoundWordsModal(true)
  }

  const handleShowShareModal = () => {
    setShowShareModal(true)
  }

  const handleCloseWordFoundToast = () => {
    setWordFoundToast((prev) => ({ ...prev, visible: false }))
  }

  // A stray tap must not start a puzzle that can be played only once
  const handleIdleTap = () => {
    setShowGameNotification(!gameOver)
  }

  const handleCloseGameNotification = () => {
    setShowGameNotification(false)
  }

  const handleCloseMiniAchievement = () => {
    setMiniAchievement((prev) => ({ ...prev, visible: false }))
  }

  const currentWord = selectedIslands
    .map((id) => {
      const island = islands.find((i) => i.id === id)
      return island ? island.letter : ""
    })
    .join("")

  useEffect(() => {
    currentWordRef.current = currentWord.toLowerCase()
  }, [currentWord])

  const isWordValid = currentWord.length >= 2 && !foundWords.includes(currentWord.toLowerCase())

  const completedObjectivesCount = completedObjectives.length

  // Achievement tracking
  useEffect(() => {
    if (successfulSubmission && currentWordRef.current) {
      const newWord = currentWordRef.current

      if (foundWords.length === 1) {
        // eslint-disable-next-line react-hooks/set-state-in-effect -- Fires a transient achievement toast in reaction to the `successfulSubmission` Redux flag (an event, not derived state); gated by the flag so it runs once per submission.
        onShowMiniAchievement("First Word Found!")
      }

      if (newWord.length >= BONUS_WORD_MIN_LENGTH) {
        onShowMiniAchievement(`${newWord.length}-Letter Word!`)
      }

      if (comboCount >= COMBO_BONUS_THRESHOLD) {
        onShowMiniAchievement(`${comboCount}x Combo!`)
      }
    }

    if (
      completedObjectivesCount > 0 &&
      completedObjectivesCount === objectives.length &&
      !allObjectivesNotificationShown &&
      prevCompletedObjectivesCountRef.current !== completedObjectivesCount
    ) {
      onShowMiniAchievement("All Objectives Completed!")
      setAllObjectivesNotificationShown(true)
    }

    prevCompletedObjectivesCountRef.current = completedObjectivesCount
  }, [
    successfulSubmission,
    foundWords,
    comboCount,
    objectives,
    completedObjectivesCount,
    allObjectivesNotificationShown,
  ])

  // Game over is fully derived from game state — no effect/state needed.
  const showGameOver = !gameActive && timeLeft === 0

  const handleShareResults = () => {
    setShowShareModal(true)
  }

  const handleRefusedTap = (position: { x: number; y: number }) => {
    setInvalidClickPosition(position)
    setInvalidIslandClick(true)

    if (refusedTapTimerRef.current !== null) clearTimeout(refusedTapTimerRef.current)
    refusedTapTimerRef.current = setTimeout(() => {
      refusedTapTimerRef.current = null
      setInvalidIslandClick(false)
    }, 1000)
  }

  // The refused-tap highlight timer must not outlive the board: it would set state on a gone page.
  useEffect(
    () => () => {
      if (refusedTapTimerRef.current !== null) clearTimeout(refusedTapTimerRef.current)
    },
    [],
  )

  const getHighestMultiplier = () => {
    if (!selectedIslands.length) return 1

    return selectedIslands
      .map((id) => islands.find((island) => island.id === id))
      .filter(Boolean)
      .reduce((max, island) => Math.max(max, island?.multiplier || 1), 1)
  }

  const highestMultiplier = getHighestMultiplier()

  // The letters appear when the clock starts, so nobody can study a board for free
  const shownIslands = useMemo(
    () => (gameActive || gameOver ? islands : hideLetters(islands)),
    [gameActive, gameOver, islands],
  )

  return (
    <>
      <div className="flex flex-col transition-all duration-300" ref={gameAreaRef}>
        <AudioManager />
        <Activity mode={showGameNotification ? "visible" : "hidden"}>
          <GameNotification
            isVisible={showGameNotification}
            onClose={handleCloseGameNotification}
            message="Tap the Play button to start a game!"
          />
        </Activity>

        {/* News about the last word makes way as soon as the next one begins */}
        <div className={`transition-opacity duration-150 ${currentWord ? "opacity-0" : ""}`}>
          <PointsAnimation
            points={pointsAnimation.points}
            isVisible={pointsAnimation.isVisible}
            onComplete={handlePointsAnimationComplete}
          />
          <NoticeStack>
            <WordFoundToast
              word={wordFoundToast.word}
              points={wordFoundToast.points}
              isVisible={wordFoundToast.visible}
              onClose={handleCloseWordFoundToast}
              comboCount={comboCount}
              multiplier={highestMultiplier}
            />
            <MiniAchievement
              title={miniAchievement.title}
              isVisible={miniAchievement.visible}
              onClose={handleCloseMiniAchievement}
            />
            <ObjectiveCompleteNotification />
          </NoticeStack>
        </div>
        <LeaderboardButton isVisible={!gameActive} />

        {gameActive && (
          <CompactTopBar
            score={score}
            timeLeft={timeLeft}
            comboCount={comboCount}
            onOpenSettings={handleToggleSettings}
            gameActive={gameActive}
            theme={theme}
            objectivesCompleted={completedObjectivesCount}
            totalObjectives={objectives.length}
            foundWordsCount={foundWords.length}
            onShowObjectives={handleShowObjectives}
            onShowFoundWords={handleShowFoundWords}
            onShowShareModal={handleShowShareModal}
            onResetGame={isPlayedOnce(puzzleMode) ? undefined : handleResetGame}
            isMobile={isMobile}
            bonusWords={bonusWords}
          />
        )}

        {(gameActive || gameOver) && (
          <LiveWordDisplay
            currentWord={currentWord}
            isValid={isWordValid}
            invalidSubmission={invalidSubmission}
            duplicateSubmission={duplicateSubmission}
            message={message}
          />
        )}

        {/* The board gives its feedback in pictures, so say it as well */}
        <div aria-live="polite" className="sr-only">
          <p>{gameActive && message !== ISLAND_SELECTED_MESSAGE && message}</p>
          <p>{gameActive && currentWord.split("").join(" ")}</p>
        </div>

        <div className="flex flex-col transition-all duration-300">
          {!gameActive && !gameOver && (
            <div className="mb-4">
              <PuzzleModePicker
                mode={puzzleMode}
                onChange={handleChangePuzzleMode}
                onShowPastDays={() => setShowPastDays(true)}
                onDealRandom={handleDealRandom}
                notice={pickerNotice}
              />
              {!isClockMode(puzzleMode) ? (
                <p className="py-4 text-center font-bold text-amber-400">
                  {puzzleMode === "past" && "Daily puzzle for "}
                  {formatPuzzleDate(puzzleDate)}
                </p>
              ) : (
                <NextPuzzleCountdown mode={puzzleMode} />
              )}
              <p className="px-4 text-center text-sm text-sky-100">
                Slide along the dotted lines from island to island to spell words of {MIN_WORD_LENGTH} letters or more. You have{" "}
                {GAME_DURATION_SECONDS / 60} minutes, and the letters appear when you start.
                {isPlayedOnce(puzzleMode) && " You can play this puzzle once, and its clock does not stop if you leave."}
              </p>
              {/* A phone has no keyboard, and the space lets the board clear the Start button */}
              <p className="px-4 pt-2 text-center text-sm text-sky-100 pointer-coarse:hidden">{KEYBOARD_HELP}</p>
            </div>
          )}

          <div
            className={
              gameActive
                ? "grid items-start gap-x-8 gap-y-3 sm:landscape:grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)]"
                : "flex justify-center"
            }
          >
            <div className="sm:landscape:order-2">
              {/* As big as the screen allows with the controls in view. On a phone on its side, the whole board comes first. */}
              <div
                className={`relative mx-auto w-[min(max(100dvh-var(--around),min(var(--least),100dvh-6.5rem)),640px,100vw-1.5rem)] transition-[width] duration-300 ${
                  gameActive
                    ? "[--around:16.5rem] [--least:260px] sm:landscape:[--around:14rem] sm:landscape:[--least:320px]"
                    : "[--around:23rem] [--least:320px]"
                }`}
              >
                <IslandFeedback isActive={invalidIslandClick} position={invalidClickPosition} />
                <IslandMap
                  islands={shownIslands}
                  selectedIslands={selectedIslands}
                  onSubmitWord={handleSubmitWord}
                  onIdleTap={handleIdleTap}
                  onRefusedTap={handleRefusedTap}
                  theme={theme}
                  invalidSubmission={invalidSubmission}
                  successfulSubmission={successfulSubmission}
                />
                {gameActive && (
                  <IslandButtons
                    islands={islands}
                    selectedIslands={selectedIslands}
                    onPick={handleIslandClick}
                    onSubmit={() => handleSubmitWord()}
                  />
                )}
              </div>

              {gameActive && (
                <div className="mt-3">
                  <WordControls
                    currentWord={currentWord}
                    selectedIslands={selectedIslands}
                    onSubmitWord={() => handleSubmitWord()}
                    onResetSelection={handleResetSelection}
                    isMobile={isMobile}
                  />
                </div>
              )}
            </div>

            {gameActive && (
              <>
                <RoundGoals objectives={objectives} completedIds={completedObjectives} />
                <RoundWords words={foundWords} />
              </>
            )}
          </div>
          {/* The Start button and the trophy float here, so the board can be scrolled clear of them */}
          {!gameActive && !gameOver && <div className="h-20" />}
        </div>

        {!gameOver && (
          <FloatingGameControls
            onStartGame={handleStartGame}
            onResetGame={isPlayedOnce(puzzleMode) ? undefined : handleResetGame}
            onOpenSettings={handleToggleSettings}
            gameActive={gameActive}
          />
        )}

        <Activity mode={showSettings ? "visible" : "hidden"}>
          <Suspense fallback={<div />}>
            <MobileSettingsSheet
              isOpen={showSettings}
              onClose={handleToggleSettings}
              currentTheme={theme}
              onSetTheme={handleSetGameTheme}
            />
          </Suspense>
        </Activity>

        <ModalOverlay isOpen={showObjectivesModal} onClose={() => setShowObjectivesModal(false)} title="Objectives">
          <ObjectivesList objectives={objectives} />
        </ModalOverlay>

        <ModalOverlay isOpen={showFoundWordsModal} onClose={() => setShowFoundWordsModal(false)} title="Found Words">
          <FoundWordsList foundWords={foundWords} />
        </ModalOverlay>

        <ModalOverlay isOpen={showShareModal} onClose={() => setShowShareModal(false)} title="Share Your Results">
          <ShareResults
            score={score}
            foundWordsCount={foundWords.length}
            completedObjectives={completedObjectivesCount}
            totalObjectives={objectives.length}
            puzzleDate={puzzleDate}
          />
        </ModalOverlay>
      </div>

      {/* Outside the board's box, so nothing set on the board can size this to the board
          instead of the screen and cut off the top of the results */}
      <Activity mode={showGameOver ? "visible" : "hidden"}>
        <Suspense fallback={<div />}>
          {/* Activity keeps a hidden modal's state, so give each round a fresh one.
              Otherwise only the first round's score could ever be saved. */}
          <GameOverModal
            key={round}
            score={score}
            foundWords={foundWords}
            bestWord={bestWord}
            objectives={objectives}
            onResetGame={handleResetGameAfterReview}
            onDealRandom={handleDealRandomAfterReview}
            onChooseAnother={handleChooseAnother}
            onShowPastDays={handlePlayAnotherDay}
            onShare={handleShareResults}
            puzzleDate={puzzleDate}
            puzzleMode={puzzleMode}
          />
        </Suspense>
      </Activity>

      <ModalOverlay isOpen={showPastDays} onClose={() => setShowPastDays(false)} title="Past daily puzzles">
        <PastDaysList onChoose={handleChoosePastDay} />
      </ModalOverlay>
    </>
  )
}
