import type { Island } from "@/lib/slices/gameSlice"
import type { Point } from "@/lib/utils/linkGeometry"
import { BOARD_SIZE, BONUS_WORD_MIN_LENGTH } from "@/lib/constants"
import type { BoardPalette } from "./board-palettes"

/** Everything on the board that changes only when the player does something. */
export interface BoardScene {
  islands: Island[]
  selectedIslands: string[]
  /** The islands that can come next, marked during a round. */
  nextIslands: ReadonlySet<string>
  /** The island that was just refused. */
  refusedIsland: string | null
  palette: BoardPalette
}

const NEXT_RING_SCALE = 1.18
const NEXT_RING_COLOR = "rgba(224, 242, 254, 0.8)"
const REFUSED_RING_SCALE = 1.25
const REFUSED_RING_COLOR = "#ef4444"
const NEXT_LINK_COLOR = "rgba(255, 255, 255, 0.85)"
const LINK_COLOR = "rgba(255, 255, 255, 0.35)"
const PATH_COLOR = "#fcd34d"
const GOOD_COLOR = "#a7f3d0"
const BAD_COLOR = "#fca5a5"

/** More pixels than this are not visible on any phone or laptop, and cost battery. */
const MAX_CANVAS_PIXELS = 1600
/** The sea moves slowly, so it needs fewer frames than a finger or a ripple. */
const SEA_FRAME_MS = 45
/** Short lines of light on the sea. */
const CREST_COUNT = 34
const FAINTEST_CREST = 0.08
const PATH_WIDTH = 7
/** The rings of a scored word start one after the other. */
const RIPPLE_STAGGER_MS = 50
const RIPPLE_GROWTH = 0.8
const RIPPLE_MS = 450
const TRAIL_MS = 650
const TRAIL_WIDTH = 9

/** How big the light of a scored word is: a longer word rings out further, and a long word rings twice. */
export function scoredBurst(letters: number): { ringScale: number; growth: number; waves: number; trailWidth: number } {
  const extra = Math.min(Math.max(letters - 3, 0), 5)
  return {
    ringScale: 1.2 + 0.1 * extra,
    growth: RIPPLE_GROWTH + 0.15 * extra,
    waves: letters >= BONUS_WORD_MIN_LENGTH ? 2 : 1,
    trailWidth: TRAIL_WIDTH + 2 * extra,
  }
}

interface Ripple extends Point {
  size: number
  growth: number
  color: string
  start: number
}
interface Trail {
  points: Point[]
  color: string
  start: number
  width: number
}

const clock = () => performance.now()

/** A fixed number from 0 to 1 for an island, so that it looks the same in every frame. */
const noise = (seed: number): number => {
  const value = Math.sin(seed * 12.9898) * 43758.5453
  return value - Math.floor(value)
}
const seedOf = ({ id, position }: Island): number =>
  [...id].reduce((sum, char) => sum + char.charCodeAt(0), 0) + position.x * 0.13 + position.y * 0.07

/**
 * Draws the board. What stays still is drawn once, to a layer of its own, and copied into
 * each frame between the moving sea and the moving marks, so that a frame costs little.
 */
export class BoardPainter {
  private scene: BoardScene | null = null
  /** The width of both canvases, or 0 until the first resize. */
  private pixels = 0
  private sea: CanvasGradient | null = null
  private finger: Point | null = null
  private ripples: Ripple[] = []
  private trails: Trail[] = []
  private frame = 0
  private lastPaint = 0
  private moving = false
  private readonly font: string

  /** Null where the browser can't draw. */
  static create(canvas: HTMLCanvasElement): BoardPainter | null {
    const layer = document.createElement("canvas")
    const context = canvas.getContext("2d")
    const layerContext = layer.getContext("2d")
    return context && layerContext ? new BoardPainter(canvas, context, layer, layerContext) : null
  }

  private constructor(
    private readonly canvas: HTMLCanvasElement,
    private readonly context: CanvasRenderingContext2D,
    private readonly layer: HTMLCanvasElement,
    private readonly layerContext: CanvasRenderingContext2D,
  ) {
    this.font = getComputedStyle(canvas).fontFamily || "sans-serif"
  }

  /** Matches the canvas to the pixels that it covers on this screen, so that nothing is blurred. */
  resize(width: number, pixelRatio: number): void {
    const pixels = Math.min(MAX_CANVAS_PIXELS, Math.round(width * pixelRatio)) || BOARD_SIZE
    if (pixels === this.pixels) return
    this.pixels = pixels
    for (const canvas of [this.canvas, this.layer]) {
      canvas.width = pixels
      canvas.height = pixels
    }
    this.redraw()
  }

  show(scene: BoardScene): void {
    if (scene.palette !== this.scene?.palette) this.sea = seaGradient(this.context, scene.palette)
    this.scene = scene
    this.redraw()
  }

  /** Draws everything again, such as once the letters' font has loaded. */
  redraw(): void {
    if (!this.scene) return
    this.drawLayer(this.scene)
    this.paint()
  }

  /** Runs the moving sea and the marks. Without it the board only changes when the game does. */
  setMoving(moving: boolean): void {
    if (moving === this.moving) return
    this.moving = moving
    cancelAnimationFrame(this.frame)
    if (moving) {
      this.frame = requestAnimationFrame(this.tick)
    } else {
      this.ripples = []
      this.trails = []
      this.paint()
    }
  }

  /** The line from the last letter to the finger. */
  pointAt(finger: Point | null): void {
    this.finger = finger
    if (!this.moving) this.paint()
  }

  ripple({ position, size }: Island): void {
    if (this.moving) this.ripples.push({ ...position, size, growth: RIPPLE_GROWTH, color: PATH_COLOR, start: clock() })
  }

  /** Lights up the way of a word that was just scored or refused. */
  flash(path: Island[], good: boolean): void {
    if (!this.moving) return
    const start = clock()
    const color = good ? GOOD_COLOR : BAD_COLOR
    const burst = good ? scoredBurst(path.length) : null
    const width = burst?.trailWidth ?? TRAIL_WIDTH
    this.trails.push({ points: path.map(({ position }) => position), color, start, width })
    if (burst) {
      const growth = burst.growth
      for (let wave = 0; wave < burst.waves; wave++) {
        // The second wave starts once the first has half run its course
        const delay = wave * (path.length * RIPPLE_STAGGER_MS + RIPPLE_MS / 2)
        path.forEach(({ position, size }, index) =>
          this.ripples.push({
            ...position,
            size: size * burst.ringScale,
            growth,
            color,
            start: start + delay + index * RIPPLE_STAGGER_MS,
          }),
        )
      }
    }
  }

  private readonly tick = (now: number): void => {
    this.frame = requestAnimationFrame(this.tick)
    const busy = this.finger !== null || this.ripples.length > 0 || this.trails.length > 0
    if (!busy && now - this.lastPaint < SEA_FRAME_MS) return
    this.lastPaint = now
    this.paint()
  }

  private paint(): void {
    const { context: ctx, scene } = this
    if (!scene) return
    const now = this.moving ? clock() : 0
    const scale = this.pixels / BOARD_SIZE
    ctx.setTransform(scale, 0, 0, scale, 0, 0)
    drawSea(ctx, this.sea!, scene.palette.glint, now / 1000)
    ctx.drawImage(this.layer, 0, 0, BOARD_SIZE, BOARD_SIZE)
    this.drawFinger(ctx, scene)
    this.drawMarks(ctx, now)
  }

  private drawFinger(ctx: CanvasRenderingContext2D, scene: BoardScene): void {
    const last = scene.islands.find(({ id }) => id === scene.selectedIslands.at(-1))
    if (!this.finger || !last) return
    const { x, y } = last.position
    const length = Math.hypot(this.finger.x - x, this.finger.y - y)
    if (length <= last.size) return
    // From the shore, so that the line does not cross the letter
    ctx.beginPath()
    ctx.moveTo(x + ((this.finger.x - x) / length) * last.size, y + ((this.finger.y - y) / length) * last.size)
    ctx.lineTo(this.finger.x, this.finger.y)
    ctx.strokeStyle = PATH_COLOR
    ctx.globalAlpha = 0.75
    ctx.lineWidth = PATH_WIDTH
    ctx.lineCap = "round"
    ctx.stroke()
    ctx.globalAlpha = 1
  }

  private drawMarks(ctx: CanvasRenderingContext2D, now: number): void {
    if (this.trails.length === 0 && this.ripples.length === 0) return

    this.trails = this.trails.filter(({ start }) => now - start < TRAIL_MS)
    for (const { points, color, start, width } of this.trails) {
      ctx.globalAlpha = 1 - (now - start) / TRAIL_MS
      ctx.strokeStyle = color
      ctx.lineWidth = width
      ctx.lineCap = "round"
      ctx.lineJoin = "round"
      ctx.beginPath()
      points.forEach(({ x, y }, index) => (index === 0 ? ctx.moveTo(x, y) : ctx.lineTo(x, y)))
      ctx.stroke()
    }

    this.ripples = this.ripples.filter(({ start }) => now - start < RIPPLE_MS)
    for (const { x, y, size, growth, color, start } of this.ripples) {
      const age = (now - start) / RIPPLE_MS
      if (age < 0) continue
      ctx.globalAlpha = 1 - age
      ctx.strokeStyle = color
      ctx.lineWidth = 5 * (1 - age) + 1
      ctx.beginPath()
      ctx.arc(x, y, size * (1 + age * growth), 0, Math.PI * 2)
      ctx.stroke()
    }
    ctx.globalAlpha = 1
  }

  private drawLayer(scene: BoardScene): void {
    const ctx = this.layerContext
    const scale = this.pixels / BOARD_SIZE
    ctx.setTransform(scale, 0, 0, scale, 0, 0)
    ctx.clearRect(0, 0, BOARD_SIZE, BOARD_SIZE)

    for (const island of scene.islands) drawShallows(ctx, island, scene.palette)
    drawLinks(ctx, scene)
    for (const island of scene.islands) {
      const step = scene.selectedIslands.indexOf(island.id)
      if (scene.nextIslands.has(island.id)) drawRing(ctx, island, NEXT_RING_SCALE, NEXT_RING_COLOR, 3)
      if (scene.refusedIsland === island.id) drawRing(ctx, island, REFUSED_RING_SCALE, REFUSED_RING_COLOR, 5)
      drawIsland(ctx, island, scene.palette, step !== -1)
      drawLetter(ctx, island, this.font, step !== -1)
    }
  }
}

function seaGradient(ctx: CanvasRenderingContext2D, { sea }: BoardPalette): CanvasGradient {
  const middle = BOARD_SIZE / 2
  const gradient = ctx.createRadialGradient(middle, middle * 0.8, 0, middle, middle, BOARD_SIZE * 0.72)
  sea.forEach((color, index) => gradient.addColorStop(index / (sea.length - 1), color))
  return gradient
}

function drawSea(ctx: CanvasRenderingContext2D, water: CanvasGradient, glint: string, seconds: number): void {
  ctx.fillStyle = water
  ctx.fillRect(0, 0, BOARD_SIZE, BOARD_SIZE)

  // Short crests that drift, and fade in and out
  ctx.strokeStyle = glint
  ctx.lineWidth = 2
  ctx.lineCap = "round"
  for (let index = 0; index < CREST_COUNT; index++) {
    const phase = noise(index + 1) * Math.PI * 2
    const light = 0.5 + 0.5 * Math.sin(seconds * 0.7 + phase)
    if (light < FAINTEST_CREST) continue
    const length = 12 + noise(index + 40) * 16
    const x = ((noise(index + 80) * BOARD_SIZE + seconds * (4 + noise(index) * 5)) % (BOARD_SIZE + 60)) - 30
    const y = noise(index + 120) * BOARD_SIZE + Math.sin(seconds * 0.9 + phase) * 3
    ctx.globalAlpha = light
    ctx.beginPath()
    ctx.moveTo(x - length, y)
    ctx.quadraticCurveTo(x - length / 2, y - 5, x, y)
    ctx.quadraticCurveTo(x + length / 2, y - 5, x + length, y)
    ctx.stroke()
  }
  ctx.globalAlpha = 1
}

function drawShallows(ctx: CanvasRenderingContext2D, { position: { x, y }, size }: Island, { shallow }: BoardPalette) {
  const reach = size * 1.75
  const gradient = ctx.createRadialGradient(x, y, size * 0.8, x, y, reach)
  gradient.addColorStop(0, shallow[0])
  gradient.addColorStop(1, shallow[1])
  ctx.fillStyle = gradient
  ctx.beginPath()
  ctx.arc(x, y, reach, 0, Math.PI * 2)
  ctx.fill()
}

function drawLinks(ctx: CanvasRenderingContext2D, { islands, selectedIslands, nextIslands }: BoardScene): void {
  const byId = new Map(islands.map((island) => [island.id, island]))
  const drawn = new Set<string>()
  const lastPicked = selectedIslands.at(-1)
  const picked: [Island, Island][] = []

  for (const island of islands) {
    for (const id of island.connections) {
      const other = byId.get(id)
      const key = [island.id, id].sort().join("-")
      if (!other || drawn.has(key)) continue
      drawn.add(key)

      const from = selectedIslands.indexOf(island.id)
      const to = selectedIslands.indexOf(id)
      if (from !== -1 && to !== -1 && Math.abs(from - to) === 1) {
        picked.push([island, other])
        continue
      }
      const isNext =
        (island.id === lastPicked && nextIslands.has(id)) || (id === lastPicked && nextIslands.has(island.id))
      ctx.beginPath()
      ctx.moveTo(island.position.x, island.position.y)
      ctx.lineTo(other.position.x, other.position.y)
      ctx.setLineDash([3, 3])
      ctx.strokeStyle = isNext ? NEXT_LINK_COLOR : LINK_COLOR
      ctx.lineWidth = isNext ? 3 : 1.75
      ctx.stroke()
    }
  }
  ctx.setLineDash([])

  // The word so far lies over the other links
  ctx.lineCap = "round"
  for (const [width, color] of [
    [11, "rgba(120, 53, 15, 0.45)"],
    [PATH_WIDTH, PATH_COLOR],
  ] as const) {
    for (const [from, to] of picked) {
      ctx.beginPath()
      ctx.moveTo(from.position.x, from.position.y)
      ctx.lineTo(to.position.x, to.position.y)
      ctx.strokeStyle = color
      ctx.lineWidth = width
      ctx.stroke()
    }
  }
}

function drawRing(ctx: CanvasRenderingContext2D, island: Island, reach: number, color: string, width: number): void {
  ctx.beginPath()
  ctx.arc(island.position.x, island.position.y, island.size * reach, 0, Math.PI * 2)
  ctx.strokeStyle = color
  ctx.lineWidth = width
  ctx.stroke()
}

/** A closed shore with soft bends. Reach is a share of the island's size. */
function traceShore(ctx: CanvasRenderingContext2D, island: Island, reach: number): void {
  const seed = seedOf(island)
  const count = 9
  const points = Array.from({ length: count }, (_, index) => {
    const angle = (index / count) * Math.PI * 2 + noise(seed) * Math.PI
    const radius = island.size * reach * (0.88 + noise(seed + index + 1) * 0.2)
    return { x: island.position.x + Math.cos(angle) * radius, y: island.position.y + Math.sin(angle) * radius }
  })
  const between = (a: Point, b: Point) => ({ x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 })
  const start = between(points[count - 1], points[0])
  ctx.beginPath()
  ctx.moveTo(start.x, start.y)
  points.forEach((point, index) => {
    const end = between(point, points[(index + 1) % count])
    ctx.quadraticCurveTo(point.x, point.y, end.x, end.y)
  })
  ctx.closePath()
}

function drawIsland(ctx: CanvasRenderingContext2D, island: Island, palette: BoardPalette, isPicked: boolean): void {
  const {
    position: { x, y },
    size,
  } = island
  const fill = ([light, dark]: readonly [string, string]) => {
    const gradient = ctx.createLinearGradient(x - size * 0.6, y - size, x + size * 0.5, y + size)
    gradient.addColorStop(0, light)
    gradient.addColorStop(1, dark)
    ctx.fillStyle = gradient
    ctx.fill()
  }

  ctx.save()
  ctx.shadowColor = "rgba(3, 30, 48, 0.55)"
  ctx.shadowBlur = 10
  ctx.shadowOffsetY = 5
  traceShore(ctx, island, 1.06)
  fill(isPicked ? ["#fff7d6", "#fbbf24"] : palette.sand)
  ctx.restore()

  traceShore(ctx, island, 0.84)
  fill(palette.grass[Math.floor(seedOf(island)) % palette.grass.length])

  drawPalm(ctx, island, palette)
}

/** One palm on the left shore: the points badge is on the right. */
function drawPalm(ctx: CanvasRenderingContext2D, island: Island, { frond }: BoardPalette): void {
  const seed = seedOf(island)
  const angle = Math.PI * (0.92 + noise(seed + 30) * 0.3)
  const height = island.size * (0.5 + noise(seed + 31) * 0.15)
  const base = {
    x: island.position.x + Math.cos(angle) * island.size * 0.82,
    y: island.position.y + Math.sin(angle) * island.size * 0.82 + height * 0.35,
  }
  const top = { x: base.x - height * 0.22, y: base.y - height }

  ctx.lineCap = "round"
  ctx.strokeStyle = "#8a5a2b"
  ctx.lineWidth = 3.5
  ctx.beginPath()
  ctx.moveTo(base.x, base.y)
  ctx.quadraticCurveTo(base.x + height * 0.05, base.y - height * 0.6, top.x, top.y)
  ctx.stroke()

  ctx.fillStyle = frond
  ctx.strokeStyle = "rgba(5, 46, 22, 0.55)"
  ctx.lineWidth = 0.75
  const length = height * 0.72
  for (const turn of [-2.95, -2.3, -1.45, -0.7, -0.1]) {
    const tip = { x: top.x + Math.cos(turn) * length, y: top.y + Math.sin(turn) * length * 0.55 + length * 0.32 }
    const bend = { x: top.x + Math.cos(turn) * length * 0.55, y: top.y + Math.sin(turn) * length * 0.8 - length * 0.12 }
    ctx.beginPath()
    ctx.moveTo(top.x, top.y)
    ctx.quadraticCurveTo(bend.x, bend.y - 2, tip.x, tip.y)
    ctx.quadraticCurveTo(bend.x, bend.y + 5, top.x, top.y)
    ctx.fill()
    ctx.stroke()
  }
}

function drawLetter(ctx: CanvasRenderingContext2D, island: Island, font: string, isPicked: boolean): void {
  if (!island.letter) return
  const {
    position: { x, y },
    size,
    multiplier = 1,
  } = island

  ctx.beginPath()
  ctx.arc(x, y, size * 0.56, 0, Math.PI * 2)
  ctx.fillStyle = isPicked ? "#fbbf24" : "rgba(4, 47, 36, 0.62)"
  ctx.fill()

  ctx.textAlign = "center"
  ctx.textBaseline = "middle"
  ctx.font = `800 ${Math.round(size * 0.86)}px ${font}`
  ctx.fillStyle = isPicked ? "#3b1d04" : "#ffffff"
  // Capitals sit above the middle of their line
  ctx.fillText(island.letter, x, y + size * 0.05)

  if (multiplier > 1) {
    const badge = { x: x + size * 0.72, y: y - size * 0.66 }
    ctx.beginPath()
    ctx.arc(badge.x, badge.y, 15, 0, Math.PI * 2)
    ctx.fillStyle = multiplier === 3 ? "#b91c1c" : "#c2410c"
    ctx.fill()
    ctx.strokeStyle = "#ffffff"
    ctx.lineWidth = 2
    ctx.stroke()
    ctx.font = `800 17px ${font}`
    ctx.fillStyle = "#ffffff"
    ctx.fillText(`${multiplier}×`, badge.x, badge.y + 1)
  }
}
