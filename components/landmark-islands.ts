import type { Island } from "@/lib/slices/gameSlice"
import type { IslandArt } from "./island-art"

/**
 * The islands of the landmark theme. Each kind has a coast, colours and a landmark of its own, and no two
 * islands of a board share a kind, so a player can tell them apart without reading the letters.
 *
 * Landmarks are drawn for an island of UNIT size around 0, 0. They stand at the back of the island,
 * because the letter takes the front.
 */
type Draw = (ctx: CanvasRenderingContext2D) => void

export interface IslandKind {
  name: string
  /** The coast's distance from the middle as a share of the island's size, clockwise from the right. An even number, so that it can be turned round. */
  coast: readonly number[]
  /** Straight cliffs instead of soft bends. */
  isRocky?: boolean
  /** The beach, the side of the land that faces the player, and the ground on top. */
  beach: string
  cliff: string
  ground: string
  /** Lies on the ground, under the landmark and the letter, and is cut off at its edge. */
  field?: Draw
  landmark: Draw
}

const UNIT = 40
/** Shares of the island's size. */
const GROUND_REACH = 0.86
const CLIFF_HEIGHT = 0.13
const SHALLOWS_REACH = 1.24
const SHALLOWS_COLOR = "rgba(140, 226, 226, 0.26)"
/** The line around an island sits a little lower than the coast, to go round the cliff as well. */
const MARK_DROP = 0.07
const PICKED_DISC = 0.54
const PICKED_COLOR = "#fcd34d"
/** The letter stands on the front of its island, so that the landmark behind it stays in view. */
const LETTER = { drop: 0.24, scale: 0.92, edge: 0.2, edgeColor: "#14202b", badge: { x: 0.78, y: 0.42 } }
/** How much the coasts of one kind differ from island to island. */
const COAST_JITTER = 0.06

type Spot = readonly [x: number, y: number]

function shape(ctx: CanvasRenderingContext2D, color: string, ...spots: Spot[]): void {
  ctx.beginPath()
  spots.forEach(([x, y], index) => (index === 0 ? ctx.moveTo(x, y) : ctx.lineTo(x, y)))
  ctx.closePath()
  ctx.fillStyle = color
  ctx.fill()
}

function oval(ctx: CanvasRenderingContext2D, color: string, x: number, y: number, width: number, height = width): void {
  ctx.beginPath()
  ctx.ellipse(x, y, width, height, 0, 0, Math.PI * 2)
  ctx.fillStyle = color
  ctx.fill()
}

function line(ctx: CanvasRenderingContext2D, color: string, width: number, ...spots: Spot[]): void {
  ctx.beginPath()
  spots.forEach(([x, y], index) => (index === 0 ? ctx.moveTo(x, y) : ctx.lineTo(x, y)))
  ctx.strokeStyle = color
  ctx.lineWidth = width
  ctx.lineCap = "round"
  ctx.lineJoin = "round"
  ctx.stroke()
}

function palm(ctx: CanvasRenderingContext2D, x: number, y: number, height: number, lean: number): void {
  const top: Spot = [x + lean, y - height]
  ctx.beginPath()
  ctx.moveTo(x, y)
  ctx.quadraticCurveTo(x, y - height * 0.6, ...top)
  ctx.strokeStyle = "#8a5a2b"
  ctx.lineWidth = 3.4
  ctx.lineCap = "round"
  ctx.stroke()
  for (const [dx, dy, color] of [
    [-17, 5, "#1f7a3a"],
    [17, 5, "#1f7a3a"],
    [-13, -6, "#2f9e44"],
    [13, -6, "#2f9e44"],
    [-6, 12, "#2f9e44"],
    [8, 11, "#1f7a3a"],
  ] as const) {
    ctx.beginPath()
    ctx.moveTo(...top)
    ctx.quadraticCurveTo(top[0] + dx * 0.5, top[1] + dy - 9, top[0] + dx, top[1] + dy)
    ctx.quadraticCurveTo(top[0] + dx * 0.5, top[1] + dy - 1, ...top)
    ctx.fillStyle = color
    ctx.fill()
  }
}

function pine(ctx: CanvasRenderingContext2D, x: number, y: number, height: number, [lit, dark]: [string, string]): void {
  line(ctx, "#5b3a1e", 3, [x, y], [x, y - 5])
  const half = height * 0.3
  for (const [bottom, width] of [
    [0.12, 1],
    [0.42, 0.75],
  ]) {
    const low = y - height * bottom
    const top = low - height * 0.58
    shape(ctx, lit, [x - half * width, low], [x, top], [x, low])
    shape(ctx, dark, [x + half * width, low], [x, top], [x, low])
  }
}

function roundTree(ctx: CanvasRenderingContext2D, x: number, y: number, size: number, [lit, dark]: [string, string]): void {
  line(ctx, "#5b3a1e", 3, [x, y], [x, y - size])
  oval(ctx, dark, x, y - size * 1.6, size)
  oval(ctx, lit, x - size * 0.22, y - size * 1.8, size * 0.72)
}

function house(ctx: CanvasRenderingContext2D, x: number, y: number, size: number, roof: string): void {
  shape(ctx, "#fff4dc", [x - size, y], [x - size, y - size], [x + size, y - size], [x + size, y])
  shape(ctx, "#d9c4a0", [x + size * 0.3, y], [x + size * 0.3, y - size], [x + size, y - size], [x + size, y])
  shape(ctx, roof, [x - size * 1.3, y - size * 0.9], [x - size * 0.5, y - size * 2], [x + size * 0.6, y - size * 2], [x + size * 1.3, y - size * 0.9])
  shape(ctx, "#5b3a1e", [x - size * 0.55, y], [x - size * 0.55, y - size * 0.6], [x - size * 0.1, y - size * 0.6], [x - size * 0.1, y])
}

function mushroom(ctx: CanvasRenderingContext2D, x: number, y: number, size: number): void {
  line(ctx, "#fbeedb", size * 0.55, [x, y], [x, y - size])
  ctx.beginPath()
  ctx.ellipse(x, y - size, size, size * 0.95, 0, Math.PI, Math.PI * 2)
  ctx.closePath()
  ctx.fillStyle = "#d62f3a"
  ctx.fill()
  oval(ctx, "#fff5f0", x - size * 0.4, y - size * 1.35, size * 0.2)
  oval(ctx, "#fff5f0", x + size * 0.2, y - size * 1.6, size * 0.19)
  oval(ctx, "#fff5f0", x + size * 0.55, y - size * 1.2, size * 0.15)
}

export const ISLAND_KINDS: readonly IslandKind[] = [
  {
    name: "palm beach",
    coast: [1.12, 1, 0.86, 0.84, 0.92, 1.06, 1.12, 0.98, 0.86, 0.84, 0.9, 1.04],
    beach: "#fff0c9",
    cliff: "#c99a55",
    ground: "#f3d28c",
    landmark: (ctx) => {
      palm(ctx, -13, -10, 30, -7)
      palm(ctx, 11, -12, 23, 9)
    },
  },
  {
    name: "pine forest",
    coast: [1.02, 0.9, 1.04, 0.92, 1.02, 0.9, 1.04, 0.92, 1, 0.9, 1.02, 0.94],
    beach: "#8f8a72",
    cliff: "#4b4a3c",
    ground: "#2f6b45",
    landmark: (ctx) => {
      const greens: [string, string] = ["#2c8a57", "#144a31"]
      pine(ctx, 0, -14, 36, greens)
      pine(ctx, -20, -8, 32, greens)
      pine(ctx, 20, -8, 30, greens)
    },
  },
  {
    name: "volcano",
    coast: [1.08, 0.86, 1.02, 0.84, 1, 0.88, 1.08, 0.86, 0.96, 0.84, 0.98, 0.88],
    isRocky: true,
    beach: "#6b6265",
    cliff: "#2a2326",
    ground: "#4a4145",
    landmark: (ctx) => {
      shape(ctx, "#7a6a6c", [-29, -4], [-9, -42], [2, -42], [2, -4])
      shape(ctx, "#352c30", [29, -4], [10, -42], [1, -42], [1, -4])
      shape(ctx, "#ff7a2f", [-9, -42], [10, -42], [6, -35], [8, -22], [2, -30], [-3, -16], [-5, -33])
      shape(ctx, "#ffc24a", [-9, -42], [10, -42], [5, -38], [-5, -38])
    },
  },
  {
    name: "snowy peak",
    coast: [0.98, 1.08, 0.9, 1, 0.92, 1.08, 0.96, 0.98, 0.88, 1, 0.9, 1],
    isRocky: true,
    beach: "#e8f4fb",
    cliff: "#6f93ad",
    ground: "#a9c9dd",
    landmark: (ctx) => {
      shape(ctx, "#7f9db3", [-31, -4], [-13, -34], [0, -4])
      shape(ctx, "#8fabc0", [-16, -4], [7, -46], [7, -4])
      shape(ctx, "#587891", [32, -4], [7, -46], [7, -4])
      shape(ctx, "#ffffff", [-4, -26], [7, -46], [18, -28], [12, -31], [7, -24], [2, -30])
      shape(ctx, "#ffffff", [-19, -24], [-13, -34], [-7, -21], [-13, -25])
    },
  },
  {
    name: "lighthouse",
    coast: [0.92, 0.86, 0.96, 1.06, 0.96, 0.86, 0.9, 1.02, 0.92, 0.86, 1.04, 1.06],
    isRocky: true,
    beach: "#b9bcb8",
    cliff: "#62686b",
    ground: "#6fae5a",
    landmark: (ctx) => {
      house(ctx, -14, -10, 8, "#46627a")
      shape(ctx, "#ffffff", [5, -8], [8, -42], [20, -42], [23, -8])
      shape(ctx, "#d62f3a", [5.6, -14], [6.4, -23], [21.6, -23], [22.4, -14])
      shape(ctx, "#d62f3a", [7.1, -31], [7.7, -38], [20.3, -38], [20.9, -31])
      shape(ctx, "#ffd65c", [9.5, -42], [9.5, -49], [18.5, -49], [18.5, -42])
      shape(ctx, "#2f3e4a", [7, -49], [14, -56], [21, -49])
    },
  },
  {
    name: "village",
    coast: [1.08, 1.02, 0.94, 0.98, 1.04, 1.02, 0.96, 0.88, 0.96, 1.02, 0.96, 0.98],
    beach: "#f6dfae",
    cliff: "#a97a45",
    ground: "#86c25a",
    landmark: (ctx) => {
      house(ctx, 1, -20, 9, "#c94f36")
      house(ctx, -20, -9, 8.5, "#e07b39")
      house(ctx, 21, -9, 8.5, "#a83d4a")
    },
  },
  {
    name: "lagoon",
    coast: [1.08, 1.1, 1.02, 1.06, 1.08, 1.04, 1.08, 1.1, 1.02, 1, 1.02, 1.06],
    beach: "#fff3d6",
    cliff: "#d1ab6c",
    ground: "#f2dba4",
    field: (ctx) => {
      oval(ctx, "#7fe0d2", 0, 8, 29, 24)
      oval(ctx, "#35b8bd", 0, 9, 25, 20)
    },
    landmark: (ctx) => {
      palm(ctx, 21, -16, 21, 5)
      oval(ctx, "#c98b63", -20, -22, 7, 5)
      oval(ctx, "#e0a87d", -21, -24, 5, 3)
    },
  },
  {
    name: "windmill farm",
    coast: [0.98, 1.04, 0.98, 0.92, 0.98, 1.06, 1, 0.92, 0.96, 0.98, 0.96, 0.9],
    beach: "#cdb173",
    cliff: "#8a6430",
    ground: "#e9bd45",
    field: (ctx) => {
      for (let x = -52; x < 60; x += 11) line(ctx, "#c8932b", 4, [x, 44], [x + 14, -44])
    },
    landmark: (ctx) => {
      shape(ctx, "#fff4dc", [-12, -6], [-7, -34], [0, -34], [0, -6])
      shape(ctx, "#d5bd97", [12, -6], [7, -34], [0, -34], [0, -6])
      shape(ctx, "#a83d2f", [-10, -33], [0, -43], [10, -33])
      for (const [x, y] of [
        [16, -14],
        [14, 16],
        [-16, 14],
        [-14, -16],
      ]) {
        line(ctx, "#6d4523", 2, [0, -35], [x, -35 + y])
        line(ctx, "#fffaf0", 5, [x * 0.45, -35 + y * 0.45], [x, -35 + y])
      }
    },
  },
  {
    name: "desert",
    coast: [1.14, 1.02, 0.86, 0.84, 0.88, 1, 1.12, 1, 0.88, 0.86, 0.88, 1.02],
    isRocky: true,
    beach: "#f2b06a",
    cliff: "#8f4322",
    ground: "#dd8443",
    landmark: (ctx) => {
      shape(ctx, "#b9552b", [-31, -4], [-25, -31], [-3, -33], [4, -4])
      shape(ctx, "#8f3f22", [-9, -4], [-9, -32], [-3, -33], [4, -4])
      line(ctx, "#e59a62", 2.4, [-27, -21], [-4, -22])
      line(ctx, "#2f8f57", 6, [18, -6], [18, -33])
      line(ctx, "#2f8f57", 4.5, [18, -16], [27, -17], [27, -25])
      line(ctx, "#2f8f57", 4.5, [18, -20], [10, -21], [10, -28])
    },
  },
  {
    name: "temple ruins",
    coast: [1.02, 0.96, 1.04, 1.04, 0.96, 1.02, 1.02, 0.94, 0.98, 0.98, 0.94, 1.02],
    isRocky: true,
    beach: "#ddd6c0",
    cliff: "#857c66",
    ground: "#a3b37a",
    landmark: (ctx) => {
      shape(ctx, "#cfc5ab", [-29, -6], [-29, -11], [29, -11], [29, -6])
      for (const x of [-22, -7, 8]) {
        line(ctx, "#fbf5e6", 6, [x, -13], [x, -33])
        line(ctx, "#c2b697", 2, [x + 2.4, -13], [x + 2.4, -33])
      }
      line(ctx, "#fbf5e6", 6, [23, -13], [23, -20])
      shape(ctx, "#efe6d0", [-29, -34], [-29, -39], [15, -39], [15, -34])
      shape(ctx, "#d8cdb2", [-29, -39], [-7, -49], [15, -39])
    },
  },
  {
    name: "cherry blossom",
    coast: [0.98, 1.06, 1, 0.9, 1, 1.06, 0.98, 0.94, 1, 0.9, 1, 0.94],
    beach: "#ffe3e3",
    cliff: "#a8687d",
    ground: "#f0a3bd",
    landmark: (ctx) => {
      const pinks: [string, string] = ["#ffd9e6", "#e0608f"]
      roundTree(ctx, 14, -11, 11, pinks)
      roundTree(ctx, -13, -9, 14, pinks)
    },
  },
  {
    name: "flower meadow",
    coast: [1, 1, 1.02, 1.02, 1.02, 1, 1, 0.98, 0.98, 0.98, 0.98, 0.98],
    beach: "#f7e7a8",
    cliff: "#7f8f3a",
    ground: "#a7d948",
    landmark: (ctx) => {
      for (const [x, y, color] of [
        [-24, -8, "#e8437a"],
        [-13, -19, "#ffffff"],
        [0, -14, "#8a4fd0"],
        [12, -22, "#e8437a"],
        [24, -10, "#ffffff"],
        [-1, -27, "#ff8a1f"],
      ] as const) {
        line(ctx, "#3f8f2f", 2.4, [x, y + 8], [x, y])
        for (const [dx, dy] of [
          [-4, 0],
          [4, 0],
          [0, -4],
          [0, 4],
        ])
          oval(ctx, color, x + dx, y + dy, 3.6)
        oval(ctx, "#ffd23f", x, y, 2.8)
      }
    },
  },
  {
    name: "pirate cove",
    coast: [1.12, 1.06, 0.9, 0.72, 0.9, 1.06, 1.1, 1, 0.9, 0.88, 0.9, 1],
    beach: "#d9b98a",
    cliff: "#6d4a2c",
    ground: "#a9804f",
    landmark: (ctx) => {
      line(ctx, "#4a2f1a", 3.4, [-6, -10], [-6, -52])
      shape(ctx, "#1d1f27", [-5, -51], [22, -47], [18, -38], [22, -29], [-5, -31])
      oval(ctx, "#ffffff", 7, -42, 5, 4.4)
      line(ctx, "#ffffff", 2, [2, -34], [12, -37])
      line(ctx, "#ffffff", 2, [2, -37], [12, -34])
      shape(ctx, "#7a4a22", [11, -8], [11, -19], [31, -19], [31, -8])
      shape(ctx, "#ffd23f", [11, -19], [15, -24], [27, -24], [31, -19])
      shape(ctx, "#ffd23f", [19, -8], [19, -19], [23, -19], [23, -8])
    },
  },
  {
    name: "harbour",
    coast: [0.88, 0.94, 1.04, 1, 1.06, 1.1, 1.06, 1.02, 0.98, 0.9, 0.84, 0.84],
    beach: "#e9d3a0",
    cliff: "#8a6a42",
    ground: "#4fa99a",
    landmark: (ctx) => {
      house(ctx, -17, -11, 9, "#2f5d8a")
      line(ctx, "#8a5a2b", 5, [8, -8], [30, -14])
      line(ctx, "#4a2f1a", 2.4, [19, -16], [19, -52])
      shape(ctx, "#ffffff", [21, -50], [21, -23], [37, -23])
      shape(ctx, "#f08a3c", [17, -45], [17, -23], [5, -23])
      shape(ctx, "#9c3327", [3, -20], [37, -20], [31, -11], [9, -11])
    },
  },
  {
    name: "mushroom isle",
    coast: [1, 1.08, 0.98, 1.08, 0.98, 1.02, 0.92, 1.02, 0.92, 1.02, 0.92, 1.02],
    beach: "#c9b6dc",
    cliff: "#4c3568",
    ground: "#7d5fa5",
    landmark: (ctx) => {
      mushroom(ctx, 21, -8, 11)
      mushroom(ctx, -6, -11, 18)
      mushroom(ctx, -27, -4, 8)
    },
  },
  {
    name: "autumn wood",
    coast: [1.06, 0.96, 0.9, 0.98, 1.06, 0.98, 0.94, 1.02, 0.94, 0.88, 0.96, 1.04],
    beach: "#e6c795",
    cliff: "#6f3b22",
    ground: "#b0693a",
    landmark: (ctx) => {
      roundTree(ctx, 1, -15, 12, ["#ffc145", "#d98a1c"])
      roundTree(ctx, -21, -8, 11, ["#f2703a", "#b83a20"])
      roundTree(ctx, 21, -8, 11, ["#e2483a", "#93232a"])
    },
  },
]

/** A fixed number from 0 to 1 for a seed, so that an island looks the same in every frame. */
const noise = (seed: number): number => {
  const value = Math.sin(seed * 12.9898) * 43758.5453
  return value - Math.floor(value)
}

const seedOf = ({ position: { x, y } }: Island): number => x * 0.13 + y * 0.07

/** The kind of each island. A board of up to as many islands as there are kinds never repeats one. */
export function kindsOf(islands: readonly Island[]): Map<string, IslandKind> {
  const count = ISLAND_KINDS.length
  const seed = Math.floor(islands.reduce((sum, { position }) => sum + position.x * 7 + position.y * 3, 0))
  // An odd step visits every one of the 16 kinds before it repeats
  const step = 1 + 2 * Math.floor(noise(seed) * (count / 2))
  return new Map(islands.map(({ id }, index) => [id, ISLAND_KINDS[(seed + index * step) % count]]))
}

/** Half of the islands of a kind face the other way. */
const isTurned = (island: Island): boolean => noise(seedOf(island)) < 0.5

/** Adds an island's coast to the path. Reach is a share of the island's size, and margin adds board units all round. */
function addCoast(
  ctx: CanvasRenderingContext2D,
  island: Island,
  { coast, isRocky }: IslandKind,
  reach: number,
  { margin = 0, drop = 0 } = {},
): void {
  const { position, size } = island
  const count = coast.length
  const seed = seedOf(island)
  const spots = coast.map((_, index): Spot => {
    const share = coast[isTurned(island) ? (count + count / 2 - index) % count : index]
    const radius = size * reach * share * (1 + (noise(seed + index + 1) - 0.5) * COAST_JITTER) + margin
    const angle = (index / count) * Math.PI * 2
    return [position.x + Math.cos(angle) * radius, position.y + Math.sin(angle) * radius + drop]
  })
  if (isRocky) {
    spots.forEach(([x, y], index) => (index === 0 ? ctx.moveTo(x, y) : ctx.lineTo(x, y)))
  } else {
    const between = ([ax, ay]: Spot, [bx, by]: Spot): Spot => [(ax + bx) / 2, (ay + by) / 2]
    ctx.moveTo(...between(spots[count - 1], spots[0]))
    spots.forEach((spot, index) => ctx.quadraticCurveTo(...spot, ...between(spot, spots[(index + 1) % count])))
  }
  ctx.closePath()
}

function drawKind(ctx: CanvasRenderingContext2D, island: Island, kind: IslandKind, isPicked: boolean): void {
  const { position, size } = island
  const land = (color: string, reach: number, drop: number) => {
    ctx.beginPath()
    addCoast(ctx, island, kind, reach, { drop })
    ctx.fillStyle = color
    ctx.fill()
  }

  land(kind.cliff, 1, size * CLIFF_HEIGHT)
  land(kind.beach, 1, 0)
  land(kind.ground, GROUND_REACH, 0)

  ctx.save()
  ctx.translate(position.x, position.y)
  ctx.scale((size / UNIT) * (isTurned(island) ? -1 : 1), size / UNIT)
  if (kind.field) {
    ctx.save()
    // The path is still the edge of the ground, which was drawn last
    ctx.clip()
    kind.field(ctx)
    ctx.restore()
  }
  kind.landmark(ctx)
  ctx.restore()

  if (isPicked) oval(ctx, PICKED_COLOR, position.x, position.y + size * LETTER.drop, size * PICKED_DISC)
}

export const landmarkIslands: IslandArt = {
  letter: LETTER,
  forBoard: (islands) => {
    const kinds = kindsOf(islands)
    return {
      // One flat colour, so that islands close together share their shallow water
      drawWater: (ctx) => {
        ctx.beginPath()
        for (const island of islands) addCoast(ctx, island, kinds.get(island.id)!, SHALLOWS_REACH)
        ctx.fillStyle = SHALLOWS_COLOR
        ctx.fill()
      },
      traceMark: (ctx, island, margin) => {
        ctx.beginPath()
        addCoast(ctx, island, kinds.get(island.id)!, 1, { margin, drop: island.size * MARK_DROP })
      },
      draw: (ctx, island, isPicked) => drawKind(ctx, island, kinds.get(island.id)!, isPicked),
    }
  },
}
