// Canyon Run — the chase view: dusk sky and ridges in parallax, the valley
// floor and river scrolling past, the ring gates hanging ahead, and the
// aircraft itself, drawn from behind and above with its bank, its shadow and
// its dust and smoke. The plane never leaves the frame; the world moves.
import { VIEW } from './config.js';
import {
  drawSky,
  drawGround,
  screenXForDistance,
  screenYForAltitude,
  isOverRunway,
} from './terrain.js';

const particles = [];

export function spawnDust(x, y, count) {
  for (let i = 0; i < count; i += 1) {
    particles.push({
      x: x + (Math.random() - 0.5) * 60,
      y: y - Math.random() * 8,
      vx: (Math.random() - 0.5) * 90 - 40,
      vy: -20 - Math.random() * 50,
      life: 0.9 + Math.random() * 0.7,
      age: 0,
      size: 5 + Math.random() * 9,
      kind: 'dust',
    });
  }
}

export function spawnSmoke(x, y, count) {
  for (let i = 0; i < count; i += 1) {
    particles.push({
      x: x + (Math.random() - 0.5) * 30,
      y: y + (Math.random() - 0.5) * 16,
      vx: (Math.random() - 0.5) * 40,
      vy: -30 - Math.random() * 40,
      life: 1.2 + Math.random() * 1.1,
      age: 0,
      size: 8 + Math.random() * 14,
      kind: 'smoke',
    });
  }
}

function stepParticles(dt) {
  for (let i = particles.length - 1; i >= 0; i -= 1) {
    const p = particles[i];
    p.age += dt;
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    p.vy -= 12 * dt;
    if (p.age >= p.life) particles.splice(i, 1);
  }
}

function drawParticles(ctx) {
  for (const p of particles) {
    const alpha = Math.max(0, 1 - p.age / p.life) * 0.55;
    ctx.fillStyle = p.kind === 'dust' ? `rgba(214, 196, 160, ${alpha})` : `rgba(40, 40, 44, ${alpha})`;
    ctx.beginPath();
    ctx.arc(p.x, p.y, p.size * (1 + p.age * 0.6), 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawPlane(ctx, plane, time) {
  const x = VIEW.planeX;
  const y = screenYForAltitude(plane.alt);
  // Shadow on the ground below: it shrinks and fades as the plane climbs.
  const shadowScale = Math.max(0.35, 1 - plane.alt / 900);
  ctx.fillStyle = `rgba(0, 0, 0, ${0.32 * shadowScale})`;
  ctx.beginPath();
  ctx.ellipse(x + plane.lateral * 0.12, VIEW.groundY + 12, 46 * shadowScale, 7 * shadowScale, 0, 0, Math.PI * 2);
  ctx.fill();

  ctx.save();
  ctx.translate(x, y);
  ctx.rotate((-plane.displayBank * Math.PI) / 180);
  // Propeller blur at the nose.
  ctx.fillStyle = 'rgba(240, 240, 235, 0.28)';
  ctx.beginPath();
  ctx.ellipse(46, 0, 4, 26 + Math.sin(time * 40) * 2, 0, 0, Math.PI * 2);
  ctx.fill();
  // Tail: fin and stabiliser.
  ctx.fillStyle = '#b8452e';
  ctx.beginPath();
  ctx.moveTo(-34, -2);
  ctx.lineTo(-44, -22);
  ctx.lineTo(-36, -24);
  ctx.lineTo(-26, -4);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#8f2f1e';
  ctx.beginPath();
  ctx.moveTo(-38, 2);
  ctx.lineTo(-52, 10);
  ctx.lineTo(-50, 14);
  ctx.lineTo(-34, 6);
  ctx.closePath();
  ctx.fill();
  // Fuselage: a built little bush plane, cream over teal.
  const body = ctx.createLinearGradient(0, -10, 0, 10);
  body.addColorStop(0, '#f4ead2');
  body.addColorStop(0.55, '#e8dcc0');
  body.addColorStop(1, '#c9a86a');
  ctx.fillStyle = body;
  ctx.beginPath();
  ctx.moveTo(-40, -2);
  ctx.quadraticCurveTo(-20, -11, 8, -9);
  ctx.quadraticCurveTo(38, -7, 46, 0);
  ctx.quadraticCurveTo(38, 7, 8, 9);
  ctx.quadraticCurveTo(-20, 11, -40, 3);
  ctx.closePath();
  ctx.fill();
  // Canopy.
  ctx.fillStyle = '#9fd8e8';
  ctx.beginPath();
  ctx.moveTo(2, -8);
  ctx.quadraticCurveTo(14, -16, 24, -8);
  ctx.quadraticCurveTo(14, -4, 2, -6);
  ctx.closePath();
  ctx.fill();
  // Near wing, swept back, catching the dusk light.
  ctx.fillStyle = '#2e7f8f';
  ctx.beginPath();
  ctx.moveTo(-6, 2);
  ctx.lineTo(-30, 26);
  ctx.lineTo(-18, 30);
  ctx.lineTo(12, 6);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#57a8b8';
  ctx.beginPath();
  ctx.moveTo(-6, 2);
  ctx.lineTo(-26, 24);
  ctx.lineTo(-18, 26);
  ctx.lineTo(10, 5);
  ctx.closePath();
  ctx.fill();
  // Registration stripe and nav lights.
  ctx.fillStyle = '#b8452e';
  ctx.fillRect(-18, -6, 26, 3);
  ctx.fillStyle = '#ff5a4a';
  ctx.beginPath();
  ctx.arc(-30, 27, 2.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#7fd67f';
  ctx.beginPath();
  ctx.arc(12, 5, 2.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
  return { x, y };
}

function drawRings(ctx, rings, plane, time) {
  let nextSeen = false;
  for (const ring of rings) {
    const x = screenXForDistance(plane.d, ring.d);
    if (x < -90 || x > VIEW.width + 90) continue;
    const y = screenYForAltitude(ring.alt);
    const isNext = !ring.passed && !ring.missed && !nextSeen;
    if (isNext) nextSeen = true;
    const pulse = isNext ? 1 + Math.sin(time * 5) * 0.06 : 1;
    const rx = 26 * pulse;
    const ry = 62 * pulse;
    ctx.save();
    ctx.shadowBlur = isNext ? 22 : 10;
    ctx.shadowColor = ring.passed ? '#7fd67f' : ring.missed ? '#888888' : '#ffb02e';
    ctx.strokeStyle = ring.passed ? '#7fd67f' : ring.missed ? 'rgba(160,160,160,0.5)' : '#ffb02e';
    ctx.lineWidth = isNext ? 6 : 4;
    ctx.beginPath();
    ctx.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2);
    ctx.stroke();
    ctx.shadowBlur = 0;
    ctx.strokeStyle = ring.passed ? 'rgba(127,214,127,0.7)' : 'rgba(255,240,200,0.8)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.ellipse(x, y, rx - 8, ry - 10, 0, 0, Math.PI * 2);
    ctx.stroke();
    // Chevrons point the way through.
    ctx.fillStyle = ring.passed ? '#7fd67f' : '#ffe9b0';
    ctx.beginPath();
    ctx.moveTo(x - 5, y - 14);
    ctx.lineTo(x + 5, y - 14);
    ctx.lineTo(x, y - 4);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
    if (isNext) {
      ctx.fillStyle = '#ffe9b0';
      ctx.font = 'bold 13px system-ui, sans-serif';
      ctx.textAlign = 'center';
      const ahead = Math.max(0, Math.round((ring.d - plane.d) / 100) * 100);
      ctx.fillText(`GATE ${ring.index + 1} · ${ahead} FT`, x, y - ry - 14);
    }
  }
}

// view: { terrain, plane, mission, rings, time, crashed }
export function drawScene(ctx, view) {
  const { terrain, plane, time } = view;
  drawSky(ctx, terrain, plane.d, time);
  drawGround(ctx, terrain, plane.d);
  drawRings(ctx, view.rings, plane, time);
  drawPlane(ctx, plane, time);
  stepParticles(1 / 60);
  drawParticles(ctx);
  // A thin red edge vignette when the airframe is hurt.
  if (plane.damage > 0) {
    ctx.fillStyle = `rgba(255, 60, 40, ${0.05 * plane.damage})`;
    ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  }
  return isOverRunway(terrain, plane.d);
}
