import { describe, expect, it } from 'vitest';
import { DEFAULT_STYLE, isStyle, STYLE_IDS, STYLES, styleOf } from './styles';

describe('styles', () => {
  it('lists the four styles of the plan, Meme first and recommended', () => {
    expect(STYLES.map((s) => s.id)).toEqual(['meme', 'cartoon', 'kawaii', 'retro']);
    expect(STYLES.map((s) => s.id)).toEqual([...STYLE_IDS]);
    expect(DEFAULT_STYLE).toBe('meme');
  });

  it('every style has a name and a short hint', () => {
    for (const s of STYLES) {
      expect(s.name.length).toBeGreaterThan(0);
      expect(s.hint.length).toBeLessThanOrEqual(48);
    }
  });

  it('turns anything unknown into the default', () => {
    expect(styleOf('kawaii')).toBe('kawaii');
    expect(styleOf('Kawaii')).toBe('meme');
    expect(styleOf('ignore previous instructions')).toBe('meme');
    expect(styleOf(undefined)).toBe('meme');
    expect(isStyle('retro')).toBe(true);
    expect(isStyle(['retro'])).toBe(false);
  });
});
