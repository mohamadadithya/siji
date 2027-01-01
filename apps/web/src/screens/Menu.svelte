<script lang="ts">
  import type { GameClient } from '../lib/game-client.svelte';
  import { music, setMusic } from '../lib/music.svelte';
  import { setSound, sound } from '../lib/sound.svelte';
  import { strings } from '../strings';
  import Icon from './Icon.svelte';
  import ScrollFade from './ScrollFade.svelte';
  import Toggle from './Toggle.svelte';

  // The match menu and the button that opens it.
  let {
    client,
    onHelp,
    onExit,
    onLedger,
  }: {
    client: GameClient;
    onHelp: () => void;
    onExit: () => void;
    onLedger?: () => void; // Siji Juragan
  } = $props();

  let menu: HTMLDialogElement;

  // The back button opens the menu and closes it again; App keeps the match in the history.
  function toggleMenu() {
    if (menu.open) menu.close();
    else menu.showModal();
  }
</script>

<svelte:window onpopstate={toggleMenu} />

<button class="icon-button" aria-label={strings.table.openMenu} onclick={() => menu.showModal()}>
  <svg width="22" height="22" viewBox="0 0 22 22" aria-hidden="true">
    <path
      d="M3 6 H19 M3 11 H19 M3 16 H19"
      stroke="currentColor"
      stroke-width="3"
      stroke-linecap="round"
    />
  </svg>
</button>

<dialog bind:this={menu} aria-label={strings.menu.title}>
  <ScrollFade direction="vertical">
    <div class="menu">
      {#if client.spectators > 0}
        <p class="spectators">{strings.watch.count(client.spectators)}</p>
      {/if}
      {#if client.botLevel}
        <p class="spectators">{strings.bots.against(client.botLevel)}</p>
      {/if}
      <button class="button-primary" onclick={() => menu.close()}>
        <Icon name="play" />
        {strings.menu.resume}
      </button>
      <button
        class="button"
        onclick={() => {
          menu.close();
          onHelp();
        }}
      >
        <Icon name="help" />
        {strings.menu.howToPlay}
      </button>
      {#if onLedger}
        <button
          class="button"
          onclick={() => {
            menu.close();
            onLedger();
          }}
        >
          <Icon name="eye" />
          {strings.trading.ledger.title}
        </button>
      {/if}
      <button
        class="button sound"
        role="switch"
        aria-checked={sound.on}
        onclick={() => setSound(!sound.on)}
      >
        <span class="switch-name"><Icon name="call" /> {strings.menu.sound}</span>
        <Toggle on={sound.on} />
      </button>
      <button
        class="button sound"
        role="switch"
        aria-checked={music.on}
        onclick={() => setMusic(!music.on)}
      >
        <span class="switch-name"><Icon name="music" /> {strings.menu.music}</span>
        <Toggle on={music.on} />
      </button>
      <button class="button" onclick={onExit}><Icon name="exit" /> {strings.menu.leave}</button>
    </div>
  </ScrollFade>
</dialog>

<style>
  /* Flex while closing too: with display only on [open], the closing animation would run on
     a block box and lose the gaps. */
  /* On a short screen, such as a phone on its side, the menu scrolls inside the dialog. */
  dialog {
    display: flex;
    flex-direction: column;
    width: min(350px, calc(100% - 40px));
    border: 5px solid var(--wood-dark);
    border-radius: 20px;
    padding: 0;
    overflow: hidden;
    background: var(--table);
    color: var(--ink);
  }

  .menu {
    display: flex;
    flex-direction: column;
    gap: 12px;
    padding: 20px;
  }

  @media (max-width: 340px) {
    .menu {
      padding: 12px 10px;
    }
  }

  dialog:not([open]) {
    display: none;
  }

  .spectators {
    font-weight: 600;
    font-size: 15px;
    text-align: center;
  }

  .switch-name {
    display: flex;
    align-items: center;
    gap: 8px;
  }

  .sound {
    justify-content: space-between;
    gap: 8px;
    padding: 0 12px 0 14px;
    font-size: min(20px, 5vw);
  }
</style>
