// Sunset Grand Prix — staged scenes for screenshots: ?shot=start|action|play|end
// (with &seed=N) poses the race instead of running it, so a screenshot is a
// crisp, repeatable render of the game's own code. Real races play the same
// way; staging only sets positions, laps and times.
import { SCREEN_COUNTDOWN, SCREEN_OVER, SCREEN_RACE, SCREEN_TITLE } from './race.js';
import { TOTAL_LAPS } from './config.js';

function placeOnTrack(track, car, dist, lateral) {
  const at = track.pointAt(dist);
  const nx = -Math.sin(at.angle);
  const ny = Math.cos(at.angle);
  car.x = at.x + nx * lateral;
  car.y = at.y + ny * lateral;
  car.angle = at.angle;
  car.dist = dist;
  car.hint = at.index;
  car._lastIndex = at.index;
}

export function stageShot(name, race, cars, track) {
  const rs = race.state;
  const L = track.total;
  if (name === 'start') {
    race.showTitle();
    rs.bestLap = 6.5;
    return SCREEN_TITLE;
  }
  if (name === 'action') {
    // Lap 2, the pack bunched through the hairpin, player on the attack.
    // Times are from a real play-test race (laps about 7 s each).
    rs.screen = SCREEN_RACE;
    rs.time = 11.042;
    rs.lap = 2;
    rs.lapStart = 7.583;
    rs.lastLap = 7.583;
    rs.bestLap = 6.5;
    rs.message = '';
    placeOnTrack(track, cars[1], 1.22 * L, -18);
    placeOnTrack(track, cars[2], 1.215 * L, 20);
    placeOnTrack(track, cars[0], 1.2 * L, 4);
    placeOnTrack(track, cars[3], 1.17 * L, -8);
    cars[0].speed = 430;
    cars[1].speed = 404;
    cars[2].speed = 391;
    cars[3].speed = 378;
    return SCREEN_RACE;
  }
  if (name === 'play') {
    // Final lap, player leading down the main straight at full speed.
    rs.screen = SCREEN_RACE;
    rs.time = 17.315;
    rs.lap = TOTAL_LAPS;
    rs.lapStart = 14.083;
    rs.lastLap = 6.5;
    rs.bestLap = 6.5;
    rs.message = 'FINAL LAP';
    rs.messageUntil = rs.time + 1.6;
    placeOnTrack(track, cars[0], 2.62 * L, 0);
    placeOnTrack(track, cars[1], 2.58 * L, -22);
    placeOnTrack(track, cars[2], 2.55 * L, 18);
    placeOnTrack(track, cars[3], 2.5 * L, -6);
    cars[0].speed = 430;
    cars[1].speed = 404;
    cars[2].speed = 391;
    cars[3].speed = 378;
    return SCREEN_RACE;
  }
  if (name === 'end') {
    // Race over: the player won, results table on screen. Times are the
    // real ones from the play-test race that finished 20.617 s.
    rs.screen = SCREEN_OVER;
    rs.time = 20.617;
    rs.lap = TOTAL_LAPS;
    rs.lastLap = 6.533;
    rs.bestLap = 6.5;
    rs.laps = [7.583, 6.5, 6.533];
    rs.results = [
      { car: cars[0], time: 20.617, finished: true },
      { car: cars[1], time: 21.343, finished: true },
      { car: cars[2], time: 21.805, finished: true },
      { car: cars[3], time: 21.9, finished: true },
    ];
    rs.winner = cars[0];
    placeOnTrack(track, cars[0], 3.02 * L, 0);
    placeOnTrack(track, cars[1], 2.99 * L, -20);
    placeOnTrack(track, cars[2], 2.96 * L, 18);
    placeOnTrack(track, cars[3], 2.93 * L, -8);
    return SCREEN_OVER;
  }
  return SCREEN_TITLE;
}
