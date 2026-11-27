// Canyon Run — the screenshot scenes behind ?shot=start|play|end. Each one
// plays the real rules forward from a fresh world for a fixed number of
// steps, steered by a simple autopilot (aim at the next gate, hold the river,
// flare for the runway), so the frame is what a short game really looks like
// and the same seed always gives the same frame.
import { STEP } from './config.js';
import { createTerrain, courseHeadingAt, groundHeightAt } from './terrain.js';
import { createAircraft, stepAircraft } from './aircraft.js';
import { createRings, stepRings, nextRing } from './rings.js';
import { createMission, stepMission } from './missions.js';

const START_SECONDS = 5;
const PLAY_SECONDS = 26;
const END_LIMIT_SECONDS = 150;

function clamp(value, lo, hi) {
  return Math.max(lo, Math.min(hi, value));
}

// The autopilot: pitch toward the next gate's height (or the runway glide),
// turn back onto the river when the heading drifts, throttle to cruise.
function autopilotInput(game) {
  const { plane, mission, terrain } = game;
  let targetAlt = 260;
  let throttleUp = false;
  let throttleDown = false;
  let pitchDivisor = 140;
  let noDamp = false;
  // Stay above the valley floor: the gates hang low and the hills rise.
  const floor = groundHeightAt(terrain, plane.d) + 70;
  if (mission.id === 'landing') {
    const distToGo = terrain.runwayStart - plane.d;
    // Cruise at 300 ft, then ride one steady glide slope to the threshold.
    // The final uses plain proportional pitch (no damping term): the lag
    // keeps the descent alive right through touchdown. No floor here: the
    // glide target already rides the ground, and the strip is at zero.
    noDamp = true;
    const ground = groundHeightAt(terrain, plane.d);
    if (distToGo > 2500) {
      targetAlt = 300;
      if (plane.speed < 145) throttleUp = true;
    } else {
      targetAlt = Math.min(300, ground + Math.max(0, distToGo) * 0.16);
      if (plane.speed < 100) throttleUp = true;
      if (plane.speed > 120) throttleDown = true;
    }
  } else {
    const ring = nextRing(mission.rings);
    if (ring) targetAlt = Math.max(floor, ring.alt);
    if (plane.speed < 140) throttleUp = true;
    if (plane.speed > 175) throttleDown = true;
  }
  const pitch = noDamp
    ? clamp((targetAlt - plane.alt) / pitchDivisor, -1, 1)
    : clamp(((targetAlt - plane.alt) - plane.vspeed * 0.9) / pitchDivisor, -1, 1);
  // Steer onto the river's own heading, not due east: the canyon bends.
  const course = courseHeadingAt(terrain, plane.d);
  const headingError = ((course - plane.heading + 540) % 360) - 180;
  const turn = clamp(headingError / 18 - plane.lateral / 500, -1, 1);
  return { pitch, turn, throttleUp, throttleDown, brake: false };
}

function stepGame(game, dt) {
  const input = autopilotInput(game);
  const events = stepAircraft(game.plane, input, game.terrain, dt);
  events.push(...stepRings(game.mission.rings, game.plane, game.mission.score));
  stepMission(game.mission, events, game.plane, dt);
  return events;
}

// Set `game` to the named scene and return the screen to draw over it.
// game must carry { terrain, plane, mission, rings, banner } — main.js owns it.
export function stageShot(name, game) {
  const missionId = name === 'end' ? 'landing' : 'ring-run';
  game.terrain = createTerrain(game.terrain.seed);
  game.plane = createAircraft();
  game.mission = createMission(missionId, game.terrain);
  game.rings = game.mission.rings;
  game.banner = null;

  if (name !== 'play' && name !== 'end') {
    for (let i = 0; i < START_SECONDS / STEP; i += 1) stepGame(game, STEP);
    return { screen: 'menu', best: 0 };
  }
  const limit = name === 'end' ? END_LIMIT_SECONDS : PLAY_SECONDS;
  for (let i = 0; i < limit / STEP; i += 1) {
    stepGame(game, STEP);
    if (game.mission.ended) break;
  }
  if (name === 'end') {
    return { screen: game.mission.ended ? 'debrief' : 'play', best: game.mission.score.points };
  }
  return { screen: 'play', best: game.mission.score.points };
}
