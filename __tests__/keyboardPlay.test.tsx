import { act, useState } from "react"
import IslandButtons from "../components/island-buttons"
import { nextIsland, type ArrowKey } from "../lib/services/boardNavigation"
import type { Island } from "../lib/slices/gameSlice"
import { generateIslands } from "../lib/utils/islandGenerator"
import { seedRandom } from "../lib/utils/seedRandom"
import { mount, unmountAll } from "./mount"

const island = (id: string, letter: string, x: number, y: number, connections: string[], multiplier = 1): Island => ({
  id,
  letter,
  position: { x, y },
  connections,
  size: 30,
  multiplier,
})

// C  A
//    T
const islands = [
  island("c", "C", 100, 100, ["a"]),
  island("a", "A", 300, 110, ["c", "t"], 2),
  island("t", "T", 310, 300, ["a"]),
]

const focusedLabel = () => document.activeElement?.getAttribute("aria-label")

const press = (key: string) =>
  act(async () => {
    const target = document.activeElement as HTMLElement
    const event = new KeyboardEvent("keydown", { key, bubbles: true, cancelable: true })
    target.dispatchEvent(event)
    // jsdom does not turn Enter into a click on a button the way browsers do
    if (key === "Enter" && !event.defaultPrevented) target.click()
  })

describe("playing with the keyboard", () => {
  const onSubmit = vi.fn()
  let picked: string[] = []

  const Board = () => {
    const [selected, setSelected] = useState<string[]>([])
    return (
      <IslandButtons
        islands={islands}
        selectedIslands={selected}
        onPick={(id) => {
          picked = [...selected, id]
          setSelected(picked)
        }}
        onSubmit={onSubmit}
      />
    )
  }

  beforeEach(async () => {
    picked = []
    onSubmit.mockClear()
    await mount(<Board />)
  })
  afterEach(unmountAll)

  it("starts on the first island and says what it is linked to", () => {
    expect(focusedLabel()).toBe("C, linked to A")
  })

  it("moves with the arrows, keeping one island in the Tab order", async () => {
    await press("ArrowRight")
    expect(focusedLabel()).toBe("A, 2 times points, linked to C, T")

    await press("ArrowDown")
    expect(focusedLabel()).toBe("T, linked to A")
    expect(document.querySelectorAll("[tabindex='0']")).toHaveLength(1)

    await press("ArrowDown")
    expect(focusedLabel()).toBe("T, linked to A")
  })

  it("spells a word and submits it once with Enter", async () => {
    await press("Enter")
    await press("ArrowRight")
    await press("Enter")
    await press("ArrowDown")
    await press("Enter")
    expect(picked).toEqual(["c", "a", "t"])
    expect(onSubmit).not.toHaveBeenCalled()
    expect(document.activeElement?.getAttribute("aria-pressed")).toBe("true")

    await press("Enter")
    expect(onSubmit).toHaveBeenCalledOnce()
    expect(picked).toEqual(["c", "a", "t"])
  })
})

describe("nextIsland", () => {
  it("lets the arrows reach every island from the first one", () => {
    const arrows: ArrowKey[] = ["ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight"]

    for (let hour = 0; hour < 500; hour++) {
      const board = generateIslands(seedRandom(`keyboard-${hour}`))
      const reached = new Set([board[0].id])
      for (const id of reached) {
        for (const arrow of arrows) {
          const next = nextIsland(board, id, arrow)
          if (next) reached.add(next.id)
        }
      }
      expect(reached.size, `board ${hour}`).toBe(board.length)
    }
  })
})
