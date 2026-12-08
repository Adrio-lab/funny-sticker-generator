# Pubblicazione (fase 8), passo passo

Si fa tutta dal browser, anche dal telefono. Tempo: circa 20 minuti.
Alla fine il sito è su `https://funny-sticker-generator.<tuo-account>.workers.dev` e ogni push su `main` lo aggiorna.

> **Le chiavi non vanno mai in chat, nel codice o in un file del repository.** Si incollano solo nei campi
> "Secret" di Cloudflare (o nel terminale con `npx wrangler secret put`, che non le mostra).

---

## 1. OpenAI: una chiave solo per questa app (5 minuti)

1. Apri **platform.openai.com** → in alto a sinistra il menu dei progetti → **Create project**.
   Nome: `funny-sticker-generator`.
2. Dentro il progetto: **Settings → Limits** (o **Budget**) → imposta un **tetto di spesa mensile**
   (per iniziare bastano 10–20 $: un foglio costa circa 0,02–0,03 $).
3. **API keys → Create new secret key**, progetto `funny-sticker-generator`, nome `cloudflare`.
4. **Copia la chiave** (inizia con `sk-`): OpenAI la mostra una volta sola. Tienila negli appunti per il passo 3.

Se Cutting Mat genera già adesivi, l’organizzazione è già verificata per i modelli di immagini: non serve altro.

---

## 2. Cloudflare: collegare il repository (10 minuti)

1. Apri **dash.cloudflare.com** con lo stesso account di Cutting Mat.
2. Menu **Workers & Pages** (sotto *Compute*) → **Create** (o *Create application*) → **Import a repository**.
3. Se chiede GitHub: autorizza l’accesso al repository **Adrio-lab/funny-sticker-generator**
   (basta questo repository, non serve dare accesso a tutti).
4. Scegli il repository e compila così:

   | Campo | Valore |
   |---|---|
   | Project name | `funny-sticker-generator` *(deve essere identico a `name` in `wrangler.jsonc`)* |
   | Production branch | `main` |
   | Build command | `npm run build` |
   | Deploy command | `npx wrangler deploy` |
   | Root directory / Path | lascia vuoto (`/`) |

5. Apri **Advanced settings → Build variables** e aggiungi:

   | Nome | Valore |
   |---|---|
   | `NODE_VERSION` | `24` |

6. **Deploy**. La prima build dura 2–3 minuti. Quando finisce, Cloudflare mostra l’indirizzo
   `funny-sticker-generator.<account>.workers.dev`.

Aprendolo, il sito funziona già fino al passo "I tuoi adesivi", dove risponde
*"Gli adesivi non sono ancora attivi."*: è giusto, manca la chiave.

Se la build fallisce: apri il log della build in Cloudflare e mandami le ultime righe (non contengono segreti).

---

## 3. Cloudflare: la chiave OpenAI come segreto (2 minuti)

1. **Workers & Pages → funny-sticker-generator → Settings → Variables and Secrets → Add**.
2. Tipo **Secret**, nome `OPENAI_API_KEY`, valore: la chiave copiata al passo 1. **Deploy** / **Save**.
3. Non serve rifare la build: il segreto vale da subito, e resta anche nelle pubblicazioni successive.

Ora "Crea gli adesivi" funziona davvero.

---

## 4. Facoltativo ma consigliato: Turnstile, contro i bot (5 minuti)

Protegge la generazione (che è l’unica cosa che costa) da chi la chiama in automatico.

1. Cloudflare → **Turnstile → Add widget**.
   - Nome: `funny-sticker-generator`
   - Hostname: `funny-sticker-generator.<account>.workers.dev` (più il dominio, se un giorno ne avrai uno)
   - Modalità: **Managed**
2. Cloudflare mostra due chiavi:
   - **Site key** (pubblica): **Workers & Pages → funny-sticker-generator → Settings → Build → Build variables**
     → aggiungi `VITE_TURNSTILE_SITE_KEY` = site key. Poi **Retry/Redeploy** l’ultima build
     (la site key entra nella pagina al momento della build).
   - **Secret key**: **Settings → Variables and Secrets → Add**, tipo **Secret**, nome `TURNSTILE_SECRET`.
3. Metti **prima** la site key (e rifai la build), **poi** il segreto: al contrario, per qualche minuto
   il server chiederebbe una verifica che la pagina non sa ancora fare.

---

## 4 bis. I tuoi dispositivi senza limite giornaliero (3 minuti)

Per provare l'app quanto vuoi, senza i 3 fogli al giorno e senza consumare quelli di tutti.

1. Inventa una chiave lunga e difficile (per esempio 4–5 parole a caso unite da trattini). Non scriverla nel codice né in chat.
2. Cloudflare → Worker → **Settings → Variables and Secrets → Add**, tipo **Secret**, nome `TESTER_KEY`, valore la tua chiave.
   (Oppure nel terminale: `npx wrangler secret put TESTER_KEY`.)
3. Su ogni tuo dispositivo apri **una volta** il sito con la chiave in fondo all'indirizzo:
   `https://funny-sticker-generator.lopizzoadriano.workers.dev/?tester=LA-TUA-CHIAVE`
   La pagina se la ricorda e la toglie subito dall'indirizzo. In basso a sinistra compare **Modalità prova**.
4. Per toglierla da un dispositivo: apri il sito con `?tester=off`.

- I fogli di prova hanno un tetto loro: **30 al giorno** (`DAILY_LIMIT_TESTER` in `wrangler.jsonc`), così una chiave
  finita in mani sbagliate non può far salire troppo il conto di OpenAI. Se succede, cambia il segreto: i dispositivi
  con la chiave vecchia tornano normali da soli (la pagina se ne accorge alla prima richiesta).
- Se la chiave è sbagliata, alla prima generazione la pagina la dimentica e la scritta sparisce.

## 5. Prova vera, da iPhone (5 minuti)

Apri l’indirizzo del sito in **Safari** sull’iPhone e controlla:

- [ ] La schermata d’ingresso si vede bene, niente sotto il notch o la barra in basso.
- [ ] Carichi 2–3 foto dalla galleria (anche HEIC, quelle normali dell’iPhone).
- [ ] Stile → **Crea gli adesivi** → il cerchio arriva in circa 20 secondi → 9 adesivi.
- [ ] Ultima schermata: **Salva nelle Foto** → nel menu **"Salva 9 immagini"** → sono nell’app Foto,
      con lo sfondo trasparente (in Foto si vede bianco o nero, è normale).
- [ ] Se il pulsante dice **"Tocca di nuovo per salvare"**, il secondo tocco salva. Dimmelo comunque:
      vuol dire che la preparazione è stata lenta e posso migliorarla.
- [ ] **Condividi** apre il menu con i PNG: c'è Sticker Maker (o un'altra app per adesivi) nell'elenco?
- [ ] Vista grande di un adesivo (la lente): attorno si vede la scacchiera grigia e il bordo bianco? **Salva nelle Foto** salva quello solo.
- [ ] Condividi → **Aggiungi alla schermata Home**: l’icona è il fantasmino viola.

Se qualcosa non va: uno screenshot e due parole bastano.

---

## Dopo

- Ogni push su `main` ripubblica il sito: si fa solo dopo un sì esplicito, come per Cutting Mat.
- Log in diretta: `npx wrangler tail funny-sticker-generator` (dal PC, dopo `npx wrangler login`).
- Tetti giornalieri (3 per visitatore, 50 per tutto il sito) in `wrangler.jsonc`, `vars`.
- Gli esempi degli stili (`apps/web/public/styles/*.svg`) sono disegni provvisori: con la chiave attiva
  conviene sostituirli con adesivi generati davvero (stessi nomi di file).
- Resta da decidere il **nome pubblico** (ora la pagina si chiama "Funny Sticker Generator").
