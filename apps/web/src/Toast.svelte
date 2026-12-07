<script lang="ts">
  /** The confirmation pill, hung on <body> so no moving parent shifts it. */
  import Icon from './Icon.svelte';
  import { toast } from './toaster.svelte';

  function portal(node: HTMLElement) {
    document.body.append(node);
    return { destroy: () => node.remove() };
  }
</script>

{#key toast.key}
  {#if toast.key}
    <div class="toast" role="status" use:portal>
      <Icon name={toast.icon} size={20} />
      <span class="words">{#each toast.text.split(' ') as w, i}{i ? ' ' : ''}<span style:--w={i}>{w}</span>{/each}</span>
    </div>
  {/if}
{/key}

<style>
  .toast {
    position: fixed; left: 50%; bottom: calc(24px + env(safe-area-inset-bottom)); translate: -50% 0; z-index: 10; display: flex; align-items: center; gap: 10px;
    padding: 14px 22px; border-radius: 9999px; background: var(--success); color: #fff; font-size: 16px; font-weight: 540; white-space: nowrap;
    animation: toast 2.6s cubic-bezier(0.2, 0.9, 0.25, 1.15) both;
  }
  .toast :global(svg) { animation: spin 0.5s 0.1s cubic-bezier(0.2, 0.9, 0.3, 1.3) both; }
  .words { white-space: pre; }
  .words span { display: inline-block; animation: up 0.5s calc(0.12s + var(--w) * 50ms) cubic-bezier(0.2, 0.9, 0.25, 1.2) both; }
  @keyframes up { from { transform: translateY(110%) rotate(8deg); opacity: 0; } }
  @keyframes spin { from { transform: scale(0) rotate(-120deg); } }
  @keyframes toast {
    0% { opacity: 0; transform: translateY(24px) scale(0.9); }
    14%, 82% { opacity: 1; transform: none; }
    100% { opacity: 0; transform: translateY(12px) scale(0.96); }
  }
  @media (prefers-reduced-motion: reduce) {
    .toast, .toast :global(svg), .words span { animation: none; }
  }
</style>
