// Sunset Grand Prix — the cars: arcade physics shared by the player and the
// rivals. A car has a heading and a speed along it; steering bites harder the
// faster it goes, grass drags it down, and the track edge pushes it back in.
import { CAR, GRASS_MARGIN, TRACK_HALF_WIDTH } from './config.js';

export function createCar(spec, x, y, angle) {
  return {
    name: spec.name,
    number: spec.number,
    color: spec.color,
    dark: spec.dark,
    pace: spec.pace,
    x,
    y,
    angle,
    speed: 0,
    /** Distance travelled along the lap, in pixels (negative: behind the line). */
    dist: 0,
    /** Nearest centreline sample, kept as a hint for the next lookup. */
    hint: 0,
    /** 0..1: how far off the racing line this car sits (AI only). */
    lineOffset: 0,
    offTrack: false,
    scraping: false,
    /** Seconds of recent speed, for the finish-time estimate. */
    speedSamples: [],
  };
}

/** One fixed step of driving. `drive` is { throttle, brake, steer, handbrake }. */
export function stepCar(car, drive, dt, track) {
  const maxSpeed = car.pace * CAR.maxSpeed;
  const onGrass = car.offTrack;

  if (drive.throttle) {
    car.speed += CAR.accel * dt;
  }
  if (drive.brake) {
    if (car.speed > 5) car.speed -= CAR.brake * dt;
    else car.speed -= CAR.accel * 0.6 * dt; // reverse
  }
  // Rolling drag, and much more of it on the grass.
  car.speed -= car.speed * (onGrass ? 0.9 : 0.22) * dt;
  if (drive.handbrake) car.speed -= car.speed * CAR.handbrakeDrag * dt;
  const cap = onGrass ? CAR.grassMaxSpeed : maxSpeed;
  if (car.speed > cap) car.speed = cap;
  if (car.speed < -CAR.maxReverse) car.speed = -CAR.maxReverse;
  if (Math.abs(car.speed) < 2 && !drive.throttle && !drive.brake) car.speed = 0;

  // Steering: full lock bites at speed, but a crawling car can still turn
  // around — without a minimum bite a slow car can never steer back.
  const grip = Math.max(0.35, Math.min(1, Math.abs(car.speed) / 170));
  const turn = CAR.turnRate * grip * (drive.handbrake ? CAR.handbrakeTurn : 1);
  car.angle += drive.steer * turn * dt * (car.speed < 0 ? -1 : 1);
  // Keep the heading wrapped so it never winds up over many laps.
  while (car.angle > Math.PI) car.angle -= Math.PI * 2;
  while (car.angle < -Math.PI) car.angle += Math.PI * 2;

  car.x += Math.cos(car.angle) * car.speed * dt;
  car.y += Math.sin(car.angle) * car.speed * dt;

  // Track edge: push the car back inside the corridor. The first touch of
  // the wall scrubs speed; sliding along it does not, or a pinned car could
  // never build speed again. The wall never turns the car: rotating it
  // toward the centreline's tangent can point it at the wrong stretch
  // where the track passes near itself, and send it around backwards.
  const near = track.nearest(car.x, car.y, car.hint);
  car.hint = near.index;
  const limit = TRACK_HALF_WIDTH + GRASS_MARGIN - CAR.width / 2;
  car.offTrack = near.dist > TRACK_HALF_WIDTH - 4;
  if (near.dist > limit) {
    const p = track.points[near.index];
    const nx = (car.x - p.x) / near.dist;
    const ny = (car.y - p.y) / near.dist;
    car.x = p.x + nx * limit;
    car.y = p.y + ny * limit;
    if (!car.scraping) car.speed *= 0.55;
    car.scraping = true;
  } else {
    car.scraping = false;
  }

  // Progress along the lap, from the centreline samples. The step is
  // clamped: at full speed a car covers about one sample per fixed step,
  // so a bigger jump can only be the lookup snapping to another part of
  // the loop where the track passes near itself — never real progress.
  const step = track.indexDelta(car._lastIndex ?? near.index, near.index);
  car.dist += Math.max(-3, Math.min(3, step)) * track.sampleLen;
  car._lastIndex = near.index;

  car.speedSamples.push(car.speed);
  if (car.speedSamples.length > 120) car.speedSamples.shift();
}

/** The rival brain: chase a point ahead on the racing line, ease off for corners. */
export function driveAI(car, track, dt) {
  const lookAhead = 130 + Math.max(0, car.speed) * 0.32;
  const target = track.pointAt(car.dist + lookAhead);
  // Each rival holds its own line through the corner.
  const nx = -Math.sin(target.angle);
  const ny = Math.cos(target.angle);
  const tx = target.x + nx * car.lineOffset * 34;
  const ty = target.y + ny * car.lineOffset * 34;
  const want = Math.atan2(ty - car.y, tx - car.x);
  let diff = want - car.angle;
  while (diff > Math.PI) diff -= Math.PI * 2;
  while (diff < -Math.PI) diff += Math.PI * 2;
  const steer = Math.max(-1, Math.min(1, diff * 2.2));

  // Slow for the corner ahead, but only as much as the bend demands: the
  // speed a bend allows is its turn rate over its angle, so gentle bends
  // cost nothing and only the hairpins make the rivals lift off.
  const bend = track.curvatureAhead(car.dist, 260);
  const cornerSpeed = (2.3 * 260) / Math.max(bend, 0.01);
  const targetSpeed = Math.min(car.pace * CAR.maxSpeed, cornerSpeed);
  return {
    throttle: car.speed < targetSpeed,
    brake: car.speed > targetSpeed + 40,
    steer,
    handbrake: false,
  };
}

/** Average speed over the last two seconds, for the finish-time estimate. */
export function averageSpeed(car) {
  if (car.speedSamples.length === 0) return 0;
  let sum = 0;
  for (const s of car.speedSamples) sum += s;
  return sum / car.speedSamples.length;
}
