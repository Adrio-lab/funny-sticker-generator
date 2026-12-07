# Funny Sticker Generator: piano di progetto

Seconda app della famiglia boostudio, sorella di Cutting Mat Wallpaper (CMW).
Fa **una cosa sola**: carichi fino a 5 foto, ottieni un foglio di 9 adesivi, li scarichi.
Riusa stack, design system, tono e regole del `MANUALE.md` di CMW: qui sono scritte solo le **differenze** e le
decisioni nuove. Dove questo piano tace, vale il manuale.

Indice

1. [Il prodotto](#1-il-prodotto)
2. [Cosa si riusa da CMW](#2-cosa-si-riusa-da-cmw)
3. [Percorso e schermate](#3-percorso-e-schermate)
4. [Formati di download](#4-formati-di-download)
5. [Architettura](#5-architettura)
6. [Server e costi](#6-server-e-costi)
7. [Dati, privacy, salvataggi](#7-dati-privacy-salvataggi)
8. [Design: cosa cambia](#8-design-cosa-cambia)
9. [Test](#9-test)
10. [Fasi di lavoro](#10-fasi-di-lavoro)
11. [Decisioni aperte](#11-decisioni-aperte)

---

## 1. Il prodotto

Web app gratuita e open source (MIT), boostudio.

- **Percorso in 4 passi**, preceduto dalla schermata d'ingresso:
  foto → stile → adesivi → download.
- **Il risultato sempre davanti**: in alto un foglio 3×3 che prima mostra le tue foto, poi si riempie degli adesivi veri.
- Da 1 a 5 foto (PNG, JPG, WebP, HEIC se il browser lo apre) → OpenAI crea un foglio quadrato di 9 adesivi
  fustellati con bordo bianco → il browser lo ritaglia in 9 PNG trasparenti.
- Scegli quali tenere (tutti scelti di default), guardali in grande, rigenera se non ti piacciono (entro i tetti).
- Download: un adesivo, tutti in ZIP, il foglio intero, formato **WhatsApp** e **Telegram**; su iPhone/iPad
  "Salva nelle Foto" e condivisione nativa.
- Tutto resta nel browser (IndexedDB); unica uscita dichiarata: le foto vanno a OpenAI quando premi "Crea".
- Donazioni discrete in fondo all'ultima schermata, come in CMW.

**Non fa** (di proposito): editor di adesivi, testo sugli adesivi, account, galleria pubblica, link di condivisione
con le impostazioni (non ci sono impostazioni che valga la pena condividere: si condivide il sito o i file).

---

## 2. Cosa si riusa da CMW

| Da CMW | Qui | Come |
|---|---|---|
| `packages/core/src/sheet.ts` (+ test) | ritaglio del foglio in adesivi | copia 1:1, è già puro e testato; da `mask.ts` serve solo il tipo `Pixels`, che sta in `pixels.ts` |
| `apps/api/src/handler.ts`, `quota.ts`, `prompt.ts`, `index.ts` (+ test) | Worker `/api/stickers` | copia; il prompt diventa una tabella di stili (§6) |
| `apps/web/src/stickers.ts` | `prepareImage`, `requestSheet` | copia; si aggiunge il ritaglio e i formati di uscita |
| `apps/web/src/idb.ts` | archivio dei file | copia |
| `sticker-state.svelte.ts` | stato degli adesivi | base per il nuovo `state.svelte.ts` |
| `steps/Stickers.svelte` | zona di caricamento, attesa con cerchio, vista grande | si spezza in `Photos`, `Result` e componenti |
| `steps/Done.svelte` | parola kinetic, toast, donazioni | copia e adatta |
| `app.css`, `Icon.svelte`, `BooLogo.svelte` | design system | copia, con `--muted` e `--success` promossi a token |
| `wizard.svelte.ts`, `App.svelte` | guscio (header, barra, card, `{#key step}`) | copia e semplifica |
| `.github/workflows/ci.yml`, `wrangler.jsonc` | CI e deploy | copia, cambiando nomi |

Non servono: solver del tappetino, livelli, zone, dispositivi/schermi, colori, logo, link di condivisione,
render worker, `drag.ts` (niente trascinamento: vedi §8).

**Scelta consigliata**: per ora **copiare** i file in un repository nuovo, non creare un pacchetto condiviso.
Due app, poco codice in comune (~1.000 righe), e un pacchetto `@boostudio/ui` costa più di quanto risparmia.
Si estrae quando nasce la terza app (vedi §11).

---

## 3. Percorso e schermate

```
Ingresso → 1 Foto → 2 Stile → 3 Adesivi → 4 Download
                                ↑ attesa dentro la schermata 3
```

Barra a 4 tacche. Indietro sempre a sinistra, non perde nulla. Una domanda per schermata, un solo pulsante nero
"Continua" in fondo.

### Anteprima (in alto, sempre)

Un **foglio quadrato 3×3** su `--canvas`, raggio 10, ombra leggera, largo fino a 360 px (non 880: è quadrato).

| Momento | Cosa mostra |
|---|---|
| Ingresso | tre adesivi d'esempio che fluttuano (animazione infinita ammessa solo qui) |
| Foto, prima del caricamento | 9 caselle tratteggiate vuote |
| Foto, dopo | le foto caricate ripetute nelle 9 caselle, ritagliate quadrate e un po' sbiadite ("da qui nasceranno") |
| Stile | le stesse caselle, con un esempio dello stile scelto al centro |
| Attesa | le caselle respirano in cascata (una volta per giro, non infinito: si ferma quando finisce) |
| Adesivi / Download | il foglio vero; gli adesivi non scelti sono a opacità .3 |

### Ingresso

- Titolo kinetic "Adesivi dalle tue foto", sottotitolo 16/330: "Carica fino a 5 foto, ne escono 9 adesivi. Gratis."
- Pulsante "Crea" (stesso `.next` di Continua).
- Se nel browser c'è un foglio precedente: link `.text` "Riprendi i tuoi adesivi" che salta al passo 3.

### 1. Foto: "Quali foto usiamo?"

- Zona di caricamento stile WeTransfer (identica a CMW): cerchio nero con "+", "Trascina o tocca",
  formati in 14/330. Accetta anche incolla (`paste`) da tastiera.
- Miniature quadrate con × bianca; tassello tratteggiato "+" finché < 5. Contatore "3 di 5".
- Foto preparate subito (`prepareImage`: lato lungo 1024 px) e salvate in IndexedDB.
- Errori in `.notice` crema: "Non riesco ad aprire "x.heic": usa una foto PNG, JPG o WebP."
- Riga privacy piccola sotto: "Quando premi Crea, le foto vanno a OpenAI per disegnare gli adesivi. Non le teniamo."
- **Consiglio** (blocco mint, una riga): "Funzionano meglio foto con un volto o un soggetto ben visibile."
- Continua disattivo con 0 foto.

### 2. Stile: "Che stile vuoi?"

- Tasselli 2×2 (come i dispositivi di CMW), ognuno con un adesivo d'esempio in `public/styles/` (per ora disegnati
  in SVG; da sostituire con esempi generati davvero, stessi nomi di file): **Meme** (il prompt di CMW), **Cartoon**, **Kawaii**, **Retrò**.
- "Meme" preselezionato con badge lime "consigliato" (stessa pillola del badge "questo").
- Passo facoltativo: "Salta" come `.text` (= Meme). Vedi §11 se si preferisce toglierlo.
- Continua → passo 3, e **la generazione parte da sola** (il tocco su Continua è il "Crea").

### 3. Adesivi: "I tuoi adesivi"

Tre stati nella stessa card:

1. **Attesa**: cerchio 148 px con percentuale (`1 − e^(−t/11)`, fermo al 97%), titolo "Creo i tuoi adesivi",
   frase che cambia ogni 6 s ("Esagero le espressioni…", "Ritaglio i bordi…", "Aggiungo un po' di assurdo…"),
   "circa 20 secondi". Pulsante `.text` "Annulla" (abort della fetch; la quota non viene scalata se OpenAI non risponde).
2. **Errore**: `.notice` con cosa è successo + cosa fare; pulsante `.primary` "Riprova"; le foto restano.
3. **Risultato**:
   - Griglia 3×3 di tasselli `--surface-soft` raggio 16, entrano con la "spunta/peel" in cascata (60 ms).
   - Ogni tassello è un **toggle** (checkbox vero, nascosto): scelto = bordo nero 2 px + pallino nero con spunta
     in alto a destra; non scelto = adesivo a opacità .35. Tutti scelti all'inizio.
   - Tocco lungo o pulsante lente (40 px, azione discreta) → vista grande in `<dialog>` con "Scarica questo".
   - Riquadro-domanda lilla: "9 adesivi scelti · Cambia selezione?" → tutto il riquadro alterna tutti/nessuno.
   - "Continua" (disattivo con 0 scelti).
   - `.text` "Rifalli" → nuova generazione con le stesse foto e lo stesso stile; sotto, 13/330 muted:
     "Te ne restano 2 per oggi." Il foglio precedente si sostituisce solo se il nuovo arriva.
   - Se il ritaglio trova meno di 9 pezzi, si mostrano quelli trovati con una riga: "Ne ho ritagliati 8."

### 4. Download: "Pronti"

> **Deciso il 2026-12-07: si usa soprattutto dal telefono.** Sul telefono il primo pulsante è sempre
> **"Salva nelle Foto"** (iPhone) / **"Salva nella Galleria"** (Android): manda i PNG trasparenti al menu di
> condivisione subito, dentro il tocco (Safari rifiuta una condivisione che arriva tardi; se succede il pulsante
> diventa "Tocca di nuovo per salvare"). WhatsApp e Telegram stanno sotto, nel riquadro "Per le chat", con i file
> preparati in anticipo. Sul computer resta il segmento a tre formati con lo ZIP. La vista grande salva il singolo
> adesivo nelle Foto. Il pulsante resta sopra la piega anche su 375 × 667.

- Parola kinetic "Pronti" con cerchio lime e spunta, il foglio che "atterra".
- **Segmento formato** (3 opzioni): **Originale** · **WhatsApp** · **Telegram** (vedi §4). Preselezione:
  WhatsApp se il dispositivo è un telefono, Originale altrimenti, con badge "questo".
- Pulsante `.next`: "Scarica 9 adesivi" (ZIP) o, se ne è scelto uno solo, "Scarica adesivo" (PNG/WebP).
  Su iPhone/iPad e Android: "Salva nelle Foto" / "Condividi" via `navigator.share({ files })`, con ZIP come riserva.
- `.ghost` "Scarica il foglio intero" (PNG trasparente quadrato).
- `.text` "Crea altri adesivi" → torna al passo 1 con le foto ancora lì.
- Toast verde "Adesivi scaricati" / "Salvati nelle Foto".
- In fondo: link del sito da copiare ("Copia link" → toast "Link copiato") e donazioni discrete (BTC, PayPal).

---

## 4. Formati di download

Tutti calcolati **nel browser**, dai 9 PNG ritagliati (mai dal foglio ridimensionato due volte).

| Formato | File | Regole |
|---|---|---|
| Originale | PNG trasparente, misura del ritaglio | nessun ridimensionamento |
| WhatsApp | WebP **512×512**, trasparente, **≤ 100 KB** | adesivo centrato con margine 16 px; se supera 100 KB si riprova con qualità più bassa (0,9 → 0,5); servono almeno 3 adesivi per un pacchetto (avviso se ne scegli meno) |
| Telegram | PNG con lato lungo **512**, l'altro ≤ 512 | niente margine; ≤ 512 KB |
| Foglio | PNG quadrato com'è arrivato | solo come file singolo |

Nomi dei file: `adesivo-01.png` … `adesivo-09.png`; ZIP `adesivi-AAAA-MM-GG.zip`.
ZIP con **fflate** (MIT, ~8 KB, senza compressione: i PNG sono già compressi).

La logica di misura (dove posare l'adesivo in 512×512, quale lato scalare) è pura e sta in `core/formats.ts`;
la codifica (OffscreenCanvas → `convertToBlob`) sta nel web. Safari vecchi che non codificano WebP:
si nasconde l'opzione WhatsApp e si mostra Telegram.

---

## 5. Architettura

```
packages/core/    TypeScript puro: sheet.ts + pixels.ts (ritaglio), formats.ts (misure 512), styles.ts (elenco stili),
                  state.ts (forma dei dati salvati, con default e scarto dei campi sconosciuti). Test: Vitest.
apps/web/         Svelte 5 (runes) + Vite.
  src/App.svelte           guscio: header, barra a tacche, anteprima, card con {#key step}
  src/state.svelte.ts      passo corrente, foto, stile, foglio, adesivi, scelte ($state) + salvataggio
  src/idb.ts               IndexedDB (foto, foglio, adesivi)
  src/stickers.ts          prepareImage, requestSheet, cutSheet → 9 Blob
  src/export.ts            WebP/PNG 512, ZIP, navigator.share
  src/cut.worker.ts        decodifica e ritaglio fuori dal thread principale (il foglio è ~1024² px)
  src/Sheet.svelte         l'anteprima 3×3
  src/steps/Intro|Photos|Style|Result|Done.svelte
  src/ui/Dropzone|Progress|Lightbox|Toast|Segment.svelte   (estratti da Stickers.svelte di CMW)
apps/api/         Cloudflare Worker: solo POST /api/stickers (OpenAI + quote nel Durable Object).
wrangler.jsonc    un Worker: file statici di apps/web/dist + /api/stickers.
```

Nome del pacchetto core: `@fsg/core`. Nome del Worker: `funny-sticker-generator`.

Stato salvato (localStorage, piccolo): `{ v: 1, step, style, selected: string[], format }`.
File (IndexedDB): `photos/*`, `sheet`, `stickers/*`. Ogni nuovo campo ha un default; i campi sconosciuti si scartano.

---

## 6. Server e costi

Uguale a CMW, con tre differenze:

1. **Stile nel modulo**: la pagina manda `style=meme|cartoon|kawaii|retro`; il server sceglie il prompt da una
   tabella in `prompt.ts`. **Mai** testo libero dal client nel prompt. Stile sconosciuto → `meme`.
   Ogni prompt mantiene le due righe che servono al ritaglio (bordo bianco spesso, niente che si tocca, sfondo trasparente).
2. **Tetti**: la generazione è tutta l'app, quindi i tetti vanno ripensati. Proposta di partenza:
   `DAILY_LIMIT_PER_VISITOR=3`, `DAILY_LIMIT_TOTAL=50` (≈ 1–1,5 $/giorno a qualità media), più il tetto di spesa
   sull'account OpenAI. Contatori in un Durable Object **separato** da quello di CMW (altro Worker, altra quota).
3. **Turnstile consigliato da subito** (gratis): qui l'API è l'unica cosa che fa l'app ed è il bersaglio ovvio.
   Widget invisibile nel passo 1, token inviato con le foto.

La risposta dice anche quanti fogli restano oggi (`x-remaining` nell'intestazione), per la riga "Te ne restano 2".

Segreti: `npx wrangler secret put OPENAI_API_KEY`, `npx wrangler secret put TURNSTILE_SECRET`;
in locale `.dev.vars` ignorato da git. Senza chiave il sito funziona e il passo 3 dice "Gli adesivi non sono ancora attivi."

---

## 7. Dati, privacy, salvataggi

- Foto, foglio e adesivi solo in IndexedDB; si chiude la scheda e si ritrova tutto ("Riprendi i tuoi adesivi").
- `.text` "Cancella tutto" in fondo al passo 4: svuota IndexedDB e localStorage (con conferma nel `<dialog>`).
- Il Worker non salva immagini né log con contenuti; tiene solo i contatori del giorno (visitatore = hash di IP + giorno).
- Nessun tracker, nessun analytics, font self-hosted (`@fontsource`).
- Pagina/sezione breve "Privacy" raggiungibile dal piè di pagina, in italiano parlato, 6–8 righe.

---

## 8. Design: cosa cambia

Token, tipografia, forme, icone, curve e durate: **identici** al manuale di CMW (§5–7). Differenze:

- **Colore del prodotto**: qui il protagonista sono gli adesivi colorati; l'interfaccia resta bianco/nero/pastello.
- **Niente trascinamento**: in CMW serviva per posare gli adesivi; qui la selezione è un toggle sul tassello.
  Principio 8 del manuale ("posizioni predisposte") non si applica.
- **Tassello-adesivo**: `--surface-soft`, raggio 16, rapporto 1:1, adesivo con `object-fit: contain` e padding 10 px;
  sotto l'adesivo un motivo a scacchi leggerissimo (`--hairline-soft`) **solo nella vista grande**, per far vedere
  che lo sfondo è trasparente.
- **Spunta di selezione**: cerchio nero 22 px con spunta bianca, entra con "rimbalzo" 0,25 s.
- **Anteprima quadrata** larga fino a 360 px (CMW: fino a 880 px).
- **Badge**: oltre a "questo" (riconosciuto) si usa "consigliato" (stessa pillola lime) per lo stile Meme.
- **Logo**: `BooLogo` uguale; favicon e icona nuove (un adesivo con l'angolo che si stacca).

Testi (tono di CMW): "Quali foto usiamo?", "Che stile vuoi?", "I tuoi adesivi", "Pronti".
Pulsanti: "Crea", "Continua", "Salta", "Rifalli", "Scarica 9 adesivi", "Salva nelle Foto", "Copia link", "Va bene".
Niente esclamativi, puntini veri (…), apostrofi tipografici (’).

---

## 9. Test

- **core (Vitest)**: test del ritaglio copiati da CMW + nuovi fogli d'esempio (adesivi che si toccano, coriandoli,
  meno di 9 pezzi); `formats.ts` (margini interi, lato lungo = 512, mai ingrandire oltre 512 se l'originale è piccolo?
  → sì, si ingrandisce: WhatsApp vuole 512 esatti); `state.ts` (default, campi sconosciuti scartati).
- **api (Vitest)**: test di CMW + stile sconosciuto → meme, testo libero ignorato, `x-remaining`.
- **web (Playwright)**: `/api/stickers` simulato con un foglio di prova in `tests/fixtures/sheet.png`.
  Si scaricano i file veri e se ne **misurano i pixel**: ZIP con 9 file; WebP 512×512, ≤ 100 KB, angoli trasparenti,
  margine 16 px rispettato; PNG Telegram con lato lungo 512. Più: percorso completo da tastiera,
  `prefers-reduced-motion`, ricarica della pagina a metà (niente si perde), errore 429 mostrato bene.
- **A mano prima di pubblicare**: una generazione vera dal sito pubblicato; importazione del WebP in WhatsApp
  (Android e iPhone) e del PNG in Telegram; "Salva nelle Foto" su un iPhone vero.

CI (`.github/workflows/ci.yml`): test, tipi, build e Playwright con Chromium a ogni push e pull request.

---

## 10. Fasi di lavoro

Ogni fase finisce con test verdi; un push su `main` è un deploy e si fa solo dopo un sì esplicito.

| # | Fase | Contenuto | Fatto quando |
|---|---|---|---|
| 0 | Scheletro ✓ | monorepo (workspaces), Svelte 5 + Vite + TS, Vitest, `app.css` e token, font, `Icon`, `BooLogo`, `wrangler.jsonc`, CI, `README`, `LICENSE` | `npm run dev` mostra la card vuota con lo stile di CMW; CI verde |
| 1 | Core ✓ | copia di `sheet.ts` con test (`Pixels` in `pixels.ts`); `formats.ts`, `styles.ts`, `state.ts` con test | `npm test` verde |
| 2 | Server ✓ | copia di handler/quota/prompt; tabella stili; `x-remaining`; Turnstile | test api verdi; `npx wrangler dev` risponde con chiave finta |
| 3 | Guscio ✓ | `App.svelte`, header, barra a 4 tacche, `{#key step}`, `state.svelte.ts`, IndexedDB, anteprima `Sheet` | si naviga tra 4 schermate vuote, si ricarica e si resta al passo giusto |
| 4 | Foto + Stile ✓ | Dropzone, miniature, incolla, preparazione, errori; tasselli stile con esempi | foto salvate e ritrovate dopo la ricarica |
| 5 | Adesivi ✓ | richiesta, attesa con cerchio, annulla, errori, ritaglio nel worker, griglia con toggle, vista grande, "Rifalli" | con il foglio di prova escono 9 adesivi selezionabili |
| 6 | Download ✓ | `export.ts` (PNG, WebP 512 ≤ 100 KB, Telegram, ZIP, foglio), `navigator.share`, toast, parola kinetic, donazioni, "Cancella tutto" | test Playwright sui file veri verdi |
| 7 | Rifinitura ✓ | movimento (curve del manuale), reduced-motion, accessibilità (§10 del manuale), testi, favicon, pagina privacy | controllo da tastiera e su telefono vero |
| 8 | Pubblicazione | Cloudflare Workers Builds, segreti, tetti, tetto di spesa OpenAI, Turnstile; generazione vera; prova WhatsApp/Telegram | sito online, `MANUALE.md` di questa app scritto |

Le fasi 1 e 2 sono indipendenti fra loro e dalla 3; 4–6 vanno in ordine.

---

## 11. Decisioni aperte

1. ~~**Passo "Stile"**~~ **Deciso (2026-12-07)**: si tiene. 4 stili (Meme, Cartoon, Kawaii, Retrò),
   Meme preselezionato con badge "consigliato", passo saltabile.
2. **Nome pubblico**: "Funny Sticker Generator" va bene per il repo; in italiano serve un nome per la pagina
   (es. "Adesivi Boo", "Fammi adesivo"). Indirizzo: `funny-sticker-generator.<account>.workers.dev` o un dominio.
3. **Tetti**: 3 per visitatore / 50 totali al giorno sono una proposta; dipende da quanto vuoi spendere al mese.
4. **Pacchetto condiviso**: copiare ora (consigliato) e creare `@boostudio/ui` alla terza app, oppure estrarlo subito
   anche da CMW?
5. **Stampa**: un PDF A4 con gli adesivi impaginati per carta adesiva sarebbe un buon "dopo", fuori da questa versione.
