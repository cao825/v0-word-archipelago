import LiveWordDisplay from "../components/live-word-display"
import { mount, unmountAll } from "./mount"

afterEach(unmountAll)

async function show(
  currentWord: string,
  flags: { isValid?: boolean; invalidSubmission?: boolean; duplicateSubmission?: boolean } = {},
): Promise<string> {
  await mount(
    <LiveWordDisplay
      currentWord={currentWord}
      isValid={flags.isValid ?? true}
      invalidSubmission={flags.invalidSubmission ?? false}
      duplicateSubmission={flags.duplicateSubmission ?? false}
    />,
  )
  const word = document.querySelector("div.font-mono")
  expect(word?.textContent).toBe(currentWord)
  return word!.className
}

describe("live word colour", () => {
  it("WORDISLES-T12 letters that are not yet checked stay white", async () => {
    for (const letters of ["X", "XQ", "QZT", "CATS"]) {
      const className = await show(letters)
      expect(className).toContain("text-white")
      unmountAll()
    }
  })

  it("WORDISLES-T12 no spelled letters show green", async () => {
    for (const letters of ["X", "XQ", "QZT", "CATS"]) {
      expect(await show(letters)).not.toMatch(/emerald|green/)
      unmountAll()
    }
  })

  it("WORDISLES-T12 a word already found still shows red", async () => {
    const className = await show("CAT", { isValid: false })
    expect(className).toContain("text-red-400")
    expect(className).not.toContain("text-white")
  })

  it("WORDISLES-T12 a refused submission still shows red", async () => {
    const className = await show("XQ", { invalidSubmission: true })
    expect(className).toContain("text-red-500")
    expect(className).not.toContain("text-white")
  })
})
