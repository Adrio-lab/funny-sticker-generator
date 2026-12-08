import { describe, expect, it } from 'vitest';
import { difficulty, hits, newRun, reach, RUN, score, type Spike, step, tap } from './run';

const play = (seconds: number, r = newRun(), random = () => 0.5) => {
  for (let i = 0; i < seconds * 60; i++) step(r, 1 / 60, random);
  return r;
};

describe('Boo scende', () => {
  it('starts on the ceiling, with no spikes for the first 5 seconds', () => {
    const r = newRun();
    expect(r.y).toBe(RUN.ceiling);
    play(4.9, r);
    expect(r.spikes).toHaveLength(0);
    expect(r.over).toBe(false);
    play(0.2, r);
    expect(r.spikes.length).toBeGreaterThan(0);
  });

  it('a tap sends Boo down, and it floats back up to the ceiling by itself', () => {
    const r = newRun();
    tap(r);
    let lowest = r.y;
    for (let i = 0; i < 120; i++) {
      step(r, 1 / 60);
      lowest = Math.max(lowest, r.y);
    }
    expect(lowest - RUN.ceiling).toBeGreaterThan(0.4); // deep enough to pass under the longest spike
    expect(lowest + RUN.booSize).toBeLessThanOrEqual(RUN.floor);
    expect(r.y).toBe(RUN.ceiling);
  });

  it('a tap counts only from the ceiling (no taps in mid-air)', () => {
    const r = newRun();
    tap(r);
    play(0.2, r);
    const vy = r.vy;
    tap(r);
    expect(r.vy).toBe(vy);
  });

  it('the score grows evenly with time', () => {
    const r = play(3);
    expect(score(r)).toBe(30);
    play(3, r);
    expect(score(r)).toBe(60);
  });

  it('gets harder: faster, then spikes as close and long as they get', () => {
    const r = play(5);
    const early = r.speed;
    r.t = RUN.grace + 30;
    step(r, 1 / 60);
    expect(difficulty(r)).toBeCloseTo(0.5, 1);
    expect(r.speed).toBeGreaterThan(early);
    r.t = RUN.grace + 600;
    step(r, 1 / 60);
    expect(difficulty(r)).toBe(1);
    expect(r.speed).toBe(RUN.maxSpeed);
  });

  it('staying on the ceiling, the first spike ends the game; dipping under it does not', () => {
    const still = play(12);
    expect(still.over).toBe(true);

    // tap as each spike comes close: Boo lives on
    const r = newRun();
    for (let i = 0; i < 12 * 60 && !r.over; i++) {
      if (r.spikes.some((s) => s.x - (RUN.booX + RUN.booSize) < 0.12 && s.x + s.width > RUN.booX)) tap(r);
      step(r, 1 / 60, () => 0.5);
    }
    expect(r.over).toBe(false);
  });

  it('fair: with good timing even the longest, widest chandeliers at full speed can be passed', () => {
    const r = newRun();
    for (let i = 0; i < 120 * 60 && !r.over; i++) {
      // tap so that Boo is at its lowest (half a dip after the tap) when the chandelier is right above it
      const next = r.spikes.find((s) => s.x + s.width > RUN.booX);
      const lowestIn = RUN.kick / RUN.lift;
      if (next && !next.falls && next.x + next.width / 2 - (RUN.booX + RUN.booSize / 2) < r.speed * lowestIn) tap(r);
      step(r, 1 / 60, () => 0.999);
    }
    expect(r.over).toBe(false);
    expect(r.speed).toBe(RUN.maxSpeed);
  });

  it('a chandelier reaches down to its candles across its whole width, nothing past its edges', () => {
    const s = { x: 0.5, width: 0.1, length: 0.3 };
    expect(reach(s, 0.55)).toBeCloseTo(RUN.ceiling + 0.3);
    expect(reach(s, 0.505)).toBeCloseTo(RUN.ceiling + 0.3);
    expect(reach(s, 0.65)).toBe(0);
    const r = newRun();
    expect(hits(r, { x: RUN.booX, width: 0.1, length: 0.3 })).toBe(true);
    expect(hits(r, { x: 0.8, width: 0.1, length: 0.3 })).toBe(false);
    r.y = 0.6;
    expect(hits(r, { x: RUN.booX, width: 0.1, length: 0.3 })).toBe(false);
  });

  it('a loose chandelier falls past Boo if it stays up, and lands on Boo if it dips as usual', () => {
    const loose = (): Spike => ({ x: 1.02, width: 0.16, length: 0.3, falls: true, drop: 0 });
    const run = (dip: boolean) => {
      const r = newRun();
      r.t = RUN.grace + 20;
      r.gap = 99;
      const s = loose();
      r.spikes = [s];
      for (let i = 0; i < 5 * 60 && !r.over; i++) {
        if (dip && s.x + s.width / 2 - (RUN.booX + RUN.booSize / 2) < r.speed * (RUN.kick / RUN.lift)) tap(r);
        step(r, 1 / 60);
      }
      return { r, s };
    };
    const up = run(false);
    expect(up.r.over).toBe(false);
    expect(up.s.broken).toBe(true);
    expect(run(true).r.over).toBe(true);
  });

  it('loose chandeliers come only later in the game', () => {
    const r = newRun();
    const seen = (seconds: number) => {
      let any = false;
      for (let i = 0; i < seconds * 60; i++) {
        step(r, 1 / 60, () => 0.01);
        r.over = false; // keep going whatever happens: only the spawning matters here
        any ||= r.spikes.some((s) => s.falls);
      }
      return any;
    };
    expect(seen(RUN.grace + RUN.fallsAfter - 0.5)).toBe(false);
    expect(seen(5)).toBe(true);
  });
});
