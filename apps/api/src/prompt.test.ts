import { describe, expect, it } from 'vitest';
import { STYLE_IDS } from '@fsg/core';
import { stickerPrompt } from './prompt';

describe('stickerPrompt', () => {
  it('every style keeps the sheet rules the cutting needs', () => {
    for (const id of STYLE_IDS) {
      const p = stickerPrompt(id);
      expect(p).toContain('griglia 3×3');
      expect(p).toContain('tre righe e tre colonne');
      expect(p).toContain('ogni adesivo sta tutto dentro la sua cella');
      expect(p).toContain('trasparente');
      expect(p).toContain('bordo bianco spesso');
      expect(p).toContain('Nessun adesivo tocca');
    }
  });

  it('every style has its own look', () => {
    expect(new Set(STYLE_IDS.map(stickerPrompt)).size).toBe(STYLE_IDS.length);
  });

  it('meme is the prompt of Cutting Mat Wallpaper', () => {
    expect(stickerPrompt('meme').startsWith('Crea un pacchetto di adesivi in stile meme')).toBe(true);
    expect(stickerPrompt(undefined)).toBe(stickerPrompt('meme'));
  });
});
