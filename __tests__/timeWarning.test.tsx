import { configureStore } from "@reduxjs/toolkit"
import { Provider } from "react-redux"
import CompactTopBar, { timeWarning } from "../components/compact-top-bar"
import gameReducer from "../lib/slices/gameSlice"
import { mount, unmountAll } from "./mount"

afterEach(unmountAll)

describe("time warning", () => {
  it("WORDISLES-T20 timeWarning names the time left at a minute, 30 seconds and 10 seconds", () => {
    expect(timeWarning(90)).toBe("")
    expect(timeWarning(60)).toBe("")
    expect(timeWarning(59)).toBe("Less than a minute left")
    expect(timeWarning(30)).toBe("Less than a minute left")
    expect(timeWarning(29)).toBe("Less than 30 seconds left")
    expect(timeWarning(10)).toBe("Less than 30 seconds left")
    expect(timeWarning(9)).toBe("Less than 10 seconds left")
  })

  it("WORDISLES-T20 the top bar says the time warning in a polite live region", async () => {
    const store = configureStore({ reducer: { game: gameReducer } })
    await mount(
      <Provider store={store}>
        <CompactTopBar
          score={0}
          timeLeft={25}
          comboCount={0}
          onOpenSettings={() => {}}
          gameActive
          theme="tropical"
          objectivesCompleted={0}
          totalObjectives={3}
          foundWordsCount={0}
          onShowObjectives={() => {}}
          onShowFoundWords={() => {}}
          onShowShareModal={() => {}}
        />
      </Provider>,
    )
    const live = document.querySelector("[aria-live='polite']")
    expect(live?.textContent).toBe("Less than 30 seconds left")
  })
})
