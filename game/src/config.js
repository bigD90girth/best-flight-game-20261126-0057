// Canyon Run — every tunable number lives here, so the flight model, the
// missions and the renderer all agree on the same physics.
export const VIEW = {
  width: 1280,
  height: 800,
  // The ground line sits here on screen; altitude maps above it.
  groundY: 640,
  // Screen pixels per foot of altitude.
  feetPerPixel: 0.55,
  // The plane's fixed screen position (the world scrolls past it).
  planeX: 470,
};

export const PLANE = {
  // Feet.
  startAltitude: 260,
  // Knots. Cruise, slowest flyable, fastest.
  cruiseSpeed: 150,
  minSpeed: 55,
  maxSpeed: 240,
  stallSpeed: 62,
  // How fast speed chases its target (per second).
  speedResponse: 0.55,
  // Climb/descend rates, feet per second at full stick.
  climbRate: 95,
  descendRate: 120,
  // Climbing bleeds speed, diving gains it (knots per second at full pitch).
  climbSpeedCost: 26,
  diveSpeedGain: 20,
  // Turn: degrees per second at full stick, and the bank angle drawn.
  turnRate: 26,
  maxBankDeg: 38,
  // How fast the lateral offset follows a heading error (per second).
  driftRate: 0.9,
  // Valley half-width in lateral units; outside it you are over the ridges.
  valleyHalfWidth: 230,
  // Feet of altitude that clears the ridges.
  ridgeClearance: 420,
};

export const FUEL = {
  start: 100,
  // Burn per second: base + throttle squared * full. Cruising sips, full burns.
  baseBurn: 0.22,
  fullBurn: 1.55,
  // Fuel a ring gate gives back.
  ringRefund: 9,
  // Below this the gauge flashes and the low-fuel warning sounds.
  lowWarning: 25,
};

export const DAMAGE = {
  maxHits: 3,
  // Speed kept after a terrain strike (fraction).
  strikeSpeedKept: 0.65,
  // Feet the bounce throws the plane back up.
  strikeBounce: 70,
};

export const RINGS = {
  // Pass window: feet of distance and altitude around the gate centre.
  passDistance: 55,
  passAltitude: 62,
  // Base points per gate; multiplied by the combo.
  basePoints: 100,
  // Combo grows per consecutive gate, capped here.
  maxCombo: 5,
};

export const LANDING = {
  // Touchdown is scored when vertical speed is softer than this (ft/s).
  softVerticalSpeed: 24,
  // Speed window (knots) for a survivable touchdown.
  minSpeed: 60,
  maxSpeed: 150,
  // Lateral units off the centreline that still count as on the strip.
  centreTolerance: 70,
  // Bonus points.
  baseBonus: 500,
  fuelBonusPerUnit: 5,
  centreBonus: 300,
  softBonus: 200,
};

export const SPRINT = {
  timeLimitSeconds: 90,
  ringCount: 8,
};

export const MISSIONS = {
  ringRun: { id: 'ring-run', name: 'Ring Run', rings: 12 },
  landing: { id: 'landing', name: 'Precision Landing', rings: 0 },
  sprint: { id: 'sprint', name: 'Slalom Sprint', rings: 8 },
};

// Fixed timestep for the simulation, seconds.
export const STEP = 1 / 60;
