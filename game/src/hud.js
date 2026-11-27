// Canyon Run — the lit instruments. Everything the pilot needs at a glance:
// altitude, speed, heading, fuel, damage, score, combo, gates and throttle,
// plus the warnings that matter (stall, low fuel, engine out) and the
// banners that say what just happened.
import { VIEW, FUEL, DAMAGE } from './config.js';

const PANEL = 'rgba(8, 26, 38, 0.78)';
const PANEL_EDGE = 'rgba(255, 196, 110, 0.45)';
const INK = '#f4ead2';
const AMBER = '#ffb02e';
const GREEN = '#7fd67f';
const RED = '#ff6b57';

function panel(ctx, x, y, w, h) {
  ctx.fillStyle = PANEL;
  ctx.fillRect(x, y, w, h);
  ctx.strokeStyle = PANEL_EDGE;
  ctx.lineWidth = 1;
  ctx.strokeRect(x + 0.5, y + 0.5, w, h);
}

function label(ctx, text, x, y, size, color, align) {
  ctx.fillStyle = color || INK;
  ctx.font = `bold ${size}px system-ui, sans-serif`;
  ctx.textAlign = align || 'left';
  ctx.textBaseline = 'alphabetic';
  ctx.fillText(text, x, y);
}

function headingName(deg) {
  const names = ['N', 'NE', 'E', 'SE', 'S', 'SW', 'W', 'NW'];
  const i = Math.round((((deg % 360) + 360) % 360) / 45) % 8;
  return names[i];
}

export function drawHud(ctx, view) {
  const { plane, mission, banner, time } = view;
  const score = mission.score;

  // Top left: score, combo, gates, mission goal.
  panel(ctx, 16, 14, 300, 96);
  label(ctx, `SCORE ${score.points}`, 30, 42, 24, INK);
  label(ctx, score.combo > 1 ? `COMBO ×${score.combo}` : 'COMBO —', 30, 68, 15, score.combo > 1 ? AMBER : '#9db8c4');
  label(
    ctx,
    mission.rings.length > 0
      ? `GATES ${score.ringsPassed} / ${score.ringsTotal}`
      : 'LAND ON THE RUNWAY',
    30, 92, 15, '#9db8c4',
  );
  label(ctx, mission.id === 'sprint' ? `${Math.max(0, mission.timeLimit - mission.time).toFixed(0)}s` : mission.name.toUpperCase(), 300, 68, 15, AMBER, 'right');

  // Top right: fuel gauge, throttle bar, damage pips.
  panel(ctx, VIEW.width - 316, 14, 300, 96);
  const fuelLow = plane.fuel <= FUEL.lowWarning;
  const fuelColor = fuelLow ? (Math.floor(time * 4) % 2 === 0 ? RED : AMBER) : plane.fuel > 50 ? GREEN : AMBER;
  label(ctx, 'FUEL', VIEW.width - 302, 40, 13, '#9db8c4');
  ctx.fillStyle = 'rgba(255,255,255,0.12)';
  ctx.fillRect(VIEW.width - 302, 48, 180, 12);
  ctx.fillStyle = fuelColor;
  ctx.fillRect(VIEW.width - 302, 48, Math.max(0, 180 * (plane.fuel / 100)), 12);
  label(ctx, `${Math.round(plane.fuel)}`, VIEW.width - 116, 60, 15, fuelColor);
  label(ctx, 'THR', VIEW.width - 302, 84, 13, '#9db8c4');
  ctx.fillStyle = 'rgba(255,255,255,0.12)';
  ctx.fillRect(VIEW.width - 302, 92 - 14 + 8, 180, 8);
  ctx.fillStyle = '#6fb7d9';
  ctx.fillRect(VIEW.width - 302, 92 - 14 + 8, 180 * plane.throttle, 8);
  label(ctx, 'DMG', VIEW.width - 116, 84, 13, '#9db8c4');
  for (let i = 0; i < DAMAGE.maxHits; i += 1) {
    ctx.beginPath();
    ctx.arc(VIEW.width - 104 + i * 22, 82, 7, 0, Math.PI * 2);
    ctx.fillStyle = i < plane.damage ? RED : 'rgba(255,255,255,0.18)';
    ctx.fill();
  }

  // Bottom left: artificial horizon + compass tape.
  const cx = 96;
  const cy = VIEW.height - 96;
  ctx.save();
  ctx.beginPath();
  ctx.arc(cx, cy, 62, 0, Math.PI * 2);
  ctx.clip();
  ctx.fillStyle = '#2a6d8f';
  ctx.fillRect(cx - 62, cy - 62, 124, 124);
  ctx.translate(cx, cy);
  ctx.rotate((-plane.displayBank * Math.PI) / 180);
  ctx.translate(0, plane.displayPitch * 2.2);
  ctx.fillStyle = '#2a6d8f';
  ctx.fillRect(-70, -70, 140, 70);
  ctx.fillStyle = '#5a4632';
  ctx.fillRect(-70, 0, 140, 70);
  ctx.fillStyle = INK;
  ctx.fillRect(-70, -1, 140, 2);
  ctx.restore();
  ctx.beginPath();
  ctx.arc(cx, cy, 62, 0, Math.PI * 2);
  ctx.strokeStyle = PANEL_EDGE;
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.fillStyle = AMBER;
  ctx.beginPath();
  ctx.moveTo(cx - 8, cy - 4);
  ctx.lineTo(cx + 8, cy - 4);
  ctx.lineTo(cx, cy + 6);
  ctx.closePath();
  ctx.fill();
  label(ctx, `${Math.round(plane.alt)} FT`, cx, cy + 84, 15, INK, 'center');

  // Compass tape: headings around the current one, centre marker on top.
  const tapeX = 190;
  const tapeW = 300;
  const tapeY = VIEW.height - 62;
  panel(ctx, tapeX, tapeY - 26, tapeW, 52);
  const heading = ((plane.heading % 360) + 360) % 360;
  ctx.save();
  ctx.beginPath();
  ctx.rect(tapeX, tapeY - 26, tapeW, 52);
  ctx.clip();
  for (let d = -60; d <= 60; d += 5) {
    const h = Math.round((heading + d) / 5) * 5;
    const x = tapeX + tapeW / 2 + (h - heading) * 2.4;
    const major = h % 30 === 0;
    ctx.strokeStyle = major ? INK : 'rgba(244,234,210,0.4)';
    ctx.beginPath();
    ctx.moveTo(x, tapeY + (major ? 2 : 8));
    ctx.lineTo(x, tapeY + 16);
    ctx.stroke();
    if (major) label(ctx, String(((h % 360) + 360) % 360).padStart(3, '0'), x, tapeY + 32 - 8, 11, INK, 'center');
  }
  ctx.restore();
  ctx.fillStyle = AMBER;
  ctx.beginPath();
  ctx.moveTo(tapeX + tapeW / 2 - 6, tapeY - 26);
  ctx.lineTo(tapeX + tapeW / 2 + 6, tapeY - 26);
  ctx.lineTo(tapeX + tapeW / 2, tapeY - 14);
  ctx.closePath();
  ctx.fill();
  label(ctx, `${String(Math.round(heading)).padStart(3, '0')}° ${headingName(heading)}`, tapeX + tapeW / 2, tapeY - 34, 14, INK, 'center');

  // Bottom right: altitude and speed, big and lit.
  panel(ctx, VIEW.width - 316, VIEW.height - 110, 300, 96);
  label(ctx, `${Math.round(plane.speed)}`, VIEW.width - 290, VIEW.height - 44, 40, INK);
  label(ctx, 'KNOTS', VIEW.width - 290, VIEW.height - 22, 13, '#9db8c4');
  label(ctx, `${Math.round(plane.alt)}`, VIEW.width - 130, VIEW.height - 44, 40, INK, 'right');
  label(ctx, 'FEET', VIEW.width - 130, VIEW.height - 22, 13, '#9db8c4', 'right');
  const vs = plane.vspeed;
  label(ctx, vs >= 0 ? `▲ ${Math.round(vs)} fpm` : `▼ ${Math.round(-vs)} fpm`, VIEW.width - 210, VIEW.height - 22, 13, vs >= 0 ? GREEN : AMBER, 'center');

  // Warnings.
  let warnY = 128;
  if (plane.stalled) {
    label(ctx, 'STALL — NOSE DOWN, ADD THROTTLE', VIEW.width / 2, warnY, 18, RED, 'center');
    warnY += 26;
  }
  if (plane.engineOut) {
    label(ctx, 'ENGINE OUT — GLIDE TO THE RUNWAY', VIEW.width / 2, warnY, 18, RED, 'center');
    warnY += 26;
  } else if (fuelLow) {
    label(ctx, 'LOW FUEL — FLY A GATE TO REFUEL', VIEW.width / 2, warnY, 18, AMBER, 'center');
  }

  // Centre banner: what just happened, fading out.
  if (banner && banner.until > time) {
    const alpha = Math.min(1, (banner.until - time) / 0.6);
    ctx.globalAlpha = alpha;
    label(ctx, banner.text, VIEW.width / 2, 210, 34, banner.color || AMBER, 'center');
    if (banner.sub) label(ctx, banner.sub, VIEW.width / 2, 244, 16, INK, 'center');
    ctx.globalAlpha = 1;
  }
}
