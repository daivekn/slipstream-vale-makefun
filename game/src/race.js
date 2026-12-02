// Race control: the grid, the countdown lights, three laps of progress
// tracking for six cars, positions, lap times, the finish, plus the skid
// marks and dust the renderer paints. The world advances in fixed steps;
// step() returns event flags so the caller can play sounds and announce.

import { CARS, RACE, RIVALS } from './config.js';
import { buildTrack, locateAnywhere, locateOnTrack, roadPoint } from './track.js';
import { createCar, placeCar, stepCar } from './car.js';
import { createDriver, driveAI } from './ai.js';

export const EVENT_SCRAPE = 1;
export const EVENT_LAP = 2;
export const EVENT_FINISH = 4;
export const EVENT_GREEN = 8;

export const PHASE_COUNTDOWN = 'countdown';
export const PHASE_RACE = 'race';
export const PHASE_DONE = 'done';

const MAX_MARKS = 420;
const MAX_PARTICLES = 260;

export function createRace(trackDef, playerSpec, random) {
  const track = buildTrack(trackDef);
  const cars = [];
  const drivers = [];

  const player = createCar(playerSpec, 'You', 1, true);
  cars.push(player);
  drivers.push(null);
  for (let i = 0; i < RIVALS.length; i += 1) {
    const rival = RIVALS[i];
    // Rivals all run the balanced Comet chassis in their own colours, so the
    // pack stays together and the player's car choice is the real variable.
    const spec = CARS[0];
    const car = createCar({ ...spec, color: rival.color, trim: rival.trim }, rival.name, rival.number, false);
    cars.push(car);
    drivers.push(createDriver(rival, random));
  }

  const state = {
    track,
    cars,
    player,
    phase: PHASE_COUNTDOWN,
    countdown: RACE.countdownSeconds,
    time: 0,
    marks: [],
    particles: [],
    message: '',
    messageUntil: 0,
    wrongWay: false,
    results: null,
  };

  // The grid: two columns behind the start line, player at the back so the
  // race is won by overtaking, not by starting in front.
  function placeGrid() {
    const order = [1, 2, 3, 4, 5, 0];
    for (let slot = 0; slot < order.length; slot += 1) {
      const car = cars[order[slot]];
      const back = 70 + Math.floor(slot / 2) * 58;
      const side = slot % 2 === 0 ? -26 : 26;
      const p = roadPoint(track, -back, side);
      placeCar(car, p.x, p.y, Math.atan2(p.ty, p.tx));
      const loc = locateAnywhere(track, car.x, car.y);
      car.trackIndex = loc.index;
      car.s = loc.s;
      car.lateral = loc.lateral;
      car.progress = -back;
      car.lap = 1;
      car.lapStart = 0;
      car.lastLap = 0;
      car.bestLap = 0;
      car.finished = false;
      car.finishTime = 0;
    }
    updatePositions();
  }

  function updatePositions() {
    // Finished cars keep the place they finished in; the rest rank by progress.
    const sorted = [...cars].sort((a, b) => {
      if (a.finished && b.finished) return a.finishTime - b.finishTime;
      if (a.finished) return -1;
      if (b.finished) return 1;
      return b.progress - a.progress;
    });
    for (let i = 0; i < sorted.length; i += 1) sorted[i].position = i + 1;
  }

  function addMark(car) {
    if (state.marks.length >= MAX_MARKS) state.marks.shift();
    state.marks.push({ x: car.x, y: car.y, heading: car.heading, alpha: 0.5 });
  }

  function addParticle(x, y, vx, vy, life, size, kind) {
    if (state.particles.length >= MAX_PARTICLES) state.particles.shift();
    state.particles.push({ x, y, vx, vy, life, maxLife: life, size, kind });
  }

  function surfaceFor(car) {
    const loc = locateOnTrack(track, car.x, car.y, car.trackIndex);
    car.trackIndex = loc.index;
    car.lateral = loc.lateral;
    const smp = track.samples[loc.index];
    const inwardX = smp.ty * Math.sign(loc.lateral || 1);
    const inwardY = -smp.tx * Math.sign(loc.lateral || 1);
    return {
      loc,
      onRoad: Math.abs(loc.lateral) <= track.halfWidth,
      halfWidth: track.halfWidth,
      lateral: loc.lateral,
      inwardX,
      inwardY,
    };
  }

  function trackProgress(car, loc) {
    let delta = loc.s - car.s;
    if (delta < -track.length / 2) delta += track.length;
    if (delta > track.length / 2) delta -= track.length;
    car.s = loc.s;
    car.progress += delta;
  }

  function step(dt, playerInput, autopilot) {
    let events = 0;
    if (state.phase === PHASE_COUNTDOWN) {
      state.countdown -= dt;
      if (state.countdown <= 0) {
        state.phase = PHASE_RACE;
        state.time = 0;
        for (const car of cars) car.lapStart = 0;
        events |= EVENT_GREEN;
      }
      return events;
    }
    if (state.phase === PHASE_DONE) return events;

    state.time += dt;
    const playerProgress = player.progress;

    for (let i = 0; i < cars.length; i += 1) {
      const car = cars[i];
      if (car.finished) {
        // Finished rivals coast to a stop off the racing line.
        const coast = { throttle: 0, brake: 0.35, steer: 0, handbrake: false };
        const surf = surfaceFor(car);
        stepCar(car, coast, surf, dt);
        trackProgress(car, surf.loc);
        continue;
      }
      let input;
      if (car.isPlayer && !autopilot) input = playerInput;
      else if (car.isPlayer) input = driveAI({ skill: 0.985, line: 0, wanderPhase: 0, wanderRate: 0 }, car, track, cars, car.progress, state.time);
      else input = driveAI(drivers[i], car, track, cars, playerProgress, state.time);

      const surf = surfaceFor(car);
      const flags = stepCar(car, input, surf, dt);
      if (flags & 1) {
        events |= EVENT_SCRAPE;
        for (let p = 0; p < 3; p += 1) {
          addParticle(car.x, car.y, (random() - 0.5) * 160, (random() - 0.5) * 160, 0.35, 2.5, 'spark');
        }
      }
      trackProgress(car, surf.loc);

      if (car.skidding && car.speed > 90) addMark(car);
      if (car.offRoad && car.speed > 120) {
        addParticle(car.x, car.y, -car.vx * 0.12 + (random() - 0.5) * 40, -car.vy * 0.12 + (random() - 0.5) * 40, 0.6, 5, 'dust');
      }

      // Lap counting: progress crosses each multiple of the lap length.
      const lapNow = Math.floor(car.progress / track.length) + 1;
      if (lapNow > car.lap && car.progress > 0) {
        car.lastLap = state.time - car.lapStart;
        if (car.bestLap === 0 || car.lastLap < car.bestLap) car.bestLap = car.lastLap;
        car.lapStart = state.time;
        car.lap = lapNow;
        if (car.isPlayer) {
          events |= EVENT_LAP;
          if (lapNow === RACE.laps) showMessage('FINAL LAP', 2.2);
          else if (lapNow < RACE.laps) showMessage(`LAP ${lapNow}`, 1.8);
        }
      }
      if (!car.finished && car.progress >= track.length * RACE.laps) {
        car.finished = true;
        car.finishTime = state.time;
        if (car.isPlayer) {
          state.playerFinishedAt = state.time;
          showMessage('FINISH!', 3);
        }
      }
    }

    // Car-to-car bumps: a soft shove apart with a little speed exchanged.
    for (let i = 0; i < cars.length; i += 1) {
      for (let j = i + 1; j < cars.length; j += 1) {
        const a = cars[i];
        const b = cars[j];
        const dx = b.x - a.x;
        const dy = b.y - a.y;
        const dist = Math.hypot(dx, dy);
        const minDist = 34;
        if (dist > 0.01 && dist < minDist) {
          const push = (minDist - dist) / 2;
          const ux = dx / dist;
          const uy = dy / dist;
          a.x -= ux * push;
          a.y -= uy * push;
          b.x += ux * push;
          b.y += uy * push;
          const rel = (b.vx - a.vx) * ux + (b.vy - a.vy) * uy;
          if (rel < 0) {
            a.vx += ux * rel * 0.4;
            a.vy += uy * rel * 0.4;
            b.vx -= ux * rel * 0.4;
            b.vy -= uy * rel * 0.4;
            if (a.isPlayer || b.isPlayer) events |= EVENT_SCRAPE;
          }
        }
      }
    }

    // Wrong way: the player's progress shrinking while moving.
    state.wrongWay = player.forwardSpeed > 60 && player.progress < (state._lastPlayerProgress ?? player.progress) - 2;
    state._lastPlayerProgress = player.progress;

    for (let i = state.marks.length - 1; i >= 0; i -= 1) {
      state.marks[i].alpha -= dt * 0.05;
      if (state.marks[i].alpha <= 0) state.marks.splice(i, 1);
    }
    for (let i = state.particles.length - 1; i >= 0; i -= 1) {
      const p = state.particles[i];
      p.life -= dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      if (p.life <= 0) state.particles.splice(i, 1);
    }

    updatePositions();

    // Once the player is home, give the rest of the field a short grace to
    // finish too, so the results table carries real times, not DNFs.
    if (state.playerFinishedAt !== undefined && state.phase === PHASE_RACE) {
      const allHome = cars.every((car) => car.finished);
      if (allHome || state.time > state.playerFinishedAt + 20) {
        state.phase = PHASE_DONE;
        state.results = buildResults();
        events |= EVENT_FINISH;
      }
    }
    return events;
  }

  function showMessage(text, seconds) {
    state.message = text;
    state.messageUntil = state.time + seconds;
  }

  function buildResults() {
    const rows = cars.map((car) => ({
      name: car.name,
      number: car.number,
      isPlayer: car.isPlayer,
      finished: car.finished,
      time: car.finished ? car.finishTime : 0,
      gap: car.finished ? car.finishTime - player.finishTime : 0,
      bestLap: car.bestLap,
      progress: car.progress,
    }));
    rows.sort((a, b) => {
      if (a.finished && b.finished) return a.time - b.time;
      if (a.finished) return -1;
      if (b.finished) return 1;
      return b.progress - a.progress;
    });
    return rows;
  }

  placeGrid();
  return { state, step, placeGrid };
}

/** Format seconds as m:ss.t for lap and race clocks. */
export function formatTime(seconds) {
  if (!seconds || seconds < 0) return '--:--.-';
  const m = Math.floor(seconds / 60);
  const s = seconds - m * 60;
  return `${m}:${s < 10 ? '0' : ''}${s.toFixed(1)}`;
}
