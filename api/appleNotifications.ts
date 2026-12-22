import type { VercelRequest, VercelResponse } from '@vercel/node';
import { applica, decodificaNotifica, decodificaTransazione } from '../lib/apple.js';

// App Store Server Notifications V2 (URL da impostare in App Store Connect):
// rinnovi, disdette, rimborsi e scadenze. Firma verificata, poi la stessa
// regola di appleVerify. 200 = consegnata; 500 = Apple riprova.
export default async function handler(req: VercelRequest, res: VercelResponse) {
  if (req.method !== 'POST') return res.status(405).end();
  const payload = String(req.body?.signedPayload || '');
  if (!payload) return res.status(400).json({ error: 'signedPayload mancante.' });

  let n: any;
  try {
    n = await decodificaNotifica(payload);
  } catch (e: any) {
    console.error('Notifica Apple non valida:', e?.status ?? e?.message);
    return res.status(400).json({ error: 'Firma non valida.' });
  }

  const jws = n?.data?.signedTransactionInfo;
  if (!jws) return res.status(200).json({ received: true }); // es. TEST: niente da applicare

  try {
    const t = await decodificaTransazione(jws);
    const esito = await applica(t);
    console.log(`Apple ${n.notificationType}/${n.subtype ?? '-'}: ${esito}`);
    return res.status(200).json({ received: true });
  } catch (e) {
    console.error('appleNotifications:', e);
    return res.status(500).json({ error: 'Errore interno.' });
  }
}
