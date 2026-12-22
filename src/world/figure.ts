import { cached, stamp, type Context } from './paint.ts';
// Everybody who lives here is drawn on a small grid of squares, and then smoothed.

const SIZE = 64;
export const CENTER = 32;
export const FEET = 60;
export const INK = '#1b2140';

// Every square becomes nine, and where colours meet at a slant the corner is cut (Scale3x).
function finer(cells: Uint8Array, size: number) {
  const next = new Uint8Array(size * size * 9);
  const at = (x: number, y: number) =>
    x < 0 || y < 0 || x >= size || y >= size ? 0 : cells[y * size + x];
  for (let y = 0; y < size; y++)
    for (let x = 0; x < size; x++) {
      const [a, b, c] = [at(x - 1, y - 1), at(x, y - 1), at(x + 1, y - 1)];
      const [d, e, f] = [at(x - 1, y), at(x, y), at(x + 1, y)];
      const [g, h, i] = [at(x - 1, y + 1), at(x, y + 1), at(x + 1, y + 1)];
      let block = [e, e, e, e, e, e, e, e, e];
      if (b !== h && d !== f)
        block = [
          d === b ? d : e,
          (d === b && e !== c) || (b === f && e !== a) ? b : e,
          b === f ? f : e,
          (d === b && e !== g) || (d === h && e !== a) ? d : e,
          e,
          (b === f && e !== i) || (h === f && e !== c) ? f : e,
          d === h ? d : e,
          (d === h && e !== i) || (h === f && e !== g) ? h : e,
          h === f ? f : e,
        ];
      block.forEach((color, k) => {
        next[(y * 3 + Math.floor(k / 3)) * size * 3 + x * 3 + (k % 3)] = color;
      });
    }
  return next;
}

export class Figure {
  private readonly cells = new Array<string | undefined>(SIZE * SIZE);
  dot(x: number, y: number, color: string) {
    if (x >= 0 && y >= 0 && x < SIZE && y < SIZE) this.cells[y * SIZE + x] = color;
  }
  rect(x: number, y: number, w: number, h: number, color: string) {
    for (let row = 0; row < h; row++)
      for (let column = 0; column < w; column++) this.dot(x + column, y + row, color);
  }
  part(draw: (part: Figure) => void) {
    const part = new Figure();
    draw(part);
    part.outline();
    part.cells.forEach((color, index) => {
      if (color) this.cells[index] = color;
    });
  }
  paint(ctx: Context, mirrored: boolean) {
    const palette = [...new Set(this.cells)].filter((color) => color !== undefined);
    const squares = Uint8Array.from(this.cells, (_, at) => {
      const x = at % SIZE;
      const from = mirrored ? CENTER * 2 - x : x;
      const color = from < SIZE ? this.cells[at - x + from] : undefined;
      return color === undefined ? 0 : palette.indexOf(color) + 1;
    });
    const fine = SIZE * 9;
    const canvas = document.createElement('canvas');
    canvas.width = canvas.height = fine;
    const layer = canvas.getContext('2d')!;
    const image = layer.createImageData(fine, fine);
    finer(finer(squares, SIZE), SIZE * 3).forEach((color, at) => {
      if (!color) return;
      const value = Number.parseInt(palette[color - 1].slice(1), 16);
      image.data.set([value >> 16, (value >> 8) & 255, value & 255, 255], at * 4);
    });
    layer.putImageData(image, 0, 0);
    ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(canvas, 0, 0, SIZE, SIZE);
  }
  private outline() {
    const filled = this.cells.map(Boolean);
    for (let y = 0; y < SIZE; y++)
      for (let x = 0; x < SIZE; x++) {
        const at = y * SIZE + x;
        if (filled[at]) continue;
        const touches =
          (x > 0 && filled[at - 1]) ||
          (x < SIZE - 1 && filled[at + 1]) ||
          filled[at - SIZE] ||
          filled[at + SIZE];
        if (touches) this.cells[at] = INK;
      }
  }
}

// Draws a figure with its feet at x and y. The key names everything that changes how it looks.
export function drawFigure(
  ctx: Context,
  { key, x, y, mirrored = false }: { key: string; x: number; y: number; mirrored?: boolean },
  draw: (figure: Figure) => void,
) {
  const sprite = cached(['figure', key, mirrored].join(), SIZE, SIZE, (layer) => {
    const figure = new Figure();
    draw(figure);
    figure.paint(layer, mirrored);
  });
  stamp(ctx, sprite, x - CENTER, y - FEET);
}
