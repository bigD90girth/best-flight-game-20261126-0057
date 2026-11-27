// Canyon Run — the loop, the states and the menu. One fixed-step simulation
// (60 Hz) feeding the flight model, the gates and the mission; the renderer
// draws the world, the HUD draws the instruments, and the menu and debrief
// bookend every sortie.
import { VIEW, STEP } from './config.js';
import { createTerrain } from './terrain.js';
import { createAircraft, stepAircraft } from './aircraft.js';
import { stepRings } from './rings.js';
import { missionList, createMission, stepMission } from './missions.js';
import { drawHud } from './hud.js';
import { createInput, readInput, consumeEdges } from './input.js';
import {
  createAudio,
  unlockAudio,
  updateEngineSound,
  playRingChime,
  playThud,
  playStrike,
  playWarning,
  setMuted,
} from './audio.js';
import { drawScene, spawnDust, spawnSmoke } from './render.js';
import { stageShot } from './shots.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const statusEl = document.getElementById('status');

// A read-only handle for playtesting and screenshots: the live game state.
window.__canyonRun = null;

const SEED = 20261127;

const game = {
  terrain: createTerrain(SEED),
  plane: createAircraft(),
  mission: null,
  rings: [],
  banner: null,
  time: 0,
  screen: 'menu', // 'menu' | 'play' | 'paused' | 'debrief'
  selected: 0,
  muted: false,
  audio: createAudio(),
  courseBannerShown: false,
};

game.mission = createMission('ring-run', game.terrain);
game.rings = game.mission.rings;
window.__canyonRun = game;

const input = createInput(canvas);

function readBest(key) {
  try {
    const value = window.localStorage.getItem(key);
    return value === null ? 0 : Number(value) || 0;
  } catch {
    return 0;
  }
}

function writeBest(key, points) {
  try {
    if (points > readBest(key)) window.localStorage.setItem(key, String(points));
  } catch {
    // Best scores are a nicety; the game plays on without them.
  }
}

function setBanner(text, sub, seconds, color) {
  game.banner = { text, sub: sub || null, until: game.time + (seconds || 2.2), color: color || '#ffb02e' };
}

function setStatus(text) {
  if (statusEl) statusEl.textContent = text;
}

function startMission(missionId) {
  game.terrain = createTerrain(SEED);
  game.plane = createAircraft();
  game.mission = createMission(missionId, game.terrain);
  game.rings = game.mission.rings;
  game.banner = null;
  game.courseBannerShown = false;
  game.screen = 'play';
  setStatus(`Flying ${game.mission.id}.`);
}

function backToMenu() {
  game.screen = 'menu';
  game.terrain = createTerrain(SEED);
  game.plane = createAircraft();
  game.mission = createMission('ring-run', game.terrain);
  game.rings = game.mission.rings;
  game.banner = null;
  setStatus('Canyon Run menu.');
}

function handleEvents(events) {
  for (const event of events) {
    if (event.type === 'ring') {
      playRingChime(game.audio, event.combo);
      setBanner(`GATE ${event.index + 1} +${event.points}`, event.combo > 1 ? `COMBO ×${event.combo}` : null, 1.6, '#7fd67f');
    } else if (event.type === 'ring-missed') {
      setBanner(`GATE ${event.index + 1} MISSED`, 'Combo reset', 1.4, '#9db8c4');
    } else if (event.type === 'strike') {
      playStrike(game.audio);
      spawnSmoke(VIEW.planeX, 420, 14);
      setBanner(event.reason === 'ridge' ? 'RIDGE STRIKE' : 'TERRAIN STRIKE', `Damage ${game.plane.damage} of 3`, 1.8, '#ff6b57');
    } else if (event.type === 'touchdown') {
      playThud(game.audio);
      spawnDust(VIEW.planeX, VIEW.groundY, 22);
      setBanner('TOUCHDOWN', event.centred ? 'Centreline. Nicely flown.' : 'On the strip.', 2.6, '#7fd67f');
    } else if (event.type === 'fuel-empty') {
      playWarning(game.audio);
      setBanner('FUEL EMPTY', 'Engine out — glide to the runway', 3, '#ff6b57');
    } else if (event.type === 'crashed') {
      spawnSmoke(VIEW.planeX, 420, 30);
    }
  }
}

function step(dt) {
  const edges = consumeEdges(input);
  if (edges.mute) {
    game.muted = !game.muted;
    setMuted(game.audio, game.muted);
  }
  if (edges.restart && game.screen !== 'menu') {
    startMission(game.mission.id);
    return;
  }
  if (game.screen === 'menu') {
    if (edges.pause) return;
    const keys = input.keys;
    if (keys.has('ArrowUp') || keys.has('KeyW')) {
      game.selected = (game.selected + missionList().length - 1) % missionList().length;
      keys.delete('ArrowUp');
      keys.delete('KeyW');
    }
    if (keys.has('ArrowDown') || keys.has('KeyS')) {
      game.selected = (game.selected + 1) % missionList().length;
      keys.delete('ArrowDown');
      keys.delete('KeyS');
    }
    if (keys.has('Enter') || keys.has('Space')) {
      keys.delete('Enter');
      keys.delete('Space');
      unlockAudio(game.audio);
      startMission(missionList()[game.selected].id);
    }
    return;
  }
  if (game.screen === 'debrief') {
    if (edges.pause) backToMenu();
    return;
  }
  if (edges.pause) {
    game.screen = game.screen === 'paused' ? 'play' : 'paused';
    return;
  }
  if (game.screen === 'paused') return;

  // Flying.
  const flightInput = readInput(input);
  const events = stepAircraft(game.plane, flightInput, game.terrain, dt);
  events.push(...stepRings(game.mission.rings, game.plane, game.mission.score));
  stepMission(game.mission, events, game.plane, dt);
  handleEvents(events);
  if (game.mission.courseComplete && !game.courseBannerShown) {
    game.courseBannerShown = true;
    setBanner('COURSE COMPLETE', 'Land on the runway to bank the run', 3, '#7fd67f');
  }
  updateEngineSound(game.audio, game.plane.throttle, game.plane.speed, true);
  if (game.mission.ended) {
    const bestKey = missionList().find((m) => m.id === game.mission.id).bestKey;
    writeBest(bestKey, game.mission.score.points);
    game.screen = 'debrief';
    setStatus(`Sortie over: ${game.mission.outcome}. Score ${game.mission.score.points}.`);
  }
}

function drawMenu() {
  ctx.fillStyle = 'rgba(6, 20, 30, 0.78)';
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#f4ead2';
  ctx.font = 'bold 64px system-ui, sans-serif';
  ctx.fillText('CANYON RUN', VIEW.width / 2, 190);
  ctx.fillStyle = '#ffb02e';
  ctx.font = '20px system-ui, sans-serif';
  ctx.fillText('rings, fuel and one good landing', VIEW.width / 2, 228);
  const missions = missionList();
  missions.forEach((mission, i) => {
    const y = 320 + i * 96;
    const selected = i === game.selected;
    ctx.fillStyle = selected ? 'rgba(255, 176, 46, 0.16)' : 'rgba(8, 26, 38, 0.6)';
    ctx.fillRect(VIEW.width / 2 - 330, y - 34, 660, 72);
    ctx.strokeStyle = selected ? '#ffb02e' : 'rgba(255, 196, 110, 0.35)';
    ctx.lineWidth = selected ? 2 : 1;
    ctx.strokeRect(VIEW.width / 2 - 330 + 0.5, y - 34 + 0.5, 660, 72);
    ctx.fillStyle = selected ? '#ffb02e' : '#f4ead2';
    ctx.font = 'bold 24px system-ui, sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText(`${i + 1}. ${mission.name}`, VIEW.width / 2 - 306, y + 2);
    ctx.fillStyle = '#9db8c4';
    ctx.font = '15px system-ui, sans-serif';
    ctx.fillText(mission.blurb, VIEW.width / 2 - 306, y + 26);
    const best = readBest(mission.bestKey);
    ctx.textAlign = 'right';
    ctx.fillStyle = '#7fd67f';
    ctx.font = 'bold 16px system-ui, sans-serif';
    ctx.fillText(best > 0 ? `BEST ${best}` : 'NOT FLOWN', VIEW.width / 2 + 306, y + 2);
  });
  ctx.textAlign = 'center';
  ctx.fillStyle = '#9db8c4';
  ctx.font = '16px system-ui, sans-serif';
  ctx.fillText('Arrows / WASD steer · SHIFT throttle up · CTRL or S throttle down · SPACE airbrake', VIEW.width / 2, 640);
  ctx.fillText('Mouse: hold to steer toward the pointer · P pause · M mute · R restart', VIEW.width / 2, 668);
  ctx.fillStyle = '#f4ead2';
  ctx.font = 'bold 18px system-ui, sans-serif';
  ctx.fillText('Press ENTER or click a sortie to fly', VIEW.width / 2, 716);
}

function drawDebrief() {
  ctx.fillStyle = 'rgba(6, 20, 30, 0.62)';
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  const mission = game.mission;
  const title =
    mission.outcome === 'landed'
      ? 'TOUCHDOWN'
      : mission.outcome === 'complete'
        ? 'COURSE COMPLETE'
        : mission.outcome === 'crashed'
          ? 'DITCHED'
          : mission.outcome === 'time-up'
            ? 'TIME UP'
            : mission.outcome === 'overshot'
              ? 'OVERSHOT'
              : 'SORTIE OVER';
  ctx.textAlign = 'center';
  ctx.fillStyle = mission.outcome === 'landed' || mission.outcome === 'complete' ? '#7fd67f' : '#ffb02e';
  ctx.font = 'bold 52px system-ui, sans-serif';
  ctx.fillText(title, VIEW.width / 2, 240);
  ctx.fillStyle = '#f4ead2';
  ctx.font = 'bold 30px system-ui, sans-serif';
  ctx.fillText(`SCORE ${mission.score.points}`, VIEW.width / 2, 300);
  ctx.font = '18px system-ui, sans-serif';
  ctx.fillStyle = '#c8d8de';
  mission.debrief.forEach((line, i) => {
    ctx.fillText(line, VIEW.width / 2, 350 + i * 30);
  });
  ctx.fillStyle = '#9db8c4';
  ctx.font = '16px system-ui, sans-serif';
  ctx.fillText(`Gates ${mission.score.ringsPassed} / ${mission.score.ringsTotal} · best combo ×${mission.score.bestCombo} · fuel ${Math.round(game.plane.fuel)}`, VIEW.width / 2, 350 + mission.debrief.length * 30 + 12);
  ctx.fillStyle = '#f4ead2';
  ctx.font = 'bold 18px system-ui, sans-serif';
  ctx.fillText('R — fly again · P or ESC — back to menu', VIEW.width / 2, 560);
}

function draw() {
  drawScene(ctx, {
    terrain: game.terrain,
    plane: game.plane,
    mission: game.mission,
    rings: game.rings,
    time: game.time,
  });
  if (game.screen === 'play' || game.screen === 'paused') {
    drawHud(ctx, { plane: game.plane, mission: game.mission, banner: game.banner, time: game.time });
    if (game.screen === 'paused') {
      ctx.fillStyle = 'rgba(6, 20, 30, 0.6)';
      ctx.fillRect(0, 0, VIEW.width, VIEW.height);
      ctx.fillStyle = '#f4ead2';
      ctx.font = 'bold 48px system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('PAUSED', VIEW.width / 2, VIEW.height / 2);
      ctx.font = '18px system-ui, sans-serif';
      ctx.fillStyle = '#9db8c4';
      ctx.fillText('P to resume · R to restart · M to mute', VIEW.width / 2, VIEW.height / 2 + 40);
    }
  } else if (game.screen === 'menu') {
    drawMenu();
  } else if (game.screen === 'debrief') {
    drawHud(ctx, { plane: game.plane, mission: game.mission, banner: null, time: game.time });
    drawDebrief();
  }
}

// Screenshot presets: ?shot=start|play|end renders one frozen frame.
const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
if (shot) {
  const staged = stageShot(shot, game);
  game.screen = staged.screen === 'menu' ? 'menu' : staged.screen === 'debrief' ? 'debrief' : 'play';
  if (staged.screen === 'debrief' && !game.mission.ended) game.mission.ended = true;
  draw();
} else {
  let last = performance.now();
  let accumulator = 0;
  function frame(now) {
    const elapsed = Math.min(0.1, (now - last) / 1000);
    last = now;
    accumulator += elapsed;
    while (accumulator >= STEP) {
      game.time += STEP;
      step(STEP);
      accumulator -= STEP;
    }
    draw();
    requestAnimationFrame(frame);
  }
  canvas.addEventListener('mousedown', () => unlockAudio(game.audio));
  window.addEventListener('keydown', () => unlockAudio(game.audio), { once: true });
  requestAnimationFrame(frame);
}
