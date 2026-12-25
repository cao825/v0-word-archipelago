import { NO_SCORE_RECORD, recordBestScore, type RecordedMode, type RecordedScore, type ScoreRecord } from "../services/scoreRecord"

const SCORE_RECORD_KEY = "wordArchipelago_scoreRecord"

const entry = (value: unknown): number => (typeof value === "number" && Number.isInteger(value) && value >= 0 ? value : 0)

/** Read the record saved on this device. Anything missing or damaged counts as none, each entry on its own. */
export function loadScoreRecord(): ScoreRecord {
  if (typeof window === "undefined") return NO_SCORE_RECORD

  try {
    const saved = JSON.parse(localStorage.getItem(SCORE_RECORD_KEY) ?? "null")
    if (!saved || typeof saved !== "object") return NO_SCORE_RECORD
    return { hourly: entry(saved.hourly), past: entry(saved.past), random: entry(saved.random) }
  } catch {
    return NO_SCORE_RECORD
  }
}

/** Save a round's score on this device and return what it did to the record. */
export function saveRoundScore(mode: RecordedMode, score: number): RecordedScore {
  const result = recordBestScore(loadScoreRecord(), mode, score)
  try {
    localStorage.setItem(SCORE_RECORD_KEY, JSON.stringify(result.record))
  } catch (error) {
    console.error("Could not save the best score:", error)
  }
  return result
}
