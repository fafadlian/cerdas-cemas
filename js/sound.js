// Bell and clock tick, made in the browser so there are no sound files.
let audio = null;
let muted = false;
try { muted = localStorage.getItem("cc-muted") === "1"; } catch { /* storage may be blocked */ }

function tone(freq, start, length, volume) {
  const osc = audio.createOscillator();
  const gain = audio.createGain();
  osc.frequency.value = freq;
  gain.gain.setValueAtTime(volume, start);
  gain.gain.exponentialRampToValueAtTime(0.0001, start + length);
  osc.connect(gain).connect(audio.destination);
  osc.start(start);
  osc.stop(start + length);
}

/** Browsers only allow sound after a tap, so call this from the first one. */
export function unlock() {
  const Ctx = window.AudioContext ?? window.webkitAudioContext;
  if (!audio && Ctx) audio = new Ctx();
  audio?.resume?.();
}

export function bell(times = 1) {
  if (!audio || muted) return;
  for (let i = 0; i < times; i++) {
    const t = audio.currentTime + i * 0.38;
    tone(1180, t, 1.3, 0.16);
    tone(2790, t, 0.7, 0.07);
    tone(4300, t, 0.3, 0.03);
  }
}

export function tick() {
  if (audio && !muted) tone(900, audio.currentTime, 0.06, 0.08);
}

export const isMuted = () => muted;
export function toggleMute() {
  muted = !muted;
  try { localStorage.setItem("cc-muted", muted ? "1" : "0"); } catch { /* fine without it */ }
}
