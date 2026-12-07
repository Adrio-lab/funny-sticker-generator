<script lang="ts">
  import { canReach } from '@fsg/core';
  import { onMount } from 'svelte';
  import { files } from './files.svelte';
  import { app, boot, go, progress, save, STEPS } from './state.svelte';
  import Icon from './Icon.svelte';
  import Sheet from './Sheet.svelte';
  import Intro from './steps/Intro.svelte';
  import Photos from './steps/Photos.svelte';
  import Result from './steps/Result.svelte';
  import Style from './steps/Style.svelte';
  import Step from './steps/Step.svelte';

  /** one question per screen */
  const TITLES = ['Quali foto usiamo?', 'Che stile vuoi?', 'I tuoi adesivi', 'Pronti'];

  /** back: from the first step to the landing screen, else one step */
  function back() {
    if (app.step > 0) go(app.step - 1);
    else app.intro = true;
  }

  /** "Riprendi i tuoi adesivi": straight to the stickers */
  function resume() {
    app.intro = false;
    go(2);
  }

  // every change is kept in this browser (only once the files are read, so a reload does not overwrite the save)
  $effect(() => {
    void [app.intro, app.step, app.style, app.selected.length, app.selected.join(), app.format];
    if (app.ready) save();
  });

  onMount(() => {
    boot();
  });
</script>

{#if !app.ready}
  <!-- the files are being read: a blank page for a moment, never the wrong step -->
{:else if app.intro}
  <Intro oncreate={() => { app.intro = false; go(0); }} onresume={files.stickers.length ? resume : undefined} />
{:else}
<header>
  <button class="back" onclick={back} aria-label="Indietro">
    <Icon name="back" size={22} />
  </button>
  <div class="progress" style:--n={STEPS.length} role="progressbar" aria-label="Avanzamento" aria-valuemin={1} aria-valuemax={STEPS.length} aria-valuenow={app.step + 1}>
    {#each STEPS as _, i}<span class:done={i <= app.step}></span>{/each}
  </div>
  <span class="spacer"></span>
</header>

<Sheet />

<main>
  {#key app.step}
    <div class="card">
      {#if app.step === 0}<Photos />
      {:else if app.step === 1}<Style />
      {:else if app.step === 2}<Result />
      {:else}
        <Step title={TITLES[app.step]} canNext={app.step < STEPS.length - 1 && canReach(app.step + 1, progress())} onnext={() => go(app.step + 1)} />
      {/if}
    </div>
  {/key}
</main>
{/if}

<style>
  header { display: grid; grid-template-columns: 44px 1fr 44px; align-items: center; gap: 16px; padding: 16px 24px; max-width: 880px; margin: 0 auto; }
  .back {
    width: 44px; height: 44px; border-radius: 9999px; background: var(--surface-soft); color: var(--ink);
    display: grid; place-items: center; padding: 0; transition: opacity 0.2s, transform 0.2s;
  }
  .back:hover { transform: translateX(-2px); }
  .progress { display: grid; grid-template-columns: repeat(var(--n), 1fr); gap: 6px; }
  .progress span { height: 4px; border-radius: 50px; background: var(--hairline); position: relative; overflow: hidden; }
  .progress span::after {
    content: ''; position: absolute; inset: 0; background: var(--ink); transform: scaleX(0); transform-origin: left;
    transition: transform 0.5s cubic-bezier(0.2, 0.8, 0.2, 1);
  }
  .progress span.done::after { transform: scaleX(1); }
  main { display: grid; justify-items: center; padding: 24px 16px 48px; }
  .card {
    width: min(100%, 460px); box-sizing: border-box; background: var(--canvas); border-radius: 24px; padding: clamp(20px, 5vw, 28px);
    display: grid; gap: 16px; box-shadow: 0 4px 16px rgba(0, 0, 0, 0.06);
    animation: enter 0.45s cubic-bezier(0.2, 0.8, 0.2, 1) both;
  }
  @keyframes enter { from { opacity: 0; transform: translateY(16px); } }
  @media (prefers-reduced-motion: reduce) { .card { animation: none; } }
</style>
