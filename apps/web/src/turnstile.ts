/**
 * Cloudflare Turnstile (anti-bot), only when the site has a key (VITE_TURNSTILE_SITE_KEY at build time).
 * The script is loaded only when the visitor presses "Crea gli adesivi", never before.
 */
const SITE_KEY: string = import.meta.env.VITE_TURNSTILE_SITE_KEY ?? '';
const SCRIPT = 'https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit';

interface Turnstile {
  render(el: HTMLElement, o: Record<string, unknown>): string;
  remove(id: string): void;
}

let loading: Promise<Turnstile> | null = null;
function load(): Promise<Turnstile> {
  return (loading ??= new Promise((resolve, reject) => {
    const s = document.createElement('script');
    s.src = SCRIPT;
    s.async = true;
    s.onload = () => resolve((window as unknown as { turnstile: Turnstile }).turnstile);
    s.onerror = () => {
      loading = null;
      reject(new Error('turnstile'));
    };
    document.head.append(s);
  }));
}

/** A fresh token, or '' when the site has no key. */
export async function turnstileToken(): Promise<string> {
  if (!SITE_KEY) return '';
  const ts = await load();
  const box = document.createElement('div');
  box.style.cssText = 'position:fixed;bottom:0;right:0;z-index:60';
  document.body.append(box);
  try {
    return await new Promise<string>((resolve, reject) => {
      const id = ts.render(box, {
        sitekey: SITE_KEY,
        appearance: 'interaction-only',
        callback: (token: string) => resolve(token),
        'error-callback': () => reject(new Error('turnstile')),
      });
      void id;
    });
  } finally {
    box.remove();
  }
}
