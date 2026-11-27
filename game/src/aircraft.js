// Canyon Run — the flight model: lift, drag, bank, pitch, fuel and damage.
// One fixed step of physics, pure and testable: it takes the pilot's input
// and the canyon, moves the plane, and reports what happened as events.
import { PLANE, FUEL, DAMAGE, LANDING, STEP } from './config.js';
import { groundHeightAt, courseHeadingAt, isOverRunway } from './terrain.js';

const KNOTS_TO_FEET_PER_SECOND = 1.6878;

export function createAircraft() {
  return {
    d: 0, // feet along the course
    alt: PLANE.startAltitude, // feet above the valley floor
    vspeed: 0, // feet per second, up positive
    speed: PLANE.cruiseSpeed, // knots
    throttle: 0.55, // 0..1
    heading: 90, // degrees, east is 90
    bank: 0, // degrees of roll, for the drawing and the horizon gauge
    lateral: 0, // feet off the river centreline, left negative
    fuel: FUEL.start, // 0..100
    damage: 0, // hits taken; DAMAGE.maxHits ends the sortie
    engineOut: false,
    stalled: false,
    // Smoothed values the renderer reads.
    displayBank: 0,
    displayPitch: 0,
  };
}

// input: { pitch: -1..1 (up positive), turn: -1..1 (right positive),
//          throttleUp, throttleDown, brake } — all already merged from keys
// and mouse by input.js. Returns a list of events:
//   { type: 'strike', reason: 'ground' | 'ridge' }
//   { type: 'touchdown', soft, centred, speed }
//   { type: 'fuel-empty' }
//   { type: 'crashed' }
export function stepAircraft(plane, input, terrain, dt) {
  const events = [];
  const course = courseHeadingAt(terrain, plane.d);

  // Throttle: hold SHIFT to spool up, CTRL/S to spool down, SPACE brakes.
  if (plane.engineOut) {
    plane.throttle = 0;
  } else {
    if (input.throttleUp) plane.throttle = Math.min(1, plane.throttle + 0.6 * dt);
    if (input.throttleDown) plane.throttle = Math.max(0, plane.throttle - 0.6 * dt);
  }
  const targetSpeed = 60 + plane.throttle * 180 - (input.brake ? 55 : 0);
  plane.speed += (targetSpeed - plane.speed) * Math.min(1, PLANE.speedResponse * dt);
  plane.speed = Math.max(PLANE.minSpeed - 15, Math.min(PLANE.maxSpeed, plane.speed));

  // Pitch: climbing bleeds speed, diving gains it.
  const pitchTarget = input.pitch > 0 ? PLANE.climbRate : PLANE.descendRate;
  const vspeedTarget = input.pitch * pitchTarget;
  plane.vspeed += (vspeedTarget - plane.vspeed) * Math.min(1, 3.2 * dt);
  if (input.pitch > 0) plane.speed -= PLANE.climbSpeedCost * input.pitch * dt;
  if (input.pitch < 0) plane.speed += PLANE.diveSpeedGain * -input.pitch * dt;

  // Stall: too slow and the nose drops on its own.
  plane.stalled = plane.speed < PLANE.stallSpeed;
  if (plane.stalled) plane.vspeed -= 42 * dt;

  plane.alt += plane.vspeed * dt;
  plane.d += plane.speed * KNOTS_TO_FEET_PER_SECOND * dt;

  // Turn: bank into it, drift off the river when the heading is wrong.
  const targetBank = input.turn * PLANE.maxBankDeg;
  plane.bank += (targetBank - plane.bank) * Math.min(1, 5 * dt);
  plane.heading += input.turn * PLANE.turnRate * dt;
  const headingError = ((plane.heading - course + 540) % 360) - 180;
  plane.lateral +=
    Math.sin((headingError * Math.PI) / 180) *
    plane.speed *
    KNOTS_TO_FEET_PER_SECOND *
    PLANE.driftRate *
    dt;
  // The river pulls a careless pilot back only when they correct.
  if (Math.abs(headingError) < 2 && Math.abs(plane.lateral) > 0) {
    plane.lateral *= Math.max(0, 1 - 0.25 * dt);
  }

  // Fuel: full throttle burns fast, cruising sips.
  if (!plane.engineOut) {
    plane.fuel -= (FUEL.baseBurn + plane.throttle * plane.throttle * FUEL.fullBurn) * dt;
    if (plane.fuel <= 0) {
      plane.fuel = 0;
      plane.engineOut = true;
      events.push({ type: 'fuel-empty' });
    }
  }

  // Smooth the drawn bank and pitch so the camera never snaps.
  plane.displayBank += (plane.bank - plane.displayBank) * Math.min(1, 8 * dt);
  plane.displayPitch += (input.pitch * 12 - plane.displayPitch) * Math.min(1, 8 * dt);

  // Ground and ridge contact. The wheels hang 3 ft below the airframe, so
  // the plane touches down (or strikes) just above the ground line.
  const ground = groundHeightAt(terrain, plane.d);
  const overRidge = Math.abs(plane.lateral) > PLANE.valleyHalfWidth;
  if (plane.alt <= ground + 3) {
    if (isOverRunway(terrain, plane.d) && Math.abs(plane.lateral) < 260) {
      const soft = plane.vspeed > -LANDING.softVerticalSpeed;
      const centred = Math.abs(plane.lateral) <= LANDING.centreTolerance;
      const inWindow = plane.speed >= LANDING.minSpeed && plane.speed <= LANDING.maxSpeed;
      if (soft && inWindow) {
        plane.alt = 0;
        plane.vspeed = 0;
        events.push({ type: 'touchdown', soft, centred, speed: plane.speed });
      } else {
        plane.damage += 1;
        plane.alt = ground + DAMAGE.strikeBounce;
        plane.vspeed = 10;
        plane.speed *= DAMAGE.strikeSpeedKept;
        events.push({ type: 'strike', reason: 'ground' });
      }
    } else {
      plane.damage += 1;
      plane.alt = ground + DAMAGE.strikeBounce;
      plane.vspeed = 10;
      plane.speed *= DAMAGE.strikeSpeedKept;
      events.push({ type: 'strike', reason: 'ground' });
    }
  } else if (overRidge && plane.alt < PLANE.ridgeClearance) {
    plane.damage += 1;
    plane.lateral *= 0.4;
    plane.speed *= DAMAGE.strikeSpeedKept;
    events.push({ type: 'strike', reason: 'ridge' });
  }

  if (plane.damage >= DAMAGE.maxHits) events.push({ type: 'crashed' });
  if (plane.alt < 0) plane.alt = 0;
  return events;
}

export { STEP };
