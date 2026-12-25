/**
 * The best score of each kind of round on this device. Pure: storage lives in
 * lib/utils/scoreRecordStorage.ts. The daily puzzle keeps its own best in the daily stats.
 */
export type RecordedMode = "hourly" | "past" | "random"

export interface ScoreRecord {
  hourly: number
  past: number
  random: number
}

export const NO_SCORE_RECORD: ScoreRecord = { hourly: 0, past: 0, random: 0 }

export interface RecordedScore {
  record: ScoreRecord
  /** Whether this round beat an earlier best. A player's first round of a kind is not a record. */
  isNew: boolean
  /** The best score of this kind before this round, 0 for none. */
  previous: number
}

/**
 * Add a round's score. The record takes it only when it is strictly greater, so adding the same
 * round again changes nothing. Other kinds of round never change.
 */
export function recordBestScore(record: ScoreRecord, mode: RecordedMode, score: number): RecordedScore {
  const previous = record[mode]
  if (!(score > 0) || score <= previous) return { record, isNew: false, previous }
  return { record: { ...record, [mode]: score }, isNew: previous > 0, previous }
}
