<script lang="ts">
  import {
    blockHeight,
    blockLength,
    blockWidth,
    buildTower,
    defaultFeel,
    disturbance,
    drawColor,
    fallsAt,
    freeSlots,
    isSpent,
    placeBlock,
    pullable,
    pullBlock,
    runsAlongX,
    strain,
    type Block,
    type Levels,
    type PathPoint,
    type Slot,
    type Support,
  } from '@siji/tower';
  import type { Color } from '@siji/engine';
  import { on } from 'svelte/events';
  import { MediaQuery } from 'svelte/reactivity';
  import { trialStrings as text } from './trial-strings';

  type Phase = 'pull' | 'place' | 'fell' | 'spent';
  type Offset = { x: number; y: number; z: number };

  const maxGrabs = 3;
  const pathLimit = 100;
  const sampleTime = 50; // ms between two points of a path
  // The block runs ahead of the finger: the outermost one starts 70 px from the edge of a phone
  // screen, too close to follow the finger all the way out.
  const reach = 2.6;
  const holdPower = 20; // how fast a held button speeds the block up, in units per 100 ms per second
  const slipDistance = 2; // a shorter pull is a tap, not a pull
  // The view: 162 units wide, so an end face is about 50 by 46 px on a 390 px screen.
  const viewWidth = 162;
  const across = Math.cos(Math.PI / 6);
  const down = Math.sin(Math.PI / 6);
  const ground = 60;
  const reduced = new MediaQuery('(prefers-reduced-motion: reduce)');

  const rngState = Array.from(crypto.getRandomValues(new Uint32Array(4)));
  const firstTower = buildTower(rngState);
  let levels = $state.raw<Levels>(firstTower);
  let phase = $state<Phase>('pull');
  let color = $state<Color | null>(drawColor(firstTower, rngState));
  let turns = $state(0);
  let grabs = $state(0);
  let grabbed = $state<number | null>(null);
  let held = $state.raw<Block | null>(null);
  let path = $state.raw<PathPoint[]>([]);
  let feel = $state({ ...defaultFeel });
  let log = $state<string[]>([]);
  let swing = $state(0); // the sway as drawn, in units at the top
  let falling = $state.raw<{ support: Support; seconds: number } | null>(null);
  let tower = $state<HTMLElement>();
  let frame = 0;

  const pull = $derived(
    grabbed !== null && path.length > 1 ? pullBlock(levels, grabbed, path, feel) : null,
  );
  const danger = $derived(pull ? strain(pull.levels, pull.sway) : 0);
  // While a block is on its way out, the tower already shows what the pull does to it.
  const shownLevels = $derived(pull && !pull.held ? pull.levels : levels);
  const targets = $derived(
    new Set(phase === 'pull' ? pullable(levels, color).map((block) => block.id) : []),
  );
  const grabbedBlock = $derived(levels.flat().find((block) => block.id === grabbed));
  const viewHeight = $derived((levels.length + 1) * blockHeight + 2 * blockLength * down + ground);
  const originY = $derived(viewHeight - ground - blockLength * down);

  const message = $derived.by(() => {
    if (phase === 'fell') return text.fell(turns);
    if (phase === 'spent') return text.spent(turns);
    if (phase === 'place') return text.place;
    if (grabbedBlock) return text.grabbed(text.grips[grabbedBlock.grip]);
    return text.choose(maxGrabs - grabs);
  });
  const dangerWord = $derived.by(() => {
    if (danger > 0.7) return text.strainLevels.close;
    if (danger > 0.25) return text.strainLevels.shaky;
    return text.strainLevels.calm;
  });

  // Isometric: x goes down to the right, y down to the left, z up.
  const project = (x: number, y: number, z: number) =>
    [viewWidth / 2 + (x - y) * across, originY + (x + y) * down - z] as const;
  const polygon = (points: (readonly [number, number])[]) =>
    points.map((point) => point.map((value) => value.toFixed(2)).join(',')).join(' ');

  function outOf(block: Block) {
    const last = path.at(-1);
    return block.id === grabbed && last ? { out: last[1], side: last[2] } : { out: 0, side: 0 };
  }

  // A falling block tips over with the tower, then drops and spreads out on the table.
  function fallOffset(block: Block, level: number): Offset {
    if (!falling || level < falling.support.level) return { x: 0, y: 0, z: 0 };
    const { support, seconds } = falling;
    const height = (level - support.level + 1) * blockHeight;
    const size = Math.hypot(...support.lean) || 1;
    const spread = ((block.id * 37) % 21) - 10;
    const time = Math.min(seconds, landing(level));
    return {
      x: ((support.lean[0] / size) * (40 + height * 0.5) + spread) * time,
      y: ((support.lean[1] / size) * (40 + height * 0.5) - spread) * time,
      z: -Math.min(level * blockHeight, 0.5 * gravity * time * time),
    };
  }
  const gravity = 900;
  const landing = (level: number) => Math.sqrt((2 * level * blockHeight) / gravity);

  function faces(block: Block, level: number) {
    const alongX = runsAlongX(level);
    const { out, side } = outOf(block);
    const offset = fallOffset(block, level);
    const sway = (swing * level) / levels.length;
    const x = block.x + (alongX ? out : side) + offset.x + sway;
    const y = block.y + (alongX ? side : out) + offset.y - sway;
    const z = level * blockHeight + offset.z;
    const halfX = (alongX ? blockLength : blockWidth) / 2;
    const halfY = (alongX ? blockWidth : blockLength) / 2;
    const [x0, x1, y0, y1, z1] = [x - halfX, x + halfX, y - halfY, y + halfY, z + blockHeight];
    const right = polygon([
      project(x1, y1, z),
      project(x1, y0, z),
      project(x1, y0, z1),
      project(x1, y1, z1),
    ]);
    const left = polygon([
      project(x0, y1, z),
      project(x1, y1, z),
      project(x1, y1, z1),
      project(x0, y1, z1),
    ]);
    const end = alongX ? project(x1, y, z + blockHeight / 2) : project(x, y1, z + blockHeight / 2);
    return {
      top: polygon([
        project(x0, y0, z1),
        project(x1, y0, z1),
        project(x1, y1, z1),
        project(x0, y1, z1),
      ]),
      right,
      left,
      end: alongX ? right : left,
      // Puts a flat drawing, y up, onto the end face.
      mark: `matrix(${alongX ? -across : across} ${down} 0 -1 ${end[0]} ${end[1]})`,
    };
  }

  // The shapes of the four suits, so the color is never the only sign.
  const marks: Record<Color, string> = {
    koral: 'M0 5 L5.5 -4 L-5.5 -4 Z',
    kunyit: 'M5 0 A5 5 0 1 1 -5 0 A5 5 0 1 1 5 0 Z',
    laut: 'M-4.5 -4.5 H4.5 V4.5 H-4.5 Z',
    plum: 'M0 6 L6 0 L0 -6 L-6 0 Z',
  };

  function animate(step: (seconds: number) => boolean) {
    cancelAnimationFrame(frame);
    const began = performance.now();
    const tick = (now: number) => {
      const current = frame;
      const goesOn = step(Math.max(0, now - began) / 1_000);
      // The step may have started another animation, which then takes over.
      if (goesOn && frame === current) frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
  }

  // A damped spring. The caller passes how close the tower was to falling.
  function wobble(size: number) {
    if (reduced.current) return;
    animate((seconds) => {
      const done = seconds > 1.6;
      swing = done ? 0 : 14 * size * Math.exp(-3 * seconds) * Math.sin(16 * seconds);
      return !done;
    });
  }

  function collapse(support: Support) {
    phase = 'fell';
    navigator.vibrate?.([80, 40, 160]);
    if (reduced.current) {
      falling = { support, seconds: 10 };
      return;
    }
    animate((seconds) => {
      falling = { support, seconds };
      return seconds < 1.6;
    });
  }

  function grab(id: number) {
    if (phase !== 'pull' || id === grabbed || !targets.has(id) || grabs >= maxGrabs) return;
    grabs++;
    grabbed = id;
    path = [];
  }

  let drag: { pointer: number; x: number; y: number; time: number } | null = null;

  function startDrag(event: PointerEvent, id: number) {
    if (id !== grabbed || phase !== 'pull' || path.length > 0 || !event.isPrimary) return;
    event.preventDefault();
    (event.currentTarget as Element).setPointerCapture(event.pointerId);
    drag = { pointer: event.pointerId, x: event.clientX, y: event.clientY, time: event.timeStamp };
    path = [[0, 0, 0]];
  }

  // Chrome ignores touch-action inside an SVG and would scroll the tower instead of pulling the
  // block. Svelte's own touch listeners are passive, so this one is attached by hand.
  function keepTouches(node: HTMLElement) {
    return on(
      node,
      'touchstart',
      (event) => {
        if (event.target instanceof Element && event.target.closest('.grabbed')) {
          event.preventDefault();
        }
      },
      { passive: false },
    );
  }

  function moveDrag(event: PointerEvent, level: number) {
    if (!drag || event.pointerId !== drag.pointer || !tower) return;
    const unit = tower.querySelector('svg')?.getBoundingClientRect().width ?? 0;
    const perUnit = unit / viewWidth;
    // The finger's way on the screen, split into along the block and across it.
    const screenX = (event.clientX - drag.x) / perUnit / across / 2;
    const screenY = (event.clientY - drag.y) / perUnit / down / 2;
    const [x, y] = [screenX + screenY, screenY - screenX];
    const [out, side] = runsAlongX(level) ? [x, y] : [y, x];
    addPoint(event.timeStamp - drag.time, out * reach, side);
  }

  function addPoint(ms: number, out: number, side: number) {
    const reached = Math.min(blockLength, Math.max(0, out));
    const point: PathPoint = [ms, reached, side];
    const [before, last] = path.slice(-2);
    // The last point moves along until it is a full sample time after the one before it, so the
    // jitter between two pointer events does not count as speed.
    const replaces = before !== undefined && last !== undefined && last[0] - before[0] < sampleTime;
    path = replaces ? [...path.slice(0, -1), point] : [...path, point];
    if (reached >= blockLength || path.length >= pathLimit) finish();
  }

  function endDrag(event: PointerEvent) {
    if (!drag || event.pointerId !== drag.pointer) return;
    if ((path.at(-1)?.[1] ?? 0) > slipDistance) finish();
    else path = [];
    drag = null;
  }

  // Pulling without a drag: holding speeds the block up, letting go slows it down.
  let holding = false;
  function hold() {
    if (grabbed === null || phase !== 'pull' || drag) return;
    holding = true;
    if (path.length > 0) return;
    path = [[0, 0, 0]];
    let speed = 0;
    let before = 0;
    animate((seconds) => {
      const passed = seconds - before;
      before = seconds;
      speed = Math.max(0, speed + (holding ? holdPower : -holdPower) * passed);
      const out = path.at(-1)?.[1] ?? 0;
      addPoint(seconds * 1_000, out + speed * passed * 10, 0);
      return path.length > 0;
    });
  }

  function release() {
    holding = false;
  }

  function finish() {
    drag = null;
    holding = false;
    if (grabbed === null || !grabbedBlock) return;
    const pulled = pullBlock(levels, grabbed, path, feel);
    if (!pulled) return;
    const { rough, crooked } = disturbance(path, grabbedBlock.grip, feel);
    const size = strain(pulled.levels, pulled.sway);
    const seconds = ((path.at(-1)?.[0] ?? 0) / 1_000).toFixed(1);
    const line = text.logLine(
      seconds,
      rough.toFixed(1),
      crooked.toFixed(1),
      Math.round(size * 100),
    );
    log = [line, ...log].slice(0, 8);
    path = [];
    levels = pulled.levels;
    const failure = fallsAt(pulled.levels, pulled.sway);
    if (pulled.held) {
      held = pulled.held;
      grabbed = null;
    }
    if (failure) return collapse(failure);
    wobble(size);
    if (!pulled.held) return;
    phase = 'place';
    tower?.scrollTo({ top: 0, behavior: reduced.current ? 'auto' : 'smooth' });
  }

  function place(slot: Slot) {
    if (!held) return;
    levels = placeBlock(levels, held, slot);
    held = null;
    const failure = fallsAt(levels);
    if (failure) return collapse(failure);
    turns++;
    grabs = 0;
    if (isSpent(levels)) {
      phase = 'spent';
      return;
    }
    color = drawColor(levels, rngState);
    phase = 'pull';
  }

  function restart() {
    cancelAnimationFrame(frame);
    levels = buildTower(rngState);
    color = drawColor(levels, rngState);
    phase = 'pull';
    turns = 0;
    grabs = 0;
    grabbed = null;
    held = null;
    path = [];
    swing = 0;
    falling = null;
  }

  // Enter grabs a block; holding Space then pulls it. The arrows go to the next block
  // that may be pulled.
  function onKey(event: KeyboardEvent, id: number) {
    if (event.key === 'Enter') return grab(id);
    if (event.key === ' ') {
      event.preventDefault();
      if (id === grabbed && !event.repeat) hold();
      return;
    }
    const steps: Record<string, number> = {
      ArrowUp: 1,
      ArrowRight: 1,
      ArrowDown: -1,
      ArrowLeft: -1,
    };
    const step = steps[event.key];
    if (!step) return;
    event.preventDefault();
    const ids = [...targets];
    const next = ids[(ids.indexOf(id) + step + ids.length) % ids.length];
    tower?.querySelector<SVGElement>(`[data-block="${next}"]`)?.focus();
  }

  const slotBlocks = $derived.by(() => {
    if (phase !== 'place' || !held) return [];
    const block = held;
    return freeSlots(levels).map((slot) => {
      const placed = placeBlock(levels, block, slot);
      return { slot, level: placed.length - 1, block: placed.at(-1)?.at(-1) ?? block };
    });
  });
</script>

{#snippet shape(block: Block, level: number)}
  {const face = $derived(faces(block, level))}
  <polygon class="top" points={face.top} />
  <polygon class="left" points={face.left} />
  <polygon class="right" points={face.right} />
  <path class="mark" d={marks[block.color]} transform={face.mark} />
  <polygon class="end" points={face.end} />
{/snippet}

<!-- Anywhere, because the block or the button may be gone by the time it is let go. -->
<svelte:window onpointerup={release} onpointercancel={release} onkeyup={release} onblur={release} />

<main>
  <header>
    <h1>{text.title}</h1>
    <p class="turn">
      {#if color}
        <svg width="22" height="22" viewBox="-8 -8 16 16" aria-hidden="true">
          <path d={marks[color]} transform="scale(1 -1)" style:fill="var(--{color})" />
        </svg>
      {/if}
      {text.turn(turns + 1, color ? text.colors[color] : text.anyColor)}
    </p>
    <p aria-live="polite">{message}</p>
  </header>

  <div class="tower" bind:this={tower} {@attach keepTouches}>
    <svg viewBox="0 0 {viewWidth} {viewHeight}" role="group" aria-label={text.title}>
      {#each shownLevels as blocks, level (level)}
        {#each blocks.toSorted((a, b) => a.slot - b.slot) as block (block.id)}
          {#if targets.has(block.id)}
            <g
              class={['block', 'target', { grabbed: block.id === grabbed }]}
              style:--block="var(--{block.color})"
              data-block={block.id}
              role="button"
              tabindex="0"
              aria-label={text.block(text.colors[block.color], level + 1)}
              aria-pressed={block.id === grabbed}
              onclick={() => grab(block.id)}
              onkeydown={(event) => onKey(event, block.id)}
              onpointerdown={(event) => startDrag(event, block.id)}
              onpointermove={(event) => moveDrag(event, level)}
              onpointerup={endDrag}
              onpointercancel={endDrag}
            >
              {@render shape(block, level)}
            </g>
          {:else}
            <g class="block" style:--block="var(--{block.color})">
              {@render shape(block, level)}
            </g>
          {/if}
        {/each}
      {/each}
      {#each slotBlocks as { slot, level, block } (slot)}
        <g
          class="block slot"
          style:--block="var(--{block.color})"
          role="button"
          tabindex="0"
          aria-label={text.slot(slot + 1)}
          onclick={() => place(slot)}
          onkeydown={(event) => {
            if (event.key !== 'Enter' && event.key !== ' ') return;
            event.preventDefault();
            place(slot);
          }}
        >
          {@render shape(block, level)}
        </g>
      {/each}
    </svg>
  </div>

  <footer>
    <p class="strain">
      <span>{text.strain}: {dangerWord}</span>
      <meter min="0" max="1" low="0.25" high="0.7" optimum="0" value={danger}>{dangerWord}</meter>
    </p>
    <div class="buttons">
      <button
        type="button"
        class="button-primary"
        disabled={phase !== 'pull' || grabbed === null}
        onpointerdown={hold}
        onkeydown={(event) => {
          if ((event.key === ' ' || event.key === 'Enter') && !event.repeat) hold();
        }}
      >
        {text.hold}
      </button>
      <button type="button" class="plain" onclick={restart}>{text.again}</button>
    </div>
    <details>
      <summary>{text.settings}</summary>
      <label>
        {text.safeSpeed}: {feel.safeSpeed}
        <input type="range" min="4" max="30" step="1" bind:value={feel.safeSpeed} />
      </label>
      <label>
        {text.sidePlay}: {feel.sidePlay}
        <input type="range" min="0" max="12" step="0.5" bind:value={feel.sidePlay} />
      </label>
      <label>
        {text.strength}: {feel.strength}
        <input type="range" min="0.2" max="3" step="0.1" bind:value={feel.strength} />
      </label>
      <label>
        {text.steadyTime}: {feel.steadyTime / 1000}
        <input type="range" min="1000" max="5000" step="500" bind:value={feel.steadyTime} />
      </label>
      <p>{text.log}</p>
      <ol>
        {#each log as line, index (index)}<li>{line}</li>{/each}
      </ol>
    </details>
  </footer>
</main>

<style>
  main {
    display: flex;
    flex-direction: column;
    max-width: 480px;
    height: 100dvh;
    margin: 0 auto;
  }

  header,
  footer {
    flex: none;
    padding: 10px 20px;
    background: var(--cloth);
  }

  h1,
  .turn {
    font-family: var(--font-heading);
    font-weight: 800;
    font-size: 20px;
    line-height: 26px;
  }

  .turn {
    display: flex;
    align-items: center;
    gap: 6px;
  }

  .tower {
    flex: 1;
    min-height: 0;
    overflow-y: auto;
    overscroll-behavior: contain;
  }

  svg {
    display: block;
  }

  .tower svg {
    width: 100%;
    user-select: none;
    -webkit-user-select: none;
  }

  .block {
    stroke: var(--ink);
    stroke-width: 0.8;
    stroke-linejoin: round;
  }

  .top {
    fill: color-mix(in srgb, var(--block) 70%, var(--white));
  }

  .left {
    fill: var(--block);
  }

  .right {
    fill: color-mix(in srgb, var(--block) 85%, var(--ink));
  }

  .mark {
    fill: var(--white);
  }

  .end {
    fill: transparent;
  }

  .target,
  .slot {
    cursor: pointer;
  }

  .target .end {
    stroke: var(--white);
    stroke-width: 1.8;
  }

  .target:focus-visible,
  .slot:focus-visible {
    outline: none;
    box-shadow: none;
  }

  :is(.target, .slot):focus-visible .end,
  .grabbed .end {
    stroke: var(--ink);
    stroke-width: 3;
  }

  .grabbed {
    cursor: grab;
  }

  .slot {
    opacity: 0.65;
  }

  .strain {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 12px;
  }

  meter {
    width: 50%;
    height: 20px;
  }

  .buttons {
    display: flex;
    gap: 10px;
    margin: 8px 0;
  }

  .buttons button {
    touch-action: none;
    user-select: none;
    -webkit-user-select: none;
    flex: 1;
    min-height: 48px;
  }

  .plain {
    border: 3px solid var(--ink);
    border-radius: 16px;
    background: var(--white);
    font-weight: 700;
  }

  details {
    max-height: 40dvh;
    overflow-y: auto;
  }

  summary {
    min-height: 44px;
    line-height: 44px;
  }

  label {
    display: block;
    padding: 4px 0;
  }

  label input {
    width: 100%;
    height: 44px;
  }
</style>
