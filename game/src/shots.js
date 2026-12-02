// The screenshot scenes behind ?shot=menu|race|night|finish. Each one plays
// the real rules forward from a fresh race with the autopilot driving the
// player's car, so the frame is what a real race looks like and the same
// seed always gives the same frame.

import { CARS, STEP, TRACKS } from './config.js';
import { createRandom } from './random.js';
import { createRace, PHASE_DONE } from './race.js';
import { SCREEN_MENU, SCREEN_RACE, SCREEN_RESULTS } from './render.js';

const NO_INPUT = { throttle: 0, brake: 0, steer: 0, handbrake: false };

function runSeconds(race, seconds) {
  const steps = Math.round(seconds / STEP);
  for (let i = 0; i < steps; i += 1) race.step(STEP, NO_INPUT, true);
}

function runUntilDone(race, maxSeconds) {
  const steps = Math.round(maxSeconds / STEP);
  for (let i = 0; i < steps; i += 1) {
    race.step(STEP, NO_INPUT, true);
    if (race.state.phase === PHASE_DONE) break;
  }
}

/**
 * Stage the named scene and return everything the renderer needs:
 * the race, the screen to show and the menu selection to display.
 */
export function stageShot(name, seed) {
  if (name === 'menu') {
    const race = createRace(TRACKS[0], CARS[0], createRandom(seed));
    return { race, screen: SCREEN_MENU, ui: { carIndex: 1, trackIndex: 0, bestLapStored: 0 } };
  }
  if (name === 'night') {
    const race = createRace(TRACKS[1], CARS[2], createRandom(seed));
    runSeconds(race, 40);
    return { race, screen: SCREEN_RACE, ui: { carIndex: 2, trackIndex: 1, bestLapStored: 0 } };
  }
  if (name === 'finish') {
    const race = createRace(TRACKS[0], CARS[0], createRandom(seed));
    runUntilDone(race, 360);
    return { race, screen: SCREEN_RESULTS, ui: { carIndex: 0, trackIndex: 0, bestLapStored: 0 } };
  }
  // The cover scene: mid-race on Vale Park with the pack still together.
  const race = createRace(TRACKS[0], CARS[0], createRandom(seed));
  runSeconds(race, 30);
  return { race, screen: SCREEN_RACE, ui: { carIndex: 0, trackIndex: 0, bestLapStored: 0 } };
}
