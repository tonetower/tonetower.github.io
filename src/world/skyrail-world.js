import {
  drawGapHinges,
  drawRepairSpan,
  pixelBrush,
  RAIL_GAP_WIDTH as GAP_WIDTH,
  pixelLine,
} from './pixel-art.js';
import { RAIL_SPAN } from './rail-journey.ts';
import { drawSeaLandscape, drawSeaTrain, seaPixel } from './sea-rail-art.js';
import { drawTowerHearts } from './tower-details.js';
import { drawTraveler } from './traveler.js';

export const RAIL_CARS = ['Local', 'Climber', 'Express', 'Skyglider', 'Comet'];

const WIDTH = 480;
const RAIL_Y = 207;
const GAP_X = 270;
const BERTH_LENGTH = 89;

function stationLandmark(offset) {
  // When an island passes out of frame, its coastline can reappear farther along the route.
  const x = offset / 2 + 91;
  return ((((x + 146) % 400) + 400) % 400) - 146;
}
const clamp = (n) => Math.max(0, Math.min(1, n));
const railColors = {
  deep: '#493846',
  wood: '#785249',
  brick: '#ad6e53',
  edge: '#f0c995',
  stone: '#be896e',
  cream: '#ffe8b8',
};

function drawTrack(r, from, to) {
  const start = Math.max(-12, Math.round(from));
  const end = Math.min(WIDTH, Math.round(to));
  if (end <= start) return;
  // Sleepers sit almost awash. Only their ends and the thin iron guides break the surface.
  for (let x = start; x < end; x += 13) {
    r(x, RAIL_Y + 2, Math.min(5, end - x), 6, railColors.wood);
    r(x, RAIL_Y + 6, Math.min(4, end - x), 2, '#4e8688');
  }
  r(start, RAIL_Y, end - start, 2, railColors.edge);
  r(start, RAIL_Y + 4, end - start, 1, '#476479');
}
function drawStationPlatform(ctx, x, length = 89) {
  const r = seaPixel(ctx, x, 0);
  r(0, 97, length, 6, '#c69976');
  r(2, 97, length - 2, 1, '#ffe0a8');
  r(0, 102, length, 3, '#86605a');
  r(4, 108, length - 4, 3, '#684d50');
  r(4, 107, length - 4, 1, '#d1a07a');
  for (let left = 8; left < length - 5; left += 15) {
    r(left, 111, 4, 9, '#4a4859');
    r(left, 111, 1, 6, '#a67863');
    r(left + 2, 117, 6, 1, '#91b6bd');
  }
  for (const left of [8, length - 12]) {
    r(left, 91, 2, 6, '#785651');
    r(left - 2, 90, 6, 3, '#d18e66');
    r(left, 90, 2, 2, '#fff0bd');
  }
}

function drawSteam(ctx, x, y, time, moving) {
  const r = pixelBrush(ctx);
  for (const [stack, height] of [
    [51, 69],
    [14, 59],
  ]) {
    const funnel = stack === 51;
    const count = funnel ? (moving ? 9 : 6) : 3;
    for (let i = count - 1; i >= 0; i--) {
      const age = (i + ((time * (moving ? 4.4 : 1.4) + stack * 0.16) % 1)) / count;
      const drift = moving ? age * age * 105 : age * 28 + Math.sin(age * 5 + stack) * 4;
      const left = x + stack - drift;
      const top = y - height - age * (funnel ? 40 : 16);
      const width = Math.round(funnel ? 6 + age * 19 : 3 + age * 6);
      const alpha = Math.round(216 * (1 - age * age))
        .toString(16)
        .padStart(2, '0');
      r(left - width / 2, top, width, width * 0.38, '#b8c5c6' + alpha);
      r(left - width * 0.4, top - width * 0.2, width * 0.8, width * 0.43, '#f8ead2' + alpha);
      r(left - width * 0.25, top - width * 0.32, width * 0.45, width * 0.17, '#fff3d8' + alpha);
    }
  }
}

function drawWheelSpray(r, x, y, time, moving) {
  // Reflected hull colors fragment with the swell underneath the running line.
  for (let i = 0; i < 5; i++) {
    const shift = Math.round(Math.sin(time * 2.7 + i * 2) * 6);
    const row = y + 8 + i * 5;
    r(x - 126 + shift, row, 70 - i * 6, 2, '#163a5359');
    r(x - 35 - shift, row, 115 - i * 9, 2, '#153e525c');
    r(x - 118 - shift + i * 9, row, 13, 1, '#e6ae6270');
    r(x + 54 + shift - i * 6, row, 18, 1, '#7bc4b08c');
  }
  for (const [i, axle] of [-98, -58, 3, 31, 70, 85].entries()) {
    const age = (time * (moving ? 2.7 : 0.6) + i * 0.26) % 1;
    const reach = age * (moving ? 20 : 5);
    r(x + axle - reach, y + 3 + (i % 2), 5 + reach * 0.7, 2, '#9bceca');
    if (moving) {
      r(x + axle - reach, y + 1 - Math.sin(age * Math.PI) * 4, 4, 1, '#d7e8d1');
    }
  }
  // A curling bow wave separates the pilot from the track as the train moves.
  for (let i = 0; i < 7; i++) {
    const age = (time * (moving ? 2.3 : 0.45) + i / 7) % 1;
    const left = x + 92 - age * (moving ? 43 : 16);
    const crest = Math.sin(age * Math.PI) * (moving ? 9 : 2);
    r(left, y + 4 - crest, 8 + age * 7, 3, '#87c9c4');
    r(left + 2, y + 3 - crest, 7, 2, '#e3f2d8');
    if (moving) r(left + 9, y - 3 - crest, 3, 2, '#e3f2d8');
  }
}

function drawHeadlight(r, x, y, district) {
  if (district < 2) return;
  const length = district === 2 ? 36 : 67;
  for (let i = 0; i < length; i += 3) {
    const spread = 1 + i * 0.13;
    const alpha = Math.round(44 * (1 - i / length))
      .toString(16)
      .padStart(2, '0');
    r(x + 76 + i, y - 51 - spread, 3, spread * 2, '#fff1be' + alpha);
  }
}

function drawStationArrival(r, district, landmark, time, arrival) {
  const origin = landmark * 2;
  if (district === 1) {
    // Reef birds lift one after another when the engine rounds the limestone arch.
    for (let i = 0; i < 5; i++) {
      const flight = Math.max(0, time - i * 0.16);
      const x = origin - 32 + flight * (38 + i * 4) - ((i * 13) % 53);
      const y = 102 - flight * (21 - i) + ((i * 13) % 21);
      const wing = [1, 0, -1, -2, -1, 0][Math.floor(flight * 14 + i) % 6];
      r(x - 6, y + wing, 3, 1, '#fff3d5');
      r(x - 3, y + wing / 2, 8, 1, '#e7ead5');
      r(x + 4, y + wing, 3, 1, '#c2d5c9');
      r(x, y + 1, 2, 1, '#688890');
    }
  } else if (district === 2) {
    // A salvage tender rows parallel to the berth and warns the wreck's crew with a lamp.
    const x = origin + 126 - time * 32;
    const y = 194 + Math.sin(time * 4) * 2;
    r(x - 12, y - 3, 25, 3, '#55485b');
    r(x - 9, y, 18, 2, '#9e7374');
    r(x - 10, y - 4, 22, 1, '#d3a57e');
    r(x - 3, y - 13, 1, 9, '#755963');
    r(x - 3, y - 13, 6, 3, '#de9369');
    r(x + 2, y - 8, 3, 4, '#684f60');
    r(x + 3, y - 10, 2, 2, '#dcaa80');
    const sweep = Math.round(Math.sin(time * 8) * 4);
    r(x + 5 + sweep, y - 3, 5, 1, '#e5b88f');
    for (let i = 0; i < 4; i++) r(x + 14 + i * 5, y + (i % 3), 4 + i * 2, 1, '#ecc3aa97');
  } else if (district === 3) {
    // Waves break against two sections of the causeway, then bleed back into the sea.
    for (let i = 0; i < 31; i++) {
      const phase = (time * 1.3 + ((i * 13) % 31) / 31) % 1;
      const x = origin - 118 + ((i * 29) % 212) + phase * 10;
      const peak = 10 + ((i * 17) % 21);
      const y = 192 - Math.sin(phase * Math.PI) * peak;
      r(x, y, i % 3 ? 1 : 3, i % 6 ? 2 : 3, i % 5 ? '#becfd3a5' : '#edf0dcdb');
      if (phase > 0.7) r(x + 2, y + 3, 6, 1, '#b6d2d380');
    }
  } else if (district === 4) {
    const x = origin + 90;
    const y = 128;
    const reach = Math.sin((time * 1.6 - 1.4) * Math.PI * 0.5);
    const length = Math.round(185 * Math.abs(reach));
    for (let i = 0; i < length; i += 2) {
      const xx = x + Math.sign(reach) * i;
      const thickness = Math.ceil((i / 10 + 3) * arrival);
      const yy = y - i * 0.12;
      r(xx, yy - thickness / 2, 2, thickness, '#ffe2a522');
      r(xx, yy, 2, Math.max(1, thickness / 3), '#ffebc52b');
    }
    r(x - 5, y - 2, 10, 3, '#fee8bc');
  }
}

function drawRailRescue(ctx, x, position, pose) {
  const y = Math.round(224 - 9 * position);
  const r = seaPixel(ctx, x, y);
  r(-21, 0, 43, 3, '#252f4b');
  r(-18, 2, 32, 3, '#984c43');
  r(-14, 5, 22, 2, '#c99168');
  r(-19, 0, 39, 1, '#edc990');
  r(-14, -12, 1, 12, '#694a49');
  r(-13, -12, 8, 3, '#e6c396');
  r(-13, -9, 5, 2, '#bd6c54');
  r(12, 4, 14, 1, '#b9e6de');
  drawTraveler(ctx, x + 1, y + 1, { ...pose, seated: true });
}

export function drawSkyrail(ctx, state, P) {
  const progress = state.progress || 0;
  const journey = state.journey || {
    camera: progress * RAIL_SPAN,
    segment: progress,
    repaired: new Set(),
    failed: new Set(),
    celebration: 0,
    station: null,
  };
  const { camera, segment, celebration, repaired, failed, station } = journey;
  const time = state.reduced ? 0 : state.time || 0;
  const landing = state.phase === 'landing' && !state.ending;
  const district = state.seaRoute ? 0 : Math.min(4, Math.floor(progress / 20));
  const stationOffset = station == null && !landing ? null : (station ?? camera + 65) - camera;
  const approaching =
    landing || (state.phase === 'listening' && stationOffset !== null && stationOffset > 66);
  const departure =
    approaching && !state.seaRoute && progress % 20 === 0 ? Math.max(0, district - 1) : district;
  const nextDistrict = state.seaRoute ? 1 : district;
  const arrival = approaching
    ? state.reduced
      ? 1
      : clamp((210 - (stationOffset ?? 65)) / 145)
    : 0;
  const r = pixelBrush(ctx);

  // Keep the berth fixed along the route through arrival, the next prompt, and departure.
  const landmarkX = stationOffset === null ? null : stationLandmark(stationOffset);
  if (arrival < 1) drawSeaLandscape(ctx, departure, camera, time, approaching ? null : landmarkX);
  if (arrival > 0) {
    ctx.save();
    ctx.globalAlpha = arrival;
    drawSeaLandscape(ctx, nextDistrict, camera, time, landmarkX);
    ctx.restore();
  }
  if (!state.reduced && landing && arrival > 0.5 && landmarkX !== null) {
    drawStationArrival(r, nextDistrict, landmarkX, Math.max(0, state.elapsed || 0), arrival);
  }
  const berthX = stationOffset === null ? null : stationOffset + 19;
  if (berthX !== null && berthX < WIDTH && berthX + BERTH_LENGTH * 2 > 0)
    drawStationPlatform(ctx, berthX, BERTH_LENGTH);

  const first = Math.floor((camera - GAP_X) / RAIL_SPAN) - 1;
  const newest = repaired.size ? Math.max(...repaired) : null;
  for (let i = first; i <= first + 5; i++) {
    const gap = i * RAIL_SPAN + GAP_X - camera;
    const cleared = repaired.has(i) || (i < segment && !failed.has(i));
    drawTrack(r, gap - RAIL_SPAN + GAP_WIDTH, gap);
    if (gap + GAP_WIDTH < -8 || gap > WIDTH + 8) continue;
    if (cleared) {
      drawRepairSpan(ctx, gap, railColors, {
        age: i === newest && celebration ? 1.65 - celebration : 1,
        reduced: state.reduced,
      });
    } else {
      drawGapHinges(ctx, gap, railColors);
      for (const x of [gap - 4, gap + GAP_WIDTH + 1]) {
        r(x, RAIL_Y - 14, 3, 14, railColors.cream);
        r(x - 1, RAIL_Y - 16, 5, 4, '#b95749');
        r(x, RAIL_Y - 7, 3, 3, '#b95749');
      }
    }
  }

  const fall = state.fall || 0;
  const trainX = 153 + fall * 24;
  const trainY = RAIL_Y + 2 + fall * fall * 56;
  const moving = (journey.moving ?? celebration > 0) && !state.reduced;
  const phase = state.reduced ? 0 : (camera / (Math.PI * 2 * 10)) * 8;
  const trainDistrict = arrival >= 0.8 && !state.seaRoute ? nextDistrict : departure;
  const pilotAction = state.reduced ? '' : fall > 0 ? 'brace' : moving ? 'signal' : '';
  if (fall === 0) drawHeadlight(r, trainX, trainY, trainDistrict);
  if (fall > 0 && typeof ctx.rotate === 'function') {
    // The automatic coupler releases as the engine loses support. The coach
    // stays on the last fixed span while the rescue launch picks up the crew.
    ctx.save();
    ctx.beginPath();
    ctx.rect(0, 0, 109, 220);
    ctx.clip();
    drawSeaTrain(ctx, 153, RAIL_Y + 2, trainDistrict, phase, null);
    ctx.restore();
  }
  if (fall > 0 && fall < 1 && typeof ctx.rotate === 'function') {
    ctx.save();
    ctx.beginPath();
    ctx.rect(0, 0, WIDTH, 220);
    ctx.clip();
    ctx.translate(Math.round(trainX), Math.round(trainY));
    ctx.rotate(fall * 0.28);
    ctx.beginPath();
    ctx.rect(-44, -80, 148, 88);
    ctx.clip();
    drawSeaTrain(ctx, 0, 0, trainDistrict, phase, state.traveler, pilotAction);
    ctx.restore();
  } else if (fall < 1)
    drawSeaTrain(ctx, trainX, trainY, trainDistrict, phase, state.traveler, pilotAction);
  if (fall === 0) {
    drawWheelSpray(r, trainX, RAIL_Y, time, moving);
    drawSteam(ctx, trainX, trainY, time, moving);
  }
  if (moving && fall < 0.2) {
    // Condensed steam vents from the low cylinder cocks above the driving wheels.
    for (let i = 0; i < 8; i++) {
      const age = (time * 2.8 + i / 8) % 1;
      r(
        trainX + 58 - age * 46,
        trainY - 13 + Math.sin(age * Math.PI) * 7,
        2 + age * 7,
        1 + age * 2,
        i % 2 ? '#e5e3caa8' : '#a9c2c299',
      );
    }
  }
  if (
    state.phase === 'review' &&
    state.reason === 'timeout' &&
    (state.reduced || state.elapsed > 1.2)
  ) {
    const rescue = state.reduced ? 1 : clamp((state.elapsed - 1.2) / 0.9);
    drawRailRescue(ctx, 35 + rescue * 131, rescue, {
      traveler: state.traveler,
      time,
      action: 'brace',
      reduced: state.reduced,
    });
  }

  const post = segment * RAIL_SPAN + GAP_X + 75 - camera;
  if (!landing) {
    const supplied = state.result === 'success';
    const urgent = state.remaining <= 4 && state.timed !== false;
    const signalLight = supplied ? '#a6d7ac' : urgent ? '#ff967a' : '#efbc78';
    r(post - 1, 180, 5, 27, '#384e54');
    r(post, 181, 1, 24, '#95a299');
    for (const y of [187, 199]) r(post - 1, y, 4, 3, '#d4a36f');
    r(post - 25, 155, 53, 26, '#263a45');
    r(post - 23, 153, 49, 30, '#263a45');
    r(post - 22, 154, 47, 2, '#ca9b70');
    r(post - 22, 181, 47, 1, '#8a7863');
    r(post - 22, 157, 46, 22, '#273e49');
    r(post - 19, 159, 40, 1, '#496069');
    r(post - 6, 148, 14, 5, '#354b50');
    r(post - 4, 146, 10, 4, '#9d795a');
    r(post - 3, 146, 8, 2, signalLight);
    ctx.font = 'bold 16px monospace';
    ctx.textAlign = 'center';
    ctx.fillStyle = supplied ? P.leaf : urgent ? P.red : P.cream;
    ctx.fillText(
      supplied ? 'GO' : state.timed === false ? '∞' : Math.ceil(state.remaining || 0) + 's',
      Math.round(post + 1),
      176,
    );
  }
  if (!state.seaRoute || state.lives !== null)
    drawTowerHearts(
      ctx,
      landing ? { ...state, restTime: Math.max(0, (state.elapsed || 0) - 0.9) } : state,
      P,
      {
        x: 63 - (state.lives === null ? 12 : (state.maxLives || 4) * 6),
        y: 134,
        scale: 2,
        dropSource: state.heartAhead || state.heartDrop ? { x: post + 1, y: 126 } : undefined,
      },
    );
}

export function drawSeaRailFinale(ctx, state) {
  const time = state.reduced ? 6 : state.elapsed || 0;
  const arrival = 1 - (1 - clamp(time / 2.4)) ** 3;
  const r = pixelBrush(ctx);
  drawSeaLandscape(ctx, 4, 0, time, 115);
  drawStationPlatform(ctx, 79, 175);
  drawTrack(pixelBrush(ctx), 0, WIDTH);
  const x = -105 + arrival * 299;
  drawHeadlight(r, x, RAIL_Y + 2, 4);
  drawSeaTrain(
    ctx,
    x,
    RAIL_Y + 2,
    4,
    ((x + 105) / (Math.PI * 2 * 10)) * 8,
    arrival < 1 ? state.traveler : null,
  );
  drawTraveler(ctx, 382, RAIL_Y + 2, {
    traveler: state.traveler === 'engineer' ? 'musician' : 'engineer',
    time,
    direction: -1,
    size: 0.85,
    playing: arrival >= 1,
    reduced: state.reduced,
  });
  if (arrival < 1) drawWheelSpray(r, x, RAIL_Y, time, true);
  if (arrival < 1) drawSteam(ctx, x, RAIL_Y + 2, time, true);
  if (arrival >= 1) {
    // Step down from the cab onto the near platform, then walk to the greeter.
    const dismount = clamp((time - 2.4) / 0.55);
    const walk = clamp((time - 2.95) / 2.65);
    const steps = Math.floor(dismount * 3);
    drawTraveler(ctx, x - 24 - 12 * dismount + walk * 190, RAIL_Y - 15 + steps * 6, {
      traveler: state.traveler,
      time,
      walking: walk < 1,
      direction: dismount < 1 ? -1 : 1,
      size: 0.66 + 0.19 * dismount,
      action: walk >= 1 ? 'wave' : '',
      reduced: state.reduced,
    });
  }
}
