<script lang="ts">
  import { strings } from '../strings';

  // The challenge on a sheet of paper, for everyone at the table and for spectators.
  let { challenge, name, adult }: { challenge: number; name: string; adult: boolean } = $props();
</script>

<div class="paper">
  <span class="for">{strings.dare.for(name)}</span>
  <p>{(adult ? strings.adult.challenges : strings.dare.challenges)[challenge]}</p>
</div>

<style>
  .paper {
    display: flex;
    flex-direction: column;
    gap: 6px;
    padding: 16px 20px;
    border: var(--edge);
    border-radius: 14px;
    background: var(--cloth);
    box-shadow: var(--lift);
    color: var(--ink);
    text-align: center;
  }

  .for {
    font-weight: 700;
    font-size: 15px;
    line-height: 20px;
  }

  p {
    font-family: var(--font-heading);
    font-weight: 700;
    font-size: 23px;
    line-height: 29px;
    text-wrap: balance;
  }

  @media (max-height: 640px) {
    .paper {
      padding: 10px 14px;
    }

    p {
      font-size: 19px;
      line-height: 24px;
    }
  }
</style>
