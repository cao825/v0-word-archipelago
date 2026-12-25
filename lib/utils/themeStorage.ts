import {
  countRound,
  DEFAULT_THEME,
  earlierProgress,
  isUnlocked,
  tellNews,
  THEMES,
  unlockedNews,
  type GameTheme,
  type ThemeInfo,
  type ThemeProgress,
} from "../services/themes"
import { loadDailyStats } from "./dailyStatsStorage"
import { loadRounds } from "./roundStorage"
import { loadScoreRecord } from "./scoreRecordStorage"

const PROGRESS_KEY = "wordArchipelago_themeProgress"
const THEME_KEY = "wordArchipelago_theme"

const isCount = (value: unknown): value is number => Number.isInteger(value) && (value as number) >= 0

function save(key: string, value: string): void {
  try {
    localStorage.setItem(key, value)
  } catch (error) {
    console.error("Could not save the theme:", error)
  }
}

/** Read the progress saved on this device. Without any, it starts from what the player did before themes. */
export function loadThemeProgress(): ThemeProgress {
  try {
    const saved = JSON.parse(localStorage.getItem(PROGRESS_KEY) ?? "null")
    if (
      saved &&
      isCount(saved.rounds) &&
      Array.isArray(saved.counted) &&
      saved.counted.every((id: unknown) => typeof id === "string")
    ) {
      // The first version kept no list. Its players hear about their themes once more.
      const told: unknown[] = Array.isArray(saved.told) ? saved.told : []
      return {
        rounds: saved.rounds,
        told: THEMES.map(({ id }) => id).filter((id) => told.includes(id)),
        counted: saved.counted,
      }
    }
  } catch {
    // Damaged: start again below
  }
  const rounds = Object.values(loadRounds()).sort((a, b) => a.puzzleId.localeCompare(b.puzzleId))
  return earlierProgress(rounds, loadDailyStats(), loadScoreRecord())
}

const saveProgress = (progress: ThemeProgress): void => save(PROGRESS_KEY, JSON.stringify(progress))

/**
 * Notes what the player did before themes. Call it when the game opens: once a new round is
 * saved, it could no longer be told from the earlier ones.
 */
export const startThemeProgress = (): void => saveProgress(loadThemeProgress())

/** Count a round with a score on this device, and return the themes that the player was not told about yet. */
export function saveThemeRound(puzzleId: string): { progress: ThemeProgress; unlocked: ThemeInfo[] } {
  const progress = countRound(loadThemeProgress(), puzzleId)
  saveProgress(progress)
  return { progress, unlocked: unlockedNews(progress) }
}

/** Remember that the player was told about these themes. */
export const saveThemeNewsSeen = (themes: ThemeInfo[]): void => saveProgress(tellNews(loadThemeProgress(), themes))

/** The theme chosen on this device, or the default when there is none or it is not unlocked. */
export function loadTheme(): GameTheme {
  try {
    const saved = localStorage.getItem(THEME_KEY)
    const theme = THEMES.find(({ id }) => id === saved)
    return theme && isUnlocked(theme, loadThemeProgress()) ? theme.id : DEFAULT_THEME
  } catch {
    return DEFAULT_THEME
  }
}

export const saveTheme = (theme: GameTheme): void => save(THEME_KEY, theme)
