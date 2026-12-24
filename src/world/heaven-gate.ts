import { eave, hangingLantern, moonGate } from './architecture.ts';
import { ACCENTS, M, materialsOf } from './palette.ts';
import { brush, disc, settleDusk, type Context } from './paint.ts';
import { viewOf } from './views.ts';
// The South Gate of Heaven, a round moon gate: whoever walks through it has arrived.

const SKY = 5;
const FOOT = 203;
export const GATE = { x: 384, y: 164, radius: 34, foot: FOOT };
export function paintHeavenGate(layer: Context, lit: boolean) {
  const paint = brush(layer);
  const materials = materialsOf(SKY);
  paint(318, 110, 132, FOOT - 109, M.ink);
  paint(319, 111, 130, FOOT - 110, '#8a4a52');
  for (let x = 324; x < 446; x += 9) paint(x, 111, 1, FOOT - 110, '#6b3745');
  moonGate(paint, GATE.x, GATE.y, GATE.radius);
  if (!lit) disc(paint, GATE.x, GATE.y, GATE.radius, GATE.radius, '#1c2352');
  paint(346, FOOT, 76, 1, M.goldLight);
  for (const x of [322, 438]) {
    paint(x - 1, 110, 10, FOOT - 109, M.ink);
    paint(x, 110, 8, FOOT - 109, M.red);
    paint(x, 110, 2, FOOT - 109, M.redLight);
  }
  eave(paint, GATE.x, 110, 180, 28, { bells: true, materials });
  paint(353, 70, 62, 19, M.ink);
  paint(354, 71, 60, 17, M.gold);
  paint(355, 72, 58, 15, M.redDark);
  layer.font = "bold 12px 'Songti SC', 'Noto Serif CJK TC', 'PMingLiU', serif";
  layer.textAlign = 'center';
  layer.fillStyle = M.goldLight;
  [...'南天門'].forEach((sign, k) => layer.fillText(sign, 367 + k * 17, 84.5));
  eave(paint, GATE.x, 71, 92, 17, { bells: true, materials });
  for (const x of [300, 468]) hangingLantern(paint, x, 150, 1.6, [M.red, ACCENTS[SKY][0], M.paper]);
  const lamps = lit
    ? [
        { x: GATE.x, y: GATE.y, radius: 110 },
        { x: 300, y: 150, radius: 60 },
        { x: 468, y: 150, radius: 60 },
      ]
    : [];
  const { night, dusk } = viewOf(SKY);
  settleDusk(layer, { night, amount: dusk * 0.7, lamps });
}
