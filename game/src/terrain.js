// Canyon Run — the river canyon itself: a seeded, deterministic course with
// a winding river valley, ridge walls on both sides, pine forest, a runway
// strip and drifting dusk clouds. Everything the flight model asks about the
// world (ground height, course heading, ridge clearance) lives here, and so
// does every brush stroke that draws it.
import { VIEW } from './config.js';

// A small seeded generator: the same seed always builds the same canyon, so
// a screenshot preset and a playthrough agree on the world.
export function mulberry32(seed) {
  let a = seed >>> 0;
  return function next() {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// World units are feet of distance along the course; one unit is one foot.
const COURSE_LENGTH = 26000;
const DISTANCE_SCALE = 0.5; // screen pixels per foot of distance
const RUNWAY_LENGTH = 900;

export function createTerrain(seed) {
  const rand = mulberry32(seed);
  const bendPhase1 = rand() * Math.PI * 2;
  const bendPhase2 = rand() * Math.PI * 2;
  const hillPhase1 = rand() * Math.PI * 2;
  const hillPhase2 = rand() * Math.PI * 2;
  // The runway sits far down the course, on a flat stretch of valley floor.
  const runwayStart = 18200 + Math.floor(rand() * 1200);
  const pines = [];
  for (let d = 400; d < COURSE_LENGTH; d += 90 + rand() * 160) {
    // Pines cluster on the valley floor, clear of the runway strip.
    if (d > runwayStart - 500 && d < runwayStart + RUNWAY_LENGTH + 500) continue;
    pines.push({ d, size: 0.7 + rand() * 0.9, lean: (rand() - 0.5) * 0.3 });
  }
  const clouds = [];
  for (let i = 0; i < 14; i += 1) {
    clouds.push({
      d: rand() * COURSE_LENGTH,
      y: 60 + rand() * 190,
      size: 60 + rand() * 130,
      speed: 6 + rand() * 10,
    });
  }
  return {
    seed,
    length: COURSE_LENGTH,
    runwayStart,
    runwayEnd: runwayStart + RUNWAY_LENGTH,
    bendPhase1,
    bendPhase2,
    hillPhase1,
    hillPhase2,
    pines,
    clouds,
  };
}

// The river's compass heading at a distance along the course, degrees.
// East is 90; the bends swing it gently either way.
export function courseHeadingAt(terrain, d) {
  return (
    90 +
    16 * Math.sin(d * 0.00035 + terrain.bendPhase1) +
    7 * Math.sin(d * 0.0011 + terrain.bendPhase2)
  );
}

// Valley floor height in feet at a distance along the course. Flat at the
// runway, gentle hills elsewhere.
export function groundHeightAt(terrain, d) {
  if (d >= terrain.runwayStart - 150 && d <= terrain.runwayEnd + 150) return 0;
  const h =
    55 +
    48 * Math.sin(d * 0.0009 + terrain.hillPhase1) +
    30 * Math.sin(d * 0.0021 + terrain.hillPhase2);
  return Math.max(0, h);
}

export function isOverRunway(terrain, d) {
  return d >= terrain.runwayStart && d <= terrain.runwayEnd;
}

// Screen x of a world distance, given the camera's distance (the plane's).
export function screenXForDistance(cameraD, d) {
  return VIEW.planeX + (d - cameraD) * DISTANCE_SCALE;
}

// Screen y of an altitude in feet.
export function screenYForAltitude(alt) {
  return VIEW.groundY - alt * VIEW.feetPerPixel;
}

// --- Drawing ---------------------------------------------------------------

function ridgePath(ctx, cameraD, parallax, baseY, amp, phase, width) {
  ctx.beginPath();
  ctx.moveTo(-20, VIEW.height);
  for (let x = -20; x <= width + 20; x += 40) {
    const d = cameraD * parallax + x;
    const y =
      baseY +
      Math.sin(d * 0.004 + phase) * amp +
      Math.sin(d * 0.0013 + phase * 2.1) * amp * 0.6;
    ctx.lineTo(x, y);
  }
  ctx.lineTo(width + 20, VIEW.height);
  ctx.closePath();
}

export function drawSky(ctx, terrain, cameraD, timeSeconds) {
  const sky = ctx.createLinearGradient(0, 0, 0, VIEW.groundY);
  sky.addColorStop(0, '#0a2e42');
  sky.addColorStop(0.45, '#14506b');
  sky.addColorStop(0.72, '#c96f3a');
  sky.addColorStop(1, '#e8a04c');
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, VIEW.width, VIEW.groundY + 2);
  // Low amber sun, hanging over the canyon ahead.
  const sunX = VIEW.width * 0.78;
  const sunY = 168 + Math.sin(timeSeconds * 0.05) * 4;
  const glow = ctx.createRadialGradient(sunX, sunY, 8, sunX, sunY, 190);
  glow.addColorStop(0, 'rgba(255, 214, 130, 0.95)');
  glow.addColorStop(0.25, 'rgba(255, 176, 92, 0.55)');
  glow.addColorStop(1, 'rgba(255, 176, 92, 0)');
  ctx.fillStyle = glow;
  ctx.fillRect(sunX - 200, sunY - 200, 400, 400);
  ctx.fillStyle = '#ffd98a';
  ctx.beginPath();
  ctx.arc(sunX, sunY, 34, 0, Math.PI * 2);
  ctx.fill();
  // Far ridges, then nearer ones, each slower than the world below.
  ctx.fillStyle = '#274b63';
  ridgePath(ctx, cameraD, 0.08, 470, 46, 1.7, VIEW.width);
  ctx.fill();
  ctx.fillStyle = '#1c3a4f';
  ridgePath(ctx, cameraD, 0.2, 540, 60, 4.2, VIEW.width);
  ctx.fill();
  // Clouds drift across the dusk sky, slower than the ground.
  ctx.fillStyle = 'rgba(255, 214, 170, 0.28)';
  for (const cloud of terrain.clouds) {
    const x = ((cloud.d - cameraD * 0.25 + timeSeconds * cloud.speed) % 1600 + 1600) % 1600 - 160;
    const y = cloud.y;
    ctx.beginPath();
    ctx.ellipse(x, y, cloud.size, cloud.size * 0.32, 0, 0, Math.PI * 2);
    ctx.ellipse(x + cloud.size * 0.55, y + 8, cloud.size * 0.6, cloud.size * 0.26, 0, 0, Math.PI * 2);
    ctx.fill();
  }
}

export function drawGround(ctx, terrain, cameraD) {
  // Valley floor: a dark, pine-dotted band from the ground line down.
  const ground = ctx.createLinearGradient(0, VIEW.groundY - 160, 0, VIEW.height);
  ground.addColorStop(0, '#3d5a3a');
  ground.addColorStop(0.35, '#2c4630');
  ground.addColorStop(1, '#16281c');
  ctx.fillStyle = ground;
  ctx.beginPath();
  ctx.moveTo(-20, VIEW.height);
  ctx.lineTo(-20, VIEW.groundY - groundHeightAt(terrain, cameraD - 400) * VIEW.feetPerPixel);
  for (let x = -20; x <= VIEW.width + 20; x += 16) {
    const d = cameraD + (x - VIEW.planeX) / DISTANCE_SCALE;
    ctx.lineTo(x, VIEW.groundY - groundHeightAt(terrain, d) * VIEW.feetPerPixel);
  }
  ctx.lineTo(VIEW.width + 20, VIEW.height);
  ctx.closePath();
  ctx.fill();
  // The river: a bright ribbon hugging the valley floor.
  ctx.strokeStyle = 'rgba(96, 178, 214, 0.85)';
  ctx.lineWidth = 7;
  ctx.beginPath();
  for (let x = -20; x <= VIEW.width + 20; x += 16) {
    const d = cameraD + (x - VIEW.planeX) / DISTANCE_SCALE;
    const y = VIEW.groundY - groundHeightAt(terrain, d) * VIEW.feetPerPixel + 26;
    if (x === -20) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  }
  ctx.stroke();
  ctx.strokeStyle = 'rgba(220, 245, 255, 0.5)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  for (let x = -20; x <= VIEW.width + 20; x += 16) {
    const d = cameraD + (x - VIEW.planeX) / DISTANCE_SCALE;
    const y = VIEW.groundY - groundHeightAt(terrain, d) * VIEW.feetPerPixel + 26;
    if (x === -20) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  }
  ctx.stroke();
  // Pines on the valley floor.
  for (const pine of terrain.pines) {
    const x = screenXForDistance(cameraD, pine.d);
    if (x < -40 || x > VIEW.width + 40) continue;
    const gy = VIEW.groundY - groundHeightAt(terrain, pine.d) * VIEW.feetPerPixel;
    const h = 34 * pine.size;
    const w = 16 * pine.size;
    ctx.fillStyle = '#1d3a24';
    ctx.beginPath();
    ctx.moveTo(x + pine.lean * 10, gy - h);
    ctx.lineTo(x - w, gy);
    ctx.lineTo(x + w, gy);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#2c5a34';
    ctx.beginPath();
    ctx.moveTo(x + pine.lean * 10, gy - h);
    ctx.lineTo(x - w * 0.55, gy - h * 0.45);
    ctx.lineTo(x + w * 0.55, gy - h * 0.45);
    ctx.closePath();
    ctx.fill();
  }
  drawRunway(ctx, terrain, cameraD);
}

function drawRunway(ctx, terrain, cameraD) {
  const x0 = screenXForDistance(cameraD, terrain.runwayStart);
  const x1 = screenXForDistance(cameraD, terrain.runwayEnd);
  if (x1 < -40 || x0 > VIEW.width + 40) return;
  const y = VIEW.groundY;
  // Asphalt strip.
  ctx.fillStyle = '#23282e';
  ctx.fillRect(Math.max(0, x0), y - 6, Math.min(VIEW.width, x1) - Math.max(0, x0), 22);
  // Centreline dashes.
  ctx.fillStyle = '#f2f2e8';
  for (let d = terrain.runwayStart + 40; d < terrain.runwayEnd; d += 90) {
    const x = screenXForDistance(cameraD, d);
    if (x < -10 || x > VIEW.width + 10) continue;
    ctx.fillRect(x, y + 3, 34, 4);
  }
  // Threshold bars and edge lights.
  ctx.fillStyle = '#f2f2e8';
  ctx.fillRect(x0 + 6, y - 2, 10, 14);
  ctx.fillRect(x1 - 16, y - 2, 10, 14);
  ctx.fillStyle = '#ffb02e';
  for (let d = terrain.runwayStart; d <= terrain.runwayEnd; d += 150) {
    const x = screenXForDistance(cameraD, d);
    if (x < 0 || x > VIEW.width) continue;
    ctx.beginPath();
    ctx.arc(x, y - 8, 3, 0, Math.PI * 2);
    ctx.fill();
  }
}
