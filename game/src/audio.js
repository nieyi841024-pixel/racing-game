// Sunset Grand Prix — synthesised sound, no audio files: an engine hum
// that follows the player's speed, countdown beeps and a finish jingle.
// Everything is guarded, so a browser with no audio still plays silently.
export function createAudio() {
  let ctx = null;
  let engine = null;
  let engineGain = null;
  let muted = false;

  function ensure() {
    if (ctx) return true;
    try {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return false;
      ctx = new AC();
      engine = ctx.createOscillator();
      engine.type = 'sawtooth';
      engine.frequency.value = 60;
      const lowpass = ctx.createBiquadFilter();
      lowpass.type = 'lowpass';
      lowpass.frequency.value = 700;
      engineGain = ctx.createGain();
      engineGain.gain.value = 0;
      engine.connect(lowpass);
      lowpass.connect(engineGain);
      engineGain.connect(ctx.destination);
      engine.start();
      return true;
    } catch {
      return false;
    }
  }

  function unlock() {
    if (ensure() && ctx.state === 'suspended') ctx.resume().catch(() => {});
  }

  function beep(freq, dur, when = 0) {
    if (!ensure() || muted) return;
    try {
      const t = ctx.currentTime + when;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'square';
      osc.frequency.value = freq;
      gain.gain.setValueAtTime(0.12, t);
      gain.gain.exponentialRampToValueAtTime(0.001, t + dur);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(t);
      osc.stop(t + dur + 0.05);
    } catch {
      // Sound is garnish: never let it break the game.
    }
  }

  function engineNote(speed, maxSpeed) {
    if (!ensure() || muted) return;
    try {
      const ratio = Math.min(1, Math.abs(speed) / maxSpeed);
      engine.frequency.setTargetAtTime(55 + ratio * 165, ctx.currentTime, 0.05);
      engineGain.gain.setTargetAtTime(0.05 + ratio * 0.05, ctx.currentTime, 0.1);
    } catch {
      // Ignore.
    }
  }

  function countdownBeep(final) {
    beep(final ? 880 : 440, final ? 0.5 : 0.18);
  }

  function finishJingle() {
    [523, 659, 784, 1047].forEach((f, i) => beep(f, 0.22, i * 0.14));
  }

  function toggleMute() {
    muted = !muted;
    if (engineGain) engineGain.gain.value = 0;
    return muted;
  }

  return { unlock, engineNote, countdownBeep, finishJingle, toggleMute };
}
