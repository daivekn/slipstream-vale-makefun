// Slipstream Vale — boot and the one loop. Input is read every frame, the
// race advances in fixed 1/60 s steps, and the renderer paints what is
// there. Screens: menu (pick car and track), race (countdown, three laps,
// pause), results. ?seed=N fixes the rivals' wander; ?shot=menu|race|night|
// finish stages that scene for a screenshot instead of running the loop.

import { CARS, RACE, STEP, TRACKS, VIEW } from './config.js';
import { createRandom } from './random.js';
import { createRace, EVENT_FINISH, EVENT_GREEN, EVENT_SCRAPE, PHASE_COUNTDOWN, PHASE_DONE } from './race.js';
import {
  ACTION_CONFIRM, ACTION_DOWN, ACTION_LEFT, ACTION_MUTE, ACTION_PAUSE,
  ACTION_RESTART, ACTION_RIGHT, ACTION_UP, createInput,
} from './input.js';
import { createAudio } from './audio.js';
import { createRenderer, menuButtonAt, SCREEN_MENU, SCREEN_PAUSED, SCREEN_RACE, SCREEN_RESULTS } from './render.js';
import { stageShot } from './shots.js';

const MAX_FRAME = 0.25;

const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
const seedParam = Number.parseInt(params.get('seed') ?? '', 10);
const seed = Number.isInteger(seedParam) ? seedParam : Math.floor(Math.random() * 4294967296);

const canvas = document.getElementById('game');
const status = document.getElementById('status');
const renderer = createRenderer(canvas);

function readBestLap() {
  try {
    return Number.parseFloat(window.localStorage.getItem(RACE.bestKey) ?? '0') || 0;
  } catch {
    return 0;
  }
}

function saveBestLap(value) {
  try {
    window.localStorage.setItem(RACE.bestKey, String(value));
  } catch {
    // Storage can be off (private windows): the best lap then lasts this visit only.
  }
}

function runShot(name) {
  const scene = stageShot(name, seed);
  let painted = 0;
  function paint() {
    renderer.draw(scene.race.state, scene.screen, scene.ui);
    painted += 1;
    if (painted < 2) requestAnimationFrame(paint);
    else window.__shotReady = true;
  }
  requestAnimationFrame(paint);
}

function runGame() {
  const input = createInput(canvas, VIEW);
  const audio = createAudio();
  let screen = SCREEN_MENU;
  let carIndex = 0;
  let trackIndex = 0;
  let race = createRace(TRACKS[trackIndex], CARS[carIndex], createRandom(seed));
  let bestLapStored = readBestLap();
  let accumulator = 0;
  let last = performance.now();
  let lastCountdownSecond = -1;

  function announce(message) {
    status.textContent = message;
  }

  function startRace() {
    race = createRace(TRACKS[trackIndex], CARS[carIndex], createRandom(seed + Math.floor(Math.random() * 100000)));
    screen = SCREEN_RACE;
    accumulator = 0;
    lastCountdownSecond = -1;
    audio.unlock();
    announce(`Race on ${TRACKS[trackIndex].name} in the ${CARS[carIndex].name}. Three laps.`);
  }

  function handleMenuActions(actions, clicks) {
    if (actions & ACTION_LEFT) carIndex = (carIndex + CARS.length - 1) % CARS.length;
    if (actions & ACTION_RIGHT) carIndex = (carIndex + 1) % CARS.length;
    if (actions & ACTION_UP) trackIndex = (trackIndex + TRACKS.length - 1) % TRACKS.length;
    if (actions & ACTION_DOWN) trackIndex = (trackIndex + 1) % TRACKS.length;
    for (const click of clicks) {
      const hit = menuButtonAt(click.x, click.y);
      if (!hit) continue;
      audio.unlock();
      if (hit.type === 'car') carIndex = hit.index;
      else if (hit.type === 'track') trackIndex = hit.index;
      else if (hit.type === 'start') startRace();
    }
    if (actions & ACTION_CONFIRM) startRace();
  }

  function handleActions() {
    const actions = input.takeActions();
    const clicks = input.takeClicks();
    if (actions & ACTION_MUTE) {
      const muted = audio.toggleMute();
      announce(muted ? 'Sound off.' : 'Sound on.');
    }
    if (screen === SCREEN_MENU) {
      handleMenuActions(actions, clicks);
      return;
    }
    if (screen === SCREEN_RACE) {
      if (actions & ACTION_PAUSE) {
        screen = SCREEN_PAUSED;
        announce('Paused.');
      }
      if (actions & ACTION_RESTART) startRace();
      return;
    }
    if (screen === SCREEN_PAUSED) {
      if (actions & (ACTION_PAUSE | ACTION_CONFIRM)) {
        screen = SCREEN_RACE;
        announce('Racing.');
      } else if (actions & ACTION_RESTART) startRace();
      return;
    }
    if (screen === SCREEN_RESULTS) {
      if (actions & ACTION_RESTART) startRace();
      else if (actions & (ACTION_PAUSE | ACTION_CONFIRM)) {
        screen = SCREEN_MENU;
        announce('Menu. Pick a car and a track.');
      }
    }
  }

  function step() {
    const state = race.state;
    if (state.phase === PHASE_COUNTDOWN) {
      const second = Math.ceil(state.countdown);
      if (second !== lastCountdownSecond && second >= 1 && second <= 3) {
        lastCountdownSecond = second;
        audio.countdownBeep(false);
      }
    }
    const events = race.step(STEP, input.carInput(), false);
    if (events & EVENT_GREEN) {
      audio.countdownBeep(true);
      announce('Go!');
    }
    if (events & EVENT_SCRAPE) audio.scrape();
    if (events & EVENT_FINISH) {
      screen = SCREEN_RESULTS;
      audio.finishChime();
      const best = state.player.bestLap;
      if (best > 0 && (bestLapStored === 0 || best < bestLapStored)) {
        bestLapStored = best;
        saveBestLap(best);
      }
      announce(`Finished in position ${state.player.position}.`);
    }
    const player = state.player;
    const racing = screen === SCREEN_RACE && state.phase !== PHASE_COUNTDOWN && state.phase !== PHASE_DONE;
    audio.setEngine(Math.abs(player.forwardSpeed) / player.spec.topSpeed, input.carInput().throttle, racing);
    audio.setSkid(racing && player.skidding);
  }

  function frame(now) {
    requestAnimationFrame(frame);
    accumulator += Math.min((now - last) / 1000, MAX_FRAME);
    last = now;
    handleActions();
    if (screen === SCREEN_RACE) {
      while (accumulator >= STEP && screen === SCREEN_RACE) {
        step();
        accumulator -= STEP;
      }
    } else {
      accumulator = 0;
      audio.setEngine(0, 0, false);
      audio.setSkid(false);
    }
    renderer.draw(race.state, screen, { carIndex, trackIndex, bestLapStored });
  }

  document.addEventListener('visibilitychange', () => {
    if (document.hidden && screen === SCREEN_RACE) {
      screen = SCREEN_PAUSED;
      announce('Paused.');
    }
  });

  announce('Slipstream Vale. Pick a car and a track, then press Enter to race.');
  requestAnimationFrame(frame);
}

if (shot) runShot(shot);
else runGame();
