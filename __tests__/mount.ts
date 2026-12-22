import { act, type ReactNode } from "react"
import { createRoot } from "react-dom/client"

;(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true

const unmounts: (() => void)[] = []

/** Render a component into the page and wait for its first effects. */
export async function mount(ui: ReactNode): Promise<void> {
  const container = document.body.appendChild(document.createElement("div"))
  const root = createRoot(container)
  await act(async () => root.render(ui))
  unmounts.push(() => {
    act(() => root.unmount())
    container.remove()
  })
}

/** Remove everything `mount` rendered. Call after each test. */
export function unmountAll(): void {
  while (unmounts.length > 0) unmounts.pop()!()
}

export const pageText = (): string => document.body.textContent ?? ""

export const findButton = (name: string): HTMLButtonElement | undefined =>
  [...document.querySelectorAll("button")].find((button) => button.textContent?.trim() === name)

export async function click(name: string): Promise<void> {
  const button = findButton(name)
  if (!button) throw new Error(`No button named "${name}"`)
  await act(async () => button.click())
}

/** Type into an input the way React sees a real change. */
export async function type(input: HTMLInputElement, value: string): Promise<void> {
  await act(async () => {
    Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value")!.set!.call(input, value)
    input.dispatchEvent(new Event("input", { bubbles: true }))
  })
}
