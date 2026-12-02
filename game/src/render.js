// Drawing only: race state in, pixels out. The camera follows the player's
// car with a lookahead, the road is stroked from the centreline samples, and
// the HUD keeps the speed, lap, position and a minimap readable at a glance
// while staying off the road. Cars are told apart by silhouette as much as
// by colour: a sleek wedge, a boxy muscle car and a little winged dart.

import { CARS, FONT, RACE, TRACKS, UI, VIEW } from './config.js';
import { formatTime, PHASE_COUNTDOWN } from './race.js';
import { createRandom } from './random.js';

export const SCREEN_MENU = 'menu';
export const SCREEN_RACE = 'race';
export const SCREEN_PAUSED = 'paused';
export const SCREEN_RESULTS = 'results';

const MENU = {
  carX: 70, carY: 196, carW: 540, carH: 118, carGap: 14,
  trackX: 670, trackY: 196, trackW: 540, trackH: 118, trackGap: 14,
  startX: 440, startY: 626, startW: 400, startH: 56,
};

/** Which menu control a view-space click hit, or null. */
export function menuButtonAt(x, y) {
  for (let i = 0; i < CARS.length; i += 1) {
    const top = MENU.carY + i * (MENU.carH + MENU.carGap);
    if (x >= MENU.carX && x <= MENU.carX + MENU.carW && y >= top && y <= top + MENU.carH) return { type: 'car', index: i };
  }
  for (let i = 0; i < TRACKS.length; i += 1) {
    const top = MENU.trackY + i * (MENU.trackH + MENU.trackGap);
    if (x >= MENU.trackX && x <= MENU.trackX + MENU.trackW && y >= top && y <= top + MENU.trackH) return { type: 'track', index: i };
  }
  if (x >= MENU.startX && x <= MENU.startX + MENU.startW && y >= MENU.startY && y <= MENU.startY + MENU.startH) return { type: 'start', index: 0 };
  return null;
}

export function createRenderer(canvas) {
  const ctx = canvas.getContext('2d');
  const view = { scale: 1, x: 0, y: 0 };
  const decorCache = new Map();

  function resize() {
    const ratio = window.devicePixelRatio || 1;
    canvas.width = Math.round(window.innerWidth * ratio);
    canvas.height = Math.round(window.innerHeight * ratio);
    view.scale = Math.min(canvas.width / VIEW.width, canvas.height / VIEW.height);
    view.x = (canvas.width - VIEW.width * view.scale) / 2;
    view.y = (canvas.height - VIEW.height * view.scale) / 2;
  }

  function text(value, x, y, size, color, align, weight) {
    ctx.font = `${weight || 600} ${size}px ${FONT}`;
    ctx.fillStyle = color;
    ctx.textAlign = align || 'left';
    ctx.fillText(value, x, y);
  }

  function panel(x, y, w, h) {
    ctx.fillStyle = UI.panel;
    ctx.strokeStyle = UI.panelEdge;
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.roundRect(x, y, w, h, 12);
    ctx.fill();
    ctx.stroke();
  }

  function decorationsFor(track) {
    const key = track.def.id;
    if (decorCache.has(key)) return decorCache.get(key);
    const random = createRandom(1234 + key.length * 777);
    const items = [];
    const b = track.bounds;
    for (let tries = 0; tries < 900 && items.length < 110; tries += 1) {
      const x = b.minX + random() * (b.maxX - b.minX);
      const y = b.minY + random() * (b.maxY - b.minY);
      let clear = true;
      for (let i = 0; i < track.samples.length; i += 6) {
        const smp = track.samples[i];
        const dx = x - smp.x;
        const dy = y - smp.y;
        if (dx * dx + dy * dy < (track.halfWidth + 52) ** 2) { clear = false; break; }
      }
      if (clear) items.push({ x, y, size: 10 + random() * 22, alt: random() > 0.5, rot: random() * Math.PI });
    }
    decorCache.set(key, items);
    return items;
  }

  function drawDecorations(track) {
    const pal = track.def.palette;
    for (const item of decorationsFor(track)) {
      ctx.fillStyle = item.alt ? pal.decorAlt : pal.decor;
      if (track.def.id === 'harbor') {
        // Dark rooftops with a couple of lit windows; the neon stays on the kerbs.
        ctx.save();
        ctx.translate(item.x, item.y);
        ctx.rotate(item.rot);
        ctx.fillStyle = item.alt ? '#1a2333' : '#0e1420';
        ctx.fillRect(-item.size, -item.size * 0.7, item.size * 2, item.size * 1.4);
        ctx.fillStyle = '#ffd98a';
        ctx.fillRect(-item.size * 0.5, -item.size * 0.3, 4, 4);
        ctx.fillRect(item.size * 0.2, item.size * 0.1, 4, 4);
        ctx.restore();
      } else if (track.def.id === 'dune') {
        ctx.beginPath();
        ctx.moveTo(item.x - item.size, item.y + item.size * 0.6);
        ctx.lineTo(item.x, item.y - item.size);
        ctx.lineTo(item.x + item.size, item.y + item.size * 0.6);
        ctx.closePath();
        ctx.fill();
      } else {
        ctx.beginPath();
        ctx.arc(item.x, item.y, item.size, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = pal.groundDark;
        ctx.beginPath();
        ctx.arc(item.x - item.size * 0.3, item.y - item.size * 0.3, item.size * 0.55, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  }

  function roadPath(track) {
    const samples = track.samples;
    ctx.beginPath();
    ctx.moveTo(samples[0].x, samples[0].y);
    for (let i = 1; i < samples.length; i += 1) ctx.lineTo(samples[i].x, samples[i].y);
    ctx.closePath();
  }

  function drawTrack(track) {
    const pal = track.def.palette;
    const b = track.bounds;
    ctx.fillStyle = pal.ground;
    ctx.fillRect(b.minX - 400, b.minY - 400, b.maxX - b.minX + 800, b.maxY - b.minY + 800);
    drawDecorations(track);
    ctx.lineJoin = 'round';
    ctx.lineCap = 'round';
    roadPath(track);
    ctx.strokeStyle = pal.kerb;
    ctx.lineWidth = track.def.width + 16;
    ctx.stroke();
    roadPath(track);
    ctx.strokeStyle = pal.road;
    ctx.lineWidth = track.def.width;
    ctx.stroke();
    roadPath(track);
    ctx.strokeStyle = pal.line;
    ctx.lineWidth = 3;
    ctx.setLineDash([26, 30]);
    ctx.stroke();
    ctx.setLineDash([]);
    // The start/finish line: a chequered strip across the road at s = 0.
    const s0 = track.samples[0];
    const px = -s0.ty;
    const py = s0.tx;
    const cells = 10;
    const cellW = track.def.width / cells;
    for (let row = 0; row < 2; row += 1) {
      for (let col = 0; col < cells; col += 1) {
        const along = row * cellW - cellW;
        const side = -track.halfWidth + col * cellW;
        ctx.fillStyle = (row + col) % 2 === 0 ? '#f4f4f4' : '#14181f';
        ctx.save();
        ctx.translate(s0.x + s0.tx * along + px * side, s0.y + s0.ty * along + py * side);
        ctx.rotate(Math.atan2(s0.ty, s0.tx));
        ctx.fillRect(0, 0, cellW, cellW);
        ctx.restore();
      }
    }
  }

  function drawCarShape(spec, steerVisual) {
    const L = spec.length;
    const W = spec.width;
    // Wheels first, front pair turned with the steering.
    ctx.fillStyle = '#101216';
    const wheel = (x, y, angle) => {
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(angle);
      ctx.fillRect(-5, -3.4, 10, 6.8);
      ctx.restore();
    };
    wheel(L * 0.3, -W / 2 - 1, steerVisual * 0.4);
    wheel(L * 0.3, W / 2 + 1, steerVisual * 0.4);
    wheel(-L * 0.32, -W / 2 - 1, 0);
    wheel(-L * 0.32, W / 2 + 1, 0);
    // Body by silhouette.
    ctx.fillStyle = spec.color;
    ctx.beginPath();
    if (spec.shape === 'sleek') {
      ctx.moveTo(L / 2, 0);
      ctx.lineTo(L * 0.18, -W / 2);
      ctx.lineTo(-L / 2, -W / 2);
      ctx.lineTo(-L / 2, W / 2);
      ctx.lineTo(L * 0.18, W / 2);
    } else if (spec.shape === 'muscle') {
      ctx.moveTo(L / 2, -W * 0.42);
      ctx.lineTo(L / 2, W * 0.42);
      ctx.lineTo(L * 0.2, W / 2);
      ctx.lineTo(-L / 2, W / 2);
      ctx.lineTo(-L / 2, -W / 2);
      ctx.lineTo(L * 0.2, -W / 2);
    } else {
      ctx.moveTo(L / 2, 0);
      ctx.lineTo(L * 0.05, -W / 2);
      ctx.lineTo(-L / 2, -W * 0.4);
      ctx.lineTo(-L / 2, W * 0.4);
      ctx.lineTo(L * 0.05, W / 2);
    }
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = spec.trim;
    ctx.lineWidth = 2;
    ctx.stroke();
    // Cabin, stripe and (for the dart and muscle) a rear wing.
    ctx.fillStyle = spec.trim;
    ctx.beginPath();
    ctx.roundRect(-L * 0.16, -W * 0.3, L * 0.36, W * 0.6, 4);
    ctx.fill();
    ctx.fillRect(-L / 2 + 2, -2.2, L - 6, 4.4);
    if (spec.shape !== 'sleek') ctx.fillRect(-L / 2 - 3, -W * 0.62, 6, W * 1.24);
  }

  function drawCar(car) {
    ctx.save();
    ctx.translate(car.x, car.y);
    ctx.rotate(car.heading);
    drawCarShape(car.spec, car.steerVisual);
    ctx.restore();
    // Number roundel and, for the player, a marker so you can find yourself.
    ctx.save();
    ctx.translate(car.x, car.y);
    ctx.fillStyle = 'rgba(10,14,20,0.75)';
    ctx.beginPath();
    ctx.arc(0, 0, 9, 0, Math.PI * 2);
    ctx.fill();
    text(String(car.number), 0, 4, 11, '#ffffff', 'center', 800);
    if (car.isPlayer) {
      ctx.fillStyle = UI.accent;
      ctx.beginPath();
      ctx.moveTo(0, -34);
      ctx.lineTo(-8, -46);
      ctx.lineTo(8, -46);
      ctx.closePath();
      ctx.fill();
    }
    ctx.restore();
  }

  function drawMinimap(state, x, y, w, h) {
    const track = state.track;
    const b = track.bounds;
    const sx = w / (b.maxX - b.minX);
    const sy = h / (b.maxY - b.minY);
    const scale = Math.min(sx, sy);
    const ox = x + (w - (b.maxX - b.minX) * scale) / 2;
    const oy = y + (h - (b.maxY - b.minY) * scale) / 2;
    panel(x - 8, y - 8, w + 16, h + 16);
    ctx.beginPath();
    for (let i = 0; i < track.samples.length; i += 4) {
      const smp = track.samples[i];
      const mx = ox + (smp.x - b.minX) * scale;
      const my = oy + (smp.y - b.minY) * scale;
      if (i === 0) ctx.moveTo(mx, my);
      else ctx.lineTo(mx, my);
    }
    ctx.closePath();
    ctx.strokeStyle = track.def.palette.line;
    ctx.lineWidth = 3;
    ctx.stroke();
    for (const car of state.cars) {
      ctx.fillStyle = car.isPlayer ? UI.accent : car.spec.color;
      ctx.beginPath();
      ctx.arc(ox + (car.x - b.minX) * scale, oy + (car.y - b.minY) * scale, car.isPlayer ? 5 : 3.6, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  function drawSpeedometer(player) {
    const cx = VIEW.width - 118;
    const cy = VIEW.height - 104;
    const kmh = Math.round(Math.abs(player.forwardSpeed) * RACE.kmhPerPixel);
    panel(cx - 96, cy - 82, 192, 164);
    ctx.beginPath();
    ctx.arc(cx, cy + 8, 64, Math.PI * 0.75, Math.PI * 2.25);
    ctx.strokeStyle = 'rgba(255,255,255,0.18)';
    ctx.lineWidth = 9;
    ctx.stroke();
    const frac = Math.min(1, Math.abs(player.forwardSpeed) / player.spec.topSpeed);
    ctx.beginPath();
    ctx.arc(cx, cy + 8, 64, Math.PI * 0.75, Math.PI * 0.75 + frac * Math.PI * 1.5);
    ctx.strokeStyle = frac > 0.92 ? UI.bad : UI.accent;
    ctx.stroke();
    text(String(kmh), cx, cy + 30, 44, UI.text, 'center', 800);
    text('km/h', cx, cy + 54, 15, UI.muted, 'center');
  }

  function drawHud(state) {
    const player = state.player;
    panel(18, 16, 252, 108);
    text(`POS ${player.position}/${RACE.fieldSize}`, 36, 58, 36, UI.text, 'left', 800);
    text(`LAP ${Math.min(player.lap, RACE.laps)}/${RACE.laps}`, 36, 96, 24, UI.accent, 'left', 800);
    panel(VIEW.width / 2 - 150, 16, 300, 78);
    text(formatTime(state.time), VIEW.width / 2, 52, 30, UI.text, 'center', 800);
    text(`LAST ${formatTime(player.lastLap)}   BEST ${formatTime(player.bestLap)}`, VIEW.width / 2, 80, 15, UI.muted, 'center');
    drawMinimap(state, 26, VIEW.height - 176, 216, 142);
    drawSpeedometer(player);
    if (state.wrongWay) text('WRONG WAY!', VIEW.width / 2, 170, 40, UI.bad, 'center', 900);
    else if (state.message && state.time < state.messageUntil) text(state.message, VIEW.width / 2, 170, 40, UI.accent, 'center', 900);
    if (player.offRoad && state.phase !== PHASE_COUNTDOWN) text('OFF ROAD', VIEW.width / 2, VIEW.height - 36, 20, UI.bad, 'center', 800);
  }

  function drawCountdown(state) {
    const remain = Math.max(0, state.countdown);
    const lit = remain > 2.2 ? 1 : remain > 1.2 ? 2 : 3;
    panel(VIEW.width / 2 - 130, 120, 260, 96);
    for (let i = 0; i < 3; i += 1) {
      ctx.fillStyle = i < lit ? '#ff4747' : 'rgba(255,255,255,0.14)';
      ctx.beginPath();
      ctx.arc(VIEW.width / 2 - 64 + i * 64, 162, 22, 0, Math.PI * 2);
      ctx.fill();
    }
    text('GET READY', VIEW.width / 2, 204, 20, UI.text, 'center', 800);
    text('W / ↑ throttle · S / ↓ brake · A D steer · SPACE handbrake', VIEW.width / 2, VIEW.height - 30, 18, UI.muted, 'center');
  }

  function statBar(x, y, label, frac) {
    text(label, x, y + 5, 14, UI.muted, 'left', 700);
    ctx.fillStyle = 'rgba(255,255,255,0.14)';
    ctx.fillRect(x + 62, y - 7, 150, 10);
    ctx.fillStyle = UI.accent;
    ctx.fillRect(x + 62, y - 7, 150 * Math.max(0.05, Math.min(1, frac)), 10);
  }

  function drawMenu(ui) {
    ctx.fillStyle = '#101820';
    ctx.fillRect(0, 0, VIEW.width, VIEW.height);
    text('SLIPSTREAM VALE', VIEW.width / 2, 84, 58, UI.text, 'center', 900);
    text('Three laps · six cars · brake early or run wide', VIEW.width / 2, 122, 20, UI.muted, 'center');
    text('CHOOSE YOUR CAR  (← →)', MENU.carX, 176, 19, UI.accent, 'left', 800);
    text('CHOOSE YOUR TRACK  (↑ ↓)', MENU.trackX, 176, 19, UI.accent, 'left', 800);
    for (let i = 0; i < CARS.length; i += 1) {
      const car = CARS[i];
      const top = MENU.carY + i * (MENU.carH + MENU.carGap);
      const selected = ui.carIndex === i;
      ctx.fillStyle = selected ? 'rgba(255,210,62,0.14)' : UI.panel;
      ctx.strokeStyle = selected ? UI.accent : UI.panelEdge;
      ctx.lineWidth = selected ? 3 : 1.5;
      ctx.beginPath();
      ctx.roundRect(MENU.carX, top, MENU.carW, MENU.carH, 12);
      ctx.fill();
      ctx.stroke();
      ctx.save();
      ctx.translate(MENU.carX + 86, top + MENU.carH / 2);
      ctx.scale(1.5, 1.5);
      drawCarShape(car, 0);
      ctx.restore();
      text(car.name, MENU.carX + 170, top + 34, 24, UI.text, 'left', 800);
      text(car.blurb, MENU.carX + 170, top + 58, 16, UI.muted, 'left');
      statBar(MENU.carX + 170, top + 80, 'SPEED', car.topSpeed / 620);
      statBar(MENU.carX + 170, top + 102, 'GRIP', car.grip / 10);
    }
    for (let i = 0; i < TRACKS.length; i += 1) {
      const trackDef = TRACKS[i];
      const top = MENU.trackY + i * (MENU.trackH + MENU.trackGap);
      const selected = ui.trackIndex === i;
      ctx.fillStyle = selected ? 'rgba(255,210,62,0.14)' : UI.panel;
      ctx.strokeStyle = selected ? UI.accent : UI.panelEdge;
      ctx.lineWidth = selected ? 3 : 1.5;
      ctx.beginPath();
      ctx.roundRect(MENU.trackX, top, MENU.trackW, MENU.trackH, 12);
      ctx.fill();
      ctx.stroke();
      // A miniature outline of the loop, straight from the control points.
      const pts = trackDef.points;
      let minX = Infinity; let minY = Infinity; let maxX = -Infinity; let maxY = -Infinity;
      for (const [px, py] of pts) {
        if (px < minX) minX = px; if (py < minY) minY = py;
        if (px > maxX) maxX = px; if (py > maxY) maxY = py;
      }
      const scale = Math.min(120 / (maxX - minX), 78 / (maxY - minY));
      ctx.beginPath();
      pts.forEach(([px, py], idx) => {
        const mx = MENU.trackX + 24 + (px - minX) * scale;
        const my = top + 18 + (py - minY) * scale;
        if (idx === 0) ctx.moveTo(mx, my);
        else ctx.lineTo(mx, my);
      });
      ctx.closePath();
      ctx.strokeStyle = trackDef.palette.line;
      ctx.lineWidth = 4;
      ctx.stroke();
      text(trackDef.name, MENU.trackX + 170, top + 40, 24, UI.text, 'left', 800);
      text(trackDef.blurb, MENU.trackX + 170, top + 66, 16, UI.muted, 'left');
      text(`${RACE.laps} laps · ${RACE.fieldSize} cars`, MENU.trackX + 170, top + 92, 15, UI.muted, 'left');
    }
    ctx.fillStyle = UI.accent;
    ctx.beginPath();
    ctx.roundRect(MENU.startX, MENU.startY, MENU.startW, MENU.startH, 12);
    ctx.fill();
    text('START RACE  (ENTER)', VIEW.width / 2, MENU.startY + 37, 24, '#1a1405', 'center', 900);
    text('WASD / arrows drive · SPACE handbrake · P pause · M mute', VIEW.width / 2, 706, 16, UI.muted, 'center');
  }

  function drawResults(state, bestLapStored) {
    const rows = state.results || [];
    panel(VIEW.width / 2 - 330, 110, 660, 470);
    text('RESULTS', VIEW.width / 2, 176, 40, UI.text, 'center', 900);
    text(state.track.def.name, VIEW.width / 2, 206, 19, UI.muted, 'center');
    let y = 252;
    rows.forEach((row, i) => {
      const isYou = row.isPlayer;
      if (isYou) {
        ctx.fillStyle = 'rgba(255,210,62,0.16)';
        ctx.fillRect(VIEW.width / 2 - 300, y - 26, 600, 38);
      }
      text(`${i + 1}.`, VIEW.width / 2 - 280, y, 22, isYou ? UI.accent : UI.text, 'left', 800);
      text(row.isPlayer ? 'You' : row.name, VIEW.width / 2 - 236, y, 22, isYou ? UI.accent : UI.text, 'left', isYou ? 800 : 600);
      const timeText = row.finished ? formatTime(row.time) : 'DNF';
      text(timeText, VIEW.width / 2 + 130, y, 22, UI.text, 'right');
      const gapText = i === 0 ? '' : row.finished && rows[0].finished ? `+${(row.time - rows[0].time).toFixed(1)}` : '';
      text(gapText, VIEW.width / 2 + 220, y, 19, UI.muted, 'right');
      y += 42;
    });
    text(`Your best lap ${formatTime(state.player.bestLap)}${bestLapStored ? ` · all-time ${formatTime(bestLapStored)}` : ''}`, VIEW.width / 2, y + 16, 18, UI.muted, 'center');
    text('R — race again · ESC — menu', VIEW.width / 2, 556, 19, UI.accent, 'center', 800);
  }

  /** Paint one frame: the world under the camera, then the screen's overlay. */
  function draw(state, screen, ui) {
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.fillStyle = '#0a0e14';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.setTransform(view.scale, 0, 0, view.scale, view.x, view.y);
    if (screen === SCREEN_MENU) {
      drawMenu(ui);
      return;
    }
    const player = state.player;
    const track = state.track;
    let camX = player.x + player.vx * 0.32;
    let camY = player.y + player.vy * 0.32;
    const b = track.bounds;
    camX = Math.max(b.minX + VIEW.width / 2 - 120, Math.min(b.maxX - VIEW.width / 2 + 120, camX));
    camY = Math.max(b.minY + VIEW.height / 2 - 120, Math.min(b.maxY - VIEW.height / 2 + 120, camY));
    if (player.scrape > 0) {
      camX += Math.sin(state.time * 91) * 6 * player.scrape;
      camY += Math.cos(state.time * 83) * 6 * player.scrape;
    }
    ctx.save();
    ctx.translate(VIEW.width / 2 - camX, VIEW.height / 2 - camY);
    drawTrack(track);
    for (const mark of state.marks) {
      ctx.save();
      ctx.translate(mark.x, mark.y);
      ctx.rotate(mark.heading);
      ctx.fillStyle = `rgba(12,12,14,${mark.alpha})`;
      ctx.fillRect(-16, -9, 32, 5);
      ctx.fillRect(-16, 4, 32, 5);
      ctx.restore();
    }
    for (const p of state.particles) {
      const a = Math.max(0, p.life / p.maxLife);
      ctx.fillStyle = p.kind === 'spark' ? `rgba(255,190,80,${a})` : `rgba(200,180,150,${a * 0.6})`;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.size * (p.kind === 'dust' ? 2 - a : 1), 0, Math.PI * 2);
      ctx.fill();
    }
    const drawOrder = [...state.cars].sort((a, b2) => a.y - b2.y);
    for (const car of drawOrder) drawCar(car);
    ctx.restore();
    drawHud(state);
    if (state.phase === PHASE_COUNTDOWN) drawCountdown(state);
    if (screen === SCREEN_PAUSED) {
      panel(VIEW.width / 2 - 220, VIEW.height / 2 - 90, 440, 180);
      text('PAUSED', VIEW.width / 2, VIEW.height / 2 - 18, 42, UI.text, 'center', 900);
      text('P — resume · ESC — menu', VIEW.width / 2, VIEW.height / 2 + 28, 19, UI.muted, 'center');
    }
    if (screen === SCREEN_RESULTS) drawResults(state, ui.bestLapStored);
  }

  resize();
  window.addEventListener('resize', resize);
  return { draw };
}
