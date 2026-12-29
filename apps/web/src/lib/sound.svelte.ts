import type { Cue } from './cues';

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

function noise(length: number, frequency: number) {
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
  source.start();
}

const sounds: Record<Cue, () => void> = {
  play: () => noise(0.06, 1_800), // card clap
  draw: () => noise(0.14, 600), // swish
  color: () => tone(660, 660, 0, 0.09, 'sine'),
  hit: () => tone(520, 200, 0, 0.32, 'triangle'),
  call: () => tone(440, 880, 0, 0.2, 'triangle'),
  win: () => [523, 659, 784, 1_047].forEach((note, i) => tone(note, note, i * 0.12, 0.16, 'sine')),
};

const vibrations: Partial<Record<Cue, number>> = { play: 10, hit: 30 };

export function playCues(cues: Cue[]) {
  if (!sound.on || cues.length === 0) return;
  context ??= new AudioContext();
  if (context.state === 'suspended') void context.resume();
  for (const cue of cues) sounds[cue]();
  const vibration = Math.max(0, ...cues.map((cue) => vibrations[cue] ?? 0));
  if (vibration > 0) navigator.vibrate?.(vibration);
}
