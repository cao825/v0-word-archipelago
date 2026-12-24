import { RoundGoals, RoundWords } from "../components/round-progress"
import { mount, unmountAll } from "./mount"

afterEach(unmountAll)

const objectives = [
  { id: "one", description: "Find a word with 5 letters", completed: false },
  { id: "two", description: "Find a word containing 'n'", completed: true },
] as Parameters<typeof RoundGoals>[0]["objectives"]

const items = () => [...document.querySelectorAll("li")].map((item) => item.textContent)

it("the round shows its goals and which are done", async () => {
  await mount(<RoundGoals objectives={objectives} completedIds={["two"]} />)

  expect(items()).toEqual(["Find a word with 5 letters", "Find a word containing 'n', done"])
})

it("the round shows the found words, latest first", async () => {
  await mount(<RoundWords words={["cat", "cats"]} />)

  expect(items()).toEqual(["CATS", "CAT"])
})
