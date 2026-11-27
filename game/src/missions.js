// Canyon Run — the three sorties. Each one is a different job for the same
// plane and the same canyon: a ring course, one good landing, or a timed
// slalom. A mission owns its clock, its end conditions and its debrief.
import { LANDING, SPRINT, MISSIONS } from './config.js';
import { createRings, createScore, nextRing } from './rings.js';

export function missionList() {
  return [
    {
      id: MISSIONS.ringRun.id,
      name: MISSIONS.ringRun.name,
      blurb: 'Thread 12 ring gates down the valley. Each gate pays fuel back.',
      bestKey: 'canyonrun.best.ring-run',
    },
    {
      id: MISSIONS.landing.id,
      name: MISSIONS.landing.name,
      blurb: 'One approach, one touchdown. Centreline and softness are scored.',
      bestKey: 'canyonrun.best.landing',
    },
    {
      id: MISSIONS.sprint.id,
      name: MISSIONS.sprint.name,
      blurb: 'Eight gates against a 90-second clock. No time to be careful.',
      bestKey: 'canyonrun.best.sprint',
    },
  ];
}

export function createMission(missionId, terrain) {
  const rings = createRings(missionId, terrain.seed);
  const score = createScore();
  score.ringsTotal = rings.length;
  const def = missionList().find((m) => m.id === missionId);
  return {
    id: missionId,
    name: def ? def.name : missionId,
    terrain,
    rings,
    score,
    time: 0,
    timeLimit: missionId === 'sprint' ? SPRINT.timeLimitSeconds : 0,
    ended: false,
    outcome: null, // 'complete' | 'landed' | 'ditched' | 'crashed' | 'time-up' | 'overshot'
    debrief: [],
    landingScore: 0,
  };
}

function finish(mission, outcome, debrief) {
  mission.ended = true;
  mission.outcome = outcome;
  mission.debrief = debrief;
}

// Feed the physics events in; returns nothing, the mission ends itself.
export function stepMission(mission, events, plane, dt) {
  if (mission.ended) return;
  mission.time += dt;
  const s = mission.score;

  for (const event of events) {
    if (event.type === 'crashed') {
      finish(mission, 'crashed', [
        'The airframe gave up after three hard hits.',
        `Score ${s.points} · ${s.ringsPassed} of ${s.ringsTotal} gates.`,
      ]);
      return;
    }
    if (event.type === 'touchdown') {
      const fuelBonus = Math.round(plane.fuel * LANDING.fuelBonusPerUnit);
      const centreBonus = event.centred ? LANDING.centreBonus : 0;
      const softBonus = event.soft ? LANDING.softBonus : 0;
      const landingScore = LANDING.baseBonus + fuelBonus + centreBonus + softBonus;
      mission.landingScore = landingScore;
      s.points += landingScore;
      const lines = [
        event.centred ? 'TOUCHDOWN — right on the centreline.' : 'TOUCHDOWN — on the strip, off the line.',
        `Landing bonus ${landingScore} (fuel ${fuelBonus}${event.centred ? ` · centre ${centreBonus}` : ''}${event.soft ? ` · soft ${softBonus}` : ''}).`,
        `Final score ${s.points}.`,
      ];
      finish(mission, 'landed', lines);
      return;
    }
  }

  if (mission.id === 'sprint' && mission.time >= mission.timeLimit) {
    finish(mission, 'time-up', [
      'The clock ran out.',
      `Score ${s.points} · ${s.ringsPassed} of ${s.ringsTotal} gates · best combo ×${s.bestCombo}.`,
    ]);
    return;
  }

  const settled = mission.rings.filter((r) => r.passed || r.missed).length;
  if (!mission.courseComplete && mission.rings.length > 0 && settled === mission.rings.length) {
    finish(mission, 'complete', [
      mission.id === 'sprint' ? 'All eight gates flown.' : 'All twelve gates flown.',
      `Score ${s.points} · best combo ×${s.bestCombo} · fuel ${Math.round(plane.fuel)}.`,
      'Land on the runway to bank the run, or keep flying.',
    ]);
    // A completed course still lets the pilot land for the bonus, so the
    // mission only truly ends on touchdown, a crash, or running out of sky.
    mission.ended = false;
    mission.outcome = null;
    mission.courseComplete = true;
    return;
  }

  if (mission.id === 'landing') {
    // Fly past the strip without putting it down and the sortie is wasted.
    if (plane.d > mission.terrain.runwayEnd + 4000) {
      finish(mission, 'overshot', [
        'You flew past the runway without landing.',
        `Score ${s.points}. Turn back next time — the strip is the job.`,
      ]);
      return;
    }
  }

  if (plane.engineOut && plane.d > mission.terrain.runwayEnd + 3000) {
    finish(mission, 'ditched', [
      'Out of fuel, out of runway. The plane ditched in the valley.',
      `Score ${s.points} · ${s.ringsPassed} of ${s.ringsTotal} gates.`,
    ]);
  }
}

export function missionGoalText(mission) {
  if (mission.id === 'ring-run') return `Gate ${mission.score.ringsPassed} / ${mission.score.ringsTotal}`;
  if (mission.id === 'sprint') {
    const left = Math.max(0, mission.timeLimit - mission.time);
    return `${mission.score.ringsPassed} / ${mission.score.ringsTotal} gates · ${left.toFixed(0)}s left`;
  }
  return 'Land on the runway';
}

export { nextRing };
