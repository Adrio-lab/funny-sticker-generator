/** Cuts a sheet into stickers away from the page (a 1024² sheet is a million pixels to label). */
import { cutSheet } from '@fsg/core';
import { cutPixels } from './cut';

self.onmessage = async (e: MessageEvent<Blob>) => {
  try {
    const pieces = await cutPixels(e.data, cutSheet);
    (self as unknown as Worker).postMessage({ ok: true, pieces });
  } catch (err) {
    (self as unknown as Worker).postMessage({ ok: false, message: String(err) });
  }
};
