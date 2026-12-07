# Funny Sticker Generator

Web app gratuita e open source (MIT) di boostudio: carichi fino a 3 foto e ottieni un foglio di 9 adesivi
da scaricare (PNG, ZIP, formato WhatsApp e Telegram). Sorella di Cutting Mat Wallpaper: stesso design system,
stesso modo di usarla.

Il piano completo è in [PIANO.md](PIANO.md); come pubblicarla, passo passo: [PUBBLICAZIONE.md](PUBBLICAZIONE.md). Stato: **fase 7** completata: percorso completo, pensato prima di tutto per il telefono ("Salva nelle Foto"). Resta la pubblicazione (fase 8).

## Comandi

```
npm install
npm run dev          # http://localhost:5173
npm test             # core + server (Vitest)
npm run check        # tipi (svelte-check + tsc)
npm run build        # apps/web/dist
npm run test:visual  # Playwright sull'app compilata (in locale usa Microsoft Edge)
npx wrangler dev     # Worker in locale su :8787 (copia .dev.vars.example in .dev.vars); npm run dev gli passa /api
```

Requisiti: Node.js 24+.

## Struttura

```
packages/core/   TypeScript puro, senza interfaccia. Test: Vitest.
apps/web/        Svelte 5 (runes) + Vite.
apps/api/        Cloudflare Worker: solo POST /api/stickers.
wrangler.jsonc   un solo Worker: file statici di apps/web/dist + /api/stickers.
```

## Privacy

Foto e adesivi restano nel tuo browser. Quando premi "Crea", le foto vanno a OpenAI per disegnare gli adesivi.
Nessun tracker, nessun analytics, font self-hosted.
