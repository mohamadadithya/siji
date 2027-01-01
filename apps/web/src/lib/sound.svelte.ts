import loseJingle from '../assets/music/lose.mp3';
import loseNightJingle from '../assets/music/lose-night.mp3';
import sijiVoice from '../assets/siji.mp3';
import winJingle from '../assets/music/win.mp3';
import winNightJingle from '../assets/music/win-night.mp3';
import type { Cue } from './cues';
import { theme } from './theme.svelte';

const storageKey = 'siji:sound';

// Sound and vibration are on by default and can be switched off from the menu.
export const sound = $state({ on: localStorage.getItem(storageKey) !== 'off' });

export function setSound(on: boolean) {
  sound.on = on;
  localStorage.setItem(storageKey, on ? 'on' : 'off');
}

let context: AudioContext | null = null;

// Tones are synthesized, so there are no audio files to load.
function tone(from: number, to: number, start: number, length: number, type: OscillatorType) {
  if (!context) return;
  const time = context.currentTime + start;
  const oscillator = context.createOscillator();
  const gain = context.createGain();
  oscillator.type = type;
  oscillator.frequency.setValueAtTime(from, time);
  oscillator.frequency.exponentialRampToValueAtTime(to, time + length);
  gain.gain.setValueAtTime(0.18, time);
  gain.gain.exponentialRampToValueAtTime(0.001, time + length);
  oscillator.connect(gain).connect(context.destination);
  oscillator.start(time);
  oscillator.stop(time + length);
}

function noise(length: number, frequency: number, start = 0) {
  if (!context) return;
  const samples = Math.floor(context.sampleRate * length);
  const buffer = context.createBuffer(1, samples, context.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < samples; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / samples);
  const source = context.createBufferSource();
  const filter = context.createBiquadFilter();
  const gain = context.createGain();
  source.buffer = buffer;
  filter.type = 'bandpass';
  filter.frequency.value = frequency;
  gain.gain.value = 0.5;
  source.connect(filter).connect(gain).connect(context.destination);
  source.start(context.currentTime + start);
}

// The win and lose jingles are clips rendered by scripts/music.mjs, decoded once the audio starts. They come with a
// state update rather than a tap, so they play through the same audio context as the tones.
type Clip = 'win' | 'lose' | 'winNight' | 'loseNight';
const clips: Partial<Record<Clip, AudioBuffer>> = {};

function loadClips(audio: AudioContext) {
  for (const [name, url] of [
    ['win', winJingle],
    ['lose', loseJingle],
    ['winNight', winNightJingle],
    ['loseNight', loseNightJingle],
  ] as const) {
    fetch(url)
      .then((response) => response.arrayBuffer())
      .then((data) => audio.decodeAudioData(data))
      .then((buffer) => (clips[name] = buffer))
      .catch(() => undefined);
  }
}

function clip(name: Clip) {
  const buffer = clips[name];
  if (!context || !buffer) return;
  const source = context.createBufferSource();
  source.buffer = buffer;
  source.connect(context.destination);
  source.start();
}

// Two beats of a drum and a long low one: someone is in for it.
function drums() {
  tone(180, 70, 0, 0.14, 'triangle');
  tone(180, 70, 0.17, 0.14, 'triangle');
  tone(240, 55, 0.36, 0.45, 'triangle');
}

const sounds: Record<Cue, () => void> = {
  play: () => noise(0.06, 1_800), // card clap
  draw: () => noise(0.14, 600), // swish
  color: () => tone(660, 660, 0, 0.09, 'sine'),
  hit: () => tone(520, 200, 0, 0.32, 'triangle'),
  call: () => tone(440, 880, 0, 0.2, 'triangle'),
  // A spoon against a glass: your turn.
  turn: () => {
    tone(2_300, 2_250, 0.12, 0.22, 'sine');
    tone(2_900, 2_850, 0.24, 0.3, 'sine');
  },
  stamp: () => tone(150, 45, 0.3, 0.2, 'sine'), // the rubber stamp on the bill
  dare: drums,
  dared: drums,
  // Three quick steps up, or two slides down.
  success: () =>
    [523, 659, 1_047].forEach((note, step) => tone(note, note, step * 0.1, 0.2, 'triangle')),
  fail: () => {
    tone(330, 262, 0, 0.22, 'triangle');
    tone(262, 131, 0.24, 0.45, 'triangle');
  },
  // The card lands, and two beads of a counting frame knock together.
  match: () => {
    noise(0.06, 1_800);
    tone(1_500, 1_150, 0.07, 0.04, 'triangle');
    tone(1_900, 1_450, 0.14, 0.05, 'triangle');
  },
  bonus: () =>
    [784, 1_175].forEach((note, step) => tone(note, note, 0.2 + step * 0.09, 0.16, 'sine')),
  // The die rattles while it is up in the air, then lands and bounces once.
  roll: () => {
    [0, 0.08, 0.15, 0.24, 0.34].forEach((start) => noise(0.03, 2_400, start));
    tone(210, 120, 0.52, 0.09, 'triangle');
    tone(190, 120, 0.66, 0.05, 'triangle');
  },
  stuck: () => tone(262, 196, 0, 0.2, 'triangle'),
  step: () => tone(620, 480, 0.11, 0.05, 'triangle'), // as the pawn comes down
  // A bump, and a slide all the way back to the cart.
  kick: () => {
    noise(0.08, 900);
    tone(780, 150, 0.04, 0.4, 'triangle');
  },
  home: () =>
    [659, 880, 1_319].forEach((note, step) => tone(note, note, 0.12 + step * 0.09, 0.18, 'sine')),
  // Someone waits behind the curtain: what is it?
  surprise: () =>
    [587, 740, 988].forEach((note, step) => tone(note, note, step * 0.07, 0.12, 'triangle')),
  // A barred door that falls shut.
  jail: () => {
    tone(900, 300, 0, 0.1, 'square');
    noise(0.12, 900, 0.1);
    tone(140, 90, 0.1, 0.4, 'triangle');
  },
  // Coins: falling into the till, and counted out of it.
  earn: () => [1_760, 2_349].forEach((note, step) => tone(note, note, step * 0.08, 0.16, 'sine')),
  pay: () =>
    [1_480, 1_175, 880].forEach((note, step) => tone(note, note, 0.2 + step * 0.08, 0.09, 'sine')),
  // The drawer of a cash register, and its bell.
  buy: () => {
    noise(0.05, 1_400);
    noise(0.07, 2_200, 0.09);
    tone(2_093, 2_093, 0.18, 0.35, 'sine');
  },
  // Three knocks of a hammer.
  build: () =>
    [0, 0.15, 0.3].forEach((start) => {
      noise(0.04, 1_100, start);
      tone(320, 200, start, 0.06, 'triangle');
    }),
  win: () => clip(theme.night ? 'winNight' : 'win'),
  lose: () => clip(theme.night ? 'loseNight' : 'lose'),
};

// The shouted "Siji!", a recorded clip. Played from the click itself, since phones only start
// audio in answer to a tap.
// Loaded ahead (about 7 KB), so the first tap is not late.
const voice = new Audio(sijiVoice);
voice.preload = 'auto';

export function shoutSiji() {
  if (!sound.on) return;
  voice.currentTime = 0;
  void voice.play().catch(() => undefined);
}

const vibrations: Partial<Record<Cue, number>> = {
  play: 10,
  match: 10,
  hit: 30,
  kick: 30,
  jail: 30,
  dared: 60,
};

export function playCues(cues: Cue[]) {
  if (!sound.on || cues.length === 0) return;
  if (!context) {
    context = new AudioContext();
    loadClips(context);
  }
  if (context.state === 'suspended') void context.resume();
  for (const cue of cues) sounds[cue]();
  const vibration = Math.max(0, ...cues.map((cue) => vibrations[cue] ?? 0));
  if (vibration > 0) navigator.vibrate?.(vibration);
}
