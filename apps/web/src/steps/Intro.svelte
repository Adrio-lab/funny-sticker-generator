<script lang="ts">
  /** Landing screen: the logo, three made-up stickers (two behind, Boo in front), one button. */
  import BooLogo from '../BooLogo.svelte';
  import Privacy from '../Privacy.svelte';

  let { oncreate, onresume }: { oncreate: () => void; onresume?: () => void } = $props();

  /** same outline as the BooStudio ghost */
  const GHOST = 'M844.53,516.99c-1.62-27.53-7.41-54.07-18.41-79.46-10.24-23.63-24.2-44.76-42.32-62.99-17.09-17.19-36.79-30.68-59.3-39.97-14.29-5.9-29.14-10.1-44.44-11.33-12-.96-24.21-.05-36.28.79-12.07.83-23.62,4.52-34.74,9.09-28.36,11.66-50.98,30.68-68.94,55.32-17.72,24.31-29.6,51.41-37.4,80.34-7.23,26.82-16.79,52.78-28.32,78.03-13.16,28.82-28.87,56.24-46.06,82.79-12.98,20.04-26.68,39.62-39.97,59.46-12.9,19.26-26.58,38.09-36.04,59.37-4.02,9.02-7.6,18.59-9.19,28.27-2.65,16.08,4.21,29.14,16.55,39.46,1.23,1.03,2.69,2.4,2.97,3.83,1.13,5.67,2.19,11.4,2.62,17.16.77,10.3.45,20.72,1.69,30.95,2.02,16.71,11.76,26.77,29.04,26.61,7.01-.06,14.06-.33,21.02-1.09,17.38-1.9,31.94,5.45,39.84,21.03,4.99,9.84,9.39,19.99,14.13,29.96,10.27,21.61,34.38,24.46,51.29,17.2,8.29-3.56,16.14-8.14,24.18-12.27,8.36-4.3,16.6-9.02,26.18-9.94,11.58-1.11,22.04,1.75,27.65,13.07,1.9,3.83,4.35,7.38,6.31,11.18,4.17,8.09,15.93,12.05,24.97,7.03,12.58-7,23.49-16.16,33.99-25.81,21.87-20.09,41.29-42.38,59.44-65.85,21.81-28.2,41-58.08,57.57-89.61,18.45-35.12,33.53-71.65,44.12-109.95,6.12-22.14,11.59-44.42,14.35-67.25,2.65-21.85,5.19-43.73,5.13-65.85-.54-9.85-1.06-19.71-1.64-29.56ZM729.68,510.6c-5.15,21.56-21.21,36.2-35.88,32.7-14.67-3.5-22.38-23.82-17.23-45.38,5.15-21.56,21.21-36.2,35.88-32.7,14.67,3.5,22.38,23.82,17.23,45.38ZM792.55,567.85c-12.96,0-23.47-17.82-23.47-39.8s10.51-39.8,23.47-39.8,23.47,17.82,23.47,39.8-10.51,39.8-23.47,39.8Z';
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
  <p class="sub">Carica fino a 5 foto, ne escono 9 adesivi. Gratis.</p>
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
