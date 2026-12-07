<script lang="ts">
  /** Last step: the moment. Pick a format, download (or save to Photos), share the site, donations at the bottom. */
  import { type ExportFormat, WHATSAPP_MIN_PACK } from '@fsg/core';
  import { onMount } from 'svelte';
  import { files } from '../files.svelte';
  import Icon from '../Icon.svelte';
  import { canShareFiles, canWriteWebp, download, isIos, isPhone, shareFiles, sheetFile, stickerFiles, zipFiles } from '../export';
  import { app, go } from '../state.svelte';
  import { toast } from '../toaster.svelte';

  let webp = $state(true);
  let busy = $state(false);
  let error = $state('');
  let confirm: HTMLDialogElement;

  onMount(() => {
    canWriteWebp().then((ok) => {
      webp = ok;
      if (!ok && format === 'whatsapp') app.format = 'telegram';
    });
  });

  const OPTIONS: { id: ExportFormat; label: string }[] = [
    { id: 'original', label: 'Originale' },
    { id: 'whatsapp', label: 'WhatsApp' },
    { id: 'telegram', label: 'Telegram' },
  ];
  const options = $derived(OPTIONS.filter((o) => webp || o.id !== 'whatsapp'));
  /** not chosen yet: WhatsApp on a phone, the original elsewhere */
  const suggested: ExportFormat = isPhone() ? 'whatsapp' : 'original';
  const format = $derived<ExportFormat>(app.format ?? (suggested === 'whatsapp' && !webp ? 'telegram' : suggested));

  const chosen = $derived(new Set(app.selected));
  const n = $derived(files.stickers.filter((s) => chosen.has(s.id)).length);
  const phone = isPhone();
  const ios = isIos();
  const mainLabel = $derived(phone ? (ios ? 'Salva nelle Foto' : 'Condividi') : n === 1 ? 'Scarica adesivo' : `Scarica ${n} adesivi`);

  async function save() {
    if (busy || !n) return;
    busy = true;
    error = '';
    try {
      const list = await stickerFiles(files.stickers, chosen, format);
      if (canShareFiles(list)) {
        try {
          if (await shareFiles(list)) toast.show(ios ? 'Salvati nelle Foto' : 'Adesivi condivisi');
          return;
        } catch {
          /* the share sheet refused these files: a download instead */
        }
      }
      download(list.length === 1 ? list[0] : await zipFiles(list));
      toast.show(list.length === 1 ? 'Adesivo scaricato' : 'Adesivi scaricati', 'download');
    } catch {
      error = 'Non riesco a preparare i file: riprova.';
    } finally {
      busy = false;
    }
  }

  function saveSheet() {
    if (!files.sheet) return;
    download(sheetFile(files.sheet));
    toast.show('Foglio scaricato', 'download');
  }

  async function copy(text: string, done: string, icon = 'link') {
    try {
      await navigator.clipboard.writeText(text);
    } catch {
      prompt('Copia', text);
    }
    toast.show(done, icon);
  }

  async function wipe() {
    confirm.close();
    await files.clear();
    app.selected = [];
    app.format = null;
    app.intro = true;
    app.step = 0;
  }

  const word = 'Pronti';

  // donations: discreet, at the very bottom
  const BTC_ADDRESS = 'bc1q2exrwr8x0c4e970vveanxsz5rn2vhr8wjwe462';
  const PAYPAL = 'https://www.paypal.me/adrianolopizzo';
</script>

<h1 class="kinetic" aria-label={word}>
  {#each word.split('') as ch, i}<span style:--i={i} aria-hidden="true">{ch}</span>{/each}
  <span class="tick" aria-hidden="true"><Icon name="check" size={30} /></span>
</h1>

<div class="seg wide" role="radiogroup" aria-label="Formato">
  {#each options as o (o.id)}
    <label class:on={format === o.id}>
      <input type="radio" name="format" value={o.id} checked={format === o.id} onchange={() => (app.format = o.id)} />{o.label}
    </label>
  {/each}
</div>
<p class="what">
  {#if format === 'original'}PNG trasparenti, alla misura in cui sono nati.
  {:else if format === 'whatsapp'}WebP 512 × 512, sotto i 100 KB: pronti per un pacchetto WhatsApp.
  {:else}PNG con il lato lungo di 512 px, come vuole Telegram.{/if}
</p>
{#if format === 'whatsapp' && n < WHATSAPP_MIN_PACK}
  <p class="notice">WhatsApp vuole almeno {WHATSAPP_MIN_PACK} adesivi in un pacchetto: scegline altri o usa Telegram.</p>
{/if}
{#if error}<p class="notice" role="alert">{error}</p>{/if}

<button class="next with-icon" onclick={save} disabled={busy || !n}>
  <Icon name="download" size={22} />{busy ? 'Li preparo…' : mainLabel}
</button>
<button class="ghost" onclick={saveSheet} disabled={!files.sheet}>Scarica il foglio intero</button>
<div class="links">
  <button class="text" onclick={() => go(0)}>Crea altri adesivi</button>
  <button class="text" onclick={() => copy(location.origin + '/', 'Link copiato')}>Copia link</button>
</div>

<div class="bottom">
  <div class="donate">
    <button class="coin" onclick={() => copy(BTC_ADDRESS, 'Indirizzo BTC copiato correttamente', 'copy')}
      aria-label="Copia l'indirizzo Bitcoin per una donazione" title="Dona in Bitcoin">
      <Icon name="btc" size={20} />
    </button>
    <a class="coin" href={PAYPAL} target="_blank" rel="noopener noreferrer" aria-label="Dona con PayPal" title="Dona con PayPal">
      <Icon name="paypal" size={20} />
    </a>
  </div>
  <button class="text wipe" onclick={() => confirm.showModal()}>Cancella tutto</button>
</div>

<dialog bind:this={confirm} onclick={(e) => e.target === confirm && confirm.close()} aria-label="Cancella tutto">
  <h2>Cancello tutto?</h2>
  <p>Tolgo da questo browser le foto, il foglio e gli adesivi. Non si possono recuperare.</p>
  <div class="row">
    <button class="primary grow" onclick={wipe}>Cancella</button>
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

  .what { margin: -6px 0 0; font-size: 14px; font-weight: 330; line-height: 1.4; color: var(--muted); }
  .with-icon { display: flex; align-items: center; justify-content: center; gap: 10px; }
  .links { display: flex; justify-content: space-between; gap: 12px; flex-wrap: wrap; }
  .bottom { display: grid; justify-items: center; gap: 6px; margin-top: 8px; }
  .wipe { justify-self: center; font-size: 13px; color: var(--muted); }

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

  .seg, .what, .next, .ghost, .links, .bottom { animation: rise 0.55s 0.5s cubic-bezier(0.2, 0.8, 0.2, 1) both; }
  .next { animation-delay: 0.6s; }
  .ghost, .links { animation-delay: 0.68s; }
  .bottom { animation-delay: 0.8s; }

  @keyframes up { from { transform: translateY(110%) rotate(8deg); opacity: 0; } }
  @keyframes spin { from { transform: scale(0) rotate(-120deg); } }
  @keyframes draw { to { stroke-dashoffset: 0; } }
  @keyframes rise { from { opacity: 0; transform: translateY(14px); } }
  @keyframes zoom { from { transform: scale(0.85); opacity: 0; } }
  @media (prefers-reduced-motion: reduce) {
    .kinetic span, .tick, .seg, .what, .next, .ghost, .links, .bottom, dialog[open] { animation: none !important; }
    .tick :global(path) { animation: none; stroke-dashoffset: 0; }
  }
</style>
