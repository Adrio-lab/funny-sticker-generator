<script lang="ts">
  /**
   * "Boo scende": the little game in place of the sheet while the stickers are being made (rules in @fsg/core run.ts).
   * Space bar on a computer, a tap anywhere on a phone: Boo drops from the ceiling under the spikes and floats back up.
   * When the stickers arrive the screen changes by itself: the game never keeps anyone waiting.
   */
  import { newRun, RUN, score, step, tap } from '@fsg/core';
  import { onMount } from 'svelte';
  import { BOX, GHOST } from './boo';

  const BEST_KEY = 'fsg-best';
  const PURPLE = '#7B5CF0';
  const INK = '#1d1d1b';
  const coarse = typeof matchMedia === 'function' && matchMedia('(pointer: coarse)').matches;

  let canvas: HTMLCanvasElement;
  let run = newRun();
  let best = 0;
  let shownBest = $state(0);

  function readBest() {
    try {
      return Number(localStorage.getItem(BEST_KEY)) || 0;
    } catch {
      return 0;
    }
  }
  function keepBest(n: number) {
    if (n <= best) return;
    best = n;
    shownBest = n;
    try {
      localStorage.setItem(BEST_KEY, String(n));
    } catch {
      /* private windows: the record lasts this visit only */
    }
  }

  /** a tap: down; after a crash, a new game */
  function press() {
    if (run.over) run = newRun();
    else tap(run);
  }

  /** taps on buttons and links (Annulla) stay theirs */
  const ownTarget = (e: Event) => !!(e.target as Element | null)?.closest?.('button, a, input, label, select, textarea, dialog');

  onMount(() => {
    best = readBest();
    shownBest = best;
    const g = canvas.getContext('2d')!;
    const ghost = new Path2D(GHOST);

    const onKey = (e: KeyboardEvent) => {
      if (e.code !== 'Space' || e.repeat || ownTarget(e)) return;
      e.preventDefault(); // no page scroll
      press();
    };
    const onPointer = (e: PointerEvent) => {
      if (ownTarget(e)) return;
      press();
    };
    window.addEventListener('keydown', onKey);
    window.addEventListener('pointerdown', onPointer);

    let size = 0;
    const fit = () => {
      const box = canvas.getBoundingClientRect();
      const dpr = Math.min(window.devicePixelRatio || 1, 3);
      size = box.width;
      canvas.width = Math.round(box.width * dpr);
      canvas.height = Math.round(box.height * dpr);
      g.setTransform(dpr, 0, 0, dpr, 0, 0);
    };
    const ro = new ResizeObserver(fit);
    ro.observe(canvas);
    fit();

    const draw = () => {
      const S = size;
      g.clearRect(0, 0, S, S);
      // the ceiling, and a faint floor
      g.fillStyle = '#f1f1f1';
      g.fillRect(0, 0, S, RUN.ceiling * S);
      g.strokeStyle = '#e6e6e6';
      g.lineWidth = 1;
      g.setLineDash([6, 6]);
      g.beginPath();
      g.moveTo(0, RUN.floor * S);
      g.lineTo(S, RUN.floor * S);
      g.stroke();
      g.setLineDash([]);

      // the spikes: triangles hanging from the ceiling, a little rounded at the tip
      g.fillStyle = INK;
      g.lineJoin = 'round';
      g.lineWidth = S * 0.012;
      g.strokeStyle = INK;
      for (const s of run.spikes) {
        g.beginPath();
        g.moveTo(s.x * S, RUN.ceiling * S);
        g.lineTo((s.x + s.width / 2) * S, (RUN.ceiling + s.length) * S);
        g.lineTo((s.x + s.width) * S, RUN.ceiling * S);
        g.closePath();
        g.fill();
        g.stroke();
      }

      // Boo: tilts a little with its speed, squashes when it hits the ceiling
      const h = RUN.booSize * S;
      const w = (h * BOX[2]) / BOX[3];
      const cx = (RUN.booX + RUN.booSize / 2) * S;
      const cy = run.y * S + h / 2;
      g.save();
      g.translate(cx, cy);
      g.rotate(Math.max(-0.35, Math.min(0.35, run.vy * 0.2)));
      if (run.over) g.globalAlpha = 0.55;
      g.scale(w / BOX[2], h / BOX[3]);
      g.translate(-BOX[0] - BOX[2] / 2, -BOX[1] - BOX[3] / 2);
      g.fillStyle = PURPLE;
      g.fill(ghost);
      g.restore();

      // the score (and the record), top right, under the ceiling
      g.textAlign = 'right';
      g.textBaseline = 'top';
      g.font = `500 ${Math.round(S * 0.05)}px "JetBrains Mono", ui-monospace, monospace`;
      g.fillStyle = INK;
      const pad = (n: number) => String(n).padStart(5, '0');
      g.fillText(pad(score(run)), S * 0.95, (RUN.ceiling + 0.03) * S);
      if (best) {
        g.fillStyle = '#6b6b67';
        g.fillText(`REC ${pad(best)}`, S * 0.95, (RUN.ceiling + 0.1) * S);
      }

      // a word at the start, and after a crash
      g.textAlign = 'center';
      g.textBaseline = 'middle';
      if (run.over) {
        g.fillStyle = INK;
        g.font = `600 ${Math.round(S * 0.075)}px Inter, system-ui, sans-serif`;
        g.fillText('Ahia!', S / 2, S * 0.62);
        g.fillStyle = '#6b6b67';
        g.font = `400 ${Math.round(S * 0.045)}px Inter, system-ui, sans-serif`;
        g.fillText(coarse ? 'Tocca per riprovare' : 'Spazio per riprovare', S / 2, S * 0.72);
      } else if (run.t < RUN.grace) {
        g.globalAlpha = Math.min(1, (RUN.grace - run.t) / 1.2);
        g.fillStyle = '#6b6b67';
        g.font = `400 ${Math.round(S * 0.048)}px Inter, system-ui, sans-serif`;
        g.fillText(coarse ? 'Tocca per far scendere Boo' : 'Premi spazio per far scendere Boo', S / 2, S * 0.66);
        g.fillText('ed evita le punte', S / 2, S * 0.73);
        g.globalAlpha = 1;
      }
    };

    let last = performance.now();
    let raf = 0;
    const tick = (now: number) => {
      const dt = Math.min((now - last) / 1000, 0.05); // a hidden tab does not jump ahead
      last = now;
      const wasOver = run.over;
      step(run, dt);
      if (run.over && !wasOver) keepBest(score(run));
      draw();
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);

    return () => {
      cancelAnimationFrame(raf);
      ro.disconnect();
      window.removeEventListener('keydown', onKey);
      window.removeEventListener('pointerdown', onPointer);
      keepBest(score(run));
    };
  });
</script>

<div class="sheet game" role="img"
  aria-label="Minigioco mentre aspetti: {coarse ? 'tocca lo schermo' : 'premi spazio'} per far scendere Boo ed evitare le punte. Record {shownBest}.">
  <canvas bind:this={canvas} aria-hidden="true"></canvas>
</div>

<style>
  .sheet {
    width: min(100% - 32px, 360px); aspect-ratio: 1; margin: 0 auto; box-sizing: border-box; overflow: hidden;
    background: var(--canvas); border-radius: 10px; box-shadow: 0 4px 16px rgba(0, 0, 0, 0.06);
    animation: in 0.45s cubic-bezier(0.2, 0.8, 0.2, 1) both;
    touch-action: manipulation; user-select: none; -webkit-user-select: none;
  }
  canvas { display: block; width: 100%; height: 100%; }
  @keyframes in { from { opacity: 0; transform: scale(0.96); } }
  @media (max-height: 740px) { .sheet { width: min(100% - 32px, 270px); } }
  @media (prefers-reduced-motion: reduce) { .sheet { animation: none; } }
</style>
