import { createSlice, type PayloadAction } from "@reduxjs/toolkit"
import { generateIslands } from "../utils/islandGenerator"
import { validateWord } from "../services/dictionaryService"
import { generateObjectives, checkObjectives, type Objective } from "../utils/objectiveGenerator"
import { seedRandom } from "../utils/seedRandom"
import { currentPuzzleId, isClockMode, isPlayedOnce, type ClockMode, type PuzzleMode } from "../utils/puzzleClock"
import { isOver, secondsLeft, type SavedRound } from "../services/savedRound"
import type { GameTheme } from "../services/themes"
import {
  GAME_DURATION_SECONDS,
  MIN_WORD_LENGTH,
  COMBO_TIME_WINDOW_MS,
  POINTS_PER_LETTER,
  COMBO_BONUS_THRESHOLD,
  COMBO_BONUS_RATE,
  OBJECTIVE_COMPLETION_BONUS,
  BONUS_WORD_MIN_LENGTH,
  ISLAND_SELECTED_MESSAGE,
  ROUND_START_TOLERANCE_MS,
  CLEAR_LINKS_FROM,
} from "../constants"

export interface Island {
  id: string
  letter: string
  position: { x: number; y: number }
  size: number
  connections: string[]
  multiplier?: number // Add optional multiplier property
}

// Re-export the Objective type
export type { Objective }


export interface BestWord {
  word: string
  points: number
}

export interface GameState {
  islands: Island[]
  selectedIslands: string[]
  foundWords: string[]
  bestWord: BestWord | null
  score: number
  timeLeft: number
  gameActive: boolean
  gameOver: boolean // New state to track if game is over but board should remain visible
  objectives: Objective[]
  completedObjectives: string[]
  message: string
  puzzleMode: PuzzleMode
  /** Id of the puzzle on the board; see currentPuzzleId. */
  gameTimestamp: string
  /**
   * When a shared puzzle's round's clock runs out, in epoch milliseconds. Null for
   * a random board's round, which counts its own seconds.
   */
  roundEndsAt: number | null
  /** True when the results on screen were opened again, or come from another tab. */
  resultsReopened: boolean
  // Properties
  comboCount: number
  lastWordTime: number
  comboTimeWindow: number
  invalidSubmission: boolean
  duplicateSubmission: boolean
  successfulSubmission: boolean
  theme: GameTheme
  // New properties
  pointsAnimation: {
    points: number
    isVisible: boolean
    /** The biggest island mark the scored word went through. */
    multiplier?: number
  }
  showWordDefinition: boolean
  wordDefinition: string
  // Track objective completion notification
  objectiveCompletionNotification: {
    isVisible: boolean
    count: number
    completedObjectiveIds: string[]
  }
  // Debug info
  debugInfo: {
    lastWord: string
    lastObjectiveCheck: any
  }
  // Track invalid island selection
  invalidIslandSelection: string | null
  gameEndedButNotReset: boolean
  // Track if all objectives have been completed
  allObjectivesCompleted: boolean
  // Track bonus words
  bonusWords: string[]
  // Track if the game should preserve the final state
  preserveFinalState: boolean
}

const TOO_SHORT_MESSAGE = `Words must be at least ${MIN_WORD_LENGTH} letters long!`

// Build the board and its objectives for one puzzle id. Same id, same puzzle.
const createPuzzle = (timestamp: string): { islands: Island[]; objectives: Objective[] } => {
  const seed = seedRandom(timestamp)
  // A random puzzle's id sorts after every date
  const islands = generateIslands(seed, timestamp >= CLEAR_LINKS_FROM)
  return { islands, objectives: generateObjectives(seed, islands, timestamp) }
}

const hourlyTimestamp = currentPuzzleId("hourly")
const initialPuzzle = createPuzzle(hourlyTimestamp)

const initialState: GameState = {
  islands: initialPuzzle.islands,
  selectedIslands: [],
  foundWords: [],
  bestWord: null,
  score: 0,
  timeLeft: GAME_DURATION_SECONDS,
  gameActive: false,
  gameOver: false, // Initialize as false
  objectives: initialPuzzle.objectives,
  completedObjectives: [],
  message: "Select islands to form words!",
  puzzleMode: "hourly",
  gameTimestamp: hourlyTimestamp,
  roundEndsAt: null,
  resultsReopened: false,
  // Properties
  comboCount: 0,
  lastWordTime: 0,
  comboTimeWindow: COMBO_TIME_WINDOW_MS,
  invalidSubmission: false,
  duplicateSubmission: false,
  successfulSubmission: false,
  theme: "tropical",
  // New properties
  pointsAnimation: {
    points: 0,
    isVisible: false,
  },
  showWordDefinition: false,
  wordDefinition: "",
  // Track objective completion notification
  objectiveCompletionNotification: {
    isVisible: false,
    count: 0,
    completedObjectiveIds: [],
  },
  // Debug info
  debugInfo: {
    lastWord: "",
    lastObjectiveCheck: null,
  },
  // Track invalid island selection
  invalidIslandSelection: null,
  gameEndedButNotReset: false,
  // Track if all objectives have been completed
  allObjectivesCompleted: false,
  // Track bonus words
  bonusWords: [],
  // Track if the game should preserve the final state
  preserveFinalState: false,
}

// Swap in a puzzle if another one is on the board. Returns true when the puzzle changed.
const loadPuzzle = (state: GameState, puzzleId: string): boolean => {
  if (puzzleId === state.gameTimestamp) return false

  const puzzle = createPuzzle(puzzleId)
  state.islands = puzzle.islands
  state.objectives = puzzle.objectives
  state.gameTimestamp = puzzleId
  return true
}

const loadCurrentPuzzle = (state: GameState): boolean =>
  isClockMode(state.puzzleMode) && loadPuzzle(state, currentPuzzleId(state.puzzleMode))

/** The clock has run out: stop play and show the results. */
function endRound(state: GameState) {
  state.gameActive = false
  state.gameOver = true
  state.preserveFinalState = true
  state.message = "Time's up!"
}

export const gameSlice = createSlice({
  name: "game",
  initialState,
  reducers: {
    selectIsland: (state, action: PayloadAction<string>) => {
      const islandId = action.payload

      // Reset invalid island selection
      state.invalidIslandSelection = null

      // If no islands selected yet, just add this one
      if (state.selectedIslands.length === 0) {
        // The next word begins, so stop showing why the last one was refused
        state.invalidSubmission = false
        state.duplicateSubmission = false
        state.selectedIslands.push(islandId)
        return
      }

      // Get the last selected island
      const lastSelectedId = state.selectedIslands[state.selectedIslands.length - 1]
      const lastSelected = state.islands.find((island) => island.id === lastSelectedId)

      // If trying to select the same island again, ignore
      if (islandId === lastSelectedId) {
        return
      }

      // If trying to deselect the previous island (backtracking one step)
      if (state.selectedIslands.length > 1 && islandId === state.selectedIslands[state.selectedIslands.length - 2]) {
        state.selectedIslands.pop()
        return
      }

      // Check if the new island is connected to the last selected island
      if (lastSelected && lastSelected.connections.includes(islandId)) {
        // Check if island is already in the path (except for backtracking)
        if (state.selectedIslands.includes(islandId)) {
          state.message = "You've already selected this island!"
          return
        }

        state.selectedIslands.push(islandId)
        state.message = ISLAND_SELECTED_MESSAGE
      } else {
        // Islands must be connected - always enforce this rule
        state.message = "Islands must be connected!"
        // Mark this island as invalid for visual feedback
        state.invalidIslandSelection = islandId
      }
    },

    submitWord: (state) => {
      // Reset visual feedback states
      state.invalidSubmission = false
      state.duplicateSubmission = false
      state.successfulSubmission = false
      state.pointsAnimation.isVisible = false
      state.objectiveCompletionNotification.isVisible = false
      state.objectiveCompletionNotification.completedObjectiveIds = []

      if (state.selectedIslands.length < 2) {
        state.message = TOO_SHORT_MESSAGE
        state.invalidSubmission = true
        return
      }

      const word = state.selectedIslands
        .map((id) => {
          const island = state.islands.find((i) => i.id === id)
          return island ? island.letter : ""
        })
        .join("")
        .toLowerCase()

      // Store the word for debugging
      state.debugInfo.lastWord = word

      if (state.foundWords.includes(word)) {
        state.message = "You've already found this word!"
        state.selectedIslands = []
        state.duplicateSubmission = true
        return
      }

      const isValid = validateWord(word)

      if (isValid) {
        // Check for combo
        const now = Date.now()
        const timeSinceLastWord = now - state.lastWordTime

        // Update combo count if within time window
        if (state.lastWordTime > 0 && timeSinceLastWord < state.comboTimeWindow) {
          state.comboCount += 1
        } else {
          state.comboCount = 1
        }

        state.lastWordTime = now

        // Calculate base word score
        const baseWordScore = word.length * POINTS_PER_LETTER

        // Apply island multipliers if any
        const usedIslands = state.selectedIslands
          .map((id) => state.islands.find((island) => island.id === id))
          .filter(Boolean) as Island[]

        // Find the highest multiplier among used islands
        const highestMultiplier = usedIslands.reduce((max, island) => Math.max(max, island?.multiplier || 1), 1)

        // Apply the highest multiplier to the base score
        let wordScore = baseWordScore
        if (highestMultiplier > 1) {
          wordScore = baseWordScore * highestMultiplier
        }

        let comboBonus = 0

        // Apply combo bonus for 3+ words in a row
        if (state.comboCount >= COMBO_BONUS_THRESHOLD) {
          comboBonus = Math.floor(baseWordScore * (state.comboCount - (COMBO_BONUS_THRESHOLD - 1)) * COMBO_BONUS_RATE)
          wordScore += comboBonus
        }

        // Round the final score to an integer
        wordScore = Math.floor(wordScore)

        state.score += wordScore
        state.foundWords.push(word)
        if (!state.bestWord || wordScore > state.bestWord.points) {
          state.bestWord = { word, points: wordScore }
        }
        state.successfulSubmission = true

        // Check if this is a bonus word (length >= 6)
        if (word.length >= BONUS_WORD_MIN_LENGTH) {
          state.bonusWords.push(word)
        }

        // Set points animation - IMPORTANT: This is what shows the points
        state.pointsAnimation = {
          points: wordScore,
          isVisible: true,
          multiplier: highestMultiplier,
        }

        // Check if any objectives were completed
        const newCompletedObjectives = checkObjectives(word, state.objectives, state.completedObjectives)

        // Store objective check results for debugging
        state.debugInfo.lastObjectiveCheck = {
          word,
          objectives: JSON.parse(JSON.stringify(state.objectives)),
          completedBefore: [...state.completedObjectives],
          newlyCompleted: newCompletedObjectives,
        }

        // Only show objective completion notification if there are actually new completed objectives
        // AND we haven't already completed all objectives
        if (newCompletedObjectives && newCompletedObjectives.length > 0 && !state.allObjectivesCompleted) {
          // Update completed objectives array
          newCompletedObjectives.forEach((objId) => {
            if (!state.completedObjectives.includes(objId)) {
              state.completedObjectives.push(objId)
              state.score += OBJECTIVE_COMPLETION_BONUS
            }
          })

          // Update objectives completion status
          state.objectives = state.objectives.map((obj) => ({
            ...obj,
            completed: state.completedObjectives.includes(obj.id),
          }))

          // Check if all objectives are now completed - with double verification
          const actualCompletedCount = state.completedObjectives.length
          const totalObjectives = state.objectives.length
          if (actualCompletedCount > 0 && actualCompletedCount === totalObjectives) {
            // Double-check by counting objectives marked as completed
            const verifiedCompletedCount = state.objectives.filter((obj) =>
              state.completedObjectives.includes(obj.id),
            ).length
            state.allObjectivesCompleted = verifiedCompletedCount === totalObjectives
          } else {
            state.allObjectivesCompleted = false
          }

          // Show objective completion notification
          state.objectiveCompletionNotification = {
            isVisible: true,
            count: newCompletedObjectives.length,
            completedObjectiveIds: newCompletedObjectives,
          }

          // Set appropriate message
          if (state.comboCount >= COMBO_BONUS_THRESHOLD) {
            state.message = `Word found! +${wordScore} points (${comboBonus} combo bonus) and ${newCompletedObjectives.length} objective${newCompletedObjectives.length > 1 ? "s" : ""} completed!`
          } else {
            state.message = `Word found! +${wordScore} points and ${newCompletedObjectives.length} objective${newCompletedObjectives.length > 1 ? "s" : ""} completed!`
          }
        } else {
          // No objectives completed
          if (state.comboCount >= COMBO_BONUS_THRESHOLD) {
            state.message = `Word found! +${wordScore} points (${comboBonus} combo bonus)`
          } else if (highestMultiplier > 1) {
            state.message = `Word found! +${wordScore} points (${highestMultiplier}x multiplier)`
          } else {
            state.message = `Word found! +${wordScore} points`
          }
        }
      } else {
        state.message = word.length < MIN_WORD_LENGTH ? TOO_SHORT_MESSAGE : "Not a valid word!"
        state.invalidSubmission = true
        // Reset combo count on invalid submission
        state.comboCount = 0
        state.lastWordTime = 0
      }

      state.selectedIslands = []
    },

    // Add this new reducer to handle hiding the points animation
    hidePointsAnimation: (state) => {
      state.pointsAnimation.isVisible = false
    },

    resetSelection: (state) => {
      state.selectedIslands = []
      state.message = "Selection cleared!"
    },

    tickTimer: (state) => {
      if (state.gameActive && state.timeLeft > 0) {
        // A shared puzzle's clock keeps running while the page is closed or asleep
        state.timeLeft = state.roundEndsAt === null ? state.timeLeft - 1 : secondsLeft(state.roundEndsAt)
        if (state.timeLeft === 0) endRound(state)
      }
    },

    startGame: (state) => {
      // An hourly or daily round always starts on the puzzle that is current now
      loadCurrentPuzzle(state)
      state.foundWords = []
      state.bestWord = null
      state.score = 0
      state.timeLeft = GAME_DURATION_SECONDS
      state.roundEndsAt = isPlayedOnce(state.puzzleMode) ? Date.now() + GAME_DURATION_SECONDS * 1000 : null
      state.resultsReopened = false
      state.gameActive = true
      state.gameOver = false // Reset gameOver state
      state.selectedIslands = []
      state.completedObjectives = []
      state.message = "Game started! Find words by connecting islands."
      state.comboCount = 0
      state.lastWordTime = 0
      state.invalidSubmission = false
      state.duplicateSubmission = false
      state.successfulSubmission = false
      state.pointsAnimation.isVisible = false
      state.objectiveCompletionNotification.isVisible = false
      state.objectiveCompletionNotification.completedObjectiveIds = []
      state.invalidIslandSelection = null
      state.gameEndedButNotReset = false
      state.allObjectivesCompleted = false // Reset the all objectives completed flag
      state.bonusWords = [] // Reset bonus words
      state.preserveFinalState = false // Reset preserve final state flag

      // Reset completion status of objectives
      state.objectives = state.objectives.map((obj) => ({
        ...obj,
        completed: false,
      }))
    },

    /**
     * The server remembers when this browser first started the hourly puzzle. If the
     * round on the board started later, it is a second try, so it gets only the time
     * that the first one had left. With none left, it ends here.
     */
    alignRoundStart: {
      prepare: (answer: { puzzleId: string; elapsedMs: number }) => ({ payload: { ...answer, now: Date.now() } }),
      reducer: (state, action: PayloadAction<{ puzzleId: string; elapsedMs: number; now: number }>) => {
        const { puzzleId, elapsedMs, now } = action.payload
        if (!state.gameActive || state.roundEndsAt === null || state.gameTimestamp !== puzzleId) return

        const firstRoundEndsAt = now + GAME_DURATION_SECONDS * 1000 - elapsedMs
        if (state.roundEndsAt - firstRoundEndsAt <= ROUND_START_TOLERANCE_MS) return

        state.roundEndsAt = firstRoundEndsAt
        state.timeLeft = secondsLeft(firstRoundEndsAt, now)
        if (state.timeLeft === 0) endRound(state)
      },
    },

    /** Go back to a round saved on this device, running or finished. */
    restoreRound: (state, action: PayloadAction<SavedRound>) => {
      const round = action.payload
      const wasPlayingIt = state.gameActive && state.gameTimestamp === round.puzzleId

      loadPuzzle(state, round.puzzleId)
      // Once its day is over, a finished round is one of the past days
      const isPastDay = round.mode === "daily" && isOver(round) && round.puzzleId !== currentPuzzleId("daily")
      state.puzzleMode = isPastDay ? "past" : round.mode
      state.roundEndsAt = round.endsAt
      state.resultsReopened = round.finished
      state.timeLeft = round.finished ? 0 : secondsLeft(round.endsAt)
      state.gameActive = state.timeLeft > 0
      state.gameOver = !state.gameActive
      state.preserveFinalState = state.gameOver
      state.score = round.score
      state.foundWords = round.foundWords
      state.bestWord = round.bestWord ?? null
      state.bonusWords = round.bonusWords
      state.comboCount = round.comboCount
      state.lastWordTime = round.lastWordTime
      state.completedObjectives = round.completedObjectives
      state.objectives = state.objectives.map((objective) => ({
        ...objective,
        completed: round.completedObjectives.includes(objective.id),
      }))
      state.allObjectivesCompleted = state.objectives.every((objective) => objective.completed)
      // Another tab's word must not clear the letters picked in this one
      if (!wasPlayingIt) state.selectedIslands = []
      state.successfulSubmission = false
      state.message = state.gameActive ? "Welcome back! Your round is still running." : "Time's up!"
    },

    resetGame: (state) => {
      // A shared puzzle is played once, so its round can't be restarted
      if (state.gameActive && state.roundEndsAt !== null) return

      // Only reset the game state if we're not preserving the final state
      // or if we're explicitly resetting after game over
      if (!state.preserveFinalState || state.gameEndedButNotReset) {
        // Keep the same islands and objectives (same hour)
        state.selectedIslands = []
        state.foundWords = []
        state.bestWord = null
        state.score = 0
        state.timeLeft = GAME_DURATION_SECONDS
        state.gameActive = false
        state.gameOver = false // Reset gameOver state
        state.completedObjectives = []
        state.message = "Game reset! Press Start to play again."
        state.comboCount = 0
        state.lastWordTime = 0
        state.invalidSubmission = false
        state.duplicateSubmission = false
        state.successfulSubmission = false
        state.pointsAnimation.isVisible = false
        state.allObjectivesCompleted = false // Reset the all objectives completed flag
        state.bonusWords = [] // Reset bonus words
        state.preserveFinalState = false // Reset preserve final state flag

        // FIX: Set objectiveCompletionNotification to an object with the correct structure
        state.objectiveCompletionNotification = {
          isVisible: false,
          count: 0,
          completedObjectiveIds: [],
        }

        state.invalidIslandSelection = null
        state.gameEndedButNotReset = false

        // Reset completion status of objectives
        state.objectives = state.objectives.map((obj) => ({
          ...obj,
          completed: false,
        }))
      }
    },

    // Add a new action to explicitly reset the game after viewing the final state
    resetGameAfterReview: (state) => {
      // Force reset regardless of preserveFinalState
      // The hour may have changed while the player read the results
      loadCurrentPuzzle(state)
      state.selectedIslands = []
      state.foundWords = []
      state.bestWord = null
      state.score = 0
      state.timeLeft = GAME_DURATION_SECONDS
      state.gameActive = false
      state.gameOver = false
      state.completedObjectives = []
      state.message = "Game reset! Press Start to play again."
      state.comboCount = 0
      state.lastWordTime = 0
      state.invalidSubmission = false
      state.duplicateSubmission = false
      state.successfulSubmission = false
      state.pointsAnimation.isVisible = false
      state.allObjectivesCompleted = false
      state.bonusWords = []
      state.preserveFinalState = false

      state.objectiveCompletionNotification = {
        isVisible: false,
        count: 0,
        completedObjectiveIds: [],
      }

      state.invalidIslandSelection = null
      state.gameEndedButNotReset = false

      // Reset completion status of objectives
      state.objectives = state.objectives.map((obj) => ({
        ...obj,
        completed: false,
      }))
    },

    setGameTheme: (state, action: PayloadAction<GameTheme>) => {
      state.theme = action.payload
    },

    hideObjectiveNotification: (state) => {
      state.objectiveCompletionNotification.isVisible = false
    },

    setPuzzleMode: (state, action: PayloadAction<ClockMode>) => {
      // The mode belongs to a round, so it can only change between rounds
      if (state.gameActive || state.gameOver) return

      state.puzzleMode = action.payload
      loadCurrentPuzzle(state)
      state.message = "Select islands to form words!"
    },

    /** Put the daily puzzle of an earlier day on the board, ready to start. */
    openPastDay: (state, action: PayloadAction<string>) => {
      if (state.gameActive || state.gameOver) return
      // Today's puzzle is the daily one, and a coming day's stays closed
      if (action.payload >= currentPuzzleId("daily")) return

      state.puzzleMode = "past"
      loadPuzzle(state, action.payload)
      state.message = "Select islands to form words!"
    },

    /** Put a random board on, ready to start. The id must be new, so that the board is too. */
    openRandomPuzzle: (state, action: PayloadAction<string>) => {
      if (state.gameActive || state.gameOver) return

      state.puzzleMode = "random"
      loadPuzzle(state, action.payload)
      state.message = "Select islands to form words!"
    },

    checkForNewPuzzle: (state) => {
      // Never touch the board, score or found words during a round or while the
      // results are on screen. The next start or reset loads the new puzzle.
      if (state.gameActive || state.gameOver) return

      if (loadCurrentPuzzle(state)) {
        state.foundWords = []
        state.bestWord = null
        state.score = 0
        state.selectedIslands = []
        state.completedObjectives = []
        state.message = "New puzzle available! Press Start to play."
        state.allObjectivesCompleted = false
        state.bonusWords = []
        state.invalidSubmission = false
        state.duplicateSubmission = false
        state.successfulSubmission = false
      }
    },
    resetInvalidSubmission: (state) => {
      state.invalidSubmission = false
      state.duplicateSubmission = false
    },
    clearInvalidIslandSelection: (state) => {
      state.invalidIslandSelection = null
    },
    endGame: (state) => {
      state.gameActive = false
      state.gameOver = true
      state.gameEndedButNotReset = true
      state.preserveFinalState = true // Preserve the final state when ending the game
    },
    resetAfterGameEnd: (state) => {
      // Now perform the actual reset
      state.gameEndedButNotReset = false
      state.islands = []
      state.selectedIslands = []
      state.foundWords = []
      state.bestWord = null
      state.score = 0
      state.objectives = []
      state.completedObjectives = []
      state.message = "Game reset! Press Start to play again."
      state.allObjectivesCompleted = false // Reset the all objectives completed flag
      state.bonusWords = [] // Reset bonus words
      state.preserveFinalState = false // Reset preserve final state flag
    },
  },
})

export const {
  selectIsland,
  submitWord,
  resetSelection,
  tickTimer,
  startGame,
  restoreRound,
  alignRoundStart,
  resetGame,
  resetGameAfterReview, // Export the new action
  setGameTheme,
  hidePointsAnimation,
  hideObjectiveNotification,
  setPuzzleMode,
  openPastDay,
  openRandomPuzzle,
  checkForNewPuzzle,
  resetInvalidSubmission,
  clearInvalidIslandSelection,
  endGame,
  resetAfterGameEnd,
} = gameSlice.actions

const gameReducer = gameSlice.reducer

export default gameReducer
