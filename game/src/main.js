// Sunset Grand Prix — the loop: moves between title, countdown, race,
// paused and race-over screens, steps the world at a fixed 60 Hz, and draws.
// ?seed=N fixes the scenery. ?shot=start|action|play|end (with &seed=N)
// stages that scene instead of running the loop, paints it twice and sets
// window.__shotReady for a screenshot.
import { CARS, STEP } from './config.js';
import { createTrack } from './track.js';
import { createCar, driveAI, stepCar } from './car.js';
import { SCREEN_COUNTDOWN, SCREEN_OVER, SCREEN_PAUSED, SCREEN_RACE, SCREEN_TITLE, createRace } from './race.js';
import { ACTION_CONFIRM, ACTION_MUTE, ACTION_PAUSE, createInput } from './input.js';
import { createRenderer } from './render.js';
import { createAudio } from './audio.js';
import { stageShot } from './shots.js';

/** The longest frame the loop catches up on; a longer stall (a hidden tab) is dropped, not replayed. */
const MAX_FRAME = 0.25;

const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
const seedParam = Number.parseInt(params.get('seed') ?? '', 10);
const seed = Number.isInteger(seedParam) ? seedParam : Math.floor(Math.random() * 4294967296);

const canvas = document.getElementById('game');
const status = document.getElementById('status');
const track = createTrack();
const cars = CARS.map((spec, i) => {
  const at = track.pointAt(-46 - i * 58);
  return createCar(spec, at.x, at.y, at.angle);
});
const race = createRace(track, cars);
const renderer = createRenderer(canvas, track, seed);
const input = createInput(canvas);
const audio = createAudio();
const errors = [];

window.addEventListener('error', (event) => {
  errors.push(String(event.message || event.error));
});

function readBest() {
  try {
    return Number.parseFloat(window.localStorage.getItem('sunset-grand-prix-best') ?? '0') || 0;
  } catch {
    return 0;
  }
}

function saveBest(value) {
  try {
    window.localStorage.setItem('sunset-grand-prix-best', String(value));
  } catch {
    // Storage can be off (private windows): the best lap then lasts this visit only.
  }
}

const savedBest = readBest();
if (savedBest > 0) race.state.bestLap = savedBest;

function runShot(name) {
  const scene = stageShot(name, race, cars, track);
  let painted = 0;
  function paint() {
    renderer.draw(race, cars, performance.now() / 1000);
    painted += 1;
    if (painted < 2) requestAnimationFrame(paint);
    else window.__shotReady = true;
  }
  requestAnimationFrame(paint);
  return scene;
}

if (shot) {
  runShot(shot);
} else {
  race.showTitle();
}

// Debug handle for local play-testing: the test driver reads the race
// state and drives the car through it. It changes nothing in the game.
window.__game = { race, cars, track, errors, input, start: () => race.startCountdown() };

let last = performance.now();
let accumulator = 0;
let lastBeep = 0;

function frame(now) {
  requestAnimationFrame(frame);
  const elapsed = Math.min((now - last) / 1000, MAX_FRAME);
  last = now;
  const actions = input.actions();
  const rs = race.state;

  if (actions.has(ACTION_MUTE)) audio.toggleMute();
  if (actions.has(ACTION_PAUSE) && (rs.screen === SCREEN_RACE || rs.screen === SCREEN_PAUSED)) {
    rs.screen = rs.screen === SCREEN_RACE ? SCREEN_PAUSED : SCREEN_RACE;
  }
  if (actions.has(ACTION_CONFIRM)) {
    audio.unlock();
    if (rs.screen === SCREEN_TITLE || rs.screen === SCREEN_OVER) race.startCountdown();
    else if (rs.screen === SCREEN_PAUSED) rs.screen = SCREEN_RACE;
  }

  accumulator += elapsed;
  while (accumulator >= STEP) {
    accumulator -= STEP;
    if (rs.screen === SCREEN_COUNTDOWN) {
      const before = Math.ceil(rs.countdown);
      race.step(STEP);
      const after = Math.ceil(rs.countdown);
      if (after !== before && after >= 0) audio.countdownBeep(after === 0);
      if (rs.screen === SCREEN_RACE) audio.countdownBeep(true);
    } else if (rs.screen === SCREEN_RACE) {
      // window.__autopilot is a play-test hook only: when the test driver
      // sets it, the player car is driven by the same rival brain, so the
      // race can be exercised end to end at 60 Hz. It is off for humans.
      const playerDrive = window.__autopilot ? driveAI(cars[0], track, STEP) : input.drive();
      stepCar(cars[0], playerDrive, STEP, track);
      for (let i = 1; i < cars.length; i += 1) {
        stepCar(cars[i], driveAI(cars[i], track, STEP), STEP, track);
      }
      race.step(STEP);
      audio.engineNote(cars[0].speed, 430);
      if (rs.screen === SCREEN_OVER) {
        audio.finishJingle();
        if (rs.bestLap !== null && (savedBest === 0 || rs.bestLap < savedBest)) saveBest(rs.bestLap);
      }
    }
  }

  renderer.draw(race, cars, now / 1000);
  if (status) {
    const pos = rs.screen === SCREEN_RACE ? race.playerPosition() : 0;
    status.textContent =
      rs.screen === SCREEN_RACE
        ? `Lap ${Math.min(rs.lap, 3)} of 3, ${pos} of 4, ${Math.round(Math.abs(cars[0].speed) * 0.55)} km/h`
        : rs.screen === SCREEN_OVER
          ? 'Race over'
          : 'Sunset Grand Prix';
  }
  void lastBeep;
}

requestAnimationFrame(frame);
