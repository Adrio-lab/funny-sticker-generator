<script lang="ts">
  /** Line icons, drawn here (no icon font, no external files). */
  let { name, size = 24 }: { name: string; size?: number } = $props();
</script>

<svg width={size} height={size} viewBox="0 0 48 48" fill="none" stroke="currentColor" stroke-width="2.2"
  stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
  {#if name === 'copy'}
    <rect x="16" y="16" width="22" height="24" rx="3" />
    <path d="M32 16v-4a3 3 0 0 0-3-3H13a3 3 0 0 0-3 3v18a3 3 0 0 0 3 3h3" />
  {:else if name === 'btc'}
    <path d="M17 12h10a6 6 0 0 1 0 12H17zM17 24h12a6 6 0 0 1 0 12H17zM17 12v24M21 8v4M27 8v4M21 36v4M27 36v4" />
  {:else if name === 'paypal'}
    <path d="M16 38l5-28h10a7 7 0 0 1 0 14h-8l-3 14z" />
    <path d="M21 42l1.2-5" />
  {:else if name === 'back'}
    <path d="M28 12L16 24l12 12" />
  {:else if name === 'plus'}
    <path d="M24 12v24M12 24h24" />
  {:else if name === 'check'}
    <path d="M12 25l8 8 16-17" />
  {:else if name === 'download'}
    <path d="M24 8v24M14 23l10 10 10-10M10 40h28" />
  {:else if name === 'link'}
    <path d="M21 27a7 7 0 0 0 10 0l6-6a7 7 0 0 0-10-10l-2 2" />
    <path d="M27 21a7 7 0 0 0-10 0l-6 6a7 7 0 0 0 10 10l2-2" />
  {:else if name === 'close'}
    <path d="M14 14l20 20M34 14L14 34" />
  {:else if name === 'none'}
    <circle cx="24" cy="24" r="14" />
    <path d="M14 34l20-20" />
  {:else if name === 'photo'}
    <rect x="6" y="10" width="36" height="28" rx="4" />
    <circle cx="17" cy="20" r="3.5" />
    <path d="M6 33l11-9 8 7 6-5 11 9" />
  {:else if name === 'sticker'}
    <path d="M10 6h28a4 4 0 0 1 4 4v18L28 42H10a4 4 0 0 1-4-4V10a4 4 0 0 1 4-4z" />
    <path d="M42 28H32a4 4 0 0 0-4 4v10" />
  {:else if name === 'zoom'}
    <circle cx="21" cy="21" r="12" />
    <path d="M30 30l10 10" />
  {/if}
</svg>
