import MobileSettingsSheet from "../components/mobile-settings-sheet"
import { mount, unmountAll } from "./mount"

afterEach(unmountAll)

describe("How to Play link rule", () => {
  it("WORDISLES-T16 How to Play says each letter must be joined by a dotted line", async () => {
    await mount(<MobileSettingsSheet isOpen onClose={() => {}} currentTheme="tropical" onSetTheme={() => {}} />)
    const items = [...document.querySelectorAll("li")].map((item) => item.textContent)
    expect(items).toContain("Each letter must be joined to the one before it by a dotted line")
  })
})
