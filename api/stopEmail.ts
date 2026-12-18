import type { VercelRequest, VercelResponse } from '@vercel/node';
import { createHmac, timingSafeEqual } from 'node:crypto';

// Link "Non voglio piu' queste email" dell'email delle scadenze (cronNotifiche).
// Il link porta l'id utente e una firma fatta con CRON_SECRET: senza firma
// giusta nessuno puo' disiscrivere un altro utente.
const pagina = (testo: string) => `<!doctype html><html lang="it"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex"><title>FrigoRadar</title></head>
<body style="margin:0;font:17px/1.5 system-ui,sans-serif;background:#f4f7f6;color:#10201d"><main style="max-width:480px;margin:0 auto;padding:48px 20px"><h1 style="font-size:22px">FrigoRadar</h1><p>${testo}</p></main></body></html>`;

export default async function handler(req: VercelRequest, res: VercelResponse) {
  const u = String(req.query.u || '');
  const t = String(req.query.t || '');
  const segreto = process.env.CRON_SECRET || '';
  const atteso = createHmac('sha256', segreto).update(`stop:${u}`).digest('hex').slice(0, 32);
  res.setHeader('content-type', 'text/html; charset=utf-8');
  if (!segreto || !/^[0-9a-f-]{36}$/.test(u) || t.length !== atteso.length || !timingSafeEqual(Buffer.from(t), Buffer.from(atteso))) {
    return res.status(400).send(pagina('Link non valido o scaduto.'));
  }

  const url = process.env.SUPABASE_URL || process.env.VITE_SUPABASE_URL || '';
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY || '';
  const r = await fetch(`${url}/auth/v1/admin/users/${u}`, {
    method: 'PUT',
    headers: { apikey: key, authorization: `Bearer ${key}`, 'content-type': 'application/json' },
    body: JSON.stringify({ user_metadata: { email_scadenze: false } }),
  });
  if (!r.ok) {
    console.error(`stopEmail: ${r.status} ${(await r.text()).slice(0, 200)}`);
    return res.status(502).send(pagina('Non sono riuscito a salvare la scelta. Riprova più tardi.'));
  }
  return res.status(200).send(pagina('Fatto: non riceverai più le email delle scadenze.'));
}
