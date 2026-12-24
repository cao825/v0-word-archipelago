import { expect, test, type Locator, type Page } from "@playwright/test"
import { GAME_DURATION_SECONDS, MIN_WORD_LENGTH } from "../../lib/constants"
import { hasWordStartingWith, validateWord } from "../../lib/services/dictionaryService"
import { PlayRecorder } from "./recorder"

// Plays whole rounds the way a person does: read the board, think, tap islands, submit, see the results.
// The board is a canvas, but the buttons laid over it for screen readers name every island and its links.

/** How long this player looks for the next word. A person needs a few seconds too. */
const THINKING_MS = 3500
/** Slower than the 300 ms in which two taps on one island submit the word. */
const TAP_GAP_MS = 350
const LONGEST_WORD = 6

interface SeenIsland {
  letter: string
  links: string[]
}

/** "ignored" is a fault: the board offered the island, the player picked it, and nothing happened. */
type Picked = "picked" | "not offered" | "ignored"
type Pick = (page: Page, island: number, first: boolean) => Promise<Picked>

const board = (page: Page) => page.getByRole("group", { name: "Letter islands" })
const score = async (page: Page) => Number(await page.getByTestId("score-value").textContent())

async function readBoard(page: Page): Promise<SeenIsland[]> {
  const labels = await board(page)
    .getByRole("button")
    .evaluateAll((buttons) => buttons.map((button) => button.getAttribute("aria-label") ?? ""))
  return labels.map((label) => ({
    letter: label[0].toLowerCase(),
    links: (/linked to ([A-Z, ]*)/.exec(label)?.[1] ?? "").split(", ").filter(Boolean).map((link) => link[0].toLowerCase()),
  }))
}

/**
 * Words that the letters and links allow, short ones first, as a new player finds them, each with every way to spell it.
 * A link names a letter and not an island, so where a letter is on the board twice some of these ways don't exist.
 */
function wordsToTry(islands: SeenIsland[]): Map<string, number[][]> {
  const words = new Map<string, number[][]>()
  const visit = (path: number[], prefix: string) => {
    const island = islands[path[path.length - 1]]
    const word = prefix + island.letter
    if (word.length > LONGEST_WORD || !hasWordStartingWith(word)) return
    if (word.length >= MIN_WORD_LENGTH && validateWord(word)) words.set(word, [...(words.get(word) ?? []), path])
    islands.forEach((next, index) => {
      const linked = island.links.includes(next.letter) && next.links.includes(island.letter)
      if (linked && !path.includes(index)) visit([...path, index], word)
    })
  }
  islands.forEach((_, index) => visit([index], ""))
  return new Map([...words].sort(([a], [b]) => a.length - b.length || a.localeCompare(b)))
}

async function pickWord(page: Page, pick: Pick, ways: number[][]): Promise<Picked> {
  let last: Picked = "not offered"
  for (const way of ways) {
    for (const [position, island] of way.entries()) {
      last = await pick(page, island, position === 0)
      if (last !== "picked") break
    }
    if (last !== "not offered") return last
    await page.keyboard.press("Escape")
  }
  return last
}

/** The island to pick, or null when the board says that it can't come next. */
async function islandFor(page: Page, index: number, first: boolean) {
  const island = board(page).getByRole("button").nth(index)
  const open = first || (await island.getAttribute("aria-label"))?.includes("can come next")
  return open ? island : null
}

const answerOf = async (island: Locator): Promise<Picked> =>
  (await island.getAttribute("aria-pressed")) === "true" ? "picked" : "ignored"

const pointAt = (press: (page: Page, x: number, y: number) => Promise<void>): Pick => async (page, index, first) => {
  const island = await islandFor(page, index, first)
  const box = await island?.boundingBox()
  if (!island || !box) return "not offered"
  await press(page, box.x + box.width / 2, box.y + box.height / 2)
  await page.waitForTimeout(TAP_GAP_MS)
  return answerOf(island)
}

const tap = pointAt((page, x, y) => page.touchscreen.tap(x, y))
const click = pointAt((page, x, y) => page.mouse.click(x, y))

const typeKeys: Pick = async (page, index, first) => {
  const island = await islandFor(page, index, first)
  if (!island) return "not offered"
  // Walks there with the arrow keys, as a keyboard player must
  for (let step = 0; step < 30; step++) {
    if (await island.evaluate((button) => button === document.activeElement)) {
      await page.keyboard.press("Space")
      return answerOf(island)
    }
    const key = await island.evaluate((button) => {
      const from = document.activeElement?.getBoundingClientRect()
      const to = button.getBoundingClientRect()
      if (!from) return "Tab"
      const [dx, dy] = [to.x - from.x, to.y - from.y]
      return Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? "ArrowRight" : "ArrowLeft") : dy > 0 ? "ArrowDown" : "ArrowUp"
    })
    await page.keyboard.press(key)
  }
  return "ignored"
}

const players: { name: string; pick: Pick; submit: (page: Page) => Promise<void>; phone?: boolean }[] = [
  {
    name: "phone, touch",
    phone: true,
    pick: tap,
    submit: (page) => page.getByRole("button", { name: "Submit word" }).tap(),
  },
  { name: "computer, mouse", pick: click, submit: (page) => page.getByRole("button", { name: "Submit word" }).click() },
  { name: "computer, keyboard only", pick: typeKeys, submit: (page) => page.keyboard.press("Enter") },
]

for (const player of players) {
  test.describe(player.name, () => {
    test.use(
      player.phone
        ? { viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true }
        : { viewport: { width: 1280, height: 800 } },
    )

    test("plays a whole round", async ({ page }) => {
      const recorder = await PlayRecorder.start(page, player.name)
      const facts: Record<string, string | number | boolean> = {}
      let outcome = "could not start a round"
      let finished = false
      let leaderboardWrites = 0
      // Never touches a real leaderboard: the answer is an empty board, and a sent score stays here
      await page.route("**/api/leaderboard**", (route) => {
        if (route.request().method() !== "GET") leaderboardWrites++
        return route.fulfill({ json: { success: true, data: [] } })
      })

      try {
        await page.goto("/")
        const start = page.getByRole("button", { name: "Start Game" })
        await start.waitFor()
        await recorder.shot("start screen")
        await start.press("Enter")
        await board(page).waitFor()
        recorder.saw("the round began")
        outcome = "started a round and did not reach the results"

        const words = wordsToTry(await readBoard(page))
        facts["words it planned"] = words.size
        await recorder.shot("the board at the start")

        const results = page.getByRole("dialog").filter({ hasText: /score/i })
        const deadline = Date.now() + (GAME_DURATION_SECONDS + 20) * 1000
        const accepted: string[] = []
        const refused: string[] = []
        const ignored: string[] = []
        for (const [word, ways] of words) {
          await page.waitForTimeout(THINKING_MS)
          if (Date.now() > deadline || (await results.isVisible())) break
          const before = await score(page)
          const picked = await pickWord(page, player.pick, ways)
          if (await results.isVisible()) break
          if (picked === "ignored") {
            ignored.push(word)
            recorder.saw(`the board did not take a letter of "${word}"`)
            if (ignored.length === 1) await recorder.shot(`the board did not take a letter of ${word}`)
            await page.keyboard.press("Escape")
          }
          if (picked !== "picked") continue
          if (accepted.length === 0) await recorder.shot(`first word picked ${word}`)
          await player.submit(page)
          await page.waitForTimeout(500)
          if (await results.isVisible()) break
          const after = await score(page)
          if (after > before) {
            accepted.push(word)
            recorder.saw(`"${word}" scored ${after - before}, total ${after}`)
            if (accepted.length === 1) await recorder.shot("just after the first word scored")
          } else {
            refused.push(word)
            recorder.saw(`"${word}" did not score`)
            await page.keyboard.press("Escape")
          }
          facts["score"] = after
        }

        facts["words that scored"] = accepted.length
        facts["real words that did not score"] = refused.join(", ") || "none"
        facts["words with a letter that the board did not take"] = ignored.join(", ") || "none"
        await results.waitFor({ timeout: Math.max(deadline - Date.now(), 15_000) })
        await page.waitForTimeout(1000)
        recorder.saw("the results opened")
        await recorder.shot("the round is over")
        const skip = page.getByRole("button", { name: "Skip" })
        if (await skip.isVisible()) {
          await skip.click()
          await page.waitForTimeout(1000)
          await recorder.shot("the results")
        }
        outcome = `finished the round with ${facts["score"] ?? 0} points`
        finished = accepted.length > 0

        await page.reload()
        await page.waitForTimeout(1500)
        await recorder.shot("coming back after a reload")
      } catch (error) {
        recorder.saw(`stopped: ${String(error).split("\n")[0]}`)
        await recorder.shot("where it stopped").catch(() => {})
      } finally {
        facts["scores it tried to send"] = leaderboardWrites
        const session = await recorder.finish({ outcome, finished, facts })
        // Everything else is written down for the fleet to judge. Only a game that can't be played fails.
        expect(session.crashes, "uncaught errors").toEqual([])
        expect(session.finished, session.outcome).toBe(true)
      }
    })
  })
}
