<script lang="ts">
  /** Step 2: the style of the stickers. Meme is pre-selected and recommended; the step can be skipped. */
  import { DEFAULT_STYLE, STYLES, type StyleId } from '@fsg/core';
  import { maker } from '../maker.svelte';
  import { app, go } from '../state.svelte';

  /** the photos leave the browser here: the sheet is asked for, and the next screen shows the wait */
  function create() {
    maker.make();
    go(2);
  }

  function skip() {
    app.style = DEFAULT_STYLE;
    create();
  }
</script>

<h1>Che stile vuoi?</h1>

<div class="styles" role="radiogroup" aria-label="Stile degli adesivi">
  {#each STYLES as s, i (s.id)}
    <label class="style" class:on={app.style === s.id} style:--i={i}>
      <input type="radio" name="style" value={s.id} checked={app.style === s.id} onchange={() => (app.style = s.id as StyleId)} />
      <img src="/styles/{s.id}.svg" alt="" width="72" height="72" />
      <span class="name">{s.name}</span>
      <span class="hint">{s.hint}</span>
      {#if s.id === DEFAULT_STYLE}<em>consigliato</em>{/if}
    </label>
  {/each}
</div>

<button class="next" onclick={create}>Crea gli adesivi</button>
<button class="text" onclick={skip}>Salta</button>
<p class="small">Le foto vanno a OpenAI solo per disegnare gli adesivi. Non le teniamo.</p>

<style>
  .small { margin: 0; font-size: 13px; font-weight: 330; line-height: 1.4; color: var(--muted); }
  .styles { display: grid; grid-template-columns: repeat(2, 1fr); gap: 12px; }
  .style {
    position: relative; display: grid; justify-items: center; align-content: center; gap: 6px; padding: 22px 10px 18px;
    background: var(--surface-soft); border-radius: 16px; cursor: pointer; text-align: center;
    transition: transform 0.25s cubic-bezier(0.2, 0.8, 0.2, 1), background 0.2s, color 0.2s;
    animation: rise 0.5s calc(var(--i) * 60ms) cubic-bezier(0.2, 0.8, 0.2, 1) both;
  }
  .style:hover { transform: translateY(-3px); }
  .style.on { background: var(--ink); color: var(--canvas); }
  .style input { position: absolute; opacity: 0; pointer-events: none; }
  .style:has(input:focus-visible) { outline: 2px solid var(--ink); outline-offset: 2px; }
  .style img { width: 72px; height: 72px; margin-bottom: 4px; filter: drop-shadow(0 3px 5px rgba(0, 0, 0, 0.15)); transition: transform 0.3s cubic-bezier(0.3, 1.4, 0.5, 1); }
  .style.on img { transform: rotate(-6deg) scale(1.06); }
  .name { font-size: 18px; font-weight: 480; }
  .hint { font-size: 13px; font-weight: 330; line-height: 1.35; color: var(--muted); }
  .style.on .hint { color: #c9c9c4; }
  em {
    position: absolute; top: 10px; right: 10px; font-style: normal; font-family: var(--mono);
    font-size: 11px; letter-spacing: 0.6px; text-transform: uppercase; padding: 3px 8px; border-radius: 50px;
    background: var(--block-lime); color: var(--ink);
  }
  @keyframes rise { from { opacity: 0; transform: translateY(12px); } }
  @media (prefers-reduced-motion: reduce) { .style { animation: none; } }
</style>
