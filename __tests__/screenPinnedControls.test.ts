import { readFileSync } from "node:fs"

describe("controls pinned to the screen", () => {
  // will-change: transform makes a box the frame for the `fixed` controls inside it. The board
  // has the transition-all class, so the Start button sat below the screen on short windows.
  it("the shared transition class does not become the frame for fixed controls", () => {
    const css = readFileSync("app/globals.css", "utf8").replace(/\/\*[\s\S]*?\*\//g, "")
    const rule = css.match(/\.transition-all\s*\{([^}]*)\}/)
    expect(rule).not.toBeNull()
    expect(rule![1]).not.toMatch(/(^|[\s;])(will-change|transform|filter|perspective|contain)\s*:/)
  })
})
