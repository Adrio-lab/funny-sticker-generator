<script lang="ts">
  /**
   * Last step: the moment. On a phone the stickers go straight to Photos (transparent PNG, through the share
   * sheet); WhatsApp and Telegram files come second. On a computer: pick a format, download a ZIP.
   * Donations, "Cancella tutto" and the privacy note at the bottom.
   */
  import { type ExportFormat, WHATSAPP_MIN_PACK } from '@fsg/core';
  import { onMount } from 'svelte';
  import { files } from '../files.svelte';
  import Icon from '../Icon.svelte';
  import { canShareFiles, canWriteWebp, download, isIos, isPhone, originalFiles, shareFiles, sheetFile, stickerFiles, zipFiles } from '../export';
  import Privacy from '../Privacy.svelte';
  import { app, go } from '../state.svelte';
  import { toast } from '../toaster.svelte';

  const phone = isPhone();
  const ios = isIos();
  const GALLERY = ios ? 'Salva nelle Foto' : 'Salva nella Galleria';

  let webp = $state(true);
  let busy = $state(false);
  let error = $state('');
  /** which button needs a second tap (Safari wants the share right after a tap; files were not ready yet) */
  let again = $state<'' | 'photos' | 'chat' | 'sheet'>('');
  let confirm: HTMLDialogElement;

  onMount(() => {
    canWriteWebp().then((ok) => (webp = ok));
  });

  const chosen = $derived(new Set(app.selected));
  const n = $derived(files.stickers.filter((s) => chosen.has(s.id)).length);

  // ---- formats: the computer shows all three; the phone only the chat ones (the originals go to Photos)
  const ALL: { id: ExportFormat; label: string }[] = [
    { id: 'original', label: 'Originale' },
    { id: 'whatsapp', label: 'WhatsApp' },
    { id: 'telegram', label: 'Telegram' },
  ];
  const options = $derived(ALL.filter((o) => (webp || o.id !== 'whatsapp') && (!phone || o.id !== 'original')));
  const format = $derived.by<ExportFormat>(() => {
    const want = app.format ?? (phone ? 'whatsapp' : 'original');
    return options.some((o) => o.id === want) ? want : options[0].id;
  });

  // ---- the chat files are drawn ahead, so a tap can open the share sheet at once
  let ready = $state.raw<{ key: string; list: File[] } | null>(null);
  const key = $derived(`${format}|${app.selected.join()}|${files.stickers.length}`);
  $effect(() => {
    const k = key;
    if (format === 'original' || !n) return;
    stickerFiles(files.stickers, chosen, format).then((list) => {
      if (k === key) ready = { key: k, list };
    }, () => {});
  });
  const filesFor = async (): Promise<File[]> =>
    format === 'original' ? originalFiles(files.stickers, chosen) : ready?.key === key ? ready.list : stickerFiles(files.stickers, chosen, format);

  /** share sheet on a phone, download elsewhere (several files → one ZIP) */
  async function deliver(list: File[], which: 'photos' | 'chat' | 'sheet', done: string) {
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
  const toChat = () => run(async () => deliver(await filesFor(), 'chat', 'Adesivi pronti da condividere'));
  const toComputer = () => run(async () => deliver(await filesFor(), 'chat', 'Adesivi scaricati'));
  const theSheet = () => run(async () => { if (files.sheet) await deliver([sheetFile(files.sheet)], 'sheet', ios ? 'Foglio salvato nelle Foto' : 'Foglio salvato'); });

  const label = (base: string, which: typeof again) => (again === which ? 'Tocca di nuovo per salvare' : base);
  const chatName = $derived(format === 'telegram' ? 'Telegram' : 'WhatsApp');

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
  const BTC_ADDRESS = 'bc1q2exrwr8x0c4e970vveanxsz5rn2vhr8wjwe462';
  const PAYPAL = 'https://www.paypal.me/adrianolopizzo';
</script>

<h1 class="kinetic" aria-label={word}>
  {#each word.split('') as ch, i}<span style:--i={i} aria-hidden="true">{ch}</span>{/each}
  <span class="tick" aria-hidden="true"><Icon name="check" size={30} /></span>
</h1>

{#if error}<p class="notice" role="alert">{error}</p>{/if}

{#if phone}
  <p class="what first">{n === 1 ? '1 adesivo' : `${n} adesivi`} · PNG trasparenti</p>
  <button class="next with-icon" onclick={toGallery} disabled={busy || !n}>
    <Icon name="photo" size={22} />{label(GALLERY, 'photos')}
  </button>
  {#if ios}<p class="hint">Nel menu che si apre scegli “Salva {n === 1 ? 'immagine' : `${n} immagini`}”.</p>{/if}

  <section class="chat" aria-label="Per le app di chat">
    <h2>Per le chat</h2>
    <div class="seg wide" role="radiogroup" aria-label="Formato">
      {#each options as o (o.id)}
        <label class:on={format === o.id}>
          <input type="radio" name="format" value={o.id} checked={format === o.id} onchange={() => (app.format = o.id)} />{o.label}
        </label>
      {/each}
    </div>
    <p class="what">{format === 'whatsapp' ? 'WebP 512 × 512, sotto i 100 KB.' : 'PNG con il lato lungo di 512 px.'}</p>
    {#if format === 'whatsapp' && n < WHATSAPP_MIN_PACK}
      <p class="notice">WhatsApp vuole almeno {WHATSAPP_MIN_PACK} adesivi in un pacchetto: scegline altri o usa Telegram.</p>
    {/if}
    <button class="ghost with-icon" onclick={toChat} disabled={busy || !n}>
      <Icon name="sticker" size={20} />{label(`Condividi per ${chatName}`, 'chat')}
    </button>
  </section>
{:else}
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
  <button class="next with-icon" onclick={toComputer} disabled={busy || !n}>
    <Icon name="download" size={22} />{busy ? 'Li preparo…' : n === 1 ? 'Scarica adesivo' : `Scarica ${n} adesivi`}
  </button>
{/if}

<button class="text sheet-link" onclick={theSheet} disabled={!files.sheet || busy}>{label('Scarica il foglio intero', 'sheet')}</button>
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
  <div class="foot">
    <Privacy />
    <span aria-hidden="true">·</span>
    <button class="text small-link" onclick={() => confirm.showModal()}>Cancella tutto</button>
  </div>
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
  .what.first { margin: -4px 0 -4px; font-family: var(--mono); font-size: 13px; letter-spacing: 0.4px; }
  .hint { margin: -6px 0 0; font-size: 13px; font-weight: 330; line-height: 1.4; color: var(--muted); text-align: center; }
  .with-icon { display: flex; align-items: center; justify-content: center; gap: 10px; }
  .chat { display: grid; gap: 12px; padding: 16px; border-radius: 16px; background: var(--surface-soft); margin-top: 4px; }
  .chat h2 { margin: 0; font-size: 15px; font-weight: 480; }
  .chat .seg { background: var(--canvas); }
  .chat .ghost { background: var(--canvas); border: 1px solid var(--hairline); }
  .chat .what { margin: -4px 0 0; }
  .sheet-link { justify-self: center; }
  .links { display: flex; justify-content: space-between; gap: 12px; flex-wrap: wrap; }
  .bottom { display: grid; justify-items: center; gap: 8px; margin-top: 8px; }
  .foot { display: flex; align-items: center; gap: 8px; color: var(--muted); font-size: 13px; }
  .foot :global(.text), .small-link { font-size: 13px; color: var(--muted); }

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

  .seg, .what, .hint, .next, .chat, .sheet-link, .links, .bottom { animation: rise 0.55s 0.5s cubic-bezier(0.2, 0.8, 0.2, 1) both; }
  .next { animation-delay: 0.6s; }
  .chat, .sheet-link, .links { animation-delay: 0.7s; }
  .bottom { animation-delay: 0.8s; }

  @keyframes up { from { transform: translateY(110%) rotate(8deg); opacity: 0; } }
  @keyframes spin { from { transform: scale(0) rotate(-120deg); } }
  @keyframes draw { to { stroke-dashoffset: 0; } }
  @keyframes rise { from { opacity: 0; transform: translateY(14px); } }
  @keyframes zoom { from { transform: scale(0.85); opacity: 0; } }
  @media (prefers-reduced-motion: reduce) {
    .kinetic span, .tick, .seg, .what, .hint, .next, .chat, .sheet-link, .links, .bottom, dialog[open] { animation: none !important; }
    .tick :global(path) { animation: none; stroke-dashoffset: 0; }
  }
</style>
