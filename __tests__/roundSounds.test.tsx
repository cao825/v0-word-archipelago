import { act } from "react"
import { configureStore } from "@reduxjs/toolkit"
import { Provider } from "react-redux"
import AudioManager, { ROUND_END_NOTES, countdownCue, isLongWord, scoredWordNotes } from "../components/audio-manager"
import gameReducer, { openRandomPuzzle, selectIsland, startGame, submitWord, tickTimer } from "../lib/slices/gameSlice"
import { mount, unmountAll } from "./mount"

// Any spelling counts as a word here: these tests are about the sound, not the dictionary
vi.mock("../lib/services/dictionaryService", async (importOriginal) => ({
  ...(await importOriginal<typeof import("../lib/services/dictionaryService")>()),
  validateWord: () => true,
}))

/** Every oscillator frequency the page asked for, in order. */
let heard: number[] = []

class StubAudioContext {
  currentTime = 0
  sampleRate = 8000
  destination = {}
  createOscillator() {
    return {
      type: "sine",
      frequency: { setValueAtTime: (frequency: number) => void heard.push(frequency) },
      connect() {},
      start() {},
      stop() {},
    }
  }
  createGain() {
    return { gain: { value: 0, setValueAtTime() {}, exponentialRampToValueAtTime() {} }, connect() {} }
  }
}

beforeEach(() => {
  heard = []
  ;(window as unknown as { AudioContext: unknown }).AudioContext = StubAudioContext
})

afterEach(() => {
  unmountAll()
  delete (window as unknown as { AudioContext?: unknown }).AudioContext
})

async function mountRound() {
  const store = configureStore({ reducer: { game: gameReducer } })
  await mount(
    <Provider store={store}>
      <AudioManager />
    </Provider>,
  )
  // A random round counts its own seconds, so ticking it down needs no real time
  await act(async () => {
    store.dispatch(openRandomPuzzle("round-sounds-test"))
    store.dispatch(startGame())
  })
  return store
}

/** Run the clock down to `left` seconds in one go, as a long stretch of play would. */
const runClockTo = (store: Awaited<ReturnType<typeof mountRound>>, left: number) =>
  act(async () => {
    while (store.getState().game.timeLeft > left) store.dispatch(tickTimer())
  })

const turnSoundOn = () => act(async () => void document.body.click())

/** A path of `length` islands, each linked to the one before it, on the board in play. */
function pathOfLength(store: Awaited<ReturnType<typeof mountRound>>, length: number): string[] {
  const { islands } = store.getState().game
  const extend = (path: string[]): string[] | null => {
    if (path.length === length) return path
    const here = islands.find((island) => island.id === path[path.length - 1])
    for (const next of here?.connections ?? []) {
      if (path.includes(next)) continue
      const found = extend([...path, next])
      if (found) return found
    }
    return null
  }
  for (const island of islands) {
    const found = extend([island.id])
    if (found) return found
  }
  throw new Error(`No path of ${length} islands on this board`)
}

/** Pick the islands, then hear only what submitting them sounds like. */
async function spellAndHear(store: Awaited<ReturnType<typeof mountRound>>, length: number): Promise<number[]> {
  for (const id of pathOfLength(store, length)) await act(async () => void store.dispatch(selectIsland(id)))
  heard = []
  await act(async () => void store.dispatch(submitWord()))
  expect(store.getState().game.successfulSubmission).toBe(true)
  return [...heard]
}

describe("round sounds", () => {
  it("WORDISLES-T26 a longer word plays more rising notes than a shorter one", async () => {
    expect(scoredWordNotes(2)).toHaveLength(1)
    expect(scoredWordNotes(3)).toHaveLength(1)
    expect(scoredWordNotes(5)).toHaveLength(3)
    expect(scoredWordNotes(20)).toHaveLength(6)
    expect(scoredWordNotes(5)).toEqual(scoredWordNotes(6).slice(0, 3))
    expect(isLongWord(5)).toBe(false)
    expect(isLongWord(6)).toBe(true)

    const store = await mountRound()
    await turnSoundOn()
    const short = await spellAndHear(store, 3)
    const long = await spellAndHear(store, 6)
    expect(short).toEqual(scoredWordNotes(3))
    expect(long.slice(0, scoredWordNotes(6).length)).toEqual(scoredWordNotes(6))
    expect(long.length).toBeGreaterThan(short.length)
  })

  it("WORDISLES-T26 the clock ticks once a second for the last five seconds", async () => {
    expect(countdownCue(7, 6)).toBe(false)
    expect(countdownCue(6, 5)).toBe(true)
    expect(countdownCue(2, 1)).toBe(true)
    expect(countdownCue(1, 0)).toBe(false)
    expect(countdownCue(5, 5)).toBe(false)

    const store = await mountRound()
    await turnSoundOn()
    const tickOnce = () => act(async () => void store.dispatch(tickTimer()))
    await runClockTo(store, 7)
    heard = []
    await tickOnce() // 6 left
    expect(heard).toHaveLength(0)
    for (const left of [5, 4, 3, 2, 1]) {
      heard = []
      await tickOnce()
      expect(store.getState().game.timeLeft).toBe(left)
      expect(heard).toHaveLength(1)
    }
  })

  it("WORDISLES-T26 the end of a round plays its own sound once", async () => {
    const store = await mountRound()
    await turnSoundOn()
    await runClockTo(store, 3)
    await runClockTo(store, 0)
    expect(store.getState().game.gameOver).toBe(true)
    expect(heard.filter((f) => ROUND_END_NOTES.includes(f))).toEqual(ROUND_END_NOTES)

    heard = []
    await act(async () => void store.dispatch(tickTimer()))
    expect(heard).toHaveLength(0)
  })

  it("WORDISLES-T26 no sound plays before the player turns sound on", async () => {
    const store = await mountRound()
    for (const id of pathOfLength(store, 3)) await act(async () => void store.dispatch(selectIsland(id)))
    await act(async () => void store.dispatch(submitWord()))
    await runClockTo(store, 3)
    await runClockTo(store, 0)
    expect(store.getState().game.gameOver).toBe(true)
    expect(heard).toEqual([])
  })
})
