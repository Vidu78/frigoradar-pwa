import type { VercelRequest, VercelResponse } from '@vercel/node';
import { guard, consumaCredito, rimborsaCredito } from '../lib/guard.js';
import { generaTesto } from '../lib/gemini.js';
import { istruzioneLingua } from '../lib/lingua.js';

export default async function handler(req: VercelRequest, res: VercelResponse) {
  const utente = await guard(req, res);
  if (!utente) return;

  const { image, language, mode } = req.body; // base64 string
  
  if (!image) {
    return res.status(400).json({ error: 'Devi fornire l\'immagine in formato base64.' });
  }

  if (!(await consumaCredito(req, res, 'scan'))) return;

  try {
    const apiKey = process.env.GEMINI_API_KEY;
    if (!apiKey) {
      console.error("API Key mancante su Vercel!");
      return res.status(500).json({ error: "Configurazione server mancante (API Key non trovata)." });
    }

    // Rimuove l'eventuale intestazione data:image/jpeg;base64,
    const base64Data = image.replace(/^data:image\/\w+;base64,/, "");

    const imagePart = {
      inlineData: {
        data: base64Data,
        mimeType: "image/jpeg"
      }
    };

    const today = new Date().toISOString().split('T')[0];

    const prompt = `
AGISCI COME: Esperto di Visione Artificiale e OCR applicato al retail alimentare.
COMPITO: Analizza la foto fornita. Può essere la foto dell'intero prodotto o un dettaglio ravvicinato della data di scadenza. 

REGOLE IMPORTANTI DI TOLLERANZA E LETTURA:
1. DATA DI SCADENZA (TOLLERANZA MASSIMA):
   - Cerca qualsiasi stringa riconducibile a una scadenza (es. "Scad", "EXP", "Consumare entro", "B.B.", "Da consumarsi", "Lotto", ecc.) o cifre stampate a getto d'inchiostro.
   - Sii estremamente tollerante: se l'immagine è sfocata, riflessa, parzialmente tagliata, o di sbieco, fai del tuo meglio per intuire e ricostruire la data corretta.
   - Se l'anno è espresso a due cifre (es. "25", "26"), convertilo a 4 cifre ("2025", "2026").
   - Se la data è totalmente invisibile, illeggibile o assente, NON dare errore e NON scrivere null o "sconosciuto". Calcola invece una data stimata ragionevole basandoti sul tipo di prodotto identificato (es. Latticini: +7gg, Carne/Pesce freschi: +3gg, Pane: +5gg, Conserve/Scatolame: +365gg, Succhi: +30gg) a partire da OGGI (${today}).
   - IL CAMPO "date_source" DEVE VALERE "letta" SOLO SE HAI EFFETTIVAMENTE VISTO LA DATA SULLA CONFEZIONE. In ogni altro caso (data ricostruita, dedotta o calcolata dal tipo di prodotto) DEVE VALERE "stimata". Non barare: l'utente vede questa distinzione e ci decide se fidarsi.
   - IL CAMPO "expiration_date" DEVE SEMPRE ED ESCLUSIVAMENTE CONTENERE UNA DATA VALIDA NEL FORMATO "YYYY-MM-DD". Non usare mai parole o formati alternativi.

2. NOME PRODOTTO: Identifica il nome dell'alimento. Se la foto mostra solo la data su sfondo bianco/neutro e non è possibile capire il prodotto, usa il nome generico "Prodotto da Foto".

3. CONSERVAZIONE: Determina la modalità di conservazione corretta tra: "FRIDGE" (Frigo), "FREEZER" (Freezer), "PANTRY" (Dispensa).

4. HEALTH SCORE: Valuta la salubrità del cibo tra: "Sano", "Moderato", "Poco Sano", "Sconosciuto".

SCHEMA DI OUTPUT JSON RICHIESTO:
{
  "name": "Nome del prodotto",
  "brand": "Marca dell'azienda produttrice (se visibile), altrimenti null",
  "category": "Categoria dell'alimento",
  "storage_type": "FRIDGE | FREEZER | PANTRY",
  "expiration_date": "YYYY-MM-DD (letta o stimata con tolleranza)",
  "date_source": "letta | stimata",
  "default_shelf_life_days": 7,
  "health_score": "Sano | Moderato | Poco Sano | Sconosciuto",
  "ingredients": "Lista degli ingredienti (se visibili o deducibili dal prodotto), altrimenti null",
  "nutritional_info": { "calories_per_100g": "valore numerico estratto o deducibile, altrimenti null" },
  "nutriscore": "A | B | C | D | E | null"
}
${istruzioneLingua(language)}
`;

    // Esegui la chiamata con configurazione per forzare output JSON nativo
    // Etichetta della bilancia del banco frutta/verdura: serve solo peso e prodotto.
    // Il client mandava gia' mode: 'produce_weight' ma il server lo ignorava.
    const promptPeso = `
AGISCI COME: lettore OCR di etichette delle bilance del reparto ortofrutta.
COMPITO: dalla foto dell'etichetta ricava il peso netto in chilogrammi (numero decimale, es. 0.548) e il nome dell'ortaggio o frutto.
Se il peso e' in grammi convertilo in kg. Se non leggi il peso rispondi con null.
SCHEMA DI OUTPUT JSON: { "weight_kg": 0.548, "produce_name": "Pomodori" }
${istruzioneLingua(language)}
`;

    let text = await generaTesto(apiKey, {
      contents: [{ role: 'user', parts: [{ text: mode === 'produce_weight' ? promptPeso : prompt }, imagePart] }],
      generationConfig: {
        responseMimeType: "application/json"
      }
    });
    
    // Pulisce eventuale markdown residuo
    text = text.replace(/^```json\s*/i, '').replace(/^```\s*/, '').replace(/\s*```$/, '');

    const parsedData = JSON.parse(text);
    return res.status(200).json(parsedData);

  } catch (error: any) {
    // Rimborso solo se Gemini non ha risposto: dopo una risposta i token sono pagati
    // e il tetto giornaliero (unico freno per i PRO) deve contare.
    if (error?.aiOccupata) await rimborsaCredito(utente, 'scan');
    console.error('Gemini Image Error:', error);
    // 503 = Google occupato, riprovabile: il client dice "riprova", non "errore".
    if (error?.aiOccupata) {
      return res.status(503).json({ error: 'Le funzioni AI sono momentaneamente non disponibili, riprova più tardi.', reason: 'ai_busy' });
    }
    return res.status(500).json({ error: 'Errore durante l\'analisi dell\'immagine' });
  }
}
