import { act, useState } from "react"
import ModalOverlay from "../components/modal-overlay"
import { click, findButton, mount, unmountAll } from "./mount"

const Page = () => {
  const [isOpen, setIsOpen] = useState(false)
  return (
    <>
      <button onClick={() => setIsOpen(true)}>Open</button>
      <ModalOverlay isOpen={isOpen} onClose={() => setIsOpen(false)} title="Objectives">
        <button>Inside</button>
      </ModalOverlay>
    </>
  )
}

const press = (key: string, shiftKey = false) =>
  act(async () => {
    document.activeElement!.dispatchEvent(
      new KeyboardEvent("keydown", { key, shiftKey, bubbles: true, cancelable: true }),
    )
  })

describe("dialogs", () => {
  const dialog = () => document.querySelector<HTMLElement>("[role=dialog]")
  const closeButton = () => document.querySelector("[aria-label=Close]")

  beforeEach(async () => {
    await mount(<Page />)
    findButton("Open")!.focus()
    await click("Open")
  })
  afterEach(unmountAll)

  it("are named and take the focus", () => {
    expect(dialog()?.getAttribute("aria-modal")).toBe("true")
    expect(document.getElementById(dialog()!.getAttribute("aria-labelledby")!)?.textContent).toBe("Objectives")
    expect(document.activeElement).toBe(dialog())
  })

  it("keep Tab inside", async () => {
    await press("Tab")
    expect(document.activeElement).toBe(closeButton())

    await press("Tab", true)
    expect(document.activeElement).toBe(findButton("Inside"))

    await press("Tab")
    expect(document.activeElement).toBe(closeButton())
  })

  it("close on Escape and give the focus back", async () => {
    await press("Escape")

    await vi.waitFor(() => expect(dialog()).toBeNull())
    expect(document.activeElement).toBe(findButton("Open"))
  })
})
