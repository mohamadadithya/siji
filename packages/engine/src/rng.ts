// sfc32 with a state of four uint32 numbers. Mutates the rngState of the state copy.
export function randomInt(rngState: number[], n: number): number {
  let [a = 0, b = 0, c = 0, d = 0] = rngState;
  const t = (((a + b) | 0) + d) | 0;
  d = (d + 1) | 0;
  a = b ^ (b >>> 9);
  b = (c + (c << 3)) | 0;
  c = (c << 21) | (c >>> 11);
  c = (c + t) | 0;
  rngState.splice(0, 4, a >>> 0, b >>> 0, c >>> 0, d >>> 0);
  return Math.floor(((t >>> 0) / 0x100000000) * n);
}

export function shuffle<T>(rngState: number[], items: T[]): void {
  for (let i = items.length - 1; i > 0; i--) {
    const j = randomInt(rngState, i + 1);
    [items[i], items[j]] = [items[j] as T, items[i] as T];
  }
}

// The rngState of a new game. Early sfc32 outputs from small seeds look alike, so a few are
// discarded first.
export function seedRng(seed: number[]): number[] {
  const valid = seed.every((n) => Number.isInteger(n) && n >= 0 && n <= 0xffffffff);
  if (seed.length !== 4 || !valid) throw new Error('rngState must contain four uint32 numbers');
  const rngState = [...seed];
  for (let i = 0; i < 15; i++) randomInt(rngState, 1);
  return rngState;
}
