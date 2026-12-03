// Sunset Grand Prix — the renderer: one canvas, everything drawn by hand.
// The grass, asphalt, kerbs and scenery are painted once into an offscreen
// canvas; each frame draws that, then the cars, the HUD and the screen overlay.
import { CAR, COLORS, FIELD, TOTAL_LAPS } from './config.js';
import { SCREEN_COUNTDOWN, SCREEN_OVER, SCREEN_PAUSED, SCREEN_RACE, SCREEN_TITLE } from './race.js';

function mulberry32(seed) {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function ordinal(n) {
  if (n === 1) return '1st';
  if (n === 2) return '2nd';
  if (n === 3) return '3rd';
  return `${n}th`;
}

export function createRenderer(canvas, track, seed) {
  const ctx = canvas.getContext('2d');
  const W = FIELD.width;
  const H = FIELD.height;
  const rng = mulberry32(seed || 7);

  // ---- static scenery, painted once -------------------------------------
  const base = document.createElement('canvas');
  base.width = W;
  base.height = H;
  const b = base.getContext('2d');

  function paintBase() {
    // Grass with soft patches.
    b.fillStyle = COLORS.grass;
    b.fillRect(0, 0, W, H);
    for (let i = 0; i < 90; i += 1) {
      const x = rng() * W;
      const y = rng() * H;
      const r = 26 + rng() * 70;
      b.fillStyle = rng() < 0.5 ? COLORS.grassDark : COLORS.grassLight;
      b.globalAlpha = 0.25;
      b.beginPath();
      b.arc(x, y, r, 0, Math.PI * 2);
      b.fill();
    }
    b.globalAlpha = 1;

    const pts = track.points;
    const path = () => {
      b.beginPath();
      b.moveTo(pts[0].x, pts[0].y);
      for (let i = 1; i < pts.length; i += 1) b.lineTo(pts[i].x, pts[i].y);
      b.closePath();
    };

    // Asphalt.
    path();
    b.strokeStyle = COLORS.asphalt;
    b.lineWidth = track.halfWidth * 2;
    b.lineJoin = 'round';
    b.lineCap = 'round';
    b.stroke();

    // Centre dashes.
    path();
    b.strokeStyle = 'rgba(255, 255, 255, 0.35)';
    b.lineWidth = 4;
    b.setLineDash([26, 34]);
    b.stroke();
    b.setLineDash([]);

    // White edges.
    path();
    b.strokeStyle = COLORS.asphaltEdge;
    b.lineWidth = 3;
    b.setLineDash([]);
    // Edges are two offset strokes: draw the full loop twice, once per side,
    // by stroking a thinner loop on each side of the centreline.
    for (const side of [-1, 1]) {
      b.beginPath();
      for (let i = 0; i <= pts.length; i += 1) {
        const p = pts[i % pts.length];
        const a = p.angle;
        const ox = -Math.sin(a) * side * (track.halfWidth - 2);
        const oy = Math.cos(a) * side * (track.halfWidth - 2);
        if (i === 0) b.moveTo(p.x + ox, p.y + oy);
        else b.lineTo(p.x + ox, p.y + oy);
      }
      b.stroke();
    }

    // Red/white kerbs on the bends: short strips just outside the asphalt
    // where the centreline turns hardest.
    for (let i = 0; i < pts.length; i += 6) {
      const a0 = pts[i].angle;
      const a1 = pts[(i + 12) % pts.length].angle;
      let da = a1 - a0;
      while (da > Math.PI) da -= Math.PI * 2;
      while (da < -Math.PI) da += Math.PI * 2;
      if (Math.abs(da) < 0.16) continue;
      const side = da > 0 ? 1 : -1;
      const p = pts[i];
      const ox = -Math.sin(p.angle) * side * (track.halfWidth + 7);
      const oy = Math.cos(p.angle) * side * (track.halfWidth + 7);
      b.strokeStyle = Math.floor(i / 6) % 2 === 0 ? COLORS.kerbRed : COLORS.kerbWhite;
      b.lineWidth = 12;
      b.beginPath();
      b.moveTo(p.x + ox, p.y + oy);
      const q = pts[(i + 6) % pts.length];
      const qx = -Math.sin(q.angle) * side * (track.halfWidth + 7);
      const qy = Math.cos(q.angle) * side * (track.halfWidth + 7);
      b.lineTo(q.x + qx, q.y + qy);
      b.stroke();
    }

    // Start/finish: a checkered band across the asphalt at sample 0.
    const s = pts[0];
    const nx = -Math.sin(s.angle);
    const ny = Math.cos(s.angle);
    const cols = 8;
    const rows = 2;
    const cellW = (track.halfWidth * 2) / cols;
    for (let r = 0; r < rows; r += 1) {
      for (let c = 0; c < cols; c += 1) {
        const along = (r - 0.5) * 14;
        const across = -track.halfWidth + c * cellW;
        b.fillStyle = (r + c) % 2 === 0 ? '#111111' : '#ffffff';
        b.save();
        b.translate(s.x + Math.cos(s.angle) * along + nx * across, s.y + Math.sin(s.angle) * along + ny * across);
        b.rotate(s.angle);
        b.fillRect(0, 0, 14, cellW);
        b.restore();
      }
    }

    // Scenery: trees kept clear of the asphalt, tyre stacks by the bends,
    // and a grandstand on the main straight.
    for (let i = 0; i < 70; i += 1) {
      const x = 30 + rng() * (W - 60);
      const y = 30 + rng() * (H - 60);
      const near = track.nearest(x, y);
      if (near.dist < track.halfWidth + 55) continue;
      b.fillStyle = 'rgba(0, 0, 0, 0.18)';
      b.beginPath();
      b.ellipse(x + 5, y + 6, 16, 10, 0, 0, Math.PI * 2);
      b.fill();
      b.fillStyle = i % 3 === 0 ? '#2e7d32' : '#43a047';
      b.beginPath();
      b.arc(x, y, 13 + rng() * 5, 0, Math.PI * 2);
      b.fill();
      b.fillStyle = '#1b5e20';
      b.beginPath();
      b.arc(x - 4, y - 4, 6, 0, Math.PI * 2);
      b.fill();
    }
    for (let i = 0; i < 10; i += 1) {
      const at = track.pointAt(rng() * track.total);
      const side = rng() < 0.5 ? -1 : 1;
      const ox = -Math.sin(at.angle) * side * (track.halfWidth + 34);
      const oy = Math.cos(at.angle) * side * (track.halfWidth + 34);
      for (let k = 0; k < 3; k += 1) {
        b.fillStyle = k % 2 === 0 ? '#22252b' : '#3c4048';
        b.beginPath();
        b.arc(at.x + ox + (k % 2) * 14, at.y + oy + Math.floor(k / 2) * 14, 9, 0, Math.PI * 2);
        b.fill();
      }
    }
    // Grandstand: a striped block in the empty lower-left infield, clear
    // of the asphalt, the race clock and the title screen's text.
    b.save();
    b.translate(250, 600);
    b.fillStyle = '#263238';
    b.fillRect(-110, -16, 220, 30);
    b.fillStyle = '#ff7043';
    for (let i = 0; i < 11; i += 1) b.fillRect(-110 + i * 20, -16, 10, 30);
    b.fillStyle = '#ffffff';
    b.font = 'bold 13px system-ui, sans-serif';
    b.textAlign = 'center';
    b.fillText('SUNSET GRAND PRIX', 0, 5);
    b.restore();
  }
  paintBase();

  // ---- cars ---------------------------------------------------------------
  function drawCar(car, isPlayer, time) {
    ctx.save();
    ctx.translate(car.x, car.y);
    ctx.rotate(car.angle);
    // Shadow.
    ctx.fillStyle = 'rgba(0, 0, 0, 0.3)';
    ctx.beginPath();
    ctx.roundRect(-CAR.length / 2 + 2, -CAR.width / 2 + 3, CAR.length, CAR.width, 7);
    ctx.fill();
    // Wheels.
    ctx.fillStyle = '#15181d';
    for (const [wx, wy] of [[-13, -11], [11, -11], [-13, 11], [11, 11]]) {
      ctx.fillRect(wx - 5, wy - 3, 10, 6);
    }
    // Body.
    ctx.fillStyle = car.color;
    ctx.beginPath();
    ctx.roundRect(-CAR.length / 2, -CAR.width / 2, CAR.length, CAR.width, 7);
    ctx.fill();
    ctx.fillStyle = car.dark;
    ctx.fillRect(-CAR.length / 2 + 4, -CAR.width / 2 + 3, 8, CAR.width - 6); // rear wing
    ctx.fillStyle = '#10131a';
    ctx.beginPath();
    ctx.roundRect(-6, -7, 14, 14, 4); // cockpit
    ctx.fill();
    ctx.fillStyle = car.dark;
    ctx.beginPath();
    ctx.moveTo(CAR.length / 2, 0);
    ctx.lineTo(CAR.length / 2 - 10, -7);
    ctx.lineTo(CAR.length / 2 - 10, 7);
    ctx.closePath();
    ctx.fill();
    // Number.
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 11px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(String(car.number), -2, 0);
    ctx.restore();

    if (isPlayer) {
      // Pulsing marker above the player's car.
      const bob = Math.sin(time * 5) * 3;
      ctx.fillStyle = '#ffb020';
      ctx.beginPath();
      ctx.moveTo(car.x, car.y - 30 + bob);
      ctx.lineTo(car.x - 8, car.y - 42 + bob);
      ctx.lineTo(car.x + 8, car.y - 42 + bob);
      ctx.closePath();
      ctx.fill();
      ctx.font = 'bold 11px system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('YOU', car.x, car.y - 48 + bob);
    }
    if (car.scraping) {
      ctx.fillStyle = 'rgba(255, 200, 60, 0.9)';
      for (let i = 0; i < 3; i += 1) {
        ctx.beginPath();
        ctx.arc(car.x + (rng() - 0.5) * 30, car.y + (rng() - 0.5) * 30, 2, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  }

  // ---- HUD ----------------------------------------------------------------
  function panel(x, y, w, h) {
    ctx.fillStyle = COLORS.hudBg;
    ctx.beginPath();
    ctx.roundRect(x, y, w, h, 10);
    ctx.fill();
  }

  function drawHUD(race, cars, time) {
    const rs = race.state;
    const player = cars[0];
    const pos = race.playerPosition();
    const speedKmh = Math.round(Math.abs(player.speed) * 0.55);

    // Top-left: lap and position.
    panel(16, 14, 250, 74);
    ctx.fillStyle = COLORS.hudAccent;
    ctx.font = 'bold 30px system-ui, sans-serif';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'alphabetic';
    ctx.fillText(`LAP ${Math.min(rs.lap, TOTAL_LAPS)}/${TOTAL_LAPS}`, 30, 48);
    ctx.fillStyle = COLORS.hudText;
    ctx.font = 'bold 24px system-ui, sans-serif';
    ctx.fillText(ordinal(pos), 30, 76);

    // Top-centre: race clock.
    panel(W / 2 - 90, 14, 180, 56);
    ctx.fillStyle = COLORS.hudText;
    ctx.font = 'bold 26px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(race.formatTime(rs.time), W / 2, 50);

    // Top-right: speed.
    panel(W - 216, 14, 200, 74);
    ctx.fillStyle = COLORS.hudText;
    ctx.font = 'bold 34px system-ui, sans-serif';
    ctx.textAlign = 'right';
    ctx.fillText(String(speedKmh), W - 76, 50);
    ctx.font = 'bold 15px system-ui, sans-serif';
    ctx.fillStyle = COLORS.hudAccent;
    ctx.fillText('km/h', W - 30, 50);
    ctx.font = '15px system-ui, sans-serif';
    ctx.fillStyle = '#c9d4e3';
    ctx.fillText(player.offTrack ? 'OFF TRACK' : 'ON TRACK', W - 30, 74);

    // Bottom-left: lap times.
    panel(16, H - 66, 300, 52);
    ctx.fillStyle = '#c9d4e3';
    ctx.font = '15px system-ui, sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText(`LAST  ${race.formatTime(rs.lastLap)}`, 30, H - 42);
    ctx.fillText(`BEST  ${race.formatTime(rs.bestLap)}`, 30, H - 20);

    drawMinimap(cars);

    // Centre banner messages (compared against the race clock, not wall time).
    if (rs.message && rs.time < rs.messageUntil) {
      ctx.font = 'bold 44px system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillStyle = 'rgba(10, 14, 24, 0.7)';
      const w = ctx.measureText(rs.message).width + 48;
      ctx.beginPath();
      ctx.roundRect(W / 2 - w / 2, 130, w, 64, 12);
      ctx.fill();
      ctx.fillStyle = COLORS.hudAccent;
      ctx.fillText(rs.message, W / 2, 176);
    }
    if (rs.wrongWay && rs.screen === SCREEN_RACE) {
      ctx.font = 'bold 40px system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillStyle = '#ff5252';
      ctx.fillText('WRONG WAY!', W / 2, 220);
    }
  }

  function drawMinimap(cars) {
    const mw = 210;
    const mh = 132;
    const x0 = W - mw - 16;
    const y0 = H - mh - 16;
    panel(x0, y0, mw, mh);
    const sx = (mw - 24) / W;
    const sy = (mh - 24) / H;
    ctx.save();
    ctx.translate(x0 + 12, y0 + 12);
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.85)';
    ctx.lineWidth = 5;
    ctx.lineJoin = 'round';
    ctx.beginPath();
    ctx.moveTo(track.points[0].x * sx, track.points[0].y * sy);
    for (let i = 1; i < track.points.length; i += 1) {
      ctx.lineTo(track.points[i].x * sx, track.points[i].y * sy);
    }
    ctx.closePath();
    ctx.stroke();
    // Start line tick.
    const s = track.points[0];
    ctx.fillStyle = '#ffb020';
    ctx.fillRect(s.x * sx - 3, s.y * sy - 3, 6, 6);
    for (let i = 0; i < cars.length; i += 1) {
      const car = cars[i];
      ctx.fillStyle = car.color;
      ctx.beginPath();
      ctx.arc(car.x * sx, car.y * sy, i === 0 ? 6 : 4.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 1.5;
      ctx.stroke();
    }
    ctx.restore();
  }

  // ---- screens ------------------------------------------------------------
  function drawTitle(best) {
    ctx.fillStyle = 'rgba(8, 10, 18, 0.55)';
    ctx.fillRect(0, 0, W, H);
    ctx.textAlign = 'center';
    ctx.fillStyle = COLORS.title;
    ctx.font = 'bold 64px system-ui, sans-serif';
    ctx.fillText('SUNSET GRAND PRIX', W / 2, 250);
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 24px system-ui, sans-serif';
    ctx.fillText('Golden Hour Circuit  ·  3 laps  ·  4 cars', W / 2, 296);
    ctx.font = '20px system-ui, sans-serif';
    ctx.fillStyle = '#dbe4f0';
    ctx.fillText('Beat NOVA, JADE and VIOLET to the chequered flag.', W / 2, 336);
    if (best) {
      ctx.fillStyle = COLORS.hudAccent;
      ctx.font = 'bold 20px system-ui, sans-serif';
      ctx.fillText(`BEST LAP  ${best}`, W / 2, 372);
    }
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 26px system-ui, sans-serif';
    ctx.fillText('Press ENTER or click to race', W / 2, 440);
    ctx.font = '18px system-ui, sans-serif';
    ctx.fillStyle = '#c9d4e3';
    ctx.fillText('↑ / W accelerate    ↓ / S brake & reverse    ← → steer    SPACE handbrake', W / 2, 490);
    ctx.fillText('P pause    M mute    Stay on the asphalt — the grass is slow', W / 2, 520);
  }

  function drawCountdown(countdown) {
    const n = Math.ceil(countdown);
    ctx.textAlign = 'center';
    ctx.fillStyle = 'rgba(8, 10, 18, 0.45)';
    ctx.fillRect(0, 0, W, H);
    ctx.fillStyle = n > 0 ? '#ffffff' : '#22c55e';
    ctx.font = 'bold 150px system-ui, sans-serif';
    ctx.fillText(n > 0 ? String(n) : 'GO!', W / 2, 420);
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 24px system-ui, sans-serif';
    ctx.fillText('Lights out in…', W / 2, 300);
  }

  function drawPaused() {
    ctx.fillStyle = 'rgba(8, 10, 18, 0.6)';
    ctx.fillRect(0, 0, W, H);
    ctx.textAlign = 'center';
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 56px system-ui, sans-serif';
    ctx.fillText('PAUSED', W / 2, 380);
    ctx.font = '22px system-ui, sans-serif';
    ctx.fillText('Press P or click to keep racing', W / 2, 430);
  }

  function drawOver(race) {
    const rs = race.state;
    ctx.fillStyle = 'rgba(8, 10, 18, 0.62)';
    ctx.fillRect(0, 0, W, H);
    ctx.textAlign = 'center';
    const playerPos = rs.results.findIndex((r) => r.car.name === 'YOU') + 1;
    ctx.fillStyle = playerPos === 1 ? '#ffd54a' : '#ffffff';
    ctx.font = 'bold 58px system-ui, sans-serif';
    ctx.fillText(playerPos === 1 ? 'YOU WIN!' : `FINISHED ${ordinal(playerPos)}`, W / 2, 210);
    ctx.fillStyle = '#dbe4f0';
    ctx.font = '22px system-ui, sans-serif';
    ctx.fillText(`Total time  ${race.formatTime(rs.results.find((r) => r.car.name === 'YOU')?.time)}`, W / 2, 252);
    ctx.fillText(`Best lap  ${race.formatTime(rs.bestLap)}`, W / 2, 284);

    // Results table.
    const x0 = W / 2 - 260;
    const y0 = 330;
    panel(x0, y0, 520, 40 + rs.results.length * 44);
    ctx.font = 'bold 20px system-ui, sans-serif';
    ctx.textAlign = 'left';
    rs.results.forEach((row, i) => {
      const y = y0 + 32 + i * 44;
      const isPlayer = row.car.name === 'YOU';
      ctx.fillStyle = isPlayer ? COLORS.hudAccent : '#ffffff';
      ctx.fillText(`${ordinal(i + 1)}`, x0 + 24, y);
      ctx.fillStyle = row.car.color;
      ctx.fillRect(x0 + 92, y - 14, 18, 18);
      ctx.fillStyle = isPlayer ? COLORS.hudAccent : '#ffffff';
      ctx.fillText(`${row.car.name}  #${row.car.number}`, x0 + 124, y);
      ctx.textAlign = 'right';
      const gap = i === 0 ? '' : `+${(row.time - rs.results[0].time).toFixed(3)}s`;
      ctx.fillText(`${race.formatTime(row.time)}  ${gap}`, x0 + 496, y);
      ctx.textAlign = 'left';
    });
    ctx.textAlign = 'center';
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 24px system-ui, sans-serif';
    ctx.fillText('Press ENTER to race again', W / 2, y0 + 64 + rs.results.length * 44);
  }

  // ---- frame ---------------------------------------------------------------
  function draw(race, cars, time) {
    ctx.drawImage(base, 0, 0);
    const order = race.positions();
    for (const car of order) drawCar(car, car === cars[0], time);
    const screen = race.state.screen;
    if (screen === SCREEN_RACE || screen === SCREEN_COUNTDOWN || screen === SCREEN_PAUSED) {
      drawHUD(race, cars, time);
    }
    if (screen === SCREEN_TITLE) drawTitle(race.state.bestLap ? race.formatTime(race.state.bestLap) : null);
    else if (screen === SCREEN_COUNTDOWN) drawCountdown(race.state.countdown);
    else if (screen === SCREEN_PAUSED) drawPaused();
    else if (screen === SCREEN_OVER) drawOver(race);
  }

  return { draw };
}
