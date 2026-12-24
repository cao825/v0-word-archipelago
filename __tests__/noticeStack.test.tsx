import MiniAchievement from "../components/mini-achievement"
import NoticeStack from "../components/notice-stack"
import WordFoundToast from "../components/word-found-toast"
import { mount, unmountAll } from "./mount"

afterEach(unmountAll)

describe("notices at the top of the screen", () => {
  it("notices shown together share one column so none covers another", async () => {
    await mount(
      <NoticeStack>
        <WordFoundToast word="TIDE" points={40} isVisible onClose={() => {}} comboCount={0} multiplier={1} />
        <MiniAchievement title="First Word Found!" isVisible onClose={() => {}} />
      </NoticeStack>,
    )
    const stack = document.querySelector(".fixed")!
    expect(stack.className).toContain("flex-col")
    expect(stack.children).toHaveLength(2)
    expect(stack.textContent).toContain("TIDE")
    expect(stack.textContent).toContain("First Word Found!")
    // A notice that pins itself to the screen would leave the column and cover the others
    expect(stack.querySelector(".fixed, .absolute")).toBeNull()
  })
})
