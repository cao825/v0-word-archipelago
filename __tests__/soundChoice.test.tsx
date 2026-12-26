import { act } from "react"
import { configureStore } from "@reduxjs/toolkit"
import { Provider } from "react-redux"
import AudioManager, { SOUND_KEY, loadSoundChoice, scoredWordNotes } from "../components/audio-manager"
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
  window.localStorage.clear()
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

const tap = () => act(async () => void document.body.click())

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

describe("sound choice", () => {
  it("WORDISLES-T35 sound turned off stays off on the next visit", async () => {
    await mountRound()
    await tap()
    await act(async () => window.gameAudio!.toggleAudio(false))
    expect(window.localStorage.getItem(SOUND_KEY)).toBe("off")

    // The next visit
    unmountAll()
    const store = await mountRound()
    await tap()
    expect(window.gameAudio!.isAudioEnabled()).toBe(false)
    for (const id of pathOfLength(store, 3)) await act(async () => void store.dispatch(selectIsland(id)))
    await act(async () => void store.dispatch(submitWord()))
    await runClockTo(store, 3)
    await runClockTo(store, 0)
    expect(store.getState().game.gameOver).toBe(true)
    expect(heard).toEqual([])
  })

  it("WORDISLES-T35 sound turned back on plays on the next visit", async () => {
    window.localStorage.setItem(SOUND_KEY, "off")
    await mountRound()
    await act(async () => window.gameAudio!.toggleAudio(true))
    expect(window.localStorage.getItem(SOUND_KEY)).toBe("on")

    // The next visit
    unmountAll()
    const store = await mountRound()
    await tap()
    expect(await spellAndHear(store, 3)).toEqual(scoredWordNotes(3))
  })

  it("WORDISLES-T35 an unknown saved sound value counts as no choice", async () => {
    window.localStorage.setItem(SOUND_KEY, "maybe")
    expect(loadSoundChoice()).toBeNull()
    const store = await mountRound()
    await tap()
    expect(await spellAndHear(store, 3)).toEqual(scoredWordNotes(3))
  })
})
