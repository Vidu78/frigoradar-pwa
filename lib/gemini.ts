import { GoogleGenerativeAI, type GenerateContentRequest } from '@google/generative-ai';
import { segnala } from './segnala.js';
import { senzaCredito } from './geminiCredito.js';

// ponytail: variabile di modulo, vive quanto l'istanza della function. Con piu'
// istanze calde possono partire piu' avvisi nella stessa ora; il cruscotto ne
// manda comunque al massimo un'email all'ora. Niente tabella apposta.
let ultimoAvvisoCredito = 0;
const UN_ORA = 3_600_000;

// Ordine di preferenza: vince il primo che risponde, gli altri sono la rete.
// Verificato il 22/09/2026: sul piano gratuito gemini-3.6-flash ha una manciata
// di richieste al giorno e poi risponde 503 "high demand" a raffica, mentre
// 3.5-flash-lite continua a rispondere. Finche' la chiave non ha la fatturazione
// attiva conviene partire dal lite: e' anche il piu' economico a token.
// Con il billing attivo rimetti 'gemini-3.6-flash' in testa via env, senza deploy.
// gemini-3.6-flash-lite NON esiste: risponde 404.
const MODELLI = (process.env.GEMINI_MODELLI || [
  'gemini-3.5-flash-lite',
  'gemini-3.6-flash',
  'gemini-3.5-flash',
].join(',')).split(',').map(m => m.trim()).filter(Boolean);

// Errori che passano da soli: il primo modello riprova una volta, poi si cambia.
// Il 429 c'e': di solito e' il limite al minuto di un solo modello. Il credito
// finito lo riconosce prima senzaCredito().
const TRANSITORI = new Set([429, 500, 502, 503, 504]);
const ATTESA_MS = 1500;

export async function generaTesto(
  apiKey: string,
  request: GenerateContentRequest | string
): Promise<string> {
  const genAI = new GoogleGenerativeAI(apiKey);
  const esiti: string[] = [];

  for (const nome of MODELLI) {
    // Un modello appeso non deve tenere ferma la funzione: dopo 25 s si passa al prossimo
    const model = genAI.getGenerativeModel({ model: nome }, { timeout: 25_000 });
    const tentativi = nome === MODELLI[0] ? 2 : 1;
    for (let tentativo = 1; tentativo <= tentativi; tentativo++) {
      try {
        const t0 = Date.now();
        const result = await model.generateContent(request);
        // I token finiscono nel log: e' l'unico modo di sapere quanto costa
        // davvero una chiamata, i "pensieri" del modello si pagano come output.
        const u = result.response.usageMetadata;
        console.error(
          `Gemini ${nome}: ${Date.now() - t0}ms in=${u?.promptTokenCount ?? '?'} ` +
          `out=${u?.candidatesTokenCount ?? '?'} think=${(u as any)?.thoughtsTokenCount ?? 0}` +
          (esiti.length ? ` (dopo ${esiti.join(', ')})` : '')
        );
        await segnala({
          tipo: 'ai', modello: nome, in: u?.promptTokenCount ?? 0,
          out: (u?.candidatesTokenCount ?? 0) + ((u as any)?.thoughtsTokenCount ?? 0),
        });
        return result.response.text().trim();
      } catch (e: any) {
        const status: number | undefined = e?.status;
        esiti.push(`${nome}=${status ?? 'rete'}`);
        // Chiave senza credito: gli altri modelli usano la stessa chiave, inutile
        // provarli. Al titolare un avviso esplicito, all'utente "riprova piu' tardi".
        if (senzaCredito(e)) {
          const dettaglio = `${nome} ${status ?? 'rete'}: ${String(e?.message ?? '').slice(0, 200)}`;
          console.error(`Gemini senza credito: ${dettaglio}`);
          if (Date.now() - ultimoAvvisoCredito > UN_ORA) {
            ultimoAvvisoCredito = Date.now();
            await segnala({ tipo: 'errore', dove: 'gemini', messaggio: `GEMINI SENZA CREDITO: ricaricare la chiave (${dettaglio})` });
          }
          const err = new Error('Gemini senza credito') as Error & { aiOccupata?: boolean };
          err.aiOccupata = true;
          throw err;
        }
        // Chiave errata, prompt rifiutato, ecc.: insistere non serve.
        if (status !== undefined && status !== 404 && !TRANSITORI.has(status)) {
          await segnala({ tipo: 'errore', dove: 'gemini', messaggio: `${nome} ${status}: ${String(e?.message ?? '').slice(0, 300)}` });
          throw e;
        }
        if (status === 404) break;
        if (tentativo < tentativi) await new Promise(r => setTimeout(r, ATTESA_MS));
      }
    }
  }
  // Il riassunto finisce nel log: dice quale modello ha fatto cosa, senza
  // dover indovinare dal solo ultimo errore. Il flag dice al chiamante che
  // e' un guasto passeggero di Google, non una richiesta sbagliata: merita
  // "riprova tra poco", non "errore del server".
  await segnala({ tipo: 'errore', dove: 'gemini', messaggio: `nessun modello ha risposto (${esiti.join(', ')})` });
  const e = new Error(`Gemini non disponibile (${esiti.join(', ')})`) as Error & { aiOccupata?: boolean };
  e.aiOccupata = true;
  throw e;
}
