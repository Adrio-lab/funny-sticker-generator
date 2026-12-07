<script lang="ts">
  /**
   * Last step, kept simple: one black button (phone: the transparent PNGs straight to Photos; computer: a ZIP),
   * one "Condividi" under it (the same PNGs, to any app: a sticker maker can turn them into a WhatsApp pack;
   * a web page cannot make one itself), then small things at the bottom: the whole sheet, donations, "Ricomincia".
   */
  import { files } from '../files.svelte';
  import Icon from '../Icon.svelte';
  import { canShareFiles, download, isIos, isPhone, originalFiles, shareFiles, sheetFile, zipFiles } from '../export';
  import { app } from '../state.svelte';
  import { toast } from '../toaster.svelte';

  const phone = isPhone();
  const ios = isIos();
  const GALLERY = ios ? 'Salva nelle Foto' : 'Salva nella Galleria';

  let busy = $state(false);
  let error = $state('');
  /** which button needs a second tap (Safari wants the share right after a tap; files were not ready yet) */
  let again = $state<'' | 'photos' | 'share' | 'sheet'>('');
  let confirm: HTMLDialogElement;
  let howto: HTMLDialogElement;

  const chosen = $derived(new Set(app.selected));
  const n = $derived(files.stickers.filter((s) => chosen.has(s.id)).length);
  /** "Condividi" only on a phone with a share sheet for files (on a computer the download is the way) */
  const canShare = phone && typeof navigator !== 'undefined' && typeof navigator.canShare === 'function';

  /** share sheet where there is one, download elsewhere (several files → one ZIP) */
  async function deliver(list: File[], which: 'photos' | 'share' | 'sheet', done: string) {
    error = '';
    if (canShareFiles(list)) {
      try {
        const r = await shareFiles(list);
        again = r === 'again' ? which : '';
        if (r === 'shared') toast.show(done);
        return;
      } catch {
        /* the share sheet refused these files: a download instead */
      }
    }
    again = '';
    download(list.length === 1 ? list[0] : await zipFiles(list));
    toast.show(list.length === 1 ? 'Adesivo scaricato' : 'Adesivi scaricati', 'download');
  }

  async function run(fn: () => Promise<void>) {
    if (busy) return;
    busy = true;
    try {
      await fn();
    } catch {
      error = 'Non riesco a preparare i file: riprova.';
    } finally {
      busy = false;
    }
  }

  /** phone: the originals, straight to Photos (no drawing, so the share sheet opens within the tap) */
  const toGallery = () => run(() => deliver(originalFiles(files.stickers, chosen), 'photos', ios ? 'Salvati nelle Foto' : 'Salvati nella Galleria'));
  /** computer: the originals in a ZIP */
  const toComputer = () => run(async () => {
    const list = originalFiles(files.stickers, chosen);
    download(list.length === 1 ? list[0] : await zipFiles(list));
    toast.show(list.length === 1 ? 'Adesivo scaricato' : 'Adesivi scaricati', 'download');
  });
  /** the transparent PNGs again, ready at once, so the share sheet opens within the tap */
  const toShare = () => run(() => deliver(originalFiles(files.stickers, chosen), 'share', 'Adesivi condivisi'));
  const theSheet = () => run(async () => { if (files.sheet) await deliver([sheetFile(files.sheet)], 'sheet', ios ? 'Foglio salvato nelle Foto' : 'Foglio salvato'); });

  const label = (base: string, which: typeof again) =>
    again === which ? (which === 'share' ? 'Tocca di nuovo per condividere' : 'Tocca di nuovo per salvare') : base;

  async function copy(text: string, done: string, icon = 'link') {
    try {
      await navigator.clipboard.writeText(text);
    } catch {
      prompt('Copia', text);
    }
    toast.show(done, icon);
  }

  /** "Ricomincia": from the landing screen, with nothing left in this browser */
  async function restart() {
    confirm.close();
    await files.clear();
    app.selected = [];
    app.format = null;
    app.intro = true;
    app.step = 0;
  }

  const word = 'Pronti';
  const BTC_ADDRESS = 'bc1q2exrwr8x0c4e970vveanxsz5rn2vhr8wjwe462';
  const PAYPAL = 'https://www.paypal.me/adrianolopizzo';
</script>

<h1 class="kinetic" aria-label={word}>
  {#each word.split('') as ch, i}<span style:--i={i} aria-hidden="true">{ch}</span>{/each}
  <span class="tick" aria-hidden="true"><Icon name="check" size={30} /></span>
</h1>

{#if error}<p class="notice" role="alert">{error}</p>{/if}

{#if phone}
  <button class="next with-icon" onclick={toGallery} disabled={busy || !n}>
    <Icon name="photo" size={22} />{label(GALLERY, 'photos')}
  </button>
  {#if ios}<p class="hint">Nel menu che si apre scegli “Salva {n === 1 ? 'immagine' : `${n} immagini`}”.</p>{/if}
{:else}
  <button class="next with-icon" onclick={toComputer} disabled={busy || !n}>
    <Icon name="download" size={22} />{busy ? 'Li preparo…' : n === 1 ? 'Scarica adesivo' : `Scarica ${n} adesivi`}
  </button>
{/if}

{#if canShare}
  <button class="ghost second with-icon" onclick={toShare} disabled={busy || !n}>
    <Icon name="sticker" size={20} />{label('Condividi', 'share')}
  </button>
  <button class="text howto-link" onclick={() => howto.showModal()}>Come farne un pacchetto WhatsApp</button>
{/if}

<div class="bottom">
  <button class="text sheet-link" onclick={theSheet} disabled={!files.sheet || busy}>{label('Scarica il foglio intero', 'sheet')}</button>
  <div class="donate">
    <button class="coin" onclick={() => copy(BTC_ADDRESS, 'Indirizzo BTC copiato correttamente', 'copy')}
      aria-label="Copia l'indirizzo Bitcoin per una donazione" title="Dona in Bitcoin">
      <Icon name="btc" size={20} />
    </button>
    <a class="coin" href={PAYPAL} target="_blank" rel="noopener noreferrer" aria-label="Dona con PayPal" title="Dona con PayPal">
      <Icon name="paypal" size={20} />
    </a>
  </div>
  <button class="text restart" onclick={() => confirm.showModal()}>Ricomincia</button>
</div>

<dialog bind:this={howto} onclick={(e) => e.target === howto && howto.close()} aria-label="Pacchetto WhatsApp">
  <h2>Un pacchetto per WhatsApp</h2>
  <p>Serve un’app per adesivi, come Sticker Maker: è lei che crea il pacchetto e lo aggiunge a WhatsApp.</p>
  <ol>
    <li>Tocca <b>Condividi</b> e scegli l’app per adesivi, se è nell’elenco.</li>
    <li>Se non c’è: <b>{GALLERY}</b>, poi nell’app crea un pacchetto e scegli gli adesivi dalla galleria.</li>
    <li>Nell’app tocca <b>Aggiungi a WhatsApp</b>. Servono almeno 3 adesivi.</li>
  </ol>
  <p class="aside">Un adesivo alla volta si può fare anche in WhatsApp: in una chat apri gli adesivi, tocca <b>+</b> e scegli l’immagine.</p>
  <div class="row">
    <button class="primary grow" onclick={() => howto.close()}>Ho capito</button>
  </div>
</dialog>

<dialog bind:this={confirm} onclick={(e) => e.target === confirm && confirm.close()} aria-label="Ricomincia">
  <h2>Ricominci da capo?</h2>
  <p>Tolgo da questo browser le foto, il foglio e gli adesivi. Se non li hai salvati, fallo prima.</p>
  <div class="row">
    <button class="primary grow" onclick={restart}>Ricomincia</button>
    <button class="ghost" onclick={() => confirm.close()}>Annulla</button>
  </div>
</dialog>

<style>
  /* kinetic type: each letter springs up from below its baseline, one after the other */
  .kinetic { display: flex; align-items: center; font-size: 56px; font-weight: 340; letter-spacing: -1.5px; line-height: 1; overflow: hidden; padding-bottom: 6px; }
  .kinetic span { display: inline-block; animation: up 0.7s calc(0.35s + var(--i) * 45ms) cubic-bezier(0.2, 0.9, 0.25, 1.2) both; }
  .tick {
    margin-left: 14px; width: 48px; height: 48px; border-radius: 9999px; background: var(--block-lime);
    display: inline-grid !important; place-items: center;
    animation: spin 0.6s 0.75s cubic-bezier(0.2, 0.9, 0.3, 1.3) both !important;
  }
  .tick :global(path) { stroke-dasharray: 40; stroke-dashoffset: 40; animation: draw 0.45s 1.05s ease-out forwards; }

  .hint { margin: -6px 0 0; font-size: 13px; font-weight: 330; line-height: 1.4; color: var(--muted); text-align: center; }
  .with-icon { display: flex; align-items: center; justify-content: center; gap: 10px; }
  .second { border: 1px solid var(--hairline); margin-top: -4px; }
  .sheet-link, .restart { justify-self: center; font-size: 14px; text-decoration: underline; text-underline-offset: 3px; }
  .restart { color: var(--muted); }
  .howto-link { justify-self: center; font-size: 13px; color: var(--muted); margin-top: -8px; }
  dialog ol { margin: 0; padding-left: 20px; display: grid; gap: 8px; font-size: 15px; font-weight: 330; line-height: 1.45; }
  dialog b { font-weight: 540; }
  dialog .aside { font-size: 14px; color: var(--muted); }
  .bottom { display: grid; justify-items: center; gap: 14px; margin-top: 12px; }

  .donate { display: flex; justify-content: center; gap: 10px; }
  .coin {
    width: 40px; height: 40px; padding: 0; display: grid; place-items: center; border-radius: 9999px;
    background: transparent; color: var(--muted); border: 1px solid var(--hairline); text-decoration: none;
    transition: color 0.2s, background 0.2s, transform 0.2s cubic-bezier(0.2, 0.8, 0.2, 1);
  }
  .coin:hover { color: var(--ink); background: var(--surface-soft); transform: translateY(-2px); }

  dialog {
    border: none; border-radius: 24px; padding: 24px; width: min(92vw, 420px); box-sizing: border-box;
    box-shadow: 0 20px 60px rgba(0, 0, 0, 0.2);
  }
  dialog[open] { display: grid; gap: 12px; animation: zoom 0.35s cubic-bezier(0.3, 1.3, 0.5, 1) both; }
  dialog::backdrop { background: rgba(0, 0, 0, 0.35); }
  dialog h2 { margin: 0; font-size: 22px; font-weight: 540; letter-spacing: -0.3px; }
  dialog p { margin: 0; font-size: 16px; font-weight: 330; line-height: 1.45; }
  .row { display: flex; gap: 10px; margin-top: 4px; }
  .grow { flex: 1; }

  .hint, .next, .second, .howto-link, .bottom { animation: rise 0.55s 0.6s cubic-bezier(0.2, 0.8, 0.2, 1) both; }
  .second, .howto-link { animation-delay: 0.7s; }
  .bottom { animation-delay: 0.8s; }

  @keyframes up { from { transform: translateY(110%) rotate(8deg); opacity: 0; } }
  @keyframes spin { from { transform: scale(0) rotate(-120deg); } }
  @keyframes draw { to { stroke-dashoffset: 0; } }
  @keyframes rise { from { opacity: 0; transform: translateY(14px); } }
  @keyframes zoom { from { transform: scale(0.85); opacity: 0; } }
  @media (prefers-reduced-motion: reduce) {
    .kinetic span, .tick, .hint, .next, .second, .howto-link, .bottom, dialog[open] { animation: none !important; }
    .tick :global(path) { animation: none; stroke-dashoffset: 0; }
  }
</style>
