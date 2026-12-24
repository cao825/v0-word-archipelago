import { BoardPainter } from "../components/board-painter"
import { BOARD_SIZE } from "../lib/constants"

it("the first resize sizes both canvases, also when the board already has that many pixels", () => {
  const layer = document.createElement("canvas")
  const canvas = Object.assign(document.createElement("canvas"), { width: BOARD_SIZE, height: BOARD_SIZE })
  const create = vi.spyOn(document, "createElement").mockReturnValueOnce(layer)
  const painter = BoardPainter.create(canvas)!
  create.mockRestore()

  painter.resize(BOARD_SIZE / 2, 2)

  expect([canvas.width, canvas.height, layer.width, layer.height]).toEqual(Array(4).fill(BOARD_SIZE))
})
