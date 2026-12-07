<script lang="ts">
  /** Step 1: up to 5 photos, WeTransfer style. Prepared and kept in this browser as soon as they are picked. */
  import { onMount } from 'svelte';
  import { files } from '../files.svelte';
  import Icon from '../Icon.svelte';
  import { addPhotos, MAX_PHOTOS } from '../photos';
  import { go } from '../state.svelte';

  let input: HTMLInputElement;
  let dragging = $state(false);
  /** photos being prepared */
  let busy = $state(0);
  let error = $state('');

  const photos = $derived(files.photos);
  const full = $derived(photos.length >= MAX_PHOTOS);

  async function add(list: FileList | File[] | undefined | null) {
    const picked = Array.from(list ?? []);
    if (!picked.length) return;
    error = '';
    busy = Math.min(picked.length, MAX_PHOTOS - photos.length);
    try {
      const out = await addPhotos(files.photos, picked);
      error = out.error;
      if (out.list.length !== files.photos.length) await files.setPhotos(out.list);
    } finally {
      busy = 0;
    }
  }

  function remove(id: string) {
    error = '';
    files.setPhotos(files.photos.filter((p) => p.id !== id));
  }

  // a photo copied elsewhere can be pasted here (Ctrl+V / ⌘V)
  onMount(() => {
    const onPaste = (e: ClipboardEvent) => {
      const pasted = Array.from(e.clipboardData?.files ?? []);
      if (pasted.length) {
        e.preventDefault();
        add(pasted);
      }
    };
    window.addEventListener('paste', onPaste);
    return () => window.removeEventListener('paste', onPaste);
  });
</script>

<input bind:this={input} type="file" hidden multiple accept="image/png,image/jpeg,image/webp,image/heic,image/*"
  data-testid="photo-input"
  onchange={(e) => { add(e.currentTarget.files); e.currentTarget.value = ''; }} />

<h1>Quali foto usiamo?</h1>

{#if photos.length || busy}
  <div class="thumbs" role="list" aria-label="Le tue foto">
    {#each photos as p, i (p.id)}
      <div class="thumb" role="listitem" style:--i={i}>
        <img src={files.url(p.id, p.blob)} alt={p.name} />
        <button class="x" onclick={() => remove(p.id)} aria-label="Togli {p.name}"><Icon name="close" size={14} /></button>
      </div>
    {/each}
    {#each Array(busy) as _}<div class="thumb wait" aria-hidden="true"></div>{/each}
    {#if !full && !busy}
      <button class="thumb more" onclick={() => input.click()} aria-label="Aggiungi foto"><Icon name="plus" size={22} /></button>
    {/if}
  </div>
  <p class="count" aria-live="polite">{photos.length} di {MAX_PHOTOS}</p>
{:else}
  <button class="drop" class:dragging onclick={() => input.click()}
    ondragover={(e) => { e.preventDefault(); dragging = true; }}
    ondragleave={() => (dragging = false)}
    ondrop={(e) => { e.preventDefault(); dragging = false; add(e.dataTransfer?.files); }}>
    <span class="plus"><Icon name="plus" size={28} /></span>
    <span>Trascina o tocca</span>
    <small>Fino a {MAX_PHOTOS} foto · PNG, JPG o WebP</small>
  </button>
  <p class="tip">Funzionano meglio foto con un volto o un soggetto ben visibile.</p>
{/if}

{#if error}<p class="notice" role="alert">{error}</p>{/if}

<button class="next" onclick={() => go(1)} disabled={!photos.length || busy > 0}>Continua</button>
<p class="small">Quando premi “Crea gli adesivi”, le foto vanno a OpenAI per disegnarli. Non le teniamo.</p>

<style>
  .small { margin: 0; font-size: 13px; font-weight: 330; line-height: 1.4; color: var(--muted); }
  .count { margin: -6px 0 0; font-size: 14px; font-weight: 330; color: var(--muted); font-variant-numeric: tabular-nums; }
  .tip { margin: 0; font-size: 15px; font-weight: 330; line-height: 1.45; background: var(--block-mint); padding: 12px 14px; border-radius: 16px; }

  .drop {
    display: grid; justify-items: center; gap: 10px; padding: 32px 16px; border-radius: 16px;
    background: var(--surface-soft); border: 2px dashed var(--hairline); font-size: 18px; font-weight: 480;
    transition: border-color 0.2s, transform 0.2s;
  }
  .drop:hover, .drop.dragging { border-color: var(--ink); }
  .drop.dragging { transform: scale(1.01); }
  .drop small { font-size: 14px; font-weight: 330; }
  .plus { width: 56px; height: 56px; border-radius: 9999px; background: var(--ink); color: var(--canvas); display: grid; place-items: center; }

  .thumbs { display: grid; grid-template-columns: repeat(3, 1fr); gap: 10px; }
  .thumb {
    position: relative; aspect-ratio: 1; border-radius: 14px; overflow: hidden; background: var(--surface-soft);
    animation: pop 0.4s calc(var(--i, 0) * 60ms) cubic-bezier(0.3, 1.4, 0.5, 1) both;
  }
  .thumb img { width: 100%; height: 100%; object-fit: cover; display: block; }
  .wait { background: var(--hairline-soft); }
  .more { display: grid; place-items: center; border: 2px dashed var(--hairline); border-radius: 14px; padding: 0; animation: none; }
  .more:hover { border-color: var(--ink); }
  .x {
    position: absolute; top: 6px; right: 6px; width: 26px; height: 26px; padding: 0; display: grid; place-items: center;
    background: var(--canvas); box-shadow: 0 1px 4px rgba(0, 0, 0, 0.2);
  }

  @keyframes pop { from { transform: scale(0.6); opacity: 0; } }
  @media (prefers-reduced-motion: reduce) { .thumb { animation: none; } }
</style>
