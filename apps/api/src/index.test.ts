import { describe, expect, it } from 'vitest';
import worker, { NOT_ACTIVE } from './index';

describe('worker', () => {
  it('says stickers are not active yet', async () => {
    const res = await worker.fetch(new Request('https://x/api/stickers', { method: 'POST' }));
    expect(res.status).toBe(503);
    expect(await res.json()).toEqual(NOT_ACTIVE);
  });

  it('answers 404 to anything else', async () => {
    const res = await worker.fetch(new Request('https://x/other'));
    expect(res.status).toBe(404);
  });
});
