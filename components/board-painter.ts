import type { Island } from "@/lib/slices/gameSlice"
import type { Point } from "@/lib/utils/linkGeometry"
import { BOARD_SIZE, BONUS_WORD_MIN_LENGTH } from "@/lib/constants"
import type { BoardTheme } from "./board-themes"
import type { BoardIslands, IslandArt } from "./island-art"

/** Everything on the board that changes only when the player does something. */
export interface BoardScene {
  islands: Island[]
  selectedIslands: string[]
  /** The islands that can come next, marked during a round. */
  nextIslands: ReadonlySet<string>
  /** The island that was just refused. */
  refusedIsland: string | null
  theme: BoardTheme
}

/** The line around an island follows its coast. Only an island that matters right now has one. */
const MARK_MARGIN = 5
const MARK_WIDTH = 3.5
const NEXT_MARK_COLOR = "rgba(255, 255, 255, 0.95)"
const REFUSED_MARK_COLOR = "#ef4444"
/** Badges are the same on every island, in board units. */
const BADGE_RADIUS = 14
const BADGE_FONT_SIZE = 16
const NEXT_LINK_COLOR = "rgba(255, 255, 255, 0.85)"
const LINK_COLOR = "rgba(255, 255, 255, 0.35)"
const PATH_COLOR = "#fcd34d"
const LETTER_COLOR = "#ffffff"
const PICKED_LETTER_COLOR = "#3b1d04"
const GOOD_COLOR = "#a7f3d0"
const BAD_COLOR = "#fca5a5"

/** More pixels than this are not visible on any phone or laptop, and cost battery. */
const MAX_CANVAS_PIXELS = 1600
/** The sea moves slowly, so it needs fewer frames than a finger or a ripple. */
const SEA_FRAME_MS = 45
/** Long, quiet waves across the board, in board units. */
const WAVE_GAP = 40
const WAVE_HEIGHT = 4
const WAVE_LENGTH = 190
const WAVE_WIDTH = 1.5
/** Board units per second, and how far each wave starts ahead of the one above it. */
const WAVE_DRIFT = 9
const WAVE_ROW_SHIFT = 1.7
const PATH_WIDTH = 7
/** The rings of a scored word start one after the other. */
const RIPPLE_STAGGER_MS = 50
const RIPPLE_GROWTH = 0.8
const RIPPLE_MS = 450
/** How much a ring thins out while it grows. */
const RIPPLE_WIDTH = 3
const TRAIL_MS = 650
const TRAIL_WIDTH = 9
/** How strong a ring or a trail is when it starts. The board must stay readable under it. */
const MARK_STRENGTH = 0.6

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
    if (scene.theme !== this.scene?.theme) this.sea = seaGradient(this.context, scene.theme)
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
    drawSea(ctx, this.sea!, scene.theme.glint, now / 1000)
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
      ctx.globalAlpha = MARK_STRENGTH * (1 - (now - start) / TRAIL_MS)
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
      ctx.globalAlpha = MARK_STRENGTH * (1 - age)
      ctx.strokeStyle = color
      ctx.lineWidth = RIPPLE_WIDTH * (1 - age) + 1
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

    const art = scene.theme.islands
    const islands = art.forBoard(scene.islands)
    islands.drawWater?.(ctx)
    drawLinks(ctx, scene)
    for (const island of scene.islands) drawMark(ctx, island, islands, scene)
    // The islands in front cover the ones behind them, but no island covers a letter
    const backToFront = [...scene.islands].sort((a, b) => a.position.y - b.position.y)
    for (const island of backToFront) islands.draw(ctx, island, scene.selectedIslands.includes(island.id))
    for (const island of backToFront) {
      drawLetter(ctx, island, art.letter, this.font, scene.selectedIslands.includes(island.id))
    }
  }
}

function seaGradient(ctx: CanvasRenderingContext2D, { sea }: BoardTheme): CanvasGradient {
  const middle = BOARD_SIZE / 2
  const gradient = ctx.createRadialGradient(middle, middle * 0.8, 0, middle, middle, BOARD_SIZE * 0.72)
  sea.forEach((color, index) => gradient.addColorStop(index / (sea.length - 1), color))
  return gradient
}

function drawSea(ctx: CanvasRenderingContext2D, water: CanvasGradient, glint: string, seconds: number): void {
  ctx.fillStyle = water
  ctx.fillRect(0, 0, BOARD_SIZE, BOARD_SIZE)

  ctx.strokeStyle = glint
  ctx.lineWidth = WAVE_WIDTH
  for (let y = WAVE_GAP / 2; y < BOARD_SIZE; y += WAVE_GAP) {
    // Each wave is a row of half circles, up and down, that drifts to the side
    const start = -WAVE_LENGTH + ((seconds * WAVE_DRIFT + y * WAVE_ROW_SHIFT) % WAVE_LENGTH)
    ctx.beginPath()
    ctx.moveTo(start, y)
    for (let x = start; x < BOARD_SIZE; x += WAVE_LENGTH) {
      ctx.quadraticCurveTo(x + WAVE_LENGTH / 4, y - WAVE_HEIGHT * 2, x + WAVE_LENGTH / 2, y)
      ctx.quadraticCurveTo(x + (WAVE_LENGTH * 3) / 4, y + WAVE_HEIGHT * 2, x + WAVE_LENGTH, y)
    }
    ctx.stroke()
  }
}

function drawLinks(ctx: CanvasRenderingContext2D, { islands, selectedIslands, nextIslands }: BoardScene): void {
  const byId = new Map(islands.map((island) => [island.id, island]))
  const drawn = new Set<string>()
  const lastPicked = selectedIslands.at(-1)
  const picked: [Island, Island][] = []
  const others: { from: Island; to: Island; isNext: boolean }[] = []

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
      others.push({ from: island, to: other, isNext })
    }
  }

  ctx.lineCap = "butt"
  ctx.setLineDash([3, 3])
  for (const { from, to, isNext } of others) {
    ctx.beginPath()
    ctx.moveTo(from.position.x, from.position.y)
    ctx.lineTo(to.position.x, to.position.y)
    ctx.strokeStyle = isNext ? NEXT_LINK_COLOR : LINK_COLOR
    ctx.lineWidth = isNext ? 3 : 1.75
    ctx.stroke()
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

/** A line along the coast of an island that was refused, can come next or is part of the word. */
function drawMark(ctx: CanvasRenderingContext2D, island: Island, islands: BoardIslands, scene: BoardScene): void {
  const color =
    (scene.refusedIsland === island.id && REFUSED_MARK_COLOR) ||
    (scene.nextIslands.has(island.id) && NEXT_MARK_COLOR) ||
    (scene.selectedIslands.includes(island.id) && PATH_COLOR)
  if (!color) return
  islands.traceMark(ctx, island, MARK_MARGIN)
  ctx.strokeStyle = color
  ctx.lineWidth = MARK_WIDTH
  ctx.lineJoin = "round"
  ctx.stroke()
}

function drawLetter(
  ctx: CanvasRenderingContext2D,
  island: Island,
  style: IslandArt["letter"],
  font: string,
  isPicked: boolean,
): void {
  if (!island.letter) return
  const {
    position: { x, y },
    size,
    multiplier = 1,
  } = island

  ctx.textAlign = "center"
  ctx.textBaseline = "middle"
  ctx.font = `800 ${Math.round(size * style.scale)}px ${font}`
  // Capitals sit above the middle of their line
  const textY = y + size * (style.drop + 0.05)
  if (!isPicked) {
    ctx.strokeStyle = style.edgeColor
    ctx.lineWidth = size * style.edge
    ctx.lineJoin = "round"
    ctx.strokeText(island.letter, x, textY)
  }
  ctx.fillStyle = isPicked ? PICKED_LETTER_COLOR : LETTER_COLOR
  ctx.fillText(island.letter, x, textY)

  if (multiplier > 1) {
    const badge = { x: x + size * style.badge.x, y: y + size * style.badge.y }
    ctx.beginPath()
    ctx.arc(badge.x, badge.y, BADGE_RADIUS, 0, Math.PI * 2)
    ctx.fillStyle = multiplier === 3 ? "#b91c1c" : "#c2410c"
    ctx.fill()
    ctx.strokeStyle = "#ffffff"
    ctx.lineWidth = 2
    ctx.stroke()
    ctx.font = `800 ${BADGE_FONT_SIZE}px ${font}`
    ctx.fillStyle = "#ffffff"
    ctx.fillText(`${multiplier}×`, badge.x, badge.y + 1)
  }
}
