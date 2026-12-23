import LiveWordDisplay from "../components/live-word-display"
import { mount, unmountAll } from "./mount"

vi.mock("framer-motion", async (importOriginal) => ({
  ...await importOriginal<typeof import("framer-motion")>(),
  useReducedMotion: () => true,
}))

afterEach(() => {
  unmountAll()
  vi.restoreAllMocks()
})

async function wordClass(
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
  if (!word) throw new Error("No word element rendered")
  return word.className
}

it("WORDISLES-T12 letters that are not yet checked stay white", async () => {
  for (const letters of ["X", "XQ", "QZT", "QZTXJ"]) {
    const className = await wordClass(letters)
    expect(className).toContain("text-white")
    unmountAll()
  }
})

it("WORDISLES-T12 no spelled letters show green", async () => {
  for (const letters of ["X", "XQ", "QZT", "CATS"]) {
    const className = await wordClass(letters)
    expect(className).not.toMatch(/emerald|green/)
    unmountAll()
  }
})

it("WORDISLES-T12 a word already found still shows red", async () => {
  const className = await wordClass("CAT", { isValid: false })
  expect(className).toContain("text-red-400")
  expect(className).not.toContain("text-white")
})

it("WORDISLES-T12 a refused submission still shows red", async () => {
  const refused = await wordClass("XQ", { invalidSubmission: true })
  expect(refused).toContain("text-red-500")
  unmountAll()
  const repeated = await wordClass("CAT", { duplicateSubmission: true })
  expect(repeated).toContain("text-amber-500")
})
