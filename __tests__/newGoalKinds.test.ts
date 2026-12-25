import { generateIslands } from "../lib/utils/islandGenerator"
import {
  checkWordAgainstObjective,
  generateObjectives,
  usesNewGoalKinds,
  type Objective,
} from "../lib/utils/objectiveGenerator"
import { findBoardWords } from "../lib/services/boardSolver"
import { seedRandom } from "../lib/utils/seedRandom"
import gameReducer, { openRandomPuzzle } from "../lib/slices/gameSlice"

const goal = (type: Objective["type"], parameter: string | number): Objective => ({
  id: `${type}-${parameter}`,
  type,
  description: "",
  parameter,
  completed: false,
})

// The puzzle as createPuzzle in the slice builds it, with or without the id handed on.
const build = (id: string, passId: boolean) => {
  const seed = seedRandom(id)
  const islands = generateIslands(seed)
  return { islands, objectives: generateObjectives(seed, islands, passId ? id : undefined) }
}

const hourId = (year: number, month: number, hour: number) =>
  new Date(Date.UTC(year, month, 1, hour)).toISOString().slice(0, 13).replace("T", "-")

const hoursOf = (year: number, month: number, days: number) =>
  Array.from({ length: days * 24 }, (_, hour) => hourId(year, month, hour))

describe("new goal kinds", () => {
  beforeAll(() => vi.spyOn(console, "debug").mockImplementation(() => {}))
  afterAll(() => vi.restoreAllMocks())

  it("WORDISLES-T25 a word completes a vowels goal or a pair goal only when it has them", () => {
    expect(checkWordAgainstObjective("audio", goal("vowels", 3))).toBe(true)
    expect(checkWordAgainstObjective("cat", goal("vowels", 3))).toBe(false)

    expect(checkWordAgainstObjective("other", goal("pair", "th"))).toBe(true)
    expect(checkWordAgainstObjective("hot", goal("pair", "th"))).toBe(false)
    expect(checkWordAgainstObjective("ht", goal("pair", "th"))).toBe(false)
    expect(checkWordAgainstObjective("OTHER", goal("pair", "th"))).toBe(true)
  })

  it("the new goal kinds start with the first puzzles of 2027", () => {
    expect(usesNewGoalKinds("2026-12-31")).toBe(false)
    expect(usesNewGoalKinds("2026-12-31-23")).toBe(false)
    expect(usesNewGoalKinds("2027-01-01")).toBe(true)
    expect(usesNewGoalKinds("2027-01-01-00")).toBe(true)
  })

  it("WORDISLES-T25 every hourly puzzle from the change on has three goals that can all be completed", () => {
    const problems: string[] = []

    for (const id of hoursOf(2027, 0, 31)) {
      const { islands, objectives } = build(id, true)
      const words = findBoardWords(islands)

      if (objectives.length !== 3) problems.push(`${id}: ${objectives.length} goals`)
      for (const objective of objectives) {
        if (!words.some((word) => checkWordAgainstObjective(word, objective))) {
          problems.push(`${id}: impossible "${objective.description}"`)
        }
      }
    }

    expect(problems).toEqual([])
  }, 60_000)

  it("WORDISLES-T25 the new goal kinds appear on puzzles from the change on", () => {
    const ids = hoursOf(2027, 0, 31)
    const counts = { vowels: 0, pair: 0 }

    for (const id of ids) {
      const types = build(id, true).objectives.map((objective) => objective.type)
      if (types.includes("vowels")) counts.vowels++
      if (types.includes("pair")) counts.pair++
    }

    expect(counts.vowels).toBeGreaterThanOrEqual(ids.length * 0.1)
    expect(counts.pair).toBeGreaterThanOrEqual(ids.length * 0.1)
  }, 60_000)

  it("WORDISLES-T25 puzzles dated before the change keep the goals they had", () => {
    const ids = [...hoursOf(2026, 11, 31)]
    for (let day = Date.UTC(2026, 10, 1); day <= Date.UTC(2026, 11, 31); day += 86_400_000) {
      ids.push(new Date(day).toISOString().slice(0, 10))
    }

    for (const id of ids) {
      expect(build(id, true).objectives, id).toEqual(build(id, false).objectives)
    }
  }, 60_000)

  it("WORDISLES-T25 a random board can deal a goal of a new kind", () => {
    let state = gameReducer(undefined, { type: "test/init" })
    let dealt = false

    for (let n = 1; n <= 200; n++) {
      state = gameReducer(state, openRandomPuzzle(`random-${n}`))
      if (state.objectives.some((objective) => objective.type === "vowels" || objective.type === "pair")) {
        dealt = true
        break
      }
    }

    expect(dealt).toBe(true)
  })
})
