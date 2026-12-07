<script lang="ts">
  /** The result, always in front: a square 3×3 sheet. Phase 0: nine empty dashed places. */
</script>

<div class="sheet" aria-label="Il foglio di adesivi" role="img">
  {#each Array(9) as _, i}<span style:--i={i}></span>{/each}
</div>

<style>
  .sheet {
    width: min(100% - 32px, 360px); aspect-ratio: 1; margin: 0 auto; box-sizing: border-box;
    background: var(--canvas); border-radius: 10px; box-shadow: 0 4px 16px rgba(0, 0, 0, 0.06);
    display: grid; grid-template-columns: repeat(3, 1fr); gap: 10px; padding: 14px;
  }
  span {
    border: 2px dashed var(--hairline); border-radius: 16px;
    animation: in 0.45s calc(var(--i) * 40ms) cubic-bezier(0.2, 0.8, 0.2, 1) both;
  }
  @keyframes in { from { opacity: 0; transform: scale(0.9); } }
  @media (prefers-reduced-motion: reduce) { span { animation: none; } }
</style>
