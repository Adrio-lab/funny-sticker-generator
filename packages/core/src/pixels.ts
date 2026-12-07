/** RGBA pixels, as the browser's ImageData gives them: pure data, so the same code runs in the page and in the tests. */
export interface Pixels { data: Uint8ClampedArray | Uint8Array; width: number; height: number }
