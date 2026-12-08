<script lang="ts">
  /**
   * Step 3: the stickers. Three moments in one card: waiting (a ring that fills), something went wrong,
   * the result (tap a sticker to keep it or leave it out; the lens opens it big).
   */
  import { files, type Sticker } from '../files.svelte';
  import Icon from '../Icon.svelte';
  import { maker } from '../maker.svelte';
  import { play } from '../play.svelte';
  import { canShareFiles, download, isIos, isPhone, shareFiles } from '../export';
  import { app, go } from '../state.svelte';
  import { toast } from '../toaster.svelte';

  const stickers = $derived(files.stickers);
  const chosen = $derived(new Set(app.selected));
  const all = $derived(stickers.length > 0 && stickers.every((s) => chosen.has(s.id)));
  const none = $derived(app.selected.length === 0);
  const noneLeft = $derived(app.remaining === 0);

  function toggle(id: string) {
    app.selected = chosen.has(id) ? app.selected.filter((x) => x !== id) : [...app.selected, id];
  }
  function toggleAll() {
    app.selected = all ? [] : stickers.map((s) => s.id);
  }

  // ---- waiting: the real time is unknown (~20 s), so the ring slows down near the end and stops at 97%
  let now = $state(performance.now());
  $effect(() => {
    if (!maker.making) return;
    let raf = 0;
    const tick = () => {
      now = performance.now();
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  });
  const elapsed = $derived(maker.started === null ? 0 : Math.max(0, now - maker.started) / 1000);
  // ready: full, and purple; the stickers come when the visitor wants them, after the game
  const progress = $derived(maker.held ? 1 : Math.min(0.97, 1 - Math.exp(-elapsed / 11)));
  const STAGES = ['Invio le foto…', 'Esagero le espressioni…', 'Aggiungo un po’ di assurdo…', 'Ritaglio i bordi…'];
  const stage = $derived(STAGES[Math.min(STAGES.length - 1, Math.floor(elapsed / 6))]);
  /** the button appears under the game: on a small phone it may be below the fold */
  function intoView(node: HTMLElement) {
    node.scrollIntoView({ block: 'nearest', behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' });
  }
  const R = 54;
  const C = 2 * Math.PI * R;

  // ---- big view
  let dialog: HTMLDialogElement;
  let open = $state.raw<Sticker | null>(null);
  function show(s: Sticker) {
    open = s;
    dialog.showModal();
  }
  const phone = isPhone();
  const ios = isIos();
  let tapAgain = $state(false);
  /** one sticker: to Photos on a phone (share sheet, within the tap), downloaded elsewhere */
  async function saveOne(s: Sticker) {
    const file = new File([s.png], `adesivo-${String(stickers.findIndex((x) => x.id === s.id) + 1).padStart(2, '0')}.png`, { type: 'image/png' });
    if (canShareFiles([file])) {
      try {
        const r = await shareFiles([file]);
        tapAgain = r === 'again';
        if (r === 'shared') toast.show(ios ? 'Salvato nelle Foto' : 'Salvato nella Galleria');
        return;
      } catch {
        /* refused: a download instead */
      }
    }
    download(file);
    toast.show('Adesivo scaricato', 'download');
  }

  const count = (n: number) => (n === 1 ? '1 adesivo scelto' : `${n} adesivi scelti`);
</script>

{#if maker.waiting}
  <div class="making" role="status" aria-live="polite">
    <div class="ring" class:ready={maker.held}>
      <svg viewBox="0 0 120 120" aria-hidden="true">
        <circle cx="60" cy="60" r={R} class="track" />
        <circle cx="60" cy="60" r={R} class="fill" style:stroke-dasharray={C} style:stroke-dashoffset={C * (1 - progress)} />
      </svg>
      <span class="pct">{Math.round(progress * 100)}<small>%</small></span>
    </div>
    {#if maker.held}
      <h1>Sono pronti!</h1>
      {#if play.over}
        <button class="next see" onclick={() => maker.reveal()} use:intoView>Vedi i tuoi adesivi</button>
      {:else}
        <p class="stage">Finisci la partita e li vedi.</p>
      {/if}
    {:else}
      <h1>Creo i tuoi adesivi</h1>
      {#key stage}<p class="stage">{stage}</p>{/key}
      <p class="small">Ci vogliono circa 20 secondi.</p>
      <button class="text center" onclick={() => maker.cancel()}>Annulla</button>
    {/if}
  </div>

{:else if !stickers.length}
  <h1>I tuoi adesivi</h1>
  {#if maker.error}
    <p class="notice" role="alert">{maker.error}</p>
    <button class="primary" onclick={() => maker.make()} disabled={noneLeft || !files.photos.length}>Riprova</button>
  {:else}
    <p class="lead">Non li ho ancora creati: le tue foto e lo stile sono pronti.</p>
    <button class="next" onclick={() => maker.make()} disabled={noneLeft || !files.photos.length}>Crea gli adesivi</button>
  {/if}
  <button class="text" onclick={() => go(0)}>Cambia le foto</button>

{:else}
  <h1>I tuoi adesivi</h1>
  <p class="lead">Tocca un adesivo per tenerlo o lasciarlo fuori.</p>

  <div class="grid" role="group" aria-label="Adesivi">
    {#each stickers as s, i (s.id)}
      <div class="tile" class:on={chosen.has(s.id)} style:--i={i}>
        <label>
          <input type="checkbox" checked={chosen.has(s.id)} onchange={() => toggle(s.id)} aria-label="Adesivo {i + 1}" />
          <img src={files.url(s.id, s.png)} alt="" draggable="false" />
        </label>
        {#if chosen.has(s.id)}<span class="tick" aria-hidden="true"><Icon name="check" size={13} /></span>{/if}
        <button class="lens" onclick={() => show(s)} aria-label="Guarda l’adesivo {i + 1} in grande"><Icon name="zoom" size={16} /></button>
      </div>
    {/each}
  </div>

  <button class="ask" onclick={toggleAll}>
    <span class="value">{count(app.selected.length)}</span>
    <span class="q">{all ? 'Li togli tutti?' : 'Li scegli tutti?'}</span>
  </button>

  {#if maker.error}<p class="notice" role="alert">{maker.error} I tuoi adesivi di prima sono ancora qui.</p>
  {:else if maker.short}<p class="notice">Ne ho ritagliati {maker.short}.</p>{/if}

  <button class="next" onclick={() => go(3)} disabled={none}>Continua</button>
  <div class="again">
    <button class="text" onclick={() => maker.make()} disabled={noneLeft || !files.photos.length}>Rifalli</button>
    {#if app.remaining !== null}
      <span class="small">{noneLeft ? 'Per oggi hai finito: riprova domani.' : app.remaining === 1 ? 'Te ne resta 1 per oggi.' : `Te ne restano ${app.remaining} per oggi.`}</span>
    {/if}
  </div>
{/if}

<dialog bind:this={dialog} onclose={() => { open = null; tapAgain = false; }} onclick={(e) => e.target === dialog && dialog.close()} aria-label="Adesivo in grande">
  {#if open}
    <div class="checker"><img src={files.url(open.id, open.png)} alt="Adesivo" /></div>
    {#if ios}<p class="small center">Puoi anche tenere premuto l’adesivo e scegliere “Aggiungi a Foto”.</p>{/if}
    <div class="row">
      <button class="primary grow" onclick={() => open && saveOne(open)}>
        <Icon name={phone ? 'photo' : 'download'} size={18} />
        {tapAgain ? 'Tocca di nuovo' : phone ? (ios ? 'Salva nelle Foto' : 'Salva nella Galleria') : 'Scarica questo'}
      </button>
      <button class="ghost" onclick={() => dialog.close()} aria-label="Chiudi"><Icon name="close" size={18} /></button>
    </div>
  {/if}
</dialog>

<style>
  .lead { margin: -6px 0 0; font-size: 16px; font-weight: 330; line-height: 1.45; }
  .small { margin: 0; font-size: 13px; font-weight: 330; line-height: 1.4; color: var(--muted); }
  .center { justify-self: center; }

  .making { display: grid; justify-items: center; gap: 10px; text-align: center; padding: 8px 0; }
  .ring { position: relative; width: 148px; height: 148px; margin-bottom: 6px; }
  .ring svg { width: 100%; height: 100%; transform: rotate(-90deg); }
  .ring circle { fill: none; stroke-width: 8; }
  .track { stroke: var(--hairline); }
  .fill { stroke: var(--ink); stroke-linecap: round; transition: stroke-dashoffset 0.3s linear, stroke 0.5s; }
  .ready .fill { stroke: #7b5cf0; }
  .ready { animation: done 0.6s cubic-bezier(0.3, 1.5, 0.5, 1); }
  @keyframes done { 40% { transform: scale(1.08); } }
  .see { width: 100%; animation: up 0.45s cubic-bezier(0.3, 1.4, 0.5, 1) both; }
  .pct { position: absolute; inset: 0; display: grid; place-content: center; grid-auto-flow: column; align-items: baseline;
    font-size: 40px; font-weight: 540; letter-spacing: -1px; font-variant-numeric: tabular-nums; }
  .pct small { font-size: 18px; font-weight: 480; }
  .stage { margin: 0; font-size: 16px; font-weight: 330; animation: up 0.4s cubic-bezier(0.2, 0.8, 0.2, 1) both; }

  .grid { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 10px; }
  .tile {
    position: relative; aspect-ratio: 1; border-radius: 16px; background: var(--surface-soft);
    outline: 2px solid transparent; outline-offset: -2px; transition: outline-color 0.2s;
    animation: peel 0.55s calc(var(--i) * 60ms) cubic-bezier(0.3, 1.5, 0.5, 1) both;
  }
  .tile.on { outline-color: var(--ink); }
  .tile label { position: absolute; inset: 0; display: grid; place-items: center; padding: 10px; cursor: pointer; border-radius: 16px; }
  .tile label:has(input:focus-visible) { outline: 2px solid var(--ink); outline-offset: 2px; }
  .tile input { position: absolute; opacity: 0; pointer-events: none; }
  .tile img { width: 100%; height: 100%; object-fit: contain; display: block; user-select: none; -webkit-user-drag: none;
    filter: drop-shadow(0 2px 3px rgba(0, 0, 0, 0.18)); transition: opacity 0.2s, transform 0.25s cubic-bezier(0.3, 1.4, 0.5, 1); }
  .tile:not(.on) img { opacity: 0.35; filter: none; }
  .tile label:hover img { transform: rotate(-3deg) scale(1.04); }
  .tick {
    position: absolute; top: 6px; right: 6px; width: 22px; height: 22px; border-radius: 9999px; display: grid; place-items: center;
    background: var(--ink); color: var(--canvas); pointer-events: none; animation: snap 0.25s cubic-bezier(0.3, 1.5, 0.5, 1) both;
  }
  /* 40 px: big enough for a finger */
  .lens {
    position: absolute; left: 0; bottom: 0; width: 40px; height: 40px; padding: 0; display: grid; place-items: center;
    background: transparent; color: var(--muted); border-radius: 9999px; transition: background 0.2s, color 0.2s;
  }
  .lens:hover { background: var(--canvas); color: var(--ink); }

  .ask {
    display: grid; justify-items: start; gap: 2px; text-align: left; padding: 14px 18px; border-radius: 16px;
    background: var(--block-lilac); width: 100%;
  }
  .ask .value { font-size: 24px; font-weight: 540; letter-spacing: -0.26px; font-variant-numeric: tabular-nums; }
  .ask .q { font-size: 15px; font-weight: 480; text-decoration: underline; text-underline-offset: 3px; }

  .again { display: flex; align-items: center; gap: 12px; flex-wrap: wrap; }

  dialog {
    border: none; border-radius: 24px; padding: 20px; width: min(92vw, 420px); box-sizing: border-box;
    box-shadow: 0 20px 60px rgba(0, 0, 0, 0.2);
  }
  dialog[open] { display: grid; gap: 16px; animation: zoom 0.35s cubic-bezier(0.3, 1.3, 0.5, 1) both; }
  dialog::backdrop { background: rgba(0, 0, 0, 0.35); }
  /* a grey checkerboard: shows the background is transparent, and the white die-cut border stands out on it */
  .checker {
    border-radius: 16px; padding: 12px;
    background: repeating-conic-gradient(#c9c9c5 0 25%, #b4b4af 0 50%) 0 0 / 20px 20px;
  }
  .checker img { width: 100%; aspect-ratio: 1; object-fit: contain; display: block; animation: wobble 0.6s 0.1s ease-out both; }
  .row { display: flex; gap: 10px; }
  .grow { flex: 1; display: inline-flex; align-items: center; justify-content: center; gap: 8px; }

  @keyframes up { from { transform: translateY(6px); opacity: 0; } }
  @keyframes peel { from { transform: scale(0.3) rotate(-25deg); opacity: 0; } }
  @keyframes snap { from { transform: scale(0); } }
  @keyframes zoom { from { transform: scale(0.85); opacity: 0; } }
  @keyframes wobble { from { transform: rotate(-8deg) scale(0.9); } 60% { transform: rotate(3deg) scale(1.02); } to { transform: none; } }
  @media (prefers-reduced-motion: reduce) {
    .tile, .tick, .stage, dialog[open], .checker img { animation: none; }
  }
</style>
