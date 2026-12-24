import { BoardPainter, scoredBurst } from "../components/board-painter"
import { BOARD_PALETTES } from "../components/board-palettes"
import type { Island } from "../lib/slices/gameSlice"

const line = (count: number): Island[] =>
  Array.from({ length: count }, (_, index) => ({
    id: `i${index}`,
    letter: "a",
    position: { x: 40 + index * 60, y: 100 },
    size: 20,
    connections: [],
  }))

function setup(moving = true) {
  const canvas = document.createElement("canvas")
  const painter = BoardPainter.create(canvas)!
  // The first context handed out belongs to the visible canvas
  const results = (HTMLCanvasElement.prototype.getContext as unknown as { mock: { results: { value: any }[] } }).mock
    .results
  const ctx = results[results.length - 2].value
  painter.resize(500, 1)
  painter.show({
    islands: line(7),
    selectedIslands: [],
    nextIslands: new Set(),
    refusedIsland: null,
    palette: BOARD_PALETTES.tropical,
  })
  painter.setMoving(moving)
  return { painter, ctx }
}

let time = 0
beforeEach(() => {
  time = 1000
  vi.spyOn(performance, "now").mockImplementation(() => time)
})
afterEach(() => vi.restoreAllMocks())

const arcsAfter = (ctx: any, painter: BoardPainter, wait: number) => {
  ctx.arc.mockClear()
  time += wait
  painter.redraw()
  return ctx.arc.mock.calls.length
}

it("WORDISLES-T29 a longer scored word gets bigger rings and a wider trail", () => {
  expect(scoredBurst(3)).toEqual({ ringScale: 1.2, growth: 0.8, waves: 1, trailWidth: 9 })
  const long = scoredBurst(7)
  expect(long.ringScale).toBeGreaterThan(1.2)
  expect(long.growth).toBeGreaterThan(0.8)
  expect(long.trailWidth).toBeGreaterThan(9)
})

it("WORDISLES-T29 a word of six letters or more sends a second wave of rings", () => {
  const six = setup()
  six.painter.flash(line(6), true)
  expect(arcsAfter(six.ctx, six.painter, 6 * 50 + 450 + 10)).toBeGreaterThan(0)
  six.painter.setMoving(false)

  const five = setup()
  five.painter.flash(line(5), true)
  expect(arcsAfter(five.ctx, five.painter, 6 * 50 + 450 + 10)).toBe(0)
  five.painter.setMoving(false)
})

it("WORDISLES-T29 a refused word still draws its red way without rings", () => {
  const { painter, ctx } = setup()
  const widths: number[] = []
  const styles: string[] = []
  const baseline = arcsAfter(ctx, painter, 0)
  painter.flash(line(4), false)
  ctx.stroke.mockImplementation(() => {
    widths.push(ctx.lineWidth)
    styles.push(ctx.strokeStyle)
  })
  const arcs = arcsAfter(ctx, painter, 10)
  expect(widths).toContain(9)
  expect(styles).toContain("#fca5a5")
  expect(arcs).toBeLessThanOrEqual(baseline)
  painter.setMoving(false)
})

it("WORDISLES-T29 the board stays still for players who ask for less motion", () => {
  const { painter, ctx } = setup(false)
  const baseline = arcsAfter(ctx, painter, 0)
  painter.flash(line(6), true)
  expect(arcsAfter(ctx, painter, 10)).toBeLessThanOrEqual(baseline)
})
