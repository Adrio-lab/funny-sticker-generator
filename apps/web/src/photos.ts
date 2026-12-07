/**
 * The visitor's photos, page side: any image the browser can open becomes a PNG (or WebP if too heavy)
 * of at most 1024 px on the long side, enough for the model, cheaper and faster to send.
 * Prepared as soon as they are picked, so "Crea" sends them at once.
 */
import type { Photo } from './files.svelte';

export const MAX_PHOTOS = 5;
const SEND_MAX = 1024;
const SEND_MAX_BYTES = 3.8 * 1024 * 1024;

export class PhotoError extends Error {}

export async function prepareImage(file: File): Promise<Blob> {
  let bitmap: ImageBitmap;
  try {
    bitmap = await createImageBitmap(file);
  } catch {
    throw new PhotoError(`Non riesco ad aprire “${file.name}”: usa una foto PNG, JPG o WebP.`);
  }
  const k = Math.min(1, SEND_MAX / Math.max(bitmap.width, bitmap.height));
  const w = Math.max(1, Math.round(bitmap.width * k));
  const h = Math.max(1, Math.round(bitmap.height * k));
  const canvas = new OffscreenCanvas(w, h);
  canvas.getContext('2d')!.drawImage(bitmap, 0, 0, w, h);
  bitmap.close();
  let blob = await canvas.convertToBlob({ type: 'image/png' });
  if (blob.size > SEND_MAX_BYTES) blob = await canvas.convertToBlob({ type: 'image/webp', quality: 0.9 });
  return blob;
}

let counter = 0;
export const newId = () => `${Date.now().toString(36)}-${(counter++).toString(36)}`;

/**
 * Adds files to the photos (at most MAX_PHOTOS). Returns the new list and the first error to show, if any:
 * a file that cannot be opened is skipped, the others are kept.
 */
export async function addPhotos(current: Photo[], picked: File[]): Promise<{ list: Photo[]; error: string }> {
  const list = [...current];
  let error = '';
  const images = picked.filter((f) => f.type.startsWith('image/') || /\.(heic|heif)$/i.test(f.name));
  if (picked.length && !images.length) error = 'Questi file non sono foto: usa PNG, JPG o WebP.';
  for (const file of images) {
    if (list.length >= MAX_PHOTOS) {
      error ||= `Al massimo ${MAX_PHOTOS} foto: le altre le ho lasciate fuori.`;
      break;
    }
    try {
      list.push({ id: newId(), name: file.name, blob: await prepareImage(file) });
    } catch (e) {
      error ||= e instanceof PhotoError ? e.message : `Non riesco ad aprire “${file.name}”.`;
    }
  }
  return { list, error };
}
