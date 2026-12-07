<script lang="ts">
  /**
   * The result, always in front: a square 3×3 sheet.
   * Empty → nine dashed places; photos → the photos, faded, "where the stickers will come from";
   * stickers → the real ones, the ones not chosen for download barely visible.
   */
  import { files } from './files.svelte';
  import { app } from './state.svelte';

  type Cell = { key: string; src: string | null; kind: 'empty' | 'photo' | 'sticker' | 'example'; off?: boolean };

  const cells = $derived.by((): Cell[] => {
    const { stickers, photos } = files;
    if (stickers.length) {
      const chosen = new Set(app.selected);
      return Array.from({ length: 9 }, (_, i) => {
        const s = stickers[i];
        return s
          ? { key: s.id, src: files.url(s.id, s.png), kind: 'sticker', off: !chosen.has(s.id) }
          : { key: `e${i}`, src: null, kind: 'empty' };
      });
    }
    if (photos.length) {
      return Array.from({ length: 9 }, (_, i) => {
        const p = photos[i % photos.length];
        // on the style step, the middle place shows what the chosen style looks like
        if (i === 4 && app.step === 1 && !app.intro) return { key: `style-${app.style}`, src: `/styles/${app.style}.svg`, kind: 'example' };
        return { key: `${p.id}-${i}`, src: files.url(p.id, p.blob), kind: 'photo' };
      });
    }
    return Array.from({ length: 9 }, (_, i) => ({ key: `e${i}`, src: null, kind: 'empty' }));
  });

  const label = $derived(
    files.stickers.length ? 'Il foglio con i tuoi adesivi' : files.photos.length ? 'Le tue foto, da cui nasceranno gli adesivi' : 'Il foglio di adesivi, ancora vuoto',
  );
</script>

<div class="sheet" class:land={app.step === 3 && !app.intro} role="img" aria-label={label}>
  {#each cells as c, i (c.key)}
    <span class={c.kind} class:off={c.off} style:--i={i}>
      {#if c.src}<img src={c.src} alt="" draggable="false" />{/if}
    </span>
  {/each}
</div>

<style>
  .sheet {
    width: min(100% - 32px, 360px); aspect-ratio: 1; margin: 0 auto; box-sizing: border-box;
    background: var(--canvas); border-radius: 10px; box-shadow: 0 4px 16px rgba(0, 0, 0, 0.06);
    display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); grid-template-rows: repeat(3, minmax(0, 1fr)); gap: 10px; padding: 14px;
  }
  span {
    position: relative; border-radius: 16px; overflow: hidden; display: grid; place-items: center;
    animation: in 0.45s calc(var(--i) * 40ms) cubic-bezier(0.2, 0.8, 0.2, 1) both;
  }
  .empty { border: 2px dashed var(--hairline); }
  img { width: 100%; height: 100%; display: block; user-select: none; }
  .photo img { object-fit: cover; opacity: 0.55; }
  .sticker, .example { overflow: visible; }
  .example img { object-fit: contain; filter: drop-shadow(0 3px 5px rgba(0, 0, 0, 0.15)); }
  .example { animation-name: peel; animation-delay: 0s; animation-timing-function: cubic-bezier(0.3, 1.4, 0.5, 1); }
  .sticker img { object-fit: contain; transition: opacity 0.2s; }
  .sticker.off img { opacity: 0.3; }
  .sticker { animation-name: peel; animation-timing-function: cubic-bezier(0.3, 1.4, 0.5, 1); }
  /* the last step: the sheet lands, bounces a little, and a light line sweeps across it once */
  .land { position: relative; overflow: hidden; animation: land 0.8s cubic-bezier(0.3, 1.4, 0.5, 1) both; }
  .land::after {
    content: ''; position: absolute; inset: 0; pointer-events: none;
    background: linear-gradient(105deg, transparent 40%, rgba(255, 255, 255, 0.75) 50%, transparent 60%);
    transform: translateX(-100%); animation: sweep 0.9s 0.5s ease-out both;
  }
  @keyframes land { from { transform: translateY(-18px) scale(0.97); } }
  @keyframes sweep { to { transform: translateX(100%); } }
  /* short phone screens (iPhone SE and the like): a smaller sheet keeps the main button above the fold */
  @media (max-height: 740px) { .sheet { width: min(100% - 32px, 270px); gap: 8px; padding: 10px; } }
  @keyframes in { from { opacity: 0; transform: scale(0.9); } }
  @keyframes peel { from { opacity: 0; transform: scale(0.3) rotate(-25deg); } }
  @media (prefers-reduced-motion: reduce) { span, .land { animation: none; } .land::after { display: none; } }
</style>
