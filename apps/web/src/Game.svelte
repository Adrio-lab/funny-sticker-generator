<script lang="ts">
  /**
   * "Boo scende": the little game in place of the sheet while the stickers are being made (rules in @fsg/core run.ts,
   * look in castle.ts). Space bar on a computer, a tap anywhere on a phone: Boo drops from the ceiling under the
   * chandeliers and floats back up. The stickers wait for the end of a round (play.over): then "Vedi i tuoi adesivi".
   *
   * The little things that make it feel alive: Boo stretches when it dives and squashes when it lands, leaves a light ghosting behind,
   * "Che pelo!" for a close shave, a pop every 100 points, "Nuovo record!", a shake when it hits;
   * the first loose chandelier of a round is announced ("Questo cade: resta su!") and each one shakes the room as it shatters.
   */
  import { newRun, RUN, score, step, tap, type Spike } from '@fsg/core';
  import { onMount } from 'svelte';
  import { BOX, GHOST } from './boo';
  import { drawChandelier, drawWall, INK } from './castle';
  import { maker } from './maker.svelte';
  import { play } from './play.svelte';

  const BEST_KEY = 'fsg-best';
  const PURPLE = '#7B5CF0';
  const FLAME = '#E4572E';
  /** the ghosting: how far behind (s) each faint copy of Boo is */
  const GHOSTING = [0.05, 0.1, 0.15, 0.2];
  const coarse = typeof matchMedia === 'function' && matchMedia('(pointer: coarse)').matches;
  const still = typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;

  let canvas: HTMLCanvasElement;
  let shownBest = $state(0);

  /** taps on buttons and links (Annulla, Vedi i tuoi adesivi) stay theirs */
  const ownTarget = (e: Event) => !!(e.target as Element | null)?.closest?.('button, a, input, label, select, textarea, dialog');

  onMount(() => {
    let run = newRun();
    /** how far the castle has slid (at half the game's speed, for depth) and the clock of its little movements */
    let wall = 0;
    let clock = 0;
    let best = 0;
    try {
      best = Number(localStorage.getItem(BEST_KEY)) || 0;
    } catch {
      /* private windows */
    }
    shownBest = best;
    const startBest = () => best;
    let beatenAt = 0; // the record of when this round started; beaten once → "Nuovo record!"
    let toBeat = startBest();

    function keepBest(n: number) {
      if (n <= best) return;
      best = n;
      shownBest = n;
      try {
        localStorage.setItem(BEST_KEY, String(n));
      } catch {
        /* the record lasts this visit only */
      }
    }

    // ---- the juice
    type Pop = { text: string; x: number; y: number; born: number; color: string; size: number };
    let pops: Pop[] = [];
    /** where Boo was lately (for the ghosting: faint copies of it left behind as the castle slides) */
    let past: { y: number; tilt: number; at: number }[] = [];
    /** loose chandeliers: the first of a round is announced; each one that shatters shakes the room a little */
    let warned = false;
    const shattered = new WeakSet<Spike>();
    /** Boo's squash and stretch (−: squashed, +: stretched), the shake of a crash */
    let squash = 0;
    let shake = 0;
    let lastMilestone = 0;
    /** the closest a chandelier came to Boo while passing over it */
    const shave = new WeakMap<Spike, number>();
    const pop = (text: string, x: number, y: number, color = INK, size = 0.06) => pops.push({ text, x, y, born: clock, color, size });

    function press() {
      if (run.over) {
        run = newRun();
        play.over = false;
        lastMilestone = 0;
        toBeat = best;
        beatenAt = 0;
        pops = [];
        past = [];
        warned = false;
        return;
      }
      const wasUp = run.vy === 0;
      tap(run);
      if (wasUp && run.vy > 0) squash = 0.22;
    }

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
      const r = canvas.getBoundingClientRect();
      const dpr = Math.min(window.devicePixelRatio || 1, 3);
      size = r.width;
      canvas.width = Math.round(r.width * dpr);
      canvas.height = Math.round(r.height * dpr);
      g.setTransform(dpr, 0, 0, dpr, 0, 0);
    };
    const ro = new ResizeObserver(fit);
    ro.observe(canvas);
    fit();

    const font = (weight: number, px: number) => `${weight} ${Math.round(px)}px Inter, system-ui, sans-serif`;
    const pad5 = (n: number) => String(n).padStart(5, '0');

    function draw() {
      const S = size;
      g.save();
      if (shake > 0 && !still) g.translate((Math.random() - 0.5) * shake * S * 0.03, (Math.random() - 0.5) * shake * S * 0.03);

      drawWall(g, S, wall, RUN.ceiling, RUN.floor, still ? 0 : clock);
      for (const s of run.spikes) drawChandelier(g, S, s, RUN.ceiling, still ? 0 : clock);

      // Boo, white: stretched on the way down, squashed when it lands, tilted with its speed; spinning when it is hit
      const h = RUN.booSize * S;
      const w = (h * BOX[2]) / BOX[3];
      const drawBoo = (x: number, y: number, tilt: number, sq: number) => {
        g.save();
        g.translate(x, y + h / 2);
        g.rotate(tilt);
        g.scale(1 - sq * 0.6, 1 + sq);
        g.scale(w / BOX[2], h / BOX[3]);
        g.translate(-BOX[0] - BOX[2] / 2, -BOX[1] - BOX[3] / 2);
        g.fill(ghost);
        g.restore();
      };
      const booX = (RUN.booX + RUN.booSize / 2) * S;
      // the ghosting: a few faint copies where Boo was, left behind as the castle slides by
      if (!still) {
        g.fillStyle = '#ffffff';
        for (const [i, lag] of GHOSTING.entries()) {
          const then = past.find((p) => clock - p.at >= lag);
          if (!then) break;
          g.globalAlpha = 0.3 - i * 0.07;
          drawBoo(booX - run.speed * lag * S * 0.5, then.y * S, then.tilt, 0);
        }
        g.globalAlpha = 1;
      }
      g.save();
      g.shadowColor = 'rgba(29, 29, 27, 0.3)';
      g.shadowBlur = S * 0.02;
      g.shadowOffsetY = S * 0.006;
      g.fillStyle = '#ffffff';
      drawBoo(booX, run.y * S, run.over ? 0.6 : Math.max(-0.3, Math.min(0.3, run.vy * 0.18)), squash);
      g.restore();

      // the score on a white pill, top right; the record under it
      const fs = S * 0.048;
      g.font = `600 ${Math.round(fs)}px "JetBrains Mono", ui-monospace, monospace`;
      g.textAlign = 'right';
      g.textBaseline = 'middle';
      const sx = S * 0.95, sy = (RUN.ceiling + 0.055) * S;
      const label = pad5(score(run));
      const lw = g.measureText(label).width;
      const sinceMilestone = clock - lastMilestoneAt;
      g.fillStyle = sinceMilestone < 0.4 ? PURPLE : '#ffffff';
      g.beginPath();
      g.roundRect(sx - lw - fs * 0.6, sy - fs * 0.75, lw + fs * 1.2, fs * 1.5, fs * 0.75);
      g.fill();
      g.fillStyle = sinceMilestone < 0.4 ? '#ffffff' : INK;
      g.fillText(label, sx, sy + fs * 0.04);
      if (best) {
        g.font = `500 ${Math.round(fs * 0.7)}px "JetBrains Mono", ui-monospace, monospace`;
        g.fillStyle = INK;
        g.globalAlpha = 0.6;
        g.fillText(`REC ${pad5(best)}`, sx, sy + fs * 1.3);
        g.globalAlpha = 1;
      }

      // pops: words that jump out and float away
      g.textAlign = 'center';
      for (const p of pops) {
        const age = (clock - p.born) / 0.9;
        if (age >= 1) continue;
        const k = age < 0.15 ? age / 0.15 : 1;
        g.globalAlpha = 1 - Math.max(0, age - 0.6) / 0.4;
        g.font = font(800, S * p.size * (0.6 + 0.4 * k));
        g.fillStyle = p.color;
        g.fillText(p.text, p.x * S, (p.y - age * 0.06) * S);
      }
      g.globalAlpha = 1;

      // a white card for the words at the start and after a hit
      const card = (y0: number, y1: number) => {
        g.fillStyle = 'rgba(255, 255, 255, 0.94)';
        g.beginPath();
        g.roundRect(S * 0.1, y0 * S, S * 0.8, (y1 - y0) * S, S * 0.05);
        g.fill();
      };
      g.textBaseline = 'middle';
      if (run.over) {
        card(0.5, maker.held ? 0.86 : 0.78);
        g.fillStyle = INK;
        g.font = font(800, S * 0.085);
        g.fillText('Ahia!', S / 2, S * 0.585);
        g.fillStyle = '#6b6b67';
        g.font = font(400, S * 0.045);
        g.fillText(coarse ? 'Tocca per riprovare' : 'Spazio per riprovare', S / 2, S * 0.68);
        if (maker.held) {
          g.fillStyle = PURPLE;
          g.font = font(700, S * 0.045);
          g.fillText('I tuoi adesivi sono pronti ↓', S / 2, S * 0.77);
        }
      } else if (run.t < RUN.grace) {
        g.globalAlpha = Math.min(1, (RUN.grace - run.t) / 1.2);
        card(0.56, 0.8);
        g.fillStyle = INK;
        g.font = font(700, S * 0.05);
        g.fillText(coarse ? 'Tocca per far scendere Boo' : 'Premi spazio: Boo scende', S / 2, S * 0.64);
        g.fillStyle = '#6b6b67';
        g.font = font(400, S * 0.045);
        g.fillText('e schiva i lampadari', S / 2, S * 0.72);
        g.globalAlpha = 1;
      }
      g.restore();
    }

    let lastMilestoneAt = -9;
    let last = performance.now();
    let raf = 0;
    const tick = (now: number) => {
      const dt = Math.min((now - last) / 1000, 0.05); // a hidden tab does not jump ahead
      last = now;
      clock += dt;
      const wasOver = run.over;
      const wasDown = run.vy !== 0 || run.y > RUN.ceiling;
      step(run, dt);
      if (!run.over) wall += run.speed * dt * 0.5;

      // landing back on the ceiling: a squash
      if (wasDown && run.vy === 0 && run.y === RUN.ceiling) squash = -0.18;
      squash *= Math.exp(-dt * 9);

      // where Boo was, newest first, for the ghosting
      if (!run.over) {
        past.unshift({ y: run.y, tilt: Math.max(-0.3, Math.min(0.3, run.vy * 0.18)), at: clock });
        past = past.filter((p) => clock - p.at <= GHOSTING[GHOSTING.length - 1] + 0.05);
      }

      // a loose chandelier: announced the first time in a round; a little shake when it shatters
      for (const s of run.spikes) {
        if (!s.falls) continue;
        if (!warned && s.x < 0.92) {
          warned = true;
          pop('Questo cade: resta su!', 0.55, 0.5, FLAME, 0.055);
        }
        if (s.broken && !shattered.has(s)) {
          shattered.add(s);
          shake = Math.max(shake, 0.45);
          pop('Crash!', s.x + s.width / 2, RUN.floor - 0.1, INK, 0.06);
        }
      }

      // close shaves: how near each chandelier came while it was over Boo
      const booTop = run.y + RUN.booSize * 0.18;
      for (const s of run.spikes) {
        const over = s.x < RUN.booX + RUN.booSize && s.x + s.width > RUN.booX;
        if (s.falls) continue;
        if (over) shave.set(s, Math.min(shave.get(s) ?? 1, booTop - (RUN.ceiling + s.length)));
        else if (s.x + s.width <= RUN.booX && shave.has(s)) {
          if ((shave.get(s) ?? 1) < 0.035 && !run.over) pop('Che pelo!', RUN.booX + 0.2, run.y + 0.25, PURPLE, 0.06);
          shave.delete(s);
        }
      }

      // every 100 points a pop, and the record once it is beaten
      const sc = score(run);
      const m = Math.floor(sc / 100);
      if (!run.over && m > lastMilestone) {
        lastMilestone = m;
        lastMilestoneAt = clock;
        pop(`${m * 100}!`, 0.5, 0.42, INK, 0.11);
      }
      if (!run.over && toBeat > 0 && sc > toBeat && !beatenAt) {
        beatenAt = clock;
        pop('Nuovo record!', 0.5, 0.3, PURPLE, 0.08);
      }

      if (run.over && !wasOver) {
        keepBest(sc);
        shake = 1;
        play.over = true;
      }
      shake = Math.max(0, shake - dt / 0.35);
      draw();
      raf = requestAnimationFrame(tick);
    };
    play.over = false;
    raf = requestAnimationFrame(tick);

    return () => {
      cancelAnimationFrame(raf);
      ro.disconnect();
      window.removeEventListener('keydown', onKey);
      window.removeEventListener('pointerdown', onPointer);
      keepBest(score(run));
      play.over = false;
    };
  });
</script>

<div class="sheet game" role="img"
  aria-label="Minigioco mentre aspetti: {coarse ? 'tocca lo schermo' : 'premi spazio'} per far scendere Boo e schivare i lampadari. Record {shownBest}.">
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
