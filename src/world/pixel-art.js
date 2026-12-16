// Shared, integer-grid artwork. Animation is quantized into deliberate sprite poses.
export function pixelBrush(ctx) {
  return (x, y, w, h, color) => {
    ctx.fillStyle = color;
    ctx.fillRect(
      Math.round(x),
      Math.round(y),
      Math.max(0, Math.round(w)),
      Math.max(0, Math.round(h)),
    );
  };
}

export function pixelLine(r, x, y, toX, toY, color, width = 1) {
  const dx = toX - x;
  const dy = toY - y;
  const length = Math.max(1, Math.ceil(Math.abs(dx)), Math.ceil(Math.abs(dy)));
  if (Math.round(y) === Math.round(toY)) {
    r(Math.min(x, toX), y, Math.abs(dx) + width, width, color);
    return;
  }
  if (Math.round(x) === Math.round(toX)) {
    r(x, Math.min(y, toY), width, Math.abs(dy) + width, color);
    return;
  }
  for (let i = 0; i <= length; i++) {
    const distance = i / length;
    r(x + dx * distance, y + dy * distance, width, width, color);
  }
}

export function drawGlow(ctx, x, y, P, size = 1) {
  const r = pixelBrush(ctx);
  // Stepped octagons avoid square light patches while retaining the pixel grid.
  for (const [dy, inset, height] of [
    [-12, 7, 3],
    [-9, 10, 3],
    [-6, 12, 12],
    [6, 10, 3],
    [9, 7, 3],
  ]) {
    r(x - inset * size, y + dy * size, inset * 2 * size, height * size, 'rgba(255,191,102,.035)');
  }
  r(x - 6 * size, y - 4 * size, 12 * size, 8 * size, 'rgba(255,207,128,.045)');
  r(x - 4 * size, y - 6 * size, 8 * size, 12 * size, 'rgba(255,207,128,.045)');
  r(x - 3 * size, y - 3 * size, 6 * size, 6 * size, 'rgba(255,224,160,.07)');
}

export const RAIL_GAP_WIDTH = 58;
const deckHeight = 207;
const leafLength = RAIL_GAP_WIDTH / 2;

function drawHinge(r, x, P, locked) {
  r(x - 3, deckHeight + 7, 7, 12, P.deep);
  r(x - 2, deckHeight + 8, 5, 9, '#527173');
  r(x - 2, deckHeight + 8, 2, 8, '#82a499');
  r(x - 3, deckHeight + 10, 7, 3, P.brick);
  r(x - 2, deckHeight + 10, 5, 1, P.stone);
  r(x - 1, deckHeight + 11, 3, 2, locked ? '#a8ccaa' : '#674f4f');
}

export function drawGapHinges(ctx, x, P) {
  const r = pixelBrush(ctx);
  for (const [pivot, side] of [
    [x, 1],
    [x + RAIL_GAP_WIDTH, -1],
  ]) {
    pixelLine(r, pivot, deckHeight + 8, pivot + side * 7, deckHeight + 27, P.deep, 3);
    pixelLine(r, pivot + side, deckHeight + 9, pivot + side * 7, deckHeight + 25, '#698a85');
    drawHinge(r, pivot, P, false);
  }
}

function drawBridgeLeaf(r, x, side, angle, P) {
  const cosine = Math.cos(angle);
  const sine = Math.sin(angle);
  const point = (dx, dy) => [
    x + side * (dx * cosine - dy * sine),
    deckHeight + dx * sine + dy * cosine,
  ];
  const beam = (fromX, fromY, toX, toY, color, width = 1) =>
    pixelLine(r, ...point(fromX, fromY), ...point(toX, toY), color, width);
  // The brace tapers to the center joint so both halves can fold beneath the trestle.
  beam(0, 16, leafLength - 1, 7, P.deep, 3);
  beam(0, 16, leafLength - 2, 7, '#658783');
  for (const [i, offset] of [2, 11, 20].entries()) {
    beam(offset, 3, offset + 7, 14 - i * 3, P.deep, 3);
    beam(offset, 3, offset + 7, 13 - i * 3, '#769790');
    const [px, py] = point(offset, 5);
    r(px, py, 2, 2, P.stone);
  }
  beam(0, 2, leafLength - 1, 2, P.deep, 5);
  beam(0, 4, leafLength - 1, 4, P.wood, 2);
  beam(0, 2, leafLength - 1, 2, P.brick);
  beam(0, 0, leafLength - 1, 0, P.edge, 2);
  for (const offset of [3, 12, 21]) {
    const [px, py] = point(offset, 3);
    r(px, py, 2, 1, P.cream);
  }
}

export function drawRepairSpan(ctx, x, P, { age = 1, reduced = false } = {}) {
  const r = pixelBrush(ctx);
  // The nearer leaf leads. Both seat before the locomotive's first wheel reaches them.
  const settled = reduced || age >= 0.28;
  for (const [pivot, side, delay] of [
    [x, 1, 0],
    [x + RAIL_GAP_WIDTH, -1, 0.035],
  ]) {
    const lift = settled ? 1 : Math.min(1, Math.max(0, (age - delay) / 0.245));
    drawBridgeLeaf(r, pivot, side, 1.32 * (1 - lift) ** 2, P);
    drawHinge(r, pivot, P, settled);
  }
  if (settled) {
    r(x + leafLength - 4, deckHeight + 2, 9, 5, '#95785e');
    r(x + leafLength - 3, deckHeight + 3, 7, 2, '#aac9a0');
    r(x + leafLength - 2, deckHeight, 6, 2, P.cream);
  }
  if (reduced || age >= 0.57) return;
  for (let i = 0; i < 12; i++) {
    const phase = Math.max(0, (age - (i % 4) * 0.012) / 0.57);
    const distance = (i - 5.5) * (3 + phase * 4);
    const y = deckHeight + 25 - Math.sin(phase * Math.PI) * (7 + ((i * 7) % 15));
    r(x + leafLength + distance, y, i % 3 ? 2 : 3, 1, i % 3 ? '#a6c5bc8c' : '#e5dcbaac');
  }
  if (settled && age < 0.41) {
    const reach = 2 + (age - 0.28) * 28;
    r(x + leafLength - reach, deckHeight - 4, reach * 2, 1, '#ffe1a9b9');
    r(x + leafLength, deckHeight - 6, 1, 5, '#fff1c4cd');
  }
}

export function drawCloud(ctx, x, y, w, P) {
  const r = pixelBrush(ctx);
  // Uneven lobes, a bright upper rim and a quiet underside.
  r(x + 12, y, w * 0.32, 3, P.cloud);
  r(x + 7, y + 3, w - 23, 4, P.cloud);
  r(x + 2, y + 7, w - 7, 4, P.cloud);
  r(x, y + 11, w, 3, P.far);
  r(x + 7, y + 14, w - 17, 2, P.far);
  r(x + 14, y, w * 0.22, 1, P.mist);
  r(x + 8, y + 4, 10, 1, P.mist);
  r(x + w - 19, y + 5, 9, 2, P.cloud);
}

export function drawSky(ctx, { time = 0, reduced = false, camera = 0, height = 288 } = {}, P) {
  const r = pixelBrush(ctx),
    t = reduced ? 0 : time;
  r(0, 0, 480, height, P.sky);
  // Broad color bands keep the sky calm behind the detailed foreground.
  r(0, 156, 480, Math.max(0, height - 156), P.far);
  for (let i = 0; i < 48; i++) {
    const x = (((i * 83 + 17 - Math.round(camera * 0.015)) % 480) + 480) % 480;
    const y = 12 + ((i * 37) % 132);
    const bright = i % 9 === 0 && Math.floor(t * 0.65 + i) % 5 === 0;
    r(x, y, 1, 1, i % 4 === 0 ? P.mist : P.cloud);
    if (bright) {
      r(x - 1, y, 3, 1, P.mist);
      r(x, y - 1, 1, 3, P.mist);
    }
  }
  const mx = 408 - Math.round((camera * 0.012) % 120),
    my = 35;
  drawGlow(ctx, mx, my, P, 2);
  for (let y = -13; y <= 13; y++) {
    for (let x = -13; x <= 13; x++) {
      if (x * x + y * y <= 169 && (x - 5) * (x - 5) + (y + 4) * (y + 4) > 144)
        r(mx + x, my + y, 1, 1, x < -6 ? P.cream : P.gold);
    }
  }
  // Layered peaks establish distance without competing with destination silhouettes.
  for (let i = -1; i < 8; i++) {
    const x = i * 83 - Math.round((camera * 0.08) % 83),
      y = 142 + (i % 3) * 9;
    r(x, y, 88, 47, P.far);
    r(x + 12, y - 13, 56, 13, P.far);
    r(x + 25, y - 27, 28, 14, P.far);
    r(x + 31, y - 34, 15, 7, P.far);
  }
}

export function drawTree(ctx, x, y, P, grand = false) {
  const r = pixelBrush(ctx),
    shift = grand ? -4 : 0;
  r(x + 2, y + 25, 16, 2, P.deep);
  r(x + 7, y + 9, 4, 17, P.deep);
  r(x + 8, y + 10, 2, 15, P.wood);
  r(x + 4, y + 13, 4, 3, P.wood);
  r(x + 10, y + 9, 5, 3, P.wood);
  r(x - 2 + shift, y + 9, 23 - shift * 2, 8, P.deep);
  r(x + 1 + shift, y + 3, 17 - shift * 2, 15, P.grass);
  r(x + 5, y - 1 + shift, 10, 6 - shift, P.grass);
  r(x - 1 + shift, y + 8, 9, 6, P.grass);
  r(x + 16, y + 7, 5 - shift, 7, P.grass);
  r(x + 3, y + 4, 8, 3, P.leaf);
  r(x + 7, y, 6, 3, P.leaf);
  r(x + 1 + shift, y + 9, 5, 2, P.leaf);
  r(x + 13, y + 8, 5, 2, P.leaf);
  r(x + 5, y + 15, 9, 3, P.shade);
  r(x + 15, y + 12, 4, 3, P.shade);
  r(x + 6, y + 5, 2, 1, P.glass);
}

export function drawRoof(ctx, x, y, w, P) {
  const r = pixelBrush(ctx);
  // A curved tile silhouette, upturned corners and carved brackets beneath the eaves.
  r(x + 5, y + 13, w - 10, 5, P.deep);
  const bands = [
    [0, 14, 3, P.water],
    [3, 9, 3, P.water],
    [6, 3, 3, P.teal],
    [9, -3, 3, P.water],
  ];
  for (const [dy, inset, height, color] of bands) {
    r(x + inset, y + dy, w - inset * 2, height, color);
    for (let k = 0; k < w - inset * 2; k += 7) {
      r(x + inset + k, y + dy, 1, height, P.shade);
      if (k + 2 < w - inset * 2) r(x + inset + k + 1, y + dy, 1, 1, P.glass);
    }
  }
  r(x + 14, y - 1, w - 28, 2, P.teal);
  r(x + 15, y - 1, w - 30, 1, P.glass);
  r(x - 6, y + 4, 3, 6, P.teal);
  r(x - 8, y + 2, 3, 3, P.glass);
  r(x + w + 3, y + 4, 3, 6, P.teal);
  r(x + w + 5, y + 2, 3, 3, P.glass);
  r(x - 4, y + 12, w + 8, 2, P.dark);
  r(x - 2, y + 12, w + 4, 1, P.gold);
  for (const bx of [x + 7, x + w - 12]) {
    r(bx, y + 14, 5, 2, P.wood);
    r(bx + 1, y + 16, 3, 2, P.gold);
  }
}
