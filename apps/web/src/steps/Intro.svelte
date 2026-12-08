<script lang="ts">
  /** Landing screen: the logo, three made-up stickers (two behind, Boo in front), one button. */
  import BooLogo from '../BooLogo.svelte';
  import Privacy from '../Privacy.svelte';

  let { oncreate, onresume }: { oncreate: () => void; onresume?: () => void } = $props();

  import { GHOST } from '../boo';
</script>

<section class="intro">
  <div class="brand"><BooLogo width={200} /></div>

  <div class="stage" aria-hidden="true">
    <!-- every sticker: its shape with a thick white die-cut border (the stroke, painted under the fill) -->
    <div class="sticker left" style:--bg="#F2B705">
      <svg viewBox="-12 -12 124 124">
        <g class="cut"><circle cx="50" cy="50" r="46" fill="#F2B705" /></g>
        <g fill="#1d1d1b"><ellipse cx="35" cy="40" rx="6" ry="9" /><ellipse cx="65" cy="40" rx="6" ry="9" /></g>
        <path d="M28 62q22 22 44 0" fill="none" stroke="#1d1d1b" stroke-width="6" stroke-linecap="round" />
      </svg>
    </div>
    <div class="sticker right" style:--bg="#E4572E">
      <svg viewBox="-12 -12 124 124">
        <g class="cut"><path d="M50 90C20 68 4 50 4 30A22 22 0 0 1 50 18a22 22 0 0 1 46 12c0 20-16 38-46 60z" fill="#E4572E" /></g>
        <path d="M24 30a10 10 0 0 1 10-10" fill="none" stroke="#fff" stroke-width="5" stroke-linecap="round" opacity="0.7" />
      </svg>
    </div>
    <div class="sticker front" style:--bg="#7B5CF0">
      <svg viewBox="-14 -14 156 156">
        <g class="cut"><rect x="0" y="0" width="128" height="128" rx="34" fill="#7B5CF0" /></g>
        <svg x="34" y="16" width="60" height="96" viewBox="343 323 503 650"><path fill="#fff" d={GHOST} /></svg>
      </svg>
    </div>
  </div>

  <h1>Adesivi dalle tue foto</h1>
  <p class="sub">Carica fino a 3 foto, ne escono 9 adesivi.</p>
  <button class="next create" onclick={oncreate}>Crea</button>
  {#if onresume}<button class="text resume" onclick={onresume}>Riprendi i tuoi adesivi</button>{/if}
  <div class="foot"><Privacy /></div>
</section>

<style>
  .intro {
    min-height: calc(100vh - env(safe-area-inset-top) - env(safe-area-inset-bottom));
    min-height: calc(100dvh - env(safe-area-inset-top) - env(safe-area-inset-bottom)); box-sizing: border-box; display: grid;
    grid-template-rows: 1fr auto auto auto auto auto auto; grid-template-columns: minmax(0, 1fr); justify-items: center; gap: 20px; padding: 24px 0 20px; overflow: hidden;
  }
  /* the logo sits a little above the centre of its space */
  .brand { align-self: center; margin-top: -6vh; animation: in 0.9s 0.05s cubic-bezier(0.2, 0.8, 0.2, 1) both; }

  /* three stickers: smiley and heart fanned out behind, Boo in front */
  .stage { position: relative; width: min(340px, 86vw); aspect-ratio: 340 / 230; margin: 8px 0 12px; animation: fade 1.2s 0.25s ease both; }
  .sticker { position: absolute; width: 38%; aspect-ratio: 1; }
  .sticker svg { display: block; width: 100%; height: 100%; overflow: visible; filter: drop-shadow(0 6px 10px rgba(0, 0, 0, 0.12)); }
  .cut :global(*) { stroke: #fff; stroke-width: 9; stroke-linejoin: round; paint-order: stroke; }
  .left { left: 4%; top: 6%; rotate: -12deg; animation: float 6s ease-in-out infinite; }
  .right { right: 4%; top: 2%; rotate: 11deg; animation: float 6s -2s ease-in-out infinite; }
  .front { width: 46%; left: 27%; top: 22%; rotate: -3deg; animation: float-front 6s -1s ease-in-out infinite; }
  /* the glow: the sticker's own colour, blurred, barely there, breathing */
  .sticker::before {
    content: ''; position: absolute; inset: 14%; border-radius: 50%; background: var(--bg);
    filter: blur(24px); opacity: 0.22; z-index: -1;
    animation: breathe 5s ease-in-out infinite;
  }
  .right::before { animation-delay: -1.7s; }
  .front::before { animation-delay: -3.4s; }

  h1 { text-align: center; padding: 0 24px; animation: in 0.8s 0.4s cubic-bezier(0.2, 0.8, 0.2, 1) both; }
  .sub { margin: -8px 0 4px; padding: 0 24px; text-align: center; font-size: 16px; font-weight: 330; line-height: 1.45; animation: in 0.8s 0.48s cubic-bezier(0.2, 0.8, 0.2, 1) both; }
  /* same width as "Continua" inside the step card, so every next button is the same button */
  .create { width: calc(min(100% - 32px, 460px) - 2 * clamp(20px, 5vw, 28px)); animation: in 0.8s 0.55s cubic-bezier(0.2, 0.8, 0.2, 1) both; }

  .foot { margin-top: -6px; animation: fade 1s 0.9s ease both; }
  .resume { justify-self: center; margin-top: -8px; animation: in 0.8s 0.65s cubic-bezier(0.2, 0.8, 0.2, 1) both; }

  @keyframes float { 50% { translate: 0 -4px; } }
  @keyframes float-front { 50% { translate: 0 -6px; } }
  @keyframes breathe { 0%, 100% { opacity: 0.14; transform: scale(0.94); } 50% { opacity: 0.32; transform: scale(1.04); } }
  @keyframes in { from { opacity: 0; transform: translateY(16px); } }
  @keyframes fade { from { opacity: 0; } }
  @media (prefers-reduced-motion: reduce) {
    .sticker, .sticker::before, .brand, .stage, h1, .sub, .create, .resume, .foot { animation: none; }
  }
</style>
