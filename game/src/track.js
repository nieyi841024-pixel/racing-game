// Sunset Grand Prix — the circuit: a closed Catmull-Rom loop through the
// control points, sampled into a dense centreline, with the helpers the cars
// and the renderer need: nearest point, tangents, progress along the lap.
import { TRACK_POINTS, TRACK_HALF_WIDTH } from './config.js';

/** Samples per segment between control points. */
const SAMPLES_PER_SEGMENT = 28;

function catmullRom(p0, p1, p2, p3, t) {
  const t2 = t * t;
  const t3 = t2 * t;
  return {
    x:
      0.5 *
      (2 * p1.x +
        (-p0.x + p2.x) * t +
        (2 * p0.x - 5 * p1.x + 4 * p2.x - p3.x) * t2 +
        (-p0.x + 3 * p1.x - 3 * p2.x + p3.x) * t3),
    y:
      0.5 *
      (2 * p1.y +
        (-p0.y + p2.y) * t +
        (2 * p0.y - 5 * p1.y + 4 * p2.y - p3.y) * t2 +
        (-p0.y + 3 * p1.y - 3 * p2.y + p3.y) * t3),
  };
}

function buildCentreline() {
  const points = [];
  const n = TRACK_POINTS.length;
  for (let i = 0; i < n; i += 1) {
    const p0 = TRACK_POINTS[(i - 1 + n) % n];
    const p1 = TRACK_POINTS[i];
    const p2 = TRACK_POINTS[(i + 1) % n];
    const p3 = TRACK_POINTS[(i + 2) % n];
    for (let s = 0; s < SAMPLES_PER_SEGMENT; s += 1) {
      points.push(catmullRom(p0, p1, p2, p3, s / SAMPLES_PER_SEGMENT));
    }
  }
  // Cumulative distance along the loop, and a tangent per sample.
  let total = 0;
  for (let i = 0; i < points.length; i += 1) {
    const next = points[(i + 1) % points.length];
    const dx = next.x - points[i].x;
    const dy = next.y - points[i].y;
    const len = Math.hypot(dx, dy);
    points[i].dist = total;
    points[i].angle = Math.atan2(dy, dx);
    points[i].segLen = len;
    total += len;
  }
  return { points, total, count: points.length };
}

export function createTrack() {
  const { points, total, count } = buildCentreline();
  const sampleLen = total / count;

  /** Distance from a point to the centreline. The whole loop is scanned,
   *  but where the track passes near itself the sample nearest the hint
   *  wins among near-ties, so a car never snaps across the loop to a
   *  parallel stretch and starts following that instead. */
  function nearest(x, y, hint) {
    let bestD2 = Infinity;
    for (let i = 0; i < count; i += 1) {
      const dx = points[i].x - x;
      const dy = points[i].y - y;
      const d2 = dx * dx + dy * dy;
      if (d2 < bestD2) bestD2 = d2;
    }
    const bestDist = Math.sqrt(bestD2);
    let best = -1;
    let bestIndexGap = Infinity;
    const tie = bestDist + 20;
    for (let i = 0; i < count; i += 1) {
      const dx = points[i].x - x;
      const dy = points[i].y - y;
      if (Math.hypot(dx, dy) > tie) continue;
      let gap = Math.abs(i - (hint ?? 0));
      if (gap > count / 2) gap = count - gap;
      if (gap < bestIndexGap) {
        bestIndexGap = gap;
        best = i;
      }
    }
    if (best === -1) best = 0;
    const dx = points[best].x - x;
    const dy = points[best].y - y;
    return { index: best, dist: Math.hypot(dx, dy) };
  }

  /** The centreline point a given distance along the lap (wraps). */
  function pointAt(distance) {
    const d = ((distance % total) + total) % total;
    // Samples are not evenly spaced, so find the segment by binary search
    // on the cumulative distances instead of dividing by the average.
    let lo = 0;
    let hi = count - 1;
    while (lo < hi) {
      const mid = (lo + hi + 1) >> 1;
      if (points[mid].dist <= d) lo = mid;
      else hi = mid - 1;
    }
    const i = lo;
    const t = (d - points[i].dist) / Math.max(points[i].segLen, 0.0001);
    const next = points[(i + 1) % count];
    return {
      x: points[i].x + (next.x - points[i].x) * t,
      y: points[i].y + (next.y - points[i].y) * t,
      angle: points[i].angle,
      index: i,
    };
  }

  /** Signed progress step between two nearest indices (handles the wrap). */
  function indexDelta(from, to) {
    let d = to - from;
    if (d > count / 2) d -= count;
    if (d < -count / 2) d += count;
    return d;
  }

  /** Curvature ahead: the biggest turn over the next stretch, 0 for straight. */
  function curvatureAhead(distance, lookAhead) {
    const a0 = pointAt(distance).angle;
    let worst = 0;
    for (let d = 20; d <= lookAhead; d += 20) {
      let da = pointAt(distance + d).angle - a0;
      while (da > Math.PI) da -= Math.PI * 2;
      while (da < -Math.PI) da += Math.PI * 2;
      worst = Math.max(worst, Math.abs(da));
    }
    return worst;
  }

  return {
    points,
    total,
    count,
    sampleLen,
    halfWidth: TRACK_HALF_WIDTH,
    nearest,
    pointAt,
    indexDelta,
    curvatureAhead,
    start: { x: points[0].x, y: points[0].y, angle: points[0].angle },
  };
}
