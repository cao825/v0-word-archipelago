import { readFileSync, statSync } from "node:fs"
import { expect, it, vi } from "vitest"
import { metadata } from "@/app/layout"

vi.mock("next/font/google", () => ({ Inter: () => ({ variable: "font-inter" }) }))

const imagePath = "public/og-image.png"

it("WORDISLES-T5 the share image is under 300 KB", () => {
  expect(statSync(imagePath).size).toBeLessThan(300_000)
})

it("WORDISLES-T5 the share image is a PNG at its current width and height", () => {
  const png = readFileSync(imagePath)

  expect(png.subarray(0, 8).toString("hex")).toBe("89504e470d0a1a0a")
  expect(png.readUInt32BE(8)).toBe(13)
  expect(png.toString("latin1", 12, 16)).toBe("IHDR")
  expect(png.readUInt32BE(16)).toBe(1024)
  expect(png.readUInt32BE(20)).toBe(679)
})

it("the page tells chat apps the real size of the share image", () => {
  const png = readFileSync(imagePath)

  expect(metadata.openGraph?.images).toEqual([
    expect.objectContaining({ url: "/og-image.png", width: png.readUInt32BE(16), height: png.readUInt32BE(20) }),
  ])
})
