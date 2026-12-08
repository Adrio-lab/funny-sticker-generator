/**
 * The sticker prompts, one per style. The page sends only a style id (see @fsg/core styles):
 * no text from the visitor ever reaches the model.
 *
 * Every prompt = the look of its style + the same sheet rules, which the automatic cutting needs
 * (a white die-cut border, nothing touching another sticker or the edge of the sheet, each sticker inside its own
 * cell of the 3×3 grid: the model sometimes draws tall subjects on two rows instead).
 */
import { type StyleId, styleOf } from '@fsg/core';

const LOOK: Record<StyleId, string> = {
  // the meme prompt of Cutting Mat Wallpaper, unchanged
  meme: `Crea un pacchetto di adesivi in stile meme a partire dalle immagini allegate, reinterpretandole con 😎😛💕🚀🥳. Usa espressioni esagerate tipiche delle reazioni online, tra cui pianto, confusione, shock, aria compiaciuta, sguardi di traverso e incredulità impassibile, con pose goffe, texture effetto ritaglio in stile lo-fi e umorismo assurdo.`,
  cartoon: `Crea un pacchetto di adesivi in stile cartoon a partire dalle immagini allegate, reinterpretandole come personaggi di un cartone animato moderno. Usa linee di contorno pulite e decise, colori pieni e brillanti con ombreggiature semplici, proporzioni leggermente esagerate (testa grande, mani espressive) ed espressioni chiare: felice, sorpreso, arrabbiato, innamorato, assonnato, entusiasta.`,
  kawaii: `Crea un pacchetto di adesivi in stile kawaii a partire dalle immagini allegate, reinterpretandole in versione tenerissima. Usa proporzioni chibi (testa grande, corpo piccolo), occhi grandi e lucidi, guance rosate, colori pastello morbidi e piccoli dettagli come cuoricini, stelline e brillantini vicino al soggetto. Espressioni dolci: sorriso, imbarazzo, sonno, entusiasmo, lacrimuccia, saluto.`,
  retro: `Crea un pacchetto di adesivi in stile retrò anni '70 a partire dalle immagini allegate, reinterpretandoli come vecchie illustrazioni stampate. Usa una palette calda e sbiadita (senape, arancio bruciato, verde oliva, marrone, crema), una leggera grana da stampa, contorni morbidi e pose da cartolina vintage, con espressioni ironiche: occhiolino, pollice in su, sorpresa, aria rilassata, risata, sguardo da duro.`,
};

const SHEET_RULES = `Crea un unico foglio di adesivi quadrato (1:1) e trasparente con esattamente nove adesivi distinti disposti in una griglia 3×3: tre righe e tre colonne, tre adesivi per riga. Immagina il foglio diviso in nove celle quadrate uguali: ogni adesivo sta tutto dentro la sua cella, centrato, e non è più alto né più largo di circa l'80% della cella (i soggetti alti o lunghi, come un animale con chi lo cavalca, vanno rimpiccioliti o inquadrati più da vicino, mai allungati sulla riga sotto). Ognuno ha un'espressione, una posa o una reazione diversa. Separa gli adesivi con ampi spazi completamente trasparenti. Senza sfondo, ombre o elementi sovrapposti.

Ogni adesivo ha un bordo bianco spesso e uniforme che ne segue la sagoma, come un vero adesivo fustellato. Nessun adesivo tocca un altro adesivo o i bordi del foglio.`;

/** The full prompt for a style; anything unknown gets the default (meme). */
export const stickerPrompt = (style: unknown): string => `${LOOK[styleOf(style)]}\n\n${SHEET_RULES}`;
