// Renders the music and jingles in src/assets/music: synthesized here, then encoded to Ogg Opus
// and MP3 with ffmpeg. Run `pnpm --filter @siji/web music` after changing a tune.
import { execFileSync } from 'node:child_process';
import { mkdirSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

const out = new URL('../src/assets/music/', import.meta.url).pathname;
mkdirSync(out, { recursive: true });

const SR = 44100;
const TAU = Math.PI * 2;
const mtof = (m) => 440 * 2 ** ((m - 69) / 12);

// Deterministic noise, so every render is the same.
let seed = 12345;
const rand = () => {
  seed |= 0;
  seed = (seed + 0x6d2b79f5) | 0;
  let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
};
const noise = () => rand() * 2 - 1;

const buffer = (seconds) => new Float32Array(Math.ceil(seconds * SR));

// Short fade in and out so no note clicks.
function edges(b, fadeIn = 0.003, fadeOut = 0.02) {
  const a = Math.floor(fadeIn * SR);
  const r = Math.floor(fadeOut * SR);
  for (let i = 0; i < a && i < b.length; i++) b[i] *= i / a;
  for (let i = 0; i < r && i < b.length; i++) b[b.length - 1 - i] *= i / r;
  return b;
}

// ---------- instruments ----------

function marimba(m) {
  const f = mtof(m);
  const b = buffer(1.4);
  const k = 3 + f / 250;
  for (let i = 0; i < b.length; i++) {
    const t = i / SR;
    b[i] =
      Math.sin(TAU * f * t) * Math.exp(-t * k) +
      0.35 * Math.sin(TAU * f * 3.93 * t) * Math.exp(-t * k * 3) +
      0.12 * Math.sin(TAU * f * 9.3 * t) * Math.exp(-t * k * 8);
  }
  return edges(b, 0.002);
}

function bell(m) {
  const f = mtof(m);
  const b = buffer(2.2);
  for (let i = 0; i < b.length; i++) {
    const t = i / SR;
    const index = 2.2 * Math.exp(-t * 5);
    b[i] = Math.sin(TAU * f * t + index * Math.sin(TAU * f * 3.5 * t)) * Math.exp(-t * 2.4);
  }
  return edges(b, 0.002);
}

function epiano(m, dur) {
  const f = mtof(m);
  const b = buffer(dur + 0.5);
  for (let i = 0; i < b.length; i++) {
    const t = i / SR;
    const release = t > dur ? Math.exp(-(t - dur) * 12) : 1;
    const index = 1.3 * Math.exp(-t * 3) + 0.25;
    const tine = 0.08 * Math.sin(TAU * f * 14 * t) * Math.exp(-t * 20);
    const trem = 1 + 0.06 * Math.sin(TAU * 4.5 * t);
    b[i] =
      (Math.sin(TAU * f * t + index * Math.sin(TAU * f * t)) + tine) *
      Math.exp(-t * 1.2) *
      release *
      trem;
  }
  return edges(b);
}

// Karplus-Strong: a plucked string, like a ukulele.
function pluck(m, dur) {
  const f = mtof(m);
  const n = Math.round(SR / f);
  const line = new Float32Array(n).map(() => noise());
  const b = buffer(dur + 0.25);
  let p = 0;
  for (let i = 0; i < b.length; i++) {
    const next = (p + 1) % n;
    const v = 0.996 * 0.5 * (line[p] + line[next]);
    b[i] = line[p];
    line[p] = v;
    p = next;
    const t = i / SR;
    if (t > dur) b[i] *= Math.exp(-(t - dur) * 25);
  }
  return edges(b, 0.001);
}

function bass(m, dur) {
  const f = mtof(m);
  const b = buffer(dur + 0.08);
  for (let i = 0; i < b.length; i++) {
    const t = i / SR;
    const env = (0.6 + 0.4 * Math.exp(-t * 10)) * (t > dur ? Math.exp(-(t - dur) * 60) : 1);
    b[i] =
      (Math.sin(TAU * f * t) +
        0.35 * Math.sin(TAU * 2 * f * t) +
        0.12 * Math.sin(TAU * 3 * f * t)) *
      env;
  }
  return edges(b, 0.004);
}

// Band-limited pulse for the chiptune lead.
function pulse(m, dur, width = 0.5, vibrato = 0) {
  const f = mtof(m);
  const b = buffer(dur);
  const harmonics = Math.min(24, Math.floor(SR / 2 / f / 1.2));
  let phase = 0;
  for (let i = 0; i < b.length; i++) {
    const t = i / SR;
    phase += (f * (1 + (t > 0.12 ? vibrato * Math.sin(TAU * 6 * t) : 0))) / SR;
    let v = 0;
    for (let h = 1; h <= harmonics; h++)
      v += (Math.sin(Math.PI * h * width) / h) * Math.cos(TAU * h * phase);
    b[i] = v * 0.9 * (0.75 + 0.25 * Math.exp(-t * 8));
  }
  return edges(b, 0.002, 0.015);
}

// A muted trombone: a soft saw whose pitch can sag at the end.
function trombone(m, dur, sag = 0) {
  const f0 = mtof(m);
  const b = buffer(dur + 0.1);
  let phase = 0;
  for (let i = 0; i < b.length; i++) {
    const t = i / SR;
    const bend = sag && t > dur * 0.4 ? 2 ** ((-sag * (t - dur * 0.4)) / (dur * 0.6) / 12) : 1;
    const wobble = 1 + 0.012 * Math.sin(TAU * 5.5 * t) * Math.min(1, t * 3);
    phase += (f0 * bend * wobble) / SR;
    // The "wah": brightness opens and closes over the note.
    const bright = 0.4 + 0.6 * Math.sin(Math.PI * Math.min(1, t / dur));
    let v = 0;
    for (let h = 1; h <= 12; h++) v += (Math.sin(TAU * h * phase) / h ** (2.2 - bright)) * 0.5;
    const env = Math.min(1, t / 0.04) * (t > dur ? Math.exp(-(t - dur) * 40) : 1);
    b[i] = v * env;
  }
  return edges(b);
}

function kick() {
  const b = buffer(0.45);
  let phase = 0;
  for (let i = 0; i < b.length; i++) {
    const t = i / SR;
    phase += (48 + 110 * Math.exp(-t * 28)) / SR;
    b[i] = Math.sin(TAU * phase) * Math.exp(-t * 7);
  }
  return edges(b, 0.001);
}

function highpass(b, times = 1) {
  for (let k = 0; k < times; k++) {
    let last = 0;
    for (let i = 0; i < b.length; i++) {
      const x = b[i];
      b[i] = x - last;
      last = x;
    }
  }
  return b;
}

function snare(soft = false) {
  const b = buffer(0.25);
  const n = highpass(buffer(0.25).map(() => noise()));
  for (let i = 0; i < b.length; i++) {
    const t = i / SR;
    b[i] =
      n[i] * 0.5 * Math.exp(-t * (soft ? 30 : 16)) +
      0.6 * Math.sin(TAU * 185 * t) * Math.exp(-t * 28);
  }
  return edges(b, 0.001);
}

function hat(open = false) {
  const len = open ? 0.3 : 0.07;
  const b = highpass(
    buffer(len).map(() => noise()),
    2,
  );
  for (let i = 0; i < b.length; i++) b[i] *= 0.4 * Math.exp((-i / SR) * (open ? 12 : 55));
  return edges(b, 0.001);
}

function shaker() {
  const b = highpass(
    buffer(0.09).map(() => noise()),
    2,
  );
  for (let i = 0; i < b.length; i++) {
    const t = i / SR;
    b[i] *= 0.25 * Math.min(1, t / 0.02) * Math.exp(-t * 40);
  }
  return edges(b, 0.001);
}

// Fingers snapping: a short click with a woody ring.
function snap() {
  const b = highpass(buffer(0.12).map(() => noise()));
  for (let i = 0; i < b.length; i++) {
    const t = i / SR;
    b[i] = 0.4 * b[i] * Math.exp(-t * 70) + 0.5 * Math.sin(TAU * 1650 * t) * Math.exp(-t * 60);
  }
  return edges(b, 0.001);
}

function crash() {
  const b = highpass(
    buffer(2.5).map(() => noise()),
    2,
  );
  for (let i = 0; i < b.length; i++) b[i] *= 0.35 * Math.exp((-i / SR) * 2.2);
  return edges(b, 0.001);
}

// ---------- mixing ----------

class Mix {
  constructor(seconds) {
    this.left = buffer(seconds);
    this.right = buffer(seconds);
    this.send = buffer(seconds);
  }

  add(b, time, gain = 1, pan = 0, reverb = 0.2) {
    const start = Math.round(time * SR);
    const gl = gain * Math.cos(((pan + 1) * Math.PI) / 4);
    const gr = gain * Math.sin(((pan + 1) * Math.PI) / 4);
    for (let i = 0; i < b.length; i++) {
      const j = start + i;
      if (j < 0) continue;
      if (j >= this.left.length) break;
      this.left[j] += b[i] * gl;
      this.right[j] += b[i] * gr;
      this.send[j] += b[i] * gain * reverb;
    }
  }

  // A small Schroeder reverb on the send.
  reverb(wet = 0.3) {
    const comb = (input, delay, feedback = 0.8, damp = 0.3) => {
      const output = new Float32Array(input.length);
      const line = new Float32Array(delay);
      let p = 0;
      let low = 0;
      for (let i = 0; i < input.length; i++) {
        const y = line[p];
        low = y * (1 - damp) + low * damp;
        line[p] = input[i] + low * feedback;
        output[i] = y;
        p = (p + 1) % delay;
      }
      return output;
    };
    const allpass = (input, delay, g = 0.5) => {
      const output = new Float32Array(input.length);
      const line = new Float32Array(delay);
      let p = 0;
      for (let i = 0; i < input.length; i++) {
        const y = line[p];
        const x = input[i] + y * g;
        line[p] = x;
        output[i] = y - x * g;
        p = (p + 1) % delay;
      }
      return output;
    };
    for (const [side, spread] of [
      [this.left, 0],
      [this.right, 23],
    ]) {
      const sum = new Float32Array(this.send.length);
      for (const d of [1557, 1617, 1491, 1422]) {
        const c = comb(this.send, d + spread);
        for (let i = 0; i < sum.length; i++) sum[i] += c[i] * 0.25;
      }
      const wetSide = allpass(allpass(sum, 556 + spread), 441 + spread);
      for (let i = 0; i < side.length; i++) side[i] += wetSide[i] * wet;
    }
  }

  // A loop: everything past the loop length (tails, reverb) wraps onto the start.
  fold(seconds) {
    const n = Math.round(seconds * SR);
    for (const side of [this.left, this.right]) {
      for (let i = n; i < side.length; i++) side[i % n] += side[i];
    }
    this.left = this.left.slice(0, n);
    this.right = this.right.slice(0, n);
  }

  save(name, { loop = false, trimSilence = false, level = 0.89 } = {}) {
    let peak = 0;
    for (const side of [this.left, this.right])
      for (const v of side) peak = Math.max(peak, Math.abs(v));
    let length = this.left.length;
    if (trimSilence) {
      while (
        length > 0 &&
        Math.abs(this.left[length - 1]) < peak * 0.0005 &&
        Math.abs(this.right[length - 1]) < peak * 0.0005
      )
        length--;
      length = Math.min(this.left.length, length + Math.round(0.05 * SR));
    }
    const data = Buffer.alloc(44 + length * 4);
    const drive = 1.3;
    const shape = (v) => (Math.tanh((drive * v) / peak) / Math.tanh(drive)) * level;
    for (let i = 0; i < length; i++) {
      let fade = 1;
      if (!loop && trimSilence) fade = Math.min(1, (length - i) / (0.05 * SR));
      data.writeInt16LE(Math.round(shape(this.left[i]) * fade * 32767), 44 + i * 4);
      data.writeInt16LE(Math.round(shape(this.right[i]) * fade * 32767), 46 + i * 4);
    }
    data.write('RIFF', 0);
    data.writeUInt32LE(36 + length * 4, 4);
    data.write('WAVEfmt ', 8);
    data.writeUInt32LE(16, 16);
    data.writeUInt16LE(1, 20);
    data.writeUInt16LE(2, 22);
    data.writeUInt32LE(SR, 24);
    data.writeUInt32LE(SR * 4, 28);
    data.writeUInt16LE(4, 32);
    data.writeUInt16LE(16, 34);
    data.write('data', 36);
    data.writeUInt32LE(length * 4, 40);
    const wav = join(out, `${name}.wav`);
    writeFileSync(wav, data);
    const ff = ['-hide_banner', '-loglevel', 'error', '-y', '-i', wav];
    // Loops also get Ogg Opus, which loops without the gap MP3 encoders add.
    if (loop)
      execFileSync('ffmpeg', [...ff, '-c:a', 'libopus', '-b:a', '64k', join(out, `${name}.ogg`)]);
    execFileSync('ffmpeg', [...ff, '-c:a', 'libmp3lame', '-q:a', '5', join(out, `${name}.mp3`)]);
    rmSync(wav);
    console.log(name, (length / SR).toFixed(1) + 's');
  }
}

// Drum pattern helper: 16 steps per bar, "x" hits.
function pattern(mix, bars, beat, steps, sound, gain, pan = 0, reverb = 0.05, swing = 0) {
  for (let bar = 0; bar < bars; bar++) {
    const row = typeof steps === 'function' ? steps(bar) : steps;
    [...row].forEach((c, s) => {
      if (c === '.') return;
      const offbeat = s % 4 === 2 ? swing * beat : 0;
      mix.add(
        sound(c),
        (bar * 4 + s / 4) * beat + offbeat,
        gain * (c === 'X' ? 1.3 : 1),
        pan,
        reverb,
      );
    });
  }
}

const C = [60, 64, 67];
const Am = [57, 60, 64];
const F = [53, 57, 60];
const G = [55, 59, 62];
const roots = new Map([
  [C, 48],
  [Am, 45],
  [F, 41],
  [G, 43],
]);

// The Siji motif, "Si-ji, Si-ji!": G C E D C. Every candidate opens with it.

// ---------- 1. BGM "Pasar Ceria": marimba, ukulele offbeats, bouncy bass ----------
{
  const bpm = 120;
  const beat = 60 / bpm;
  const bars = 16;
  const length = bars * 4 * beat;
  const mix = new Mix(length + 4);
  // [beat, length, note]
  const melody = [
    [0, 0.5, 67],
    [0.5, 0.5, 72],
    [1, 1, 76],
    [2, 0.5, 74],
    [2.5, 1.5, 72],
    [4, 0.5, 69],
    [4.5, 0.5, 72],
    [5, 1, 76],
    [6, 0.5, 74],
    [6.5, 0.5, 72],
    [7, 1, 69],
    [8, 0.5, 69],
    [8.5, 0.5, 72],
    [9, 1, 77],
    [10, 0.5, 76],
    [10.5, 0.5, 74],
    [11, 1, 72],
    [12, 0.5, 71],
    [12.5, 0.5, 74],
    [13, 1.5, 79],
    [14.5, 0.5, 77],
    [15, 1, 74],
    [16, 0.5, 67],
    [16.5, 0.5, 72],
    [17, 1, 76],
    [18, 0.5, 74],
    [18.5, 1.5, 72],
    [20, 0.5, 76],
    [20.5, 0.5, 79],
    [21, 1, 81],
    [22, 0.5, 79],
    [22.5, 1.5, 76],
    [24, 1, 77],
    [25, 0.5, 76],
    [25.5, 0.5, 74],
    [26, 0.5, 74],
    [26.5, 0.5, 76],
    [27, 0.5, 74],
    [27.5, 0.5, 71],
    [28, 1.5, 72],
    [29.5, 0.5, 76],
    [30, 1, 72],
  ];
  const chords = [C, Am, F, G, C, Am, [F, G], C];
  for (let half = 0; half < 2; half++) {
    const offset = half * 32;
    for (const [b, , m] of melody) {
      mix.add(marimba(m), (offset + b) * beat, 0.5, -0.15, 0.25);
      if (half === 1) mix.add(bell(m + 12), (offset + b) * beat, 0.12, 0.3, 0.35);
    }
    chords.forEach((chord, bar) => {
      const parts = Array.isArray(chord[0]) ? chord : [chord];
      for (let k = 0; k < 4; k++) {
        const now = parts[Math.min(parts.length - 1, Math.floor(k / (4 / parts.length)))];
        const t = (offset + bar * 4 + k + 0.5) * beat;
        now.forEach((m, s) => mix.add(pluck(m + 12, 0.18), t + s * 0.008, 0.22, 0.35, 0.15));
      }
      parts.forEach((now, p) => {
        const root = roots.get(now);
        const start = offset + bar * 4 + p * (4 / parts.length);
        const steps =
          parts.length === 1
            ? [
                [0, 0.8, 0],
                [1.5, 0.4, 7],
                [2, 0.8, 0],
                [3, 0.4, 12],
                [3.5, 0.4, 7],
              ]
            : [
                [0, 0.8, 0],
                [1, 0.8, 7],
              ];
        for (const [b, d, interval] of steps)
          mix.add(bass(root - 12 + interval + 12, d * beat), (start + b) * beat, 0.55, 0, 0.02);
      });
    });
  }
  pattern(mix, bars, beat, 'x.......x.x.....', kick, 0.8);
  pattern(
    mix,
    bars,
    beat,
    (bar) => (bar % 8 === 7 ? '....x.....x.xxxx' : '....x.......x...'),
    () => snare(),
    0.35,
    0.05,
    0.12,
  );
  pattern(mix, bars, beat, 'x.x.x.x.x.x.x.x.', shaker, 0.6, -0.4);
  mix.reverb(0.28);
  mix.fold(length);
  mix.save('menu', { loop: true });
}

// ---------- 2. BGM "Santai Sore": electric piano, swung drums, bell melody ----------
{
  const bpm = 92;
  const beat = 60 / bpm;
  const bars = 16;
  const length = bars * 4 * beat;
  const mix = new Mix(length + 4);
  const swing = (b) => (Math.abs((b % 1) - 0.5) < 1e-6 ? Math.floor(b) + 0.66 : b);
  const melody = [
    [0, 0.5, 67],
    [0.5, 0.5, 72],
    [1, 1, 76],
    [2, 0.5, 74],
    [2.5, 1.5, 72],
    [6, 0.5, 76],
    [6.5, 0.5, 79],
    [7, 1, 76],
    [8, 0.5, 74],
    [8.5, 0.5, 77],
    [9, 1, 81],
    [10, 0.5, 79],
    [10.5, 1.5, 77],
    [14.5, 0.5, 74],
    [15, 1, 71],
    [16, 0.5, 67],
    [16.5, 0.5, 72],
    [17, 1, 76],
    [18, 0.5, 74],
    [18.5, 1.5, 72],
    [22, 0.5, 76],
    [22.5, 0.5, 79],
    [23, 1, 81],
    [24, 0.5, 77],
    [24.5, 0.5, 76],
    [25, 1, 74],
    [26, 0.5, 72],
    [26.5, 1.5, 69],
    [28, 0.5, 71],
    [28.5, 0.5, 74],
    [29, 1, 77],
    [30, 0.5, 76],
    [30.5, 1.5, 74],
  ];
  const chords = [
    [[60, 64, 67, 71], 48],
    [[57, 60, 64, 67], 45],
    [[57, 60, 62, 65], 50],
    [[55, 59, 62, 65], 43],
  ];
  for (let half = 0; half < 2; half++) {
    const offset = half * 32;
    for (const [b, , m] of melody) {
      const t = (offset + swing(b)) * beat;
      mix.add(bell(m), t, 0.3, 0.2, 0.4);
      if (half === 1) mix.add(marimba(m - 12), t, 0.3, -0.25, 0.3);
    }
    for (let bar = 0; bar < 8; bar++) {
      const [notes, root] = chords[bar % 4];
      const start = offset + bar * 4;
      for (const [b, d] of [
        [0, 1.5],
        [swing(2.5), 1.2],
      ]) {
        notes.forEach((m) => mix.add(epiano(m, d * beat), (start + b) * beat, 0.13, -0.1, 0.3));
      }
      for (const [b, d, interval] of [
        [0, 1.4, 0],
        [swing(1.5), 0.4, 7],
        [swing(2.5), 1.2, 0],
        [swing(3.5), 0.4, 10],
      ]) {
        mix.add(bass(root - 12 + interval, d * beat), (start + b) * beat, 0.6, 0, 0.02);
      }
    }
  }
  pattern(mix, bars, beat, 'x.........x.....', kick, 0.7);
  pattern(mix, bars, beat, '....x.......x...', () => snare(true), 0.22, 0.1, 0.2);
  pattern(mix, bars, beat, 'x.x.x.x.x.x.x.x.', () => hat(), 0.5, -0.35, 0.05, 1 / 6);
  mix.reverb(0.35);
  mix.fold(length);
  mix.save('game', { loop: true });
}

// ---------- 4. Jingle "Siji!": the motif and a big hit, for the home screen or a logo ----------
{
  const step = 0.17;
  const mix = new Mix(4);
  [67, 72, 76, 74].forEach((m, i) => {
    mix.add(marimba(m), i * step, 0.55, -0.15, 0.25);
    mix.add(bell(m + 12), i * step, 0.15, 0.3, 0.3);
  });
  const hit = 4 * step + 0.05;
  for (const m of [60, 64, 67, 72]) mix.add(epiano(m, 1.2), hit, 0.18, 0, 0.35);
  [60, 64, 67, 72].forEach((m, s) => mix.add(pluck(m + 12, 0.8), hit + s * 0.015, 0.3, 0.35, 0.3));
  mix.add(marimba(72), hit, 0.6, -0.15, 0.3);
  mix.add(bell(84), hit, 0.25, 0.3, 0.4);
  mix.add(bass(36, 1.0), hit, 0.6, 0, 0.05);
  mix.add(kick(), hit, 0.8, 0, 0.05);
  mix.add(crash(), hit, 0.35, 0.2, 0.2);
  mix.reverb(0.3);
  mix.save('splash', { trimSilence: true });
}

// ---------- 5. Jingle "Menang": snare roll, the motif climbing, a cheer of a chord ----------
{
  const mix = new Mix(5);
  for (let i = 0; i < 12; i++) mix.add(snare(true), i * 0.045, 0.1 + i * 0.025, 0.1, 0.1);
  const start = 0.55;
  const notes = [
    [0, 67],
    [0.12, 72],
    [0.24, 76],
    [0.36, 79],
    [0.48, 84],
  ];
  for (const [t, m] of notes) {
    mix.add(marimba(m), start + t, 0.5, -0.15, 0.25);
    mix.add(bell(m), start + t, 0.18, 0.3, 0.35);
  }
  const hit = start + 0.62;
  for (const m of [60, 64, 67, 72, 76]) mix.add(epiano(m, 1.4), hit, 0.16, 0, 0.35);
  for (let r = 0; r < 3; r++)
    [60, 64, 67, 72].forEach((m, s) =>
      mix.add(pluck(m + 12, 0.25), hit + r * 0.18 + s * 0.012, 0.28, 0.35, 0.25),
    );
  mix.add(pulse(84, 1.3, 0.5, 0.006), hit, 0.08, -0.3, 0.3);
  mix.add(bell(88), hit + 0.36, 0.2, 0.4, 0.4);
  mix.add(bass(36, 1.3), hit, 0.6, 0, 0.05);
  mix.add(kick(), hit, 0.8, 0, 0.05);
  mix.add(crash(), hit, 0.4, 0.2, 0.2);
  mix.reverb(0.3);
  mix.save('win', { trimSilence: true });
}

// ---------- 6. Jingle "Kalah": a sad muted trombone, falling from the motif's last note ----------
{
  const mix = new Mix(4.5);
  const notes = [
    [0, 0.32, 67, 0],
    [0.38, 0.32, 66, 0],
    [0.76, 0.32, 65, 0],
    [1.14, 1.1, 64, 1.5],
  ];
  for (const [t, d, m, sag] of notes) {
    mix.add(trombone(m - 12, d, sag), t, 0.5, 0, 0.25);
    mix.add(bass(m - 24, d), t, 0.25, 0, 0.05);
  }
  mix.add(marimba(60), 2.35, 0.3, -0.2, 0.3);
  mix.add(marimba(48), 2.35, 0.3, -0.2, 0.3);
  mix.reverb(0.25);
  // Its long held notes sound louder than the others at the same peak.
  mix.save('lose', { trimSilence: true, level: 0.5 });
}

// ---------- 7. BGM "Pasar Malam", for the version for adults: a sly muted trombone over a
// walking bass and snapping fingers, with the motif in minor ----------
{
  const bpm = 100;
  const beat = 60 / bpm;
  const bars = 16;
  const length = bars * 4 * beat;
  const mix = new Mix(length + 4);
  const swing = (b) => (Math.abs((b % 1) - 0.5) < 1e-6 ? Math.floor(b) + 0.66 : b);
  // [beat, length, note, how far the pitch sags at the end]
  const melody = [
    [0, 0.5, 64, 0],
    [0.5, 0.4, 69, 0],
    [1, 0.9, 72, 0],
    [2, 0.5, 71, 0],
    [2.5, 1.6, 69, 1],
    [6.5, 0.3, 67, 0],
    [7, 0.4, 68, 0],
    [7.5, 0.4, 69, 0],
    [8, 0.5, 65, 0],
    [8.5, 0.4, 69, 0],
    [9, 1.3, 72, 0],
    [10.5, 0.4, 71, 0],
    [11, 0.9, 69, 1],
    [12.5, 0.4, 68, 0],
    [13, 0.5, 71, 0],
    [13.5, 1.2, 74, 0],
    [15, 0.5, 72, 0],
    [15.5, 0.4, 71, 0],
    [16, 0.5, 64, 0],
    [16.5, 0.4, 69, 0],
    [17, 0.9, 72, 0],
    [18, 0.5, 71, 0],
    [18.5, 1.4, 69, 1],
    [20.5, 0.4, 69, 0],
    [21, 0.5, 72, 0],
    [21.5, 1.3, 75, 0],
    [23, 0.5, 74, 0],
    [23.5, 0.4, 72, 0],
    [24, 0.5, 74, 0],
    [24.5, 0.4, 72, 0],
    [25, 0.5, 71, 0],
    [25.5, 1.3, 68, 0],
    [27, 0.8, 64, 0],
    [28, 1.8, 69, 2],
  ];
  // Small answers in the gaps of the melody, the second time around.
  const answers = [
    [4.5, 76],
    [5, 79],
    [5.5, 76],
    [30, 81],
    [30.5, 79],
    [31, 76],
    [31.5, 75],
  ];
  // Per bar: the chord, and the four steps of the bass.
  const chart = [
    [
      [57, 60, 64, 67],
      [45, 45, 43, 43],
    ],
    [
      [57, 60, 64, 66],
      [42, 42, 41, 40],
    ],
    [
      [57, 60, 62, 65],
      [38, 41, 45, 44],
    ],
    [
      [56, 59, 62, 64],
      [40, 44, 47, 46],
    ],
    [
      [57, 60, 64, 67],
      [45, 45, 43, 43],
    ],
    [
      [57, 60, 63, 65],
      [41, 45, 48, 47],
    ],
    [
      [56, 59, 62, 65],
      [47, 41, 40, 44],
    ],
    [
      [57, 60, 64, 66],
      [45, 40, 33, 40],
    ],
  ];
  for (let half = 0; half < 2; half++) {
    const offset = half * 32;
    for (const [b, d, m, sag] of melody) {
      const t = (offset + swing(b)) * beat;
      mix.add(trombone(m - 12, d * beat, sag), t, 0.3, -0.1, 0.3);
      if (half === 1) mix.add(marimba(m), t, 0.2, 0.3, 0.3);
    }
    if (half === 1) {
      for (const [b, m] of answers) mix.add(bell(m), (offset + swing(b)) * beat, 0.16, 0.4, 0.45);
    }
    chart.forEach(([chord, steps], bar) => {
      const start = offset + bar * 4;
      for (const [b, d] of [
        [swing(1.5), 0.3],
        [swing(3.5), 0.5],
      ]) {
        chord.forEach((m) => mix.add(epiano(m, d * beat), (start + b) * beat, 0.12, 0.2, 0.3));
      }
      steps.forEach((m, k) => mix.add(bass(m, 0.85 * beat), (start + k) * beat, 0.6, 0, 0.02));
    });
  }
  pattern(mix, bars, beat, '....x.......x...', snap, 0.75, 0.15, 0.3);
  pattern(mix, bars, beat, 'x...x.x.x...x.x.', () => hat(), 0.4, -0.35, 0.05, 1 / 6);
  pattern(mix, bars, beat, 'x.........x.....', kick, 0.5);
  mix.reverb(0.4);
  mix.fold(length);
  // As loud as the other tune of a match.
  mix.save('game-night', { loop: true, level: 0.65 });
}

// ---------- 8. BGM "Pasar Malam Buka", the menu tune at the night market: ukulele and marimba
// in minor, over a lazy bossa ----------
{
  const bpm = 112;
  const beat = 60 / bpm;
  const bars = 16;
  const length = bars * 4 * beat;
  const mix = new Mix(length + 4);
  // [beat, note]
  const melody = [
    [0, 64],
    [0.5, 69],
    [1, 72],
    [2, 71],
    [2.5, 69],
    [5, 72],
    [5.5, 74],
    [6, 76],
    [7, 72],
    [8, 74],
    [8.5, 77],
    [9.5, 76],
    [10.5, 74],
    [11.5, 72],
    [12, 71],
    [13, 68],
    [14, 71],
    [15, 76],
    [16, 64],
    [16.5, 69],
    [17, 72],
    [18, 71],
    [18.5, 69],
    [21, 76],
    [21.5, 77],
    [22, 81],
    [23, 79],
    [24, 77],
    [24.5, 76],
    [25.5, 74],
    [26, 71],
    [27, 68],
    [28, 69],
    [29.5, 76],
    [30, 69],
  ];
  // Per bar: the chord, its root and the fifth below or above it.
  const chart = [
    [[57, 60, 64], 45, 40],
    [[57, 60, 65], 41, 48],
    [[57, 62, 65], 38, 45],
    [[56, 59, 62], 40, 47],
    [[57, 60, 64], 45, 40],
    [[57, 60, 65], 41, 48],
    [[56, 59, 62], 40, 47],
    [[57, 60, 64], 45, 40],
  ];
  for (let half = 0; half < 2; half++) {
    const offset = half * 32;
    for (const [b, m] of melody) {
      mix.add(marimba(m), (offset + b) * beat, 0.45, -0.15, 0.3);
      if (half === 1) mix.add(bell(m + 12), (offset + b) * beat, 0.1, 0.35, 0.4);
    }
    chart.forEach(([chord, root, fifth], bar) => {
      const start = offset + bar * 4;
      for (const b of [0, 1.5, 3]) {
        chord.forEach((m, s) =>
          mix.add(pluck(m + 12, 0.25), (start + b) * beat + s * 0.01, 0.22, 0.35, 0.2),
        );
      }
      for (const [b, d, m] of [
        [0, 1.3, root],
        [1.5, 0.4, fifth],
        [2, 1.3, fifth],
        [3.5, 0.4, root],
      ]) {
        mix.add(bass(m, d * beat), (start + b) * beat, 0.55, 0, 0.02);
      }
    });
  }
  pattern(mix, bars, beat, 'x.....x.x.....x.', kick, 0.5);
  pattern(mix, bars, beat, 'x..x..x...x..x..', snap, 0.4, 0.15, 0.25);
  pattern(mix, bars, beat, 'x.x.x.x.x.x.x.x.', shaker, 0.55, -0.4);
  mix.reverb(0.35);
  mix.fold(length);
  mix.save('menu-night', { loop: true });
}

// ---------- 9. Jingle "Menang", at night: the motif climbs in minor and lands on a bright chord ----------
{
  const mix = new Mix(5);
  [0, 0.16, 0.32].forEach((t) => mix.add(snap(), t, 0.6, 0.15, 0.25));
  const start = 0.5;
  [64, 69, 72, 76, 81].forEach((m, i) => {
    mix.add(marimba(m), start + i * 0.13, 0.5, -0.15, 0.25);
    mix.add(bell(m), start + i * 0.13, 0.16, 0.3, 0.35);
  });
  const hit = start + 0.68;
  for (const m of [57, 61, 64, 66, 71]) mix.add(epiano(m, 1.5), hit, 0.16, 0, 0.35);
  mix.add(trombone(61, 0.3), hit, 0.3, -0.1, 0.3);
  mix.add(trombone(64, 1.2), hit + 0.34, 0.35, -0.1, 0.3);
  mix.add(bell(85), hit + 0.34, 0.2, 0.4, 0.4);
  mix.add(bass(33, 1.4), hit, 0.6, 0, 0.05);
  mix.add(kick(), hit, 0.8, 0, 0.05);
  mix.add(crash(), hit, 0.35, 0.2, 0.2);
  mix.reverb(0.35);
  mix.save('win-night', { trimSilence: true });
}

// ---------- 10. Jingle "Kalah", at night: a sulking trombone walks down, and two snaps shrug it off ----------
{
  const mix = new Mix(4.5);
  for (const [t, d, m, sag] of [
    [0, 0.4, 69, 0],
    [0.46, 0.2, 68, 0],
    [0.7, 0.4, 67, 0],
    [1.16, 1.1, 66, 2],
  ]) {
    mix.add(trombone(m - 12, d, sag), t, 0.5, 0, 0.3);
    mix.add(bass(m - 24, d), t, 0.3, 0, 0.05);
  }
  mix.add(snap(), 2.5, 0.6, 0.15, 0.3);
  mix.add(snap(), 2.72, 0.6, 0.15, 0.3);
  for (const m of [57, 60, 64, 66]) mix.add(epiano(m - 12, 0.5), 2.72, 0.12, 0, 0.35);
  mix.reverb(0.3);
  mix.save('lose-night', { trimSilence: true, level: 0.52 });
}
