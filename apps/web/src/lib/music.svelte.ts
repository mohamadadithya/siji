import gameMp3 from '../assets/music/game.mp3';
import gameOgg from '../assets/music/game.ogg';
import gameNightMp3 from '../assets/music/game-night.mp3';
import gameNightOgg from '../assets/music/game-night.ogg';
import menuMp3 from '../assets/music/menu.mp3';
import menuOgg from '../assets/music/menu.ogg';
import menuNightMp3 from '../assets/music/menu-night.mp3';
import menuNightOgg from '../assets/music/menu-night.ogg';
import splashJingle from '../assets/music/splash.mp3';
import { theme } from './theme.svelte';

// The tunes are rendered by scripts/music.mjs.
// One tune outside a match, another during it, each with a version for the night market; none on the results, where the jingles play.
export type Track = 'menu' | 'game';
type Tune = Track | 'menuNight' | 'gameNight';

const storageKey = 'siji:music';
// The loops play under the sound effects.
const volume = 0.2;

// Background music is on by default; a player who switches it off keeps it off on later visits.
// `waiting`: the browser has not allowed sound yet; the first tap or key press allows it.
export const music = $state({ on: localStorage.getItem(storageKey) !== 'off', waiting: true });

// Ogg Opus loops without a gap; browsers that cannot play it get MP3.
const opus = new Audio().canPlayType('audio/ogg; codecs=opus') !== '';
const sources: Record<Tune, string> = {
  menu: opus ? menuOgg : menuMp3,
  game: opus ? gameOgg : gameMp3,
  menuNight: opus ? menuNightOgg : menuNightMp3,
  gameNight: opus ? gameNightOgg : gameNightMp3,
};
const buffers: Partial<Record<Tune, Promise<AudioBuffer | null>>> = {};

let context: AudioContext | null = null;
let playing: { tune: Tune; source: AudioBufferSourceNode; gain: GainNode } | null = null;
// Each start or stop bumps this, so a tune that finishes loading late does not start.
let generation = 0;
let wanted: Tune | null = null;

function load(audio: AudioContext, tune: Tune) {
  buffers[tune] ??= fetch(sources[tune])
    .then((response) => response.arrayBuffer())
    .then((data) => audio.decodeAudioData(data))
    .catch(() => null);
  return buffers[tune];
}

function stopPlaying() {
  generation++;
  if (!context || !playing) return;
  const { source, gain } = playing;
  const now = context.currentTime;
  gain.gain.setValueAtTime(gain.gain.value, now);
  gain.gain.linearRampToValueAtTime(0, now + 0.3);
  source.stop(now + 0.3);
  playing = null;
}

async function update() {
  const tune = music.on && !music.waiting ? wanted : null;
  if (playing?.tune === tune) return;
  stopPlaying();
  if (!tune) return;
  context ??= new AudioContext();
  if (context.state === 'suspended' && !document.hidden) void context.resume();
  const audio = context;
  const request = generation;
  const buffer = await load(audio, tune);
  if (!buffer || request !== generation) return;
  const source = audio.createBufferSource();
  const gain = audio.createGain();
  source.buffer = buffer;
  source.loop = true;
  gain.gain.setValueAtTime(0, audio.currentTime);
  gain.gain.linearRampToValueAtTime(volume, audio.currentTime + 0.5);
  source.connect(gain).connect(audio.destination);
  source.start();
  playing = { tune, source, gain };
}

export function setMusic(on: boolean) {
  music.on = on;
  localStorage.setItem(storageKey, on ? 'on' : 'off');
  void update();
}

const nightTunes = { menu: 'menuNight', game: 'gameNight' } as const;

// Called from an effect, so the tune also changes when the night market opens or closes.
export function setTrack(track: Track | null) {
  wanted = track && theme.night ? nightTunes[track] : track;
  void update();
}

// The splash jingle, played from the tap that leaves the splash screen. Resolves when it ends,
// at once when the music is off.
const splash = new Audio(splashJingle);
splash.preload = 'auto';

export function playSplash(): Promise<void> {
  if (!music.on) return Promise.resolve();
  return new Promise((resolve) => {
    splash.onended = () => resolve();
    splash.play().catch(() => resolve());
  });
}

function unlock() {
  music.waiting = false;
  void update();
  removeEventListener('pointerdown', unlock);
  removeEventListener('keydown', unlock);
}

addEventListener('pointerdown', unlock);
addEventListener('keydown', unlock);
// Some browsers already allow sound on load, for a site played often or an installed app: then
// the music starts without waiting for a tap.
context = new AudioContext();
if (context.state === 'running') unlock();
// The music pauses while the page is hidden and picks up where it was.
document.addEventListener('visibilitychange', () => {
  if (document.hidden) void context?.suspend();
  else void context?.resume();
});
