<script lang="ts">
  /**
   * The result, always in front: a square 3×3 sheet.
   * Empty → nine dashed places; photos → the photos, faded, "where the stickers will come from";
   * stickers → the real ones, the ones not chosen for download barely visible.
   * While the photos are being picked (first step), they float in a slow circle instead, waiting for "Continua".
   */
  import { untrack } from 'svelte';
  import { scale } from 'svelte/transition';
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

  /** the first step with photos: the orbit */
  const orbit = $derived(!app.intro && app.step === 0 && !files.stickers.length && files.photos.length > 0);
  const n = $derived(files.photos.length);
  /** one photo sits in the middle; two or three go round it, evenly spaced (in % of the sheet) */
  const radius = $derived(n === 1 ? 0 : 27);
  const size = $derived(n === 1 ? 46 : n === 2 ? 36 : 32);

  /**
   * Where each photo is, in % of the sheet. A small animation loop: the ring turns once every 28 s,
   * and when a photo comes or goes the others glide to their new, evenly spaced places (upright all along).
   */
  let pos = $state.raw<Record<string, { x: number; y: number }>>({});
  const TURN_MS = 28_000;
  $effect(() => {
    if (!orbit) return;
    const still = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    const angle = new Map<string, number>();
    let r = untrack(() => radius); // read again on every frame, without restarting the loop
    let spin = 0;
    let last = performance.now();
    let raf = 0;
    const tick = (now: number) => {
      const dt = Math.min(now - last, 50);
      last = now;
      const ids = files.photos.map((p) => p.id);
      const ease = still ? 1 : Math.min(1, dt / 220);
      if (!still) spin = (spin + (dt * 360) / TURN_MS) % 360;
      r += (radius - r) * ease;
      const next: typeof pos = {};
      ids.forEach((id, i) => {
        const target = (i * 360) / ids.length;
        const cur = angle.get(id) ?? target;
        const a = cur + ((((target - cur) % 360) + 540) % 360 - 180) * ease;
        angle.set(id, a);
        const rad = ((a + spin - 90) * Math.PI) / 180;
        next[id] = { x: r * Math.cos(rad), y: r * Math.sin(rad) };
      });
      pos = next;
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  });

  const label = $derived(
    files.stickers.length ? 'Il foglio con i tuoi adesivi' : files.photos.length ? 'Le tue foto, da cui nasceranno gli adesivi' : 'Il foglio di adesivi, ancora vuoto',
  );
</script>

{#if orbit}
  <div class="sheet orbit" role="img" aria-label={label} style:--r={radius} style:--s={size}>
    <div class="path" aria-hidden="true"></div>
    {#each files.photos as p, i (p.id)}
      <div class="place" style:translate="{pos[p.id]?.x ?? 0}cqw {pos[p.id]?.y ?? 0}cqw" out:scale={{ duration: 220, start: 0.6 }}>
        <div class="bob" style:--d="{i * -1.1}s">
          <img src={files.url(p.id, p.blob)} alt="" draggable="false" />
        </div>
      </div>
    {/each}
  </div>
{:else}
  <div class="sheet" class:land={app.step === 3 && !app.intro} role="img" aria-label={label}>
    {#each cells as c, i (c.key)}
      <span class={c.kind} class:off={c.off} style:--i={i}>
        {#if c.src}<img src={c.src} alt="" draggable="false" />{/if}
      </span>
    {/each}
  </div>
{/if}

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
  /* the orbit: places come from the loop above; each photo bobs a little on its own beat, a new one pops in */
  .orbit { position: relative; display: block; container-type: inline-size; overflow: hidden; }
  .path {
    position: absolute; left: 50%; top: 50%; width: calc(var(--r) * 2cqw); aspect-ratio: 1; translate: -50% -50%;
    border: 2px dashed var(--hairline); border-radius: 50%; transition: width 0.8s cubic-bezier(0.2, 0.8, 0.2, 1);
  }
  .place {
    position: absolute; left: 50%; top: 50%; width: calc(var(--s) * 1cqw); aspect-ratio: 1;
    margin: calc(var(--s) * -0.5cqw) 0 0 calc(var(--s) * -0.5cqw);
    transition: width 0.9s cubic-bezier(0.3, 1.3, 0.5, 1), margin 0.9s cubic-bezier(0.3, 1.3, 0.5, 1);
  }
  .bob {
    width: 100%; height: 100%; border-radius: 18px; overflow: hidden; box-shadow: 0 8px 20px rgba(0, 0, 0, 0.14);
    animation: pop 0.6s cubic-bezier(0.3, 1.5, 0.5, 1) both, bob 3.4s var(--d) ease-in-out infinite;
  }
  .bob img { object-fit: cover; }
  @keyframes bob { 0%, 100% { translate: 0 -4%; rotate: -3deg; } 50% { translate: 0 4%; rotate: 3deg; } }
  @keyframes pop { from { scale: 0.2; opacity: 0; } }

  /* short phone screens (iPhone SE and the like): a smaller sheet keeps the main button above the fold */
  @media (max-height: 740px) { .sheet { width: min(100% - 32px, 270px); gap: 8px; padding: 10px; } }
  @keyframes in { from { opacity: 0; transform: scale(0.9); } }
  @keyframes peel { from { opacity: 0; transform: scale(0.3) rotate(-25deg); } }
  @media (prefers-reduced-motion: reduce) {
    span, .land, .bob { animation: none; }
    .land::after { display: none; }
    .place, .path { transition: none; }
  }
</style>
