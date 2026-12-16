import { drawGlow, pixelBrush } from './pixel-art.js';
import { drawHarbor } from './harbor.js';
import { drawTraveler } from './traveler.js';
import { drawSkyrail } from './skyrail-world.js';
import { drawTowerOverlook } from './tower-overlooks.js';
import {
  climbThroughDoor,
  drawStoneDoor,
  drawStoneEntrance,
  drawStoneRoom,
  drawVaultArchitecture,
  vaultApproach,
} from './stone-tower.js';
import { drawFloorGauge, drawTowerHearts } from './tower-details.js';
// One pixel grid and one palette for the map, destinations, sprites and effects.
import { P } from './palette.js';
export { P } from './palette.js';
export function doorSlots(count = 2) {
  return (
    {
      2: [
        [95, 88, 96, 130],
        [289, 88, 96, 130],
      ],
      3: [
        [51, 103, 86, 115],
        [197, 103, 86, 115],
        [343, 103, 86, 115],
      ],
      4: [
        [206, 37, 68, 59],
        [121, 100, 68, 59],
        [291, 100, 68, 59],
        [206, 162, 68, 59],
      ],
      5: [
        [204, 45, 72, 76],
        [105, 45, 72, 76],
        [303, 45, 72, 76],
        [154, 140, 72, 76],
        [254, 140, 72, 76],
      ],
      6: [
        [105, 54, 72, 76],
        [204, 54, 72, 76],
        [303, 54, 72, 76],
        [105, 142, 72, 76],
        [204, 142, 72, 76],
        [303, 142, 72, 76],
      ],
    }[count] || doorSlots(2)
  );
}

function drawPassageLights(r, points, lengths, elapsed) {
  if (elapsed <= 0.03 || elapsed >= 1.2) return;
  const length = lengths.reduce((sum, segment) => sum + segment, 0);
  const edge = length * Math.min(1, (elapsed - 0.03) / 0.39);
  let offset = 0;
  for (const [i, width] of lengths.entries()) {
    const [from, to] = [points[i], points[i + 1]];
    for (let mark = 6; mark < width; mark += 9) {
      const gap = edge - offset - mark;
      if (gap < 0) break;
      const step = mark / width;
      const x = from.x + (to.x - from.x) * step;
      const y = from.y + (to.y - from.y) * step + 3;
      const light = gap < 23 && elapsed < 0.64;
      r(x - 3, y - 1, 7, 3, light ? '#ecd39951' : '#b8b99137');
      r(x - 1, y, 3, 1, light ? '#fff0bd' : '#c6b683');
    }
    offset += width;
  }
}

export function drawWorld(ctx, s) {
  if (s.scene === 'rail') {
    drawSkyrail(ctx, s, P);
    return;
  }
  if (s.scene === 'hub') {
    drawHarbor(ctx, s, P);
    return;
  }
  const t = s.reduced ? 0 : s.time || 0;
  ctx.imageSmoothingEnabled = false;
  const r = pixelBrush(ctx);
  const lantern = (x, y, on = true) => {
    if (on) drawGlow(ctx, x + 1, y + 14, P, 1.5);
    r(x, y, 2, 8, P.deep);
    r(x - 3, y + 8, 8, 2, P.dark);
    r(x - 2, y + 10, 6, 8, on ? P.gold : P.shade);
    r(x, y + 11, 2, 5, on ? P.cream : P.stone);
    r(x - 3, y + 18, 8, 2, P.dark);
  };
  if (s.scene === 'tower-entry') {
    drawStoneEntrance(ctx, s);
  } else if (s.scene === 'tower-rest') {
    drawTowerOverlook(ctx, s, P);
  } else if (s.scene === 'tone') {
    const level = Math.max(0, Math.min(4, Math.floor((s.floor ?? s.progress ?? 0) / 20)));
    drawStoneRoom(ctx, level, { time: t, reduced: s.reduced });
    const slots = doorSlots(s.count),
      active = s.selected ?? -1,
      open = s.open || 0;
    drawVaultArchitecture(ctx, slots);
    for (let i = 0; i < slots.length; i++) {
      const selected = i === active;
      drawStoneDoor(ctx, slots[i], {
        success: selected && s.result === 'success',
        bad: selected && s.result === 'wrong',
        solution: s.result === 'wrong' && i === s.answer,
        open: selected ? open : 0,
        level,
      });
    }
    // Leave the center door's label clear when the lower row has a middle door.
    const start = { x: { 3: 166, 4: 180, 6: 190 }[s.count] ?? 240, y: 231 },
      slot = slots[Math.max(0, active)];
    const walk = s.walk || 0;
    const points = vaultApproach(slots, slot, start, s.result === 'success');
    const target = points.at(-1);
    const lengths = points
      .slice(1)
      .map((point, i) => Math.hypot(point.x - points[i].x, point.y - points[i].y));
    const elapsed = s.elapsed || 0;
    if (!s.reduced && s.result === 'success') drawPassageLights(r, points, lengths, elapsed);
    let direction = Math.sign(target.x - start.x) || 1;
    let ax = start.x + (target.x - start.x) * walk,
      ay = start.y + (target.y - start.y) * walk;
    if (points.length > 2) {
      let distance = walk * lengths.reduce((a, b) => a + b, 0);
      for (let i = 0; i < lengths.length; i++) {
        if (distance <= lengths[i]) {
          const f = lengths[i] ? distance / lengths[i] : 1;
          ax = points[i].x + (points[i + 1].x - points[i].x) * f;
          ay = points[i].y + (points[i + 1].y - points[i].y) * f;
          direction = Math.sign(points[i + 1].x - points[i].x) || direction;
          break;
        }
        distance -= lengths[i];
      }
    }
    const entering = s.result === 'success' && walk > 0.95;
    if (entering && !s.reduced && elapsed < 1.52) {
      const depth = Math.max(0, (elapsed - 1.07) / 0.45);
      climbThroughDoor(ctx, slot, depth, s);
    } else if (!entering && !(s.ending === 'lost' && (s.reduced || elapsed > 0.9))) {
      const returning = s.result === 'wrong' && elapsed > 0.55;
      const hurt = (s.hit || 0) > 0.38;
      const walking = walk > 0 && walk < 1;
      const action = hurt
        ? 'brace'
        : walking && (returning || s.result === 'success')
          ? 'run'
          : s.phase === 'listening'
            ? 'listen'
            : '';
      if (hurt) ax += Math.round((s.hit || 0) * Math.sin(elapsed * 37) * 4);
      drawTraveler(ctx, ax, ay, {
        traveler: s.traveler,
        time: t,
        action,
        walking,
        hurt,
        direction: returning ? -direction : direction,
        reduced: s.reduced,
      });
    }
    if (s.ending === 'lost') {
      const age = s.reduced ? 3 : s.elapsed || 0,
        fade = Math.min(0.62, Math.max(0, (age - 0.7) * 0.35));
      r(30, 18, 420, 206, 'rgba(23,43,56,' + fade + ')');
      if (age > 0.9) {
        const sit = Math.min(1, Math.max(0, (age - 1.1) / 0.6)),
          sy = 230 + sit * 3;
        drawTraveler(ctx, 240, sy - 1, {
          traveler: s.traveler,
          time: t,
          reduced: s.reduced,
          hurt: true,
          seated: true,
        });
        r(233, sy, 6, 2, P.dark);
        r(241, sy, 6, 2, P.dark);
        const ly = 208 - Math.min(26, (age - 0.9) * 14);
        r(232, ly - 14, 18, 23, 'rgba(215,166,92,.12)');
        lantern(240, ly - 23, true);
        for (let k = 0; k < 7; k++)
          r(
            231 + Math.sin(age + k) * 18,
            222 - ((age * 9 + k * 12) % 65),
            2,
            2,
            k % 2 ? P.gold : P.leaf,
          );
      }
    }
    // HUD plaques stay above roofs, vines and ending effects in every district.
    drawFloorGauge(ctx, s, P);
    const dropDoor = s.heartDrop && slots[s.answer];
    drawTowerHearts(ctx, s, P, {
      dropSource: dropDoor && {
        x: dropDoor[0] + dropDoor[2] / 2,
        y: dropDoor[1] + dropDoor[3] * 0.36,
      },
    });
  }
  // Subtle ambient specks, all constrained to the same pixel grid.
  if (!s.reduced)
    for (let i = 0; i < 5; i++) {
      const x = 24 + i * 101,
        y = 198 + Math.floor(Math.sin(t * 0.8 + i) * 12);
      r(x, y, 1, 1, P.cream);
    }
}
