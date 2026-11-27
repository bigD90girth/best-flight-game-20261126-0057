// Canyon Run — the ring gates: where they hang, when the plane threads one,
// and what a streak is worth. A gate is a glowing hoop over the river; fly
// through its window and the combo climbs, miss one and it resets.
import { RINGS, FUEL } from './config.js';
import { mulberry32 } from './terrain.js';

export function createRings(missionId, seed) {
  const count = missionId === 'ring-run' ? 12 : missionId === 'sprint' ? 8 : 0;
  const rand = mulberry32(seed + 77);
  const rings = [];
  // Gates march down the valley, before the runway, at heights that make the
  // pilot climb, dive and hold the middle.
  const firstD = 1600;
  const spacing = 1350;
  for (let i = 0; i < count; i += 1) {
    const d = firstD + i * spacing + (rand() - 0.5) * 260;
    const alt = 150 + rand() * 260;
    rings.push({ index: i, d, alt, passed: false, missed: false });
  }
  return rings;
}

export function createScore() {
  return { points: 0, combo: 0, bestCombo: 0, ringsPassed: 0, ringsTotal: 0 };
}

// Check the plane against every gate it has not yet settled. Returns events:
//   { type: 'ring', index, combo, points } — threaded, fuel refunded
//   { type: 'ring-missed', index } — flown past, combo resets
export function stepRings(rings, plane, score) {
  const events = [];
  for (const ring of rings) {
    if (ring.passed || ring.missed) continue;
    const dGap = plane.d - ring.d;
    if (dGap > RINGS.passDistance) {
      ring.missed = true;
      score.combo = 0;
      events.push({ type: 'ring-missed', index: ring.index });
      continue;
    }
    if (Math.abs(dGap) <= RINGS.passDistance && Math.abs(plane.alt - ring.alt) <= RINGS.passAltitude) {
      ring.passed = true;
      score.combo = Math.min(RINGS.maxCombo, score.combo + 1);
      score.bestCombo = Math.max(score.bestCombo, score.combo);
      score.ringsPassed += 1;
      const points = RINGS.basePoints * score.combo;
      score.points += points;
      plane.fuel = Math.min(100, plane.fuel + FUEL.ringRefund);
      events.push({ type: 'ring', index: ring.index, combo: score.combo, points });
    }
  }
  return events;
}

// The next gate the pilot should be aiming at, or null when the course is done.
export function nextRing(rings) {
  for (const ring of rings) {
    if (!ring.passed && !ring.missed) return ring;
  }
  return null;
}
