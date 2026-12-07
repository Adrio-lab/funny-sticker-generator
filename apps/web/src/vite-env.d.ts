/// <reference types="svelte" />
/// <reference types="vite/client" />

interface ImportMetaEnv {
  /** Cloudflare Turnstile site key (public); empty → no anti-bot check */
  readonly VITE_TURNSTILE_SITE_KEY?: string;
}
