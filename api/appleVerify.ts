import type { VercelRequest, VercelResponse } from '@vercel/node';
import { guard } from '../lib/guard.js';
import { applica, decodificaTransazione } from '../lib/apple.js';

// Chiamato dall'app iOS subito dopo un acquisto o un "Ripristina acquisti":
// riceve la transazione firmata da Apple (JWS) e, se la firma e' vera e
// l'abbonamento e' di questa famiglia, attiva il PRO.
export default async function handler(req: VercelRequest, res: VercelResponse) {
  const utente = await guard(req, res);
  if (!utente) return;
  if (!process.env.SUPABASE_SERVICE_ROLE_KEY) return res.status(503).json({ error: 'Non configurato.' });

  const jws = String(req.body?.jws || '');
  if (!jws || jws.length > 20_000) return res.status(400).json({ error: 'Transazione mancante.' });

  let t;
  try {
    t = await decodificaTransazione(jws);
  } catch (e: any) {
    console.error('JWS Apple non valido:', e?.status ?? e?.message);
    return res.status(400).json({ error: 'Transazione non valida.' });
  }

  // la famiglia e' quella dell'utente collegato: un abbonamento comprato da
  // un'altra famiglia non si "ripristina" qui
  const householdId = (utente.user_metadata?.family_id as string) || utente.id;
  try {
    const esito = await applica(t, householdId);
    if (esito === 'pro') return res.status(200).json({ ok: true });
    return res.status(409).json({ error: esito === 'free' ? 'Abbonamento scaduto.' : 'Abbonamento di un altro account.' });
  } catch (e) {
    console.error('appleVerify:', e);
    return res.status(500).json({ error: 'Errore interno.' });
  }
}
