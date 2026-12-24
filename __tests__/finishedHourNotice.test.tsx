import { configureStore, type UnknownAction } from "@reduxjs/toolkit"
import { act } from "react"
import { Provider } from "react-redux"
import GameBoard, { FINISHED_HOUR_NOTICE } from "../components/game-board"
import gameReducer, { checkForNewPuzzle, tickTimer } from "../lib/slices/gameSlice"
import { pageText, unmountAll, mount } from "./mount"

// The board draws on a canvas, which jsdom doesn't have.
vi.mock("../components/island-map", () => ({ default: () => null }))

type GameState = ReturnType<typeof gameReducer>

// Jump to the last second of a round with some points on the board.
const LAST_SECOND = "test/lastSecond"

async function openPage() {
  const store = configureStore({
    reducer: {
      game: (state: GameState | undefined, action: UnknownAction): GameState =>
        action.type === LAST_SECOND
          ? { ...state!, score: 80, foundWords: ["shes"], timeLeft: 1, roundEndsAt: state!.roundEndsAt && Date.now() }
          : gameReducer(state, action),
    },
  })
  await mount(
    <Provider store={store}>
      <GameBoard />
    </Provider>,
  )
  await act(async () => {
    await vi.dynamicImportSettled()
  })
  return store
}
type Store = Awaited<ReturnType<typeof openPage>>

const pressStart = () =>
  act(async () => document.querySelector<HTMLButtonElement>("[aria-label='Start Game']")!.click())

const playRound = async (store: Store) => {
  await pressStart()
  await act(async () => {
    store.dispatch({ type: LAST_SECOND })
    store.dispatch(tickTimer())
  })
}

beforeEach(() => {
  window.localStorage.clear()
  window.sessionStorage.clear()
  // Only the date is fake, so the page's own timers still run
  vi.useFakeTimers({ toFake: ["Date"], now: Date.UTC(2026, 11, 23, 12, 30) })
})
afterEach(() => {
  unmountAll()
  vi.useRealTimers()
})

describe("the start screen of a finished hourly puzzle", () => {
  it("WORDISLES-T24 a reload after this hour's puzzle was finished says so before Start is pressed", async () => {
    await playRound(await openPage())
    unmountAll()
    const store = await openPage()

    expect(pageText()).toContain(FINISHED_HOUR_NOTICE)
    expect(store.getState().game).toMatchObject({ gameActive: false, gameOver: false })

    unmountAll()
    window.localStorage.clear()
    window.sessionStorage.clear()
    await openPage()
    expect(pageText()).not.toContain(FINISHED_HOUR_NOTICE)
  })

  it("is gone when the next hour's puzzle comes in", async () => {
    await playRound(await openPage())
    unmountAll()
    const store = await openPage()
    expect(pageText()).toContain(FINISHED_HOUR_NOTICE)

    vi.setSystemTime(Date.UTC(2026, 11, 23, 13))
    await act(async () => store.dispatch(checkForNewPuzzle()))

    expect(store.getState().game.gameTimestamp).toBe("2026-12-23-13")
    expect(pageText()).not.toContain(FINISHED_HOUR_NOTICE)
  })
})
