<script lang="ts">
  /** Stand-in for a step until its own screen arrives: its question and the same "Continua" as every step. */
  let { title, canNext, onnext }: { title: string; canNext: boolean; onnext: () => void } = $props();
</script>

<h1>{title}</h1>
<p class="soon">Questa schermata arriva nelle prossime fasi.</p>
<button class="next" onclick={onnext} disabled={!canNext}>Continua</button>

<style>
  .soon { margin: 0; font-size: 16px; font-weight: 330; line-height: 1.45; color: var(--muted); }
</style>
