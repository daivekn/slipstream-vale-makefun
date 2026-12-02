// Car physics: an arcade model with a heading, a velocity vector, engine
// force along the nose, braking and reverse, and grip that kills sideways
// velocity. Hold the handbrake or throw the wheel at speed and the grip
// lets go — the car drifts, scrubs speed and lays rubber. Off the road the
// surface drags hard, so cutting corners is slow, never free.

const MAX_REVERSE = 130;
const SHOULDER = 46;

export function createCar(spec, name, number, isPlayer) {
  return {
    spec,
    name,
    number,
    isPlayer,
    x: 0,
    y: 0,
    heading: 0,
    vx: 0,
    vy: 0,
    speed: 0,
    forwardSpeed: 0,
    lateralSpeed: 0,
    steerVisual: 0,
    skidding: false,
    offRoad: false,
    scrape: 0,
    // Race bookkeeping, owned by race.js.
    trackIndex: 0,
    s: 0,
    lateral: 0,
    progress: 0,
    lap: 1,
    lapStart: 0,
    lastLap: 0,
    bestLap: 0,
    finished: false,
    finishTime: 0,
    position: 0,
  };
}

/** Place a car at a pose with no velocity. */
export function placeCar(car, x, y, heading) {
  car.x = x;
  car.y = y;
  car.heading = heading;
  car.vx = 0;
  car.vy = 0;
  car.speed = 0;
  car.forwardSpeed = 0;
  car.lateralSpeed = 0;
  car.skidding = false;
  car.scrape = 0;
}

/**
 * Advance one car by dt. input is { throttle 0..1, brake 0..1, steer -1..1,
 * handbrake bool }. surface says whether the car is on the road and how far
 * past the edge it is; the wall at the shoulder pushes it back in.
 * Returns flags: 1 = scraped the wall this step.
 */
export function stepCar(car, input, surface, dt) {
  const spec = car.spec;
  const fx = Math.cos(car.heading);
  const fy = Math.sin(car.heading);
  const rx = -fy;
  const ry = fx;
  let vf = car.vx * fx + car.vy * fy;
  let vl = car.vx * rx + car.vy * ry;

  const topSpeed = surface.onRoad ? spec.topSpeed : spec.topSpeed * 0.52;
  if (input.throttle > 0) {
    const pull = spec.accel * input.throttle * Math.max(0, 1 - vf / (topSpeed * 1.12));
    vf += pull * dt;
  }
  if (input.brake > 0) {
    if (vf > 8) vf -= spec.brake * input.brake * dt;
    else vf = Math.max(-MAX_REVERSE, vf - spec.accel * 0.55 * input.brake * dt);
  }
  // Rolling drag, plus the heavy drag of grass, sand or street clutter.
  const drag = surface.onRoad ? 0.32 : 1.5;
  vf -= vf * drag * dt * 0.22;
  if (vf > topSpeed) vf = Math.max(topSpeed, vf - 260 * dt);

  // Steering turns the nose; the bite fades as speed climbs so fast corners
  // need a real lift or brake, and reverses naturally in reverse.
  const speedFactor = Math.max(-1, Math.min(1, vf / 130)) / (1 + Math.abs(vf) / 1050);
  car.heading += input.steer * spec.steer * speedFactor * dt;
  car.steerVisual = input.steer;

  // Grip: sideways velocity decays fast on tarmac. The handbrake or a big
  // steering input at speed loosens it, which is where the drift comes from.
  let grip = spec.grip * (surface.onRoad ? 1 : 0.72);
  if (input.handbrake) grip *= 0.22;
  else if (Math.abs(input.steer) > 0.75 && Math.abs(vf) > 330) grip *= 0.62;
  vl *= Math.exp(-grip * dt);
  if (input.handbrake && vf > 0) vf = Math.max(0, vf - 190 * dt);

  const nfx = Math.cos(car.heading);
  const nfy = Math.sin(car.heading);
  car.vx = nfx * vf + -nfy * vl;
  car.vy = nfy * vf + nfx * vl;
  car.x += car.vx * dt;
  car.y += car.vy * dt;
  car.forwardSpeed = vf;
  car.lateralSpeed = vl;
  car.speed = Math.hypot(car.vx, car.vy);
  car.skidding = Math.abs(vl) > 58 || (input.handbrake && Math.abs(vf) > 110);
  car.offRoad = !surface.onRoad;
  if (car.scrape > 0) car.scrape = Math.max(0, car.scrape - dt * 2.2);

  // The wall beyond the shoulder: shove the car back onto the road, kill the
  // outward push and scrub speed. Returns the scrape flag for sparks/shake.
  let flags = 0;
  const limit = surface.halfWidth + SHOULDER;
  if (Math.abs(surface.lateral) > limit) {
    const side = Math.sign(surface.lateral);
    const push = Math.abs(surface.lateral) - limit;
    car.x += surface.inwardX * push;
    car.y += surface.inwardY * push;
    const outward = car.vx * -surface.inwardX + car.vy * -surface.inwardY;
    if (outward > 0) {
      car.vx -= -surface.inwardX * outward * 1.25;
      car.vy -= -surface.inwardY * outward * 1.25;
    }
    car.vx *= 0.72;
    car.vy *= 0.72;
    car.scrape = 1;
    flags |= 1;
    void side;
  }
  return flags;
}
