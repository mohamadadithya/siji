const storageKey = 'siji:music';

// Background music is on by default; a player who switches it off keeps it off on later visits.
export const music = $state({ on: localStorage.getItem(storageKey) !== 'off' });

// The tune, one MIDI note per eighth note, 0 for a rest. The motif G C E D C ("Si-ji, Si-ji!")
// opens the first and third bars.
const lead = [
  67, 72, 76, 0, 74, 72, 0, 0, 69, 72, 77, 0, 76, 74, 0, 0, 67, 72, 76, 0, 74, 72, 0, 79, 77, 76,
  74, 0, 72, 0, 0, 0,
];
const bass = [
  48, 0, 43, 0, 48, 0, 43, 0, 41, 0, 48, 0, 41, 0, 48, 0, 48, 0, 43, 0, 48, 0, 43, 0, 43, 0, 50, 0,
  43, 0, 48, 0,
];
const eighth = 60 / 132 / 2;
const lookahead = 0.15;

let context: AudioContext | null = null;
let output: GainNode | null = null;
let timer: ReturnType<typeof setInterval> | undefined;
let step = 0;
let nextTime = 0;
// Browsers allow audio only after the first tap or key press.
let unlocked = false;
// Off during a match: on the table, the pass-device screen, watching, and the results.
let allowed = true;

const frequency = (note: number) => 440 * 2 ** ((note - 69) / 12);

function note(
  audio: AudioContext,
  into: GainNode,
  midi: number,
  time: number,
  type: OscillatorType,
) {
  const oscillator = audio.createOscillator();
  const gain = audio.createGain();
  const length = eighth * 0.9;
  oscillator.type = type;
  oscillator.frequency.value = frequency(midi);
  gain.gain.setValueAtTime(0.0001, time);
  gain.gain.exponentialRampToValueAtTime(1, time + 0.01);
  gain.gain.exponentialRampToValueAtTime(0.0001, time + length);
  oscillator.connect(gain).connect(into);
  oscillator.start(time);
  oscillator.stop(time + length);
}

function schedule() {
  if (!context || !output) return;
  while (nextTime < context.currentTime + lookahead) {
    const [high, low] = [lead[step], bass[step]];
    if (high) note(context, output, high, nextTime, 'square');
    if (low) note(context, output, low, nextTime, 'triangle');
    step = (step + 1) % lead.length;
    nextTime += eighth;
  }
}

function start() {
  context ??= new AudioContext();
  if (context.state === 'suspended') void context.resume();
  // Quieter than the sound effects, which play at 0.18.
  output = context.createGain();
  output.gain.value = 0.04;
  output.connect(context.destination);
  step = 0;
  nextTime = context.currentTime + 0.05;
  timer = setInterval(schedule, 25);
}

function stop() {
  clearInterval(timer);
  timer = undefined;
  // Notes already scheduled go silent with their own output.
  output?.disconnect();
  output = null;
}

function update() {
  const shouldPlay = music.on && allowed && unlocked && !document.hidden;
  if (shouldPlay && !timer) start();
  if (!shouldPlay && timer) stop();
}

export function setMusic(on: boolean) {
  music.on = on;
  localStorage.setItem(storageKey, on ? 'on' : 'off');
  update();
}

export function allowMusic(on: boolean) {
  allowed = on;
  update();
}

function unlock() {
  unlocked = true;
  update();
  removeEventListener('pointerdown', unlock);
  removeEventListener('keydown', unlock);
}

addEventListener('pointerdown', unlock);
addEventListener('keydown', unlock);
document.addEventListener('visibilitychange', update);
