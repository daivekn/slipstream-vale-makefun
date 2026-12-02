// The rival drivers. Each one aims at a point on its own racing line a
// little way ahead, reads the bend coming up and brakes to a corner speed
// before it arrives — brake late and the same maths puts it wide. A gentle
// rubber band (a few percent of top speed, capped) keeps the field in one
// pack for the whole race without ever deciding it: a clean lap still wins.

import { curvatureAhead, roadPoint } from './track.js';

function angleWrap(a) {
  while (a > Math.PI) a -= Math.PI * 2;
  while (a < -Math.PI) a += Math.PI * 2;
  return a;
}

export function createDriver(rival, random) {
  return {
    skill: rival.skill,
    line: rival.line,
    wanderPhase: random() * Math.PI * 2,
    wanderRate: 0.25 + random() * 0.3,
    slowSince: -1,
    recoverUntil: -1,
  };
}

/**
 * One step of driving for a rival (or for the player's car under autopilot
 * in the screenshot scenes). race gives the player's progress for the rubber
 * band; others is every car, for dodging. Returns a car input.
 */
export function driveAI(driver, car, track, others, playerProgress, elapsed) {
  const spec = car.spec;
  const lookahead = 105 + car.speed * 0.52;

  // Stay off the car ahead: swing the aim point sideways and lift a touch.
  let avoid = 0;
  let lift = 0;
  for (const other of others) {
    if (other === car) continue;
    const gap = other.progress - car.progress;
    if (gap > 4 && gap < 95 && Math.abs(other.lateral - car.lateral) < 30) {
      avoid = other.lateral >= car.lateral ? -46 : 46;
      if (gap < 42) lift = 0.45;
    }
  }

  const wander = Math.sin(elapsed * driver.wanderRate + driver.wanderPhase) * 7;
  const target = roadPoint(track, car.s + lookahead, driver.line + wander + avoid);
  const wanted = Math.atan2(target.y - car.y, target.x - car.x);
  const diff = angleWrap(wanted - car.heading);
  const steer = Math.max(-1, Math.min(1, diff * 2.4));

  // Corner speed from the bend ahead: the sharper the turn, the slower the
  // entry. Skill moves the whole curve, so better rivals brake later.
  const bend = curvatureAhead(track, car.s + 30, 300);
  let cornerSpeed = spec.topSpeed * Math.max(0.26, Math.min(1, 1.18 - bend * 1.55)) * driver.skill;

  // The rubber band: a rival far behind the player finds a few percent, one
  // far ahead gives a few back. Capped small so driving still decides.
  const gapToPlayer = playerProgress - car.progress;
  const band = Math.max(0.92, Math.min(1.08, 1 + gapToPlayer / 7000));
  cornerSpeed *= band;

  let throttle = 0;
  let brake = 0;
  if (car.forwardSpeed > cornerSpeed + 18) brake = Math.min(1, (car.forwardSpeed - cornerSpeed) / 130);
  else throttle = Math.max(0.25, 1 - lift) * (car.forwardSpeed < cornerSpeed ? 1 : 0.35);

  // If the car is pointing far off the road direction, ease off and gather it up.
  if (Math.abs(diff) > 1.15) {
    throttle = 0;
    brake = Math.max(brake, 0.5);
  }

  // Wedged against the wall or a rival: back up briefly, then rejoin.
  if (car.speed < 25 && elapsed > 4) {
    if (driver.slowSince < 0) driver.slowSince = elapsed;
    if (elapsed - driver.slowSince > 1.4) driver.recoverUntil = elapsed + 0.8;
  } else {
    driver.slowSince = -1;
  }
  if (elapsed < driver.recoverUntil) {
    return { throttle: 0, brake: 1, steer: -steer, handbrake: false };
  }
  return { throttle, brake, steer, handbrake: false };
}
