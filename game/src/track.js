// Track geometry: a closed Catmull-Rom spline through the control points,
// sampled every few pixels into a centreline with tangents and cumulative
// distance. Everything that needs to know where the road is — physics, the
// AI, lap counting, the minimap — asks this module.

const SAMPLE_STEP = 7;

/** One Catmull-Rom segment point at t in [0, 1]. */
function splinePoint(p0, p1, p2, p3, t) {
  const t2 = t * t;
  const t3 = t2 * t;
  return {
    x: 0.5 * (2 * p1.x + (-p0.x + p2.x) * t + (2 * p0.x - 5 * p1.x + 4 * p2.x - p3.x) * t2 + (-p0.x + 3 * p1.x - 3 * p2.x + p3.x) * t3),
    y: 0.5 * (2 * p1.y + (-p0.y + p2.y) * t + (2 * p0.y - 5 * p1.y + 4 * p2.y - p3.y) * t2 + (-p0.y + 3 * p1.y - 3 * p2.y + p3.y) * t3),
  };
}

/**
 * Build a track from its definition. Returns the sampled centreline (each
 * sample: x, y, unit tangent tx/ty, distance s from the start line), the lap
 * length, the world bounds and the start pose. The start line sits at s = 0.
 */
export function buildTrack(def) {
  const pts = def.points.map(([x, y]) => ({ x, y }));
  const n = pts.length;
  const raw = [];
  for (let i = 0; i < n; i += 1) {
    const p0 = pts[(i + n - 1) % n];
    const p1 = pts[i];
    const p2 = pts[(i + 1) % n];
    const p3 = pts[(i + 2) % n];
    const segLen = Math.hypot(p2.x - p1.x, p2.y - p1.y);
    const steps = Math.max(4, Math.round(segLen / SAMPLE_STEP));
    for (let j = 0; j < steps; j += 1) raw.push(splinePoint(p0, p1, p2, p3, j / steps));
  }
  const samples = [];
  let length = 0;
  let minX = Infinity;
  let minY = Infinity;
  let maxX = -Infinity;
  let maxY = -Infinity;
  for (let i = 0; i < raw.length; i += 1) {
    const a = raw[i];
    const b = raw[(i + 1) % raw.length];
    if (i > 0) length += Math.hypot(a.x - raw[i - 1].x, a.y - raw[i - 1].y);
    const dx = b.x - a.x;
    const dy = b.y - a.y;
    const d = Math.hypot(dx, dy) || 1;
    samples.push({ x: a.x, y: a.y, tx: dx / d, ty: dy / d, s: length });
    if (a.x < minX) minX = a.x;
    if (a.y < minY) minY = a.y;
    if (a.x > maxX) maxX = a.x;
    if (a.y > maxY) maxY = a.y;
  }
  length += Math.hypot(raw[0].x - raw[raw.length - 1].x, raw[0].y - raw[raw.length - 1].y);
  return {
    def,
    samples,
    length,
    halfWidth: def.width / 2,
    bounds: { minX: minX - 260, minY: minY - 260, maxX: maxX + 260, maxY: maxY + 260 },
  };
}

/** The centreline sample nearest to distance s (wrapping around the lap). */
export function sampleAt(track, s) {
  const wrapped = ((s % track.length) + track.length) % track.length;
  const samples = track.samples;
  let lo = 0;
  let hi = samples.length - 1;
  while (lo < hi) {
    const mid = (lo + hi + 1) >> 1;
    if (samples[mid].s <= wrapped) lo = mid;
    else hi = mid - 1;
  }
  return samples[lo];
}

/**
 * Where a point sits relative to the road: the nearest sample (searched in a
 * window around the hint index so it stays cheap and never jumps across the
 * loop), its distance s, and the signed lateral offset (positive = right of
 * travel). Callers keep the returned index as the next hint.
 */
export function locateOnTrack(track, x, y, hintIndex) {
  const samples = track.samples;
  const count = samples.length;
  const WINDOW = 42;
  let best = hintIndex;
  let bestDist2 = Infinity;
  for (let k = -WINDOW; k <= WINDOW; k += 1) {
    const idx = ((hintIndex + k) % count + count) % count;
    const smp = samples[idx];
    const dx = x - smp.x;
    const dy = y - smp.y;
    const d2 = dx * dx + dy * dy;
    if (d2 < bestDist2) {
      bestDist2 = d2;
      best = idx;
    }
  }
  const smp = samples[best];
  const dx = x - smp.x;
  const dy = y - smp.y;
  const lateral = dx * -smp.ty + dy * smp.tx;
  const along = dx * smp.tx + dy * smp.ty;
  return { index: best, s: smp.s + along, lateral, distance: Math.sqrt(bestDist2) };
}

/** A full nearest-sample search with no hint, for placing cars on the grid. */
export function locateAnywhere(track, x, y) {
  const samples = track.samples;
  let best = 0;
  let bestDist2 = Infinity;
  for (let i = 0; i < samples.length; i += 1) {
    const dx = x - samples[i].x;
    const dy = y - samples[i].y;
    const d2 = dx * dx + dy * dy;
    if (d2 < bestDist2) {
      bestDist2 = d2;
      best = i;
    }
  }
  return locateOnTrack(track, x, y, best);
}

/**
 * How sharply the road bends between s and s + ahead, as the largest heading
 * change in radians. The AI turns this into a corner speed, which is what
 * makes braking early faster than braking late.
 */
export function curvatureAhead(track, s, ahead) {
  const a = sampleAt(track, s);
  const b = sampleAt(track, s + ahead * 0.5);
  const c = sampleAt(track, s + ahead);
  const turn = (u, v) => Math.abs(Math.atan2(u.tx * v.ty - u.ty * v.tx, u.tx * v.tx + u.ty * v.ty));
  return Math.max(turn(a, b), turn(b, c), turn(a, c) * 0.7);
}

/** A point on the road at distance s, offset sideways by lateral pixels. */
export function roadPoint(track, s, lateral) {
  const smp = sampleAt(track, s);
  return { x: smp.x - smp.ty * lateral, y: smp.y + smp.tx * lateral, tx: smp.tx, ty: smp.ty };
}
