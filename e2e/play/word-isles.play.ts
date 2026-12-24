import { expect, test, type CDPSession, type Locator, type Page } from "@playwright/test"
import { GAME_DURATION_SECONDS, MIN_WORD_LENGTH } from "../../lib/constants"
import { hasWordStartingWith, validateWord } from "../../lib/services/dictionaryService"
import { PlayRecorder } from "./recorder"

// Plays whole rounds the way a person does: read the board, think, tap or swipe over islands, submit, see the results.
// The board is a canvas, but the buttons laid over it for screen readers name every island and its links.

/** How long this player looks for the next word. A person needs a few seconds too. */
const THINKING_MS = 3500
/** Slower than the 300 ms in which two taps on one island submit the word. */
const TAP_GAP_MS = 350
/** How long a finger that swipes stays on each letter: long enough to mean it, on a link that runs over another. */
const SWIPE_GAP_MS = 300
const LONGEST_WORD = 6
/** The hour makes the puzzle, so a player that always starts at this time gets the same one, and two plays can be compared. */
const SAME_PUZZLE_AT = Date.parse("2026-12-24T15:05:00Z")

interface SeenIsland {
  letter: string
  links: string[]
}

/**
 * "ignored" is a fault: the board offered the island, the player picked it, and nothing happened.
 * "not reached" says less: this player's own walk with the arrow keys did not end on the island.
 */
type Picked = "picked" | "not offered" | "not reached" | "ignored"
type PickIsland = (page: Page, island: number, first: boolean) => Promise<Picked>
type Press = (page: Page, button: Locator) => Promise<void>

/** Everything a player does in the game goes through these, so each uses only their own kind of input. */
interface Player {
  name: string
  input: "touch" | "mouse" | "keyboard"
  press: Press
  pick: PickIsland
  submit: (page: Page) => Promise<void>
  clear: (page: Page) => Promise<void>
  phone?: boolean
  /** Which puzzle it gets. One player takes the hour's own, so that new boards are seen too. */
  puzzle: "the same every time" | "the one of the hour"
}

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

async function pickWord(page: Page, player: Player, ways: number[][]): Promise<Picked> {
  let best: Picked = "not offered"
  for (const way of ways) {
    let last: Picked = "not offered"
    for (const [position, island] of way.entries()) {
      last = await player.pick(page, island, position === 0)
      if (last !== "picked") break
    }
    if (last === "picked" || last === "ignored") return last
    // Another way to spell it may still work
    if (last === "not reached") best = last
    await player.clear(page)
  }
  return best
}

/** The island to pick, or null when the board says that it can't come next. */
async function islandFor(page: Page, index: number, first: boolean) {
  const island = board(page).getByRole("button").nth(index)
  const open = first || (await island.getAttribute("aria-label"))?.includes("can come next")
  return open ? island : null
}

const answerOf = async (island: Locator): Promise<Picked> =>
  (await island.getAttribute("aria-pressed")) === "true" ? "picked" : "ignored"

const pointAt = (press: (page: Page, x: number, y: number) => Promise<void>): PickIsland => async (page, index, first) => {
  const island = await islandFor(page, index, first)
  const box = await island?.boundingBox()
  if (!island || !box) return "not offered"
  await press(page, box.x + box.width / 2, box.y + box.height / 2)
  await page.waitForTimeout(TAP_GAP_MS)
  return answerOf(island)
}

const tap = pointAt((page, x, y) => page.touchscreen.tap(x, y))
const click = pointAt((page, x, y) => page.mouse.click(x, y))

const typeKeys: PickIsland = async (page, index, first) => {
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
  return "not reached"
}

/** Walks to a button with Tab and presses it with Enter. */
const pressByKeys: Press = async (page, button) => {
  await button.waitFor()
  for (let step = 0; step < 30; step++) {
    if (await button.evaluate((element) => element === document.activeElement)) return page.keyboard.press("Enter")
    await page.keyboard.press("Tab")
  }
  throw new Error(`the keyboard cannot reach ${button}`)
}

/**
 * A player who spells a whole word with one finger: down on the first letter, over the others, and up to send it.
 * Playwright's own touchscreen can only tap.
 */
function swiping(): Pick<Player, "press" | "pick" | "submit" | "clear"> {
  let finger: { x: number; y: number } | null = null
  // The browser forgets a touch when the session that began it closes
  let session: CDPSession | null = null
  const send = async (page: Page, type: "touchStart" | "touchMove" | "touchEnd" | "touchCancel", point?: { x: number; y: number }) => {
    session ??= await page.context().newCDPSession(page)
    await session.send("Input.dispatchTouchEvent", { type, touchPoints: point ? [point] : [] })
  }
  const lift = async (page: Page, type: "touchEnd" | "touchCancel") => {
    if (finger) await send(page, type)
    finger = null
  }

  return {
    press: (_, button) => button.tap(),
    pick: async (page, index, first) => {
      const island = await islandFor(page, index, first)
      const box = await island?.boundingBox()
      if (!island || !box) return "not offered"
      const to = { x: box.x + box.width / 2, y: box.y + box.height / 2 }
      if (first || !finger) {
        await send(page, "touchStart", to)
      } else {
        const from = finger
        for (const share of [0.25, 0.5, 0.75, 1]) {
          await send(page, "touchMove", { x: from.x + (to.x - from.x) * share, y: from.y + (to.y - from.y) * share })
        }
      }
      finger = to
      await page.waitForTimeout(SWIPE_GAP_MS)
      return answerOf(island)
    },
    submit: (page) => lift(page, "touchEnd"),
    clear: (page) => lift(page, "touchCancel"),
  }
}

/** A player with a finger or a mouse submits and clears with the buttons under the board. */
function pointing(press: Press): Pick<Player, "press" | "submit" | "clear"> {
  return {
    press,
    submit: (page) => press(page, page.getByRole("button", { name: "Submit word" })),
    clear: async (page) => {
      const button = page.getByRole("button", { name: "Clear selection" })
      // Disabled while nothing is picked, and a player doesn't press it then
      if (await button.isEnabled()) await press(page, button)
    },
  }
}

const players: Player[] = [
  { name: "phone, touch", input: "touch", phone: true, puzzle: "the same every time", pick: tap, ...pointing((_, button) => button.tap()) },
  { name: "phone, one swipe for each word", input: "touch", phone: true, puzzle: "the same every time", ...swiping() },
  { name: "computer, mouse", input: "mouse", puzzle: "the same every time", pick: click, ...pointing((_, button) => button.click()) },
  {
    name: "computer, keyboard only",
    input: "keyboard",
    puzzle: "the one of the hour",
    press: pressByKeys,
    pick: typeKeys,
    submit: (page) => page.keyboard.press("Enter"),
    clear: (page) => page.keyboard.press("Escape"),
  },
]

/** True once the results are up. They load a moment after the board has gone. */
const opens = (results: Locator) =>
  results.waitFor({ timeout: 5000 }).then(
    () => true,
    () => false,
  )

for (const player of players) {
  test.describe(player.name, () => {
    test.use(
      player.phone
        ? { viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true }
        : { viewport: { width: 1280, height: 800 } },
    )

    test("plays a whole round", async ({ page }) => {
      const recorder = await PlayRecorder.start(page, player.name)
      const facts: Record<string, string | number | boolean> = { puzzle: player.puzzle }
      let outcome = "could not start a round"
      let finished = false
      let leaderboardWrites = 0
      // What the page itself was given: "touch", "mouse" or "keyboard"
      const inputs = new Set<string>()
      await page.exposeFunction("sawInput", (input: string) => void inputs.add(input))
      await page.addInitScript(() => {
        const saw = (input: string) => (window as unknown as { sawInput: (input: string) => void }).sawInput(input)
        addEventListener("keydown", () => saw("keyboard"), true)
        addEventListener("pointerdown", (event) => saw(event.pointerType), true)
      })
      if (player.puzzle === "the same every time") {
        await page.addInitScript((ahead) => {
          window.Date = new Proxy(Date, {
            construct: (RealDate, parts) => (parts.length > 0 ? Reflect.construct(RealDate, parts) : new RealDate(RealDate.now() + ahead)),
            get: (RealDate, key) => (key === "now" ? () => RealDate.now() + ahead : Reflect.get(RealDate, key)),
          })
        }, SAME_PUZZLE_AT - Date.now())
        // The server refuses to start any puzzle but the current one. This is its answer where there is no leaderboard, as here
        await page.route("**/api/round", (route) => route.fulfill({ json: { elapsed_ms: 0 } }))
      }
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
        await player.press(page, start)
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
        const notReached: string[] = []
        for (const [word, ways] of words) {
          await page.waitForTimeout(THINKING_MS)
          if (Date.now() > deadline || (await results.isVisible())) break
          try {
            const before = await score(page)
            const picked = await pickWord(page, player, ways)
            if (await results.isVisible()) break
            if (picked === "ignored") {
              ignored.push(word)
              recorder.saw(`the board did not take a letter of "${word}"`)
              if (ignored.length === 1) await recorder.shot(`the board did not take a letter of ${word}`)
              await player.clear(page)
            }
            if (picked === "not reached") {
              notReached.push(word)
              recorder.saw(`the arrow keys did not get to a letter of "${word}"`)
              await player.clear(page)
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
              await player.clear(page)
            }
            facts["score"] = after
          } catch (error) {
            // The clock can run out during any step of a turn, which takes the board and the score away
            if (!(await opens(results))) throw error
            break
          }
        }

        facts["words that scored"] = accepted.length
        facts["real words that did not score"] = refused.join(", ") || "none"
        facts["words with a letter that the board did not take"] = ignored.join(", ") || "none"
        if (player.input === "keyboard") facts["words with a letter that its arrow keys did not reach"] = notReached.join(", ") || "none"
        await results.waitFor({ timeout: Math.max(deadline - Date.now(), 15_000) })
        await page.waitForTimeout(1000)
        recorder.saw("the results opened")
        await recorder.shot("the round is over")
        const skip = page.getByRole("button", { name: "Skip" })
        if (await skip.isVisible()) {
          await player.press(page, skip)
          await page.waitForTimeout(1000)
          await recorder.shot("the results")
        }
        finished = accepted.length > 0
        outcome = finished ? `finished the round with ${facts["score"]} points` : "the round ended and no word had scored"

        await page.reload()
        await page.waitForTimeout(1500)
        await recorder.shot("coming back after a reload")
      } catch (error) {
        recorder.saw(`stopped: ${String(error).split("\n")[0]}`)
        await recorder.shot("where it stopped").catch(() => {})
      } finally {
        facts["scores it tried to send"] = leaderboardWrites
        if (player.puzzle === "the one of the hour") {
          // Another puzzle gives other numbers, so they are told and not kept as facts, which are compared from play to play
          for (const name of ["words it planned", "score", "words that scored"]) {
            if (name in facts) recorder.saw(`${name}: ${facts[name]}`)
            delete facts[name]
          }
        }
        const session = await recorder.finish({ outcome, finished, facts })
        // Everything else is written down for the fleet to judge. Only a game that can't be played fails.
        expect(session.crashes, "uncaught errors").toEqual([])
        expect(session.finished, session.outcome).toBe(true)
        // A round with some other input in it did not test what the player's name says
        expect([...inputs], "the kinds of input this player used").toEqual([player.input])
      }
    })
  })
}
