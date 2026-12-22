import { generateIslands } from "../lib/utils/islandGenerator"
import { checkWordAgainstObjective, generateObjectives } from "../lib/utils/objectiveGenerator"
import { findBoardWords } from "../lib/services/boardSolver"
import { seedRandom } from "../lib/utils/seedRandom"
import { MIN_BOARD_WORDS } from "../lib/constants"
import type { Island } from "../lib/slices/gameSlice"

const createPuzzle = (timestamp: string) => {
  const seed = seedRandom(timestamp)
  const islands = generateIslands(seed)
  return { islands, objectives: generateObjectives(seed, islands), words: findBoardWords(islands) }
}

const island = (id: string, letter: string, connections: string[]): Island => ({
  id,
  letter,
  connections,
  position: { x: 0, y: 0 },
  size: 40,
})

describe("findBoardWords", () => {
  it("follows connections and uses each island once", () => {
    // T - E - A in a line, so only words spelled along the line count.
    const line = [island("t", "T", ["e"]), island("e", "E", ["t", "a"]), island("a", "A", ["e"])]

    expect(findBoardWords(line)).toEqual(["tea"])
  })

  it("finds words that contain Q", () => {
    const line = [island("q", "Q", ["u"]), island("u", "U", ["q", "a"]), island("a", "A", ["u"])]

    expect(findBoardWords(line)).toEqual(["qua"])
  })
})

describe("every hourly puzzle", () => {
  beforeAll(() => vi.spyOn(console, "debug").mockImplementation(() => {}))
  afterAll(() => vi.restoreAllMocks())

  it("has enough words and three goals that can all be completed", () => {
    // A month of hours, so the 8% of puzzles that used to fail are well covered.
    const problems: string[] = []

    for (let hour = 0; hour < 31 * 24; hour++) {
      const timestamp = new Date(Date.UTC(2027, 0, 1, hour)).toISOString().slice(0, 13).replace("T", "-")
      const { objectives, words } = createPuzzle(timestamp)

      if (words.length < MIN_BOARD_WORDS) problems.push(`${timestamp}: only ${words.length} words`)
      if (objectives.length !== 3) problems.push(`${timestamp}: ${objectives.length} goals`)
      for (const objective of objectives) {
        if (!words.some((word) => checkWordAgainstObjective(word, objective))) {
          problems.push(`${timestamp}: impossible "${objective.description}"`)
        }
      }
    }

    expect(problems).toEqual([])
  }, 30_000) // About 3 s alone; allow for a busy CI machine.

  it("is the same for everyone who opens the same hour", () => {
    expect(createPuzzle("2027-01-01-09")).toEqual(createPuzzle("2027-01-01-09"))
  })
})
