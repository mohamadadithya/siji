<script lang="ts">
  import Character from '../cards/Character.svelte';
  import { strings } from '../strings';

  let { onBack }: { onBack: () => void } = $props();

  const text = strings.download;
  // The release workflow attaches the APK under this fixed name too, so the newest one has a
  // stable address.
  const apkUrl = 'https://github.com/mohamadadithya/siji/releases/latest/download/siji-host.apk';
</script>

<main class="screen download">
  <div class="header">
    <button class="icon-button" aria-label={strings.back} onclick={onBack}>
      <svg width="22" height="22" viewBox="0 0 22 22" aria-hidden="true">
        <path
          d="M14 4 L7 11 L14 18"
          fill="none"
          stroke="currentColor"
          stroke-width="3.5"
          stroke-linecap="round"
          stroke-linejoin="round"
        />
      </svg>
    </button>
    <h1>{text.title}</h1>
  </div>

  <div class="hero">
    <span aria-hidden="true"><Character suit="laut" size={84} /></span>
    <p class="intro">{text.intro}</p>
  </div>

  <div class="get">
    <a class="button-primary" href={apkUrl} download>{text.button}</a>
    <p class="note">{text.size}</p>
  </div>

  {#each [text.install, text.use] as part (part.title)}
    <section>
      <h2>{part.title}</h2>
      <ol>
        {#each part.steps as step (step)}
          <li>{step}</li>
        {/each}
      </ol>
    </section>
  {/each}

  <p class="note">{text.update}</p>
</main>

<style>
  .download {
    gap: 20px;
    padding: 24px 20px 32px;
    overflow: visible;
  }

  .header {
    display: flex;
    align-items: center;
    gap: 12px;
  }

  h1 {
    font-family: var(--font-heading);
    font-weight: 800;
    font-size: 32px;
    line-height: 36px;
  }

  .hero {
    display: flex;
    align-items: center;
    gap: 16px;
  }

  .hero span {
    flex: none;
  }

  .intro {
    margin: 0;
    font-size: 17px;
    line-height: 25px;
  }

  .get {
    display: flex;
    flex-direction: column;
    gap: 8px;
  }

  .get a {
    display: flex;
    align-items: center;
    justify-content: center;
    text-decoration: none;
  }

  section {
    display: flex;
    flex-direction: column;
    gap: 12px;
    padding: 20px;
    border-radius: 28px;
    background: var(--white);
  }

  h2 {
    margin: 0;
    font-family: var(--font-heading);
    font-weight: 800;
    font-size: 24px;
    line-height: 28px;
  }

  ol {
    display: flex;
    flex-direction: column;
    gap: 10px;
    margin: 0;
    padding-left: 22px;
    font-size: 16px;
    line-height: 23px;
  }

  .note {
    margin: 0;
    font-size: 15px;
    line-height: 21px;
    text-align: center;
  }
</style>
