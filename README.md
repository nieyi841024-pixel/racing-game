# Sunset Grand Prix

[![make.fun · best-racing-game-20261202-2000](https://make.fun/badge/best-racing-game-20261202-2000.svg)](https://make.fun/bounty/best-racing-game-20261202-2000?utm_source=github&utm_medium=readme&utm_campaign=best-racing-game-20261202-2000)
[![rank](https://make.fun/badge/best-racing-game-20261202-2000/nieyi841024-pixel/racing-game/rank.svg)](https://make.fun/bounty/best-racing-game-20261202-2000/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-racing-game-20261202-2000)
[![reward](https://make.fun/badge/best-racing-game-20261202-2000/nieyi841024-pixel/racing-game/reward.svg)](https://make.fun/bounty/best-racing-game-20261202-2000?utm_source=github&utm_medium=readme&utm_campaign=best-racing-game-20261202-2000)

Sunset Grand Prix — a top-down circuit racer on the Golden Hour Circuit: three laps, four cars, one chequered flag. Everything is original: the track is a Catmull-Rom loop drawn on canvas, the art is drawn on canvas, the sounds are synthesised with WebAudio, and no file is fetched from the network.

## How to play

- **↑ / W** — accelerate
- **↓ / S** — brake & reverse
- **← → / A D** — steer
- **Space** — handbrake (sharper turn, scrubs speed)
- **Enter or click** — start / race again
- **P** — pause, **M** — mute

## The rules

- Three laps of the Golden Hour Circuit against three rivals: **NOVA** (#12), **JADE** (#23) and **VIOLET** (#44). You start at the back of the grid — the win has to be earned.
- Laps count by distance along the centreline, so cutting a corner cannot skip a lap. The grass is slow: run wide and the field pulls away.
- The HUD shows the lap (LAP 2/3), your position (1st–4th), the race clock, speed in km/h, last and best lap, and a live minimap of the whole circuit with every car on it.
- Rivals follow the racing line and ease off for the bends; go the wrong way and the game tells you.
- The race ends at the chequered flag after lap 3, with a results table: every finisher's total time, the gap to the winner, and your best lap.

## Files

- `game/index.html` — the page; the track, cars, HUD and screens are all drawn on one canvas
- `game/src/track.js` — the circuit: Catmull-Rom centreline, nearest-point and progress helpers
- `game/src/car.js` — car physics and the rival drivers
- `game/src/race.js` — countdown, laps, timing, positions and results
- `game/src/render.js` — the track, kerbs, scenery, cars, HUD, minimap and screens
- `game/src/input.js` — keyboard and mouse
- `game/src/audio.js` — synthesised engine, beeps and finish jingle
- `game/src/shots.js` — staged scenes for the screenshots
- `game/src/main.js` — the loop and the screens
- `main.ts` — the hand-in program: copies game/ and screenshots/ to /output and writes dossier.json

## Play it locally

```
node serve.ts
```

then open http://localhost:8080 in a desktop browser.
