<script lang="ts">
  /** The privacy note: a small link, and a few plain lines in a dialog. */
  let dialog: HTMLDialogElement;
</script>

<button class="text privacy-link" onclick={() => dialog.showModal()}>Privacy</button>

<dialog bind:this={dialog} onclick={(e) => e.target === dialog && dialog.close()} aria-label="Privacy">
  <h2>Privacy</h2>
  <ul>
    <li>Le tue foto e i tuoi adesivi restano in questo browser: non li salviamo da nessuna parte.</li>
    <li>Solo quando premi “Crea gli adesivi” le foto vanno a OpenAI, che disegna il foglio. Non le teniamo noi.</li>
    <li>Il nostro server conta solo quanti fogli si fanno al giorno, con un codice che non risale al tuo indirizzo e cambia ogni giorno.</li>
    <li>Nessun tracker, nessuna pubblicità, nessun cookie di profilazione. I caratteri sono sul nostro sito.</li>
    <li>“Cancella tutto”, nell’ultima schermata, toglie ogni cosa da questo browser.</li>
  </ul>
  <button class="primary" onclick={() => dialog.close()}>Va bene</button>
</dialog>

<style>
  .privacy-link { font-size: 13px; color: var(--muted); }
  dialog {
    border: none; border-radius: 24px; padding: 24px; width: min(92vw, 420px); box-sizing: border-box;
    box-shadow: 0 20px 60px rgba(0, 0, 0, 0.2); color: var(--ink);
  }
  dialog[open] { display: grid; gap: 14px; animation: zoom 0.35s cubic-bezier(0.3, 1.3, 0.5, 1) both; }
  dialog::backdrop { background: rgba(0, 0, 0, 0.35); }
  h2 { margin: 0; font-size: 22px; font-weight: 540; letter-spacing: -0.3px; }
  ul { margin: 0; padding-left: 18px; display: grid; gap: 8px; font-size: 15px; font-weight: 330; line-height: 1.45; }
  @keyframes zoom { from { transform: scale(0.85); opacity: 0; } }
  @media (prefers-reduced-motion: reduce) { dialog[open] { animation: none; } }
</style>
