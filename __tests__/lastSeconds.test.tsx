import { configureStore } from "@reduxjs/toolkit"
import { Provider } from "react-redux"
import { MotionConfig } from "framer-motion"
import CompactTopBar, { clockTone } from "../components/compact-top-bar"
import gameReducer from "../lib/slices/gameSlice"
import { mount, unmountAll } from "./mount"

afterEach(unmountAll)

function bar(timeLeft: number) {
  const store = configureStore({ reducer: { game: gameReducer } })
  return (
    <Provider store={store}>
      <CompactTopBar
        score={0}
        timeLeft={timeLeft}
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
    </Provider>
  )
}

const timer = () => document.querySelector("[role='timer']") as HTMLElement

describe("last seconds", () => {
  it("WORDISLES-T27 clockTone turns low under 30 seconds and final under 10", () => {
    expect(clockTone(90)).toBe("calm")
    expect(clockTone(30)).toBe("calm")
    expect(clockTone(29)).toBe("low")
    expect(clockTone(10)).toBe("low")
    expect(clockTone(9)).toBe("final")
    expect(clockTone(0)).toBe("final")
  })

  it("WORDISLES-T27 the clock and the time bar turn red in the last ten seconds", async () => {
    await mount(bar(9))
    expect(timer().getAttribute("data-tone")).toBe("final")
    expect(timer().querySelector(".text-red-400")).not.toBeNull()
    expect(document.querySelector(".bg-red-500")).not.toBeNull()
  })

  it("WORDISLES-T27 a player who asks for less motion still sees the clock turn red", async () => {
    await mount(<MotionConfig reducedMotion="always">{bar(9)}</MotionConfig>)
    expect(timer().querySelector(".text-red-400")).not.toBeNull()
  })

  it("WORDISLES-T27 the clock stays white with more than 30 seconds left", async () => {
    await mount(bar(90))
    expect(timer().getAttribute("data-tone")).toBe("calm")
    expect(timer().querySelector(".text-white")).not.toBeNull()
    expect(document.querySelector(".bg-red-500")).toBeNull()
    expect(document.querySelector(".bg-amber-400")).toBeNull()
  })
})
