import { renderToStaticMarkup } from "react-dom/server"
import { expect, it, vi } from "vitest"
import RootLayout from "@/app/layout"

vi.mock("next/font/google", () => ({ Inter: () => ({ variable: "font-inter" }) }))

it("WORDISLES-T14 the page has no empty notifications region", () => {
  const markup = renderToStaticMarkup(
    <RootLayout>
      <p>the board</p>
    </RootLayout>,
  )
  const page = new DOMParser().parseFromString(markup, "text/html")
  const regions = Array.from(page.querySelectorAll("[aria-label]")).filter((el) =>
    el.getAttribute("aria-label")?.startsWith("Notifications"),
  )

  expect(page.body.textContent).toContain("the board")
  expect(regions).toHaveLength(0)
})
