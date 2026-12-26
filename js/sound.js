// Every sound in the game, made in the browser with Web Audio, so there are no
// sound files and nobody else's music. Phones only use the bell and the tick;
// the TV also gets music, a drumroll, a ta-da and a fanfare.
//
// Notes are MIDI numbers: 60 is middle C, and 12 more is one octave higher.
let audio = null;
let master = null; // the one volume knob everything goes through
let hiss = null;   // white noise, for drums and shakers
let muted = false;
try { muted = localStorage.getItem("cc-muted") === "1"; } catch { /* storage may be blocked */ }

/** Browsers only allow sound after a tap, so call this from the first one. */
export function unlock() {
  const Ctx = globalThis.AudioContext ?? globalThis.webkitAudioContext;
  if (!audio && Ctx) {
    audio = new Ctx();
    master = audio.createGain();
    master.gain.value = muted ? 0 : 1;
    // Evens out the loudest moments, so stacked sounds don't crackle.
    master.connect(audio.createDynamicsCompressor()).connect(audio.destination);
    hiss = audio.createBuffer(1, audio.sampleRate, audio.sampleRate);
    const data = hiss.getChannelData(0);
    for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
  }
  return audio?.resume?.().catch(() => { /* still waiting for a tap */ });
}

/** False until the browser lets this page make sound. */
export const isReady = () => audio?.state === "running";

export const isMuted = () => muted;
export function toggleMute() {
  muted = !muted;
  master?.gain.setTargetAtTime(muted ? 0 : 1, audio.currentTime, 0.03);
  try { localStorage.setItem("cc-muted", muted ? "1" : "0"); } catch { /* fine without it */ }
}

// ---------------------------------------------------------------- instruments

const pitch = (note) => 440 * 2 ** ((note - 69) / 12);

/** One plain note that starts at once and dies away. */
function tone(freq, start, length, volume, out = master, shape = "sine") {
  const osc = audio.createOscillator();
  const gain = audio.createGain();
  osc.type = shape;
  osc.frequency.value = freq;
  gain.gain.setValueAtTime(volume, start);
  gain.gain.exponentialRampToValueAtTime(0.0001, start + length);
  osc.connect(gain).connect(out);
  osc.start(start);
  osc.stop(start + length);
  return osc;
}

/** A burst of noise around one pitch: high is a shaker, middle is a snare. */
function noise(freq, start, length, volume, out = master, filter = "highpass") {
  const source = audio.createBufferSource();
  const band = audio.createBiquadFilter();
  const gain = audio.createGain();
  source.buffer = hiss;
  band.type = filter;
  band.frequency.value = freq;
  gain.gain.setValueAtTime(volume, start);
  gain.gain.exponentialRampToValueAtTime(0.0001, start + length);
  source.connect(band).connect(gain).connect(out);
  source.start(start, Math.random() * 0.5);
  source.stop(start + length);
}

/** A wooden mallet, a bit like an angklung or a xylophone. */
function mallet(note, start, volume, out) {
  tone(pitch(note), start, 0.5, volume, out);
  tone(pitch(note) * 4, start, 0.09, volume * 0.35, out);
}

function drum(start, volume, out) {
  tone(130, start, 0.22, volume, out).frequency.exponentialRampToValueAtTime(45, start + 0.12);
}

/** A held trumpet-like note. */
function brass(note, start, length, volume) {
  const gain = audio.createGain();
  const soft = audio.createBiquadFilter();
  soft.type = "lowpass";
  soft.frequency.setValueAtTime(700, start);
  soft.frequency.linearRampToValueAtTime(2600, start + 0.05);
  gain.gain.setValueAtTime(0, start);
  gain.gain.linearRampToValueAtTime(volume, start + 0.02);
  gain.gain.setValueAtTime(volume, start + length * 0.6);
  gain.gain.linearRampToValueAtTime(0, start + length);
  soft.connect(gain).connect(master);
  for (const detune of [-6, 6]) {
    const osc = audio.createOscillator();
    osc.type = "sawtooth";
    osc.frequency.value = pitch(note);
    osc.detune.value = detune;
    osc.connect(soft);
    osc.start(start);
    osc.stop(start + length);
  }
}

// -------------------------------------------------------------- short sounds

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

/** How long the drumroll keeps an answer waiting, in ms. */
export const ROLL_MS = 1300;

export function drumroll() {
  if (!audio || muted) return;
  const hits = 34;
  for (let i = 0; i < hits; i++) {
    const grow = i / hits;
    noise(1800, audio.currentTime + (grow * ROLL_MS) / 1000, 0.07, 0.15 + 0.7 * grow ** 2, master, "bandpass");
  }
}

export function tada() {
  if (!audio || muted) return;
  const t = audio.currentTime;
  for (const note of [55, 62, 67, 71]) brass(note, t, 0.13, 0.05);
  for (const note of [60, 64, 67, 72, 76]) brass(note, t + 0.16, 0.95, 0.05);
  drum(t + 0.16, 0.35, master);
  noise(5000, t + 0.16, 1.1, 0.09);
}

export function fanfare() {
  if (!audio || muted) return;
  const t = audio.currentTime;
  // [start, length, notes], in seconds
  const tune = [
    [0, 0.13, [60, 64, 67]], [0.16, 0.13, [60, 64, 67]], [0.32, 0.13, [60, 64, 67]],
    [0.48, 0.42, [65, 69, 72]], [0.96, 0.2, [62, 67, 71]], [1.2, 0.2, [67, 71, 74]],
    [1.44, 1.9, [48, 60, 67, 72, 76, 79]],
  ];
  for (const [at, length, notes] of tune) for (const note of notes) brass(note, t + at, length, 0.05);
  for (const at of [0, 0.48, 0.96, 1.44]) drum(t + at, 0.4, master);
  noise(5000, t + 1.44, 1.8, 0.1);
}

// --------------------------------------------------------------------- music

const _ = null; // a rest
// Each loop writes one bar at a time: play(bar, time, out). `beat` is in seconds
// and every bar has four beats, so a melody row holds eight half beats.
const LOOPS = {
  /** The waiting room: cheerful and light. */
  lobby: {
    beat: 60 / 108, bars: 8, volume: 0.5,
    melody: [
      [76, _, 79, 76, _, 72, 74, _], [72, _, 69, _, 72, 74, _, _], [69, _, 72, 74, _, 72, 69, _], [67, _, _, 71, 74, _, _, _],
      [76, _, 79, 76, _, 72, 74, _], [76, _, 81, 79, _, 76, _, _], [74, _, 77, 74, _, 72, 69, _], [71, _, 74, _, 67, _, _, _],
    ],
    chords: [[48, 52, 55], [45, 48, 52], [41, 45, 48], [43, 47, 50], [48, 52, 55], [45, 48, 52], [50, 53, 57], [43, 47, 50]],
    play(bar, t, out) {
      const half = this.beat / 2;
      const [root, third, fifth] = this.chords[bar];
      this.melody[bar].forEach((note, i) => note && mallet(note, t + i * half, 0.2, out));
      tone(pitch(root), t, this.beat * 1.6, 0.3, out, "triangle");
      tone(pitch(fifth), t + 2 * this.beat, this.beat * 1.6, 0.24, out, "triangle");
      for (const beat of [1, 3]) for (const note of [root, third, fifth]) mallet(note + 12, t + beat * this.beat, 0.07, out);
      for (let i = 0; i < 8; i++) noise(7000, t + i * half, 0.05, i % 2 ? 0.05 : 0.02, out);
    },
  },
  /** While people think: low, steady and a little nervous. */
  tense: {
    beat: 0.5, bars: 4, volume: 0.42,
    melody: [[69, _, _, 72, _, _, 71, _], [69, _, _, _, _, _, _, _], [69, _, _, 72, _, _, 77, _], [76, _, _, _, 71, _, 68, _]],
    roots: [45, 45, 41, 40],
    play(bar, t, out) {
      const half = this.beat / 2;
      const root = this.roots[bar];
      this.melody[bar].forEach((note, i) => note && mallet(note, t + i * half, 0.13, out));
      for (let i = 0; i < 8; i++) tone(pitch(root + (i % 4 === 3 ? 12 : 0)), t + i * half, half * 0.9, i % 2 ? 0.16 : 0.26, out, "triangle");
      for (let i = 0; i < 4; i++) tone(i % 2 ? 1250 : 1600, t + i * this.beat, 0.04, 0.09, out);
      drum(t, 0.4, out);
      drum(t + 2.5 * this.beat, 0.25, out);
    },
  },
};

let playing = null; // {name, out, bar, next}

/**
 * Plays one loop until told otherwise; music(null) stops it. Asking for the
 * loop that is already playing changes nothing.
 */
export function music(name, { fade = 0.4, delay = 0 } = {}) {
  if (!audio || (playing?.name ?? null) === name) return;
  if (playing) {
    const { out } = playing;
    out.gain.setTargetAtTime(0, audio.currentTime, fade / 3);
    setTimeout(() => out.disconnect(), fade * 1000 + 500);
    playing = null;
  }
  if (!name) return;
  const out = audio.createGain();
  out.gain.value = LOOPS[name].volume;
  out.connect(master);
  playing = { name, out, bar: 0, next: audio.currentTime + 0.05 + delay };
  writeAhead();
}

/** Queues each bar a little before it is due. Audio time stays exact this way. */
export function writeAhead() {
  if (!playing) return;
  const loop = LOOPS[playing.name];
  // After a long pause (a sleeping laptop), carry on from now.
  if (playing.next < audio.currentTime) playing.next = audio.currentTime + 0.05;
  while (playing.next < audio.currentTime + 1.2) {
    loop.play(playing.bar % loop.bars, playing.next, playing.out);
    playing.next += loop.beat * 4;
    playing.bar++;
  }
}
if (globalThis.document) setInterval(writeAhead, 200);
