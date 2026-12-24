import LiveWordDisplay from "../components/live-word-display"
import { mount, pageText, unmountAll } from "./mount"

afterEach(unmountAll)

describe("the word line after a refused word", () => {
  it("a refused word shows why on the screen", async () => {
    await mount(
      <LiveWordDisplay
        currentWord=""
        isValid={false}
        invalidSubmission
        duplicateSubmission={false}
        message="Not a valid word!"
      />,
    )
    expect(pageText()).toBe("Not a valid word!")
  })

  it("a word already found shows why on the screen", async () => {
    await mount(
      <LiveWordDisplay
        currentWord=""
        isValid={false}
        invalidSubmission={false}
        duplicateSubmission
        message="You've already found this word!"
      />,
    )
    expect(pageText()).toBe("You've already found this word!")
  })

  it("the word line keeps its hint when no word was refused", async () => {
    await mount(
      <LiveWordDisplay
        currentWord=""
        isValid={false}
        invalidSubmission={false}
        duplicateSubmission={false}
        message="Word found! +10 points"
      />,
    )
    expect(pageText()).toContain("Link islands to spell words")
    expect(pageText()).not.toContain("Word found")
  })
})
