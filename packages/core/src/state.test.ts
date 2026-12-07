import { describe, expect, it } from 'vitest';
import { DEFAULT_SAVED, loadSaved } from './state';

describe('loadSaved', () => {
  it('gives the defaults for nothing or garbage', () => {
    for (const raw of [null, undefined, 'x', 42, [], [1, 2]]) expect(loadSaved(raw)).toEqual(DEFAULT_SAVED);
  });

  it('keeps a good save as it is', () => {
    const good = { v: 1, intro: false, step: 2, style: 'kawaii', selected: ['a', 'b'], format: 'whatsapp' };
    expect(loadSaved(good)).toEqual(good);
  });

  it('drops unknown fields and fixes wrong ones one by one', () => {
    expect(loadSaved({ intro: 'no', step: 7, style: 'gotico', selected: ['a', 3, '', 'a', 'b'], format: 'gif', extra: true })).toEqual({
      v: 1, intro: true, step: 3, style: 'meme', selected: ['a', 'b'], format: null,
    });
  });

  it('survives an older save without the newer fields', () => {
    expect(loadSaved({ step: 1 })).toEqual({ ...DEFAULT_SAVED, step: 1 });
  });

  it('keeps the selection short', () => {
    const many = Array.from({ length: 40 }, (_, i) => `s${i}`);
    expect(loadSaved({ selected: many }).selected).toHaveLength(12);
  });
});
