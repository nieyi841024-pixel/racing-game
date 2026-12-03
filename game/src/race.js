// Sunset Grand Prix — the race: countdown, laps, timing and positions.
// Lap counting is by distance along the centreline, so cutting a corner
// cannot skip a lap: a lap only counts after the full loop is covered.
import { COUNTDOWN, TOTAL_LAPS } from './config.js';
import { averageSpeed } from './car.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_COUNTDOWN = 'countdown';
export const SCREEN_RACE = 'race';
export const SCREEN_PAUSED = 'paused';
export const SCREEN_OVER = 'over';

export function createRace(track, cars) {
  const raceLength = TOTAL_LAPS * track.total;
  const state = {
    screen: SCREEN_TITLE,
    countdown: COUNTDOWN,
    time: 0,
    lap: 1,
    lapStart: 0,
    lastLap: null,
    bestLap: null,
    laps: [],
    wrongWay: false,
    winner: null,
    results: [],
    message: '',
    messageUntil: 0,
  };

  /** Grid the cars behind the start line: player last, so the start is a chase. */
  function gridCars() {
    const order = [3, 2, 1, 0]; // rivals ahead, player at the back
    order.forEach((carIndex, slot) => {
      const car = cars[carIndex];
      const back = 46 + slot * 58;
      const side = slot % 2 === 0 ? -26 : 26;
      const at = track.pointAt(-back);
      const nx = -Math.sin(at.angle);
      const ny = Math.cos(at.angle);
      car.x = at.x + nx * side;
      car.y = at.y + ny * side;
      car.angle = at.angle;
      car.speed = 0;
      car.dist = -back;
      car.hint = at.index;
      car._lastIndex = at.index;
      car.lineOffset = [-0.4, 0.3, -0.15, 0.45][carIndex];
      car.offTrack = false;
      car.speedSamples = [];
    });
  }

  function startCountdown() {
    gridCars();
    state.screen = SCREEN_COUNTDOWN;
    state.countdown = COUNTDOWN;
    state.time = 0;
    state.lap = 1;
    state.lapStart = 0;
    state.lastLap = null;
    state.bestLap = null;
    state.laps = [];
    state.wrongWay = false;
    state.winner = null;
    state.results = [];
    state.message = '';
  }

  function showTitle() {
    gridCars();
    state.screen = SCREEN_TITLE;
  }

  function lapCrossed(car, now) {
    if (car !== cars[0]) return;
    const lapTime = now - state.lapStart;
    state.laps.push(lapTime);
    state.lastLap = lapTime;
    if (state.bestLap === null || lapTime < state.bestLap) state.bestLap = lapTime;
    state.lapStart = now;
    state.lap += 1;
    if (state.lap > TOTAL_LAPS) {
      finish(now);
    } else {
      state.message = state.lap === TOTAL_LAPS ? 'FINAL LAP' : `LAP ${state.lap}`;
      state.messageUntil = now + 1.6;
    }
  }

  function finish(now) {
    state.screen = SCREEN_OVER;
    const player = cars[0];
    const results = cars.map((car) => {
      let finishTime;
      if (car === player) {
        finishTime = now;
      } else if (car.dist >= raceLength) {
        finishTime = car._finishTime ?? now;
      } else {
        // Still out there: estimate from recent pace.
        const avg = Math.max(120, averageSpeed(car));
        finishTime = now + (raceLength - car.dist) / avg;
      }
      return { car, time: finishTime, finished: car.dist >= raceLength };
    });
    results.sort((a, b) => a.time - b.time);
    state.results = results;
    state.winner = results[0].car;
  }

  /** One fixed step while racing: clock, laps, wrong-way, rivals finishing. */
  function step(dt) {
    if (state.screen === SCREEN_COUNTDOWN) {
      state.countdown -= dt;
      if (state.countdown <= 0) {
        state.screen = SCREEN_RACE;
        state.time = 0;
        state.lapStart = 0;
      }
      return;
    }
    if (state.screen !== SCREEN_RACE) return;
    state.time += dt;

    const player = cars[0];
    // Laps: crossing each whole loop of distance.
    const crossed = Math.floor(player.dist / track.total);
    const expected = state.lap - 1 + (player.dist < 0 ? 0 : 0);
    if (crossed > expected && player.dist >= 0) {
      // Player crossed the line into a new lap.
      if (state.lap <= TOTAL_LAPS) lapCrossed(player, state.time);
    }
    // Wrong way: the player is losing distance for a while.
    state.wrongWay = player._prevDist !== undefined && player.dist < player._prevDist - 2;
    player._prevDist = player.dist;

    for (const car of cars) {
      if (car !== player && car.dist >= raceLength && car._finishTime === undefined) {
        car._finishTime = state.time;
      }
    }
  }

  /** Positions, best first, by distance covered. */
  function positions() {
    return [...cars].sort((a, b) => b.dist - a.dist);
  }

  function playerPosition() {
    return positions().indexOf(cars[0]) + 1;
  }

  function formatTime(t) {
    if (t === null || t === undefined || !Number.isFinite(t)) return '--:--.---';
    const m = Math.floor(t / 60);
    const s = t - m * 60;
    return `${String(m).padStart(2, '0')}:${s.toFixed(3).padStart(6, '0')}`;
  }

  return {
    state,
    raceLength,
    gridCars,
    startCountdown,
    showTitle,
    step,
    positions,
    playerPosition,
    formatTime,
  };
}
