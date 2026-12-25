import type { Point } from "@/lib/utils/linkGeometry"

/**
 * What stands on the shores of the islands. Each one is drawn from its foot up, and every size in
 * here is a share of its height. Plants are small: the letter comes first.
 */
export type Plant = (ctx: CanvasRenderingContext2D, foot: Point, height: number, lean: number) => void

type Spot = readonly [x: number, y: number]

const TRUNK_COLOR = "#8a4b1c"

function stem(ctx: CanvasRenderingContext2D, foot: Point, top: Point, width: number, color = TRUNK_COLOR): void {
  ctx.beginPath()
  ctx.moveTo(foot.x, foot.y)
  ctx.quadraticCurveTo(foot.x, (foot.y * 2 + top.y * 3) / 5, top.x, top.y)
  ctx.strokeStyle = color
  ctx.lineWidth = width
  ctx.lineCap = "round"
  ctx.stroke()
}

/** Spots are shares of the height, from the foot: right and up. */
function shape(ctx: CanvasRenderingContext2D, color: string, { x, y }: Point, height: number, spots: readonly Spot[]): void {
  ctx.beginPath()
  spots.forEach(([right, up], index) => {
    if (index === 0) ctx.moveTo(x + right * height, y - up * height)
    else ctx.lineTo(x + right * height, y - up * height)
  })
  ctx.closePath()
  ctx.fillStyle = color
  ctx.fill()
}

function ball(ctx: CanvasRenderingContext2D, color: string, { x, y }: Point, height: number, [right, up]: Spot, radius: number): void {
  ctx.beginPath()
  ctx.arc(x + right * height, y - up * height, radius * height, 0, Math.PI * 2)
  ctx.fillStyle = color
  ctx.fill()
}

const FRONDS: readonly Spot[] = [
  [-0.72, -0.2],
  [-0.5, 0.3],
  [0.5, 0.3],
  [0.72, -0.2],
  [0.1, -0.45],
]
const FROND_BEND = 0.36
const FROND_UNDERSIDE = 0.02
/** How thick the stems are. */
const STEM = { palm: 0.17, tree: 0.16, pole: 0.1, stalk: 0.14 }
/** Where the stem of a round tree ends in its crown. */
const CROWN_START = 0.7
const CROWN_BALL = 0.36

export const palm =
  (frond: string): Plant =>
  (ctx, foot, height, lean) => {
    const top = { x: foot.x + lean, y: foot.y - height }
    stem(ctx, foot, top, height * STEM.palm)
    ctx.fillStyle = frond
    for (const [right, up] of FRONDS) {
      const tip = { x: top.x + right * height, y: top.y - up * height }
      const middle = top.x + (right * height) / 2
      ctx.beginPath()
      ctx.moveTo(top.x, top.y)
      ctx.quadraticCurveTo(middle, tip.y - height * FROND_BEND, tip.x, tip.y)
      ctx.quadraticCurveTo(middle, tip.y - height * FROND_UNDERSIDE, top.x, top.y)
      ctx.fill()
    }
  }

/** A round crown of three balls, lit from the left. */
const roundTree =
  (dark: string, middle: string, light: string): Plant =>
  (ctx, foot, height, lean) => {
    stem(ctx, foot, { x: foot.x + lean / 2, y: foot.y - height * CROWN_START }, height * STEM.tree)
    const base = { x: foot.x + lean / 2, y: foot.y }
    ball(ctx, dark, base, height, [0.26, 0.82], CROWN_BALL)
    ball(ctx, middle, base, height, [-0.26, 0.84], CROWN_BALL)
    ball(ctx, light, base, height, [0, 1.1], CROWN_BALL)
  }

export const blossom = roundTree("#d9588a", "#f08fb4", "#ffd0e0")
export const leafyTree = roundTree("#a83220", "#e0702a", "#f5ab3d")

const FIR: readonly (readonly Spot[])[] = [
  [
    [-0.48, 0.15],
    [0, 0.85],
    [0.48, 0.15],
  ],
  [
    [-0.36, 0.6],
    [0, 1.3],
    [0.36, 0.6],
  ],
]

const fir = (ctx: CanvasRenderingContext2D, foot: Point, height: number, color: string): void => {
  stem(ctx, foot, { x: foot.x, y: foot.y - height * 0.2 }, height * STEM.tree)
  for (const part of FIR) shape(ctx, color, foot, height, part)
}

export const snowyPine: Plant = (ctx, foot, height) => {
  fir(ctx, foot, height, "#2d6655")
  for (const [low, high, half] of [
    [0.52, 0.85, 0.23],
    [0.95, 1.3, 0.18],
  ]) {
    shape(ctx, "#ffffff", foot, height, [
      [-half, low],
      [0, high],
      [half, low],
      [0, low + 0.08],
    ])
  }
}

export const christmasTree: Plant = (ctx, foot, height) => {
  fir(ctx, foot, height, "#1f8a50")
  ball(ctx, "#ff5a4f", foot, height, [-0.2, 0.3], 0.1)
  ball(ctx, "#ffd84a", foot, height, [0.18, 0.42], 0.1)
  ball(ctx, "#6fd3ff", foot, height, [-0.1, 0.76], 0.09)
  ball(ctx, "#ffd84a", foot, height, [0, 1.32], 0.14)
}

/** A striped sunshade on a pole. */
export const sunshade: Plant = (ctx, foot, height, lean) => {
  const base = { x: foot.x + lean, y: foot.y }
  stem(ctx, foot, { x: base.x, y: foot.y - height }, height * STEM.pole, "#fff7e6")
  const edge = [-0.62, -0.21, 0.21, 0.62]
  for (let index = 0; index < 3; index++) {
    shape(ctx, index === 1 ? "#ffffff" : "#e8443f", base, height, [
      [edge[index], 0.72],
      [edge[index] * 0.6, 1.02],
      [0, 1.2],
      [edge[index + 1] * 0.6, 1.02],
      [edge[index + 1], 0.72],
    ])
  }
}

export const pumpkin: Plant = (ctx, foot, height) => {
  stem(ctx, { x: foot.x, y: foot.y - height * 0.6 }, { x: foot.x + height * 0.1, y: foot.y - height * 0.92 }, height * STEM.stalk, "#5e8a3a")
  ball(ctx, "#c9560f", foot, height, [-0.24, 0.36], 0.34)
  ball(ctx, "#c9560f", foot, height, [0.24, 0.36], 0.34)
  ball(ctx, "#f28a22", foot, height, [0, 0.36], 0.36)
  for (const side of [-1, 1]) {
    shape(ctx, "#2a1408", foot, height, [
      [side * 0.08, 0.4],
      [side * 0.18, 0.58],
      [side * 0.28, 0.4],
    ])
  }
  shape(ctx, "#2a1408", foot, height, [
    [-0.24, 0.28],
    [0.24, 0.28],
    [0, 0.12],
  ])
}
