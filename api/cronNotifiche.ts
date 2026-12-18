import type { VercelRequest, VercelResponse } from '@vercel/node';
import { createHmac } from 'node:crypto';

// Email delle scadenze: nell'app iOS le notifiche non esistono e su Android
// nessuno le attivava, quindi nessuno tornava. Ogni mattina chi ha prodotti
// che scadono tra 2 giorni riceve un'email con l'elenco.
// ponytail: solo i prodotti che scadono esattamente tra 2 giorni, cosi' ogni
// prodotto finisce in una sola email senza colonne nuove; chi lo inserisce
// gia' a 1 giorno dalla scadenza non lo riceve.
const esc = (v: unknown) => String(v ?? '').replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
const firmaStop = (userId: string) =>
  createHmac('sha256', process.env.CRON_SECRET || '').update(`stop:${userId}`).digest('hex').slice(0, 32);

async function emailScadenze(url: string, key: string): Promise<string> {
  const brevo = process.env.BREVO_API_KEY;
  if (!brevo) return 'saltata: manca BREVO_API_KEY';
  const h = { apikey: key, authorization: `Bearer ${key}` };

  const tra2 = new Date(Date.now() + 2 * 864e5).toLocaleDateString('sv-SE', { timeZone: 'Europe/Rome' });
  const r = await fetch(`${url}/rest/v1/inventory_items?select=user_id,custom_name&expiration_date=eq.${tra2}&quantity=gt.0`, { headers: h });
  if (!r.ok) throw new Error(`prodotti ${r.status}`);
  const perUtente = new Map<string, string[]>();
  for (const it of (await r.json()) as { user_id: string; custom_name: string | null }[]) {
    if (!it.user_id) continue;
    perUtente.set(it.user_id, [...(perUtente.get(it.user_id) || []), it.custom_name || 'Un prodotto']);
  }

  let inviate = 0;
  for (const [id, nomi] of perUtente) {
    const u = await fetch(`${url}/auth/v1/admin/users/${id}`, { headers: h }).then((x) => (x.ok ? x.json() : null)) as { email?: string; user_metadata?: { email_scadenze?: boolean } } | null;
    if (!u?.email || u.user_metadata?.email_scadenze === false) continue;

    const stop = `https://app.frigoradar.it/api/stopEmail?u=${id}&t=${firmaStop(id)}`;
    const titolo = nomi.length > 1 ? `${nomi[0]} e altri ${nomi.length - 1} prodotti scadono tra 2 giorni` : `${nomi[0]} scade tra 2 giorni`;
    const html = `<!doctype html><html lang="it"><head><meta charset="utf-8"><title>${esc(titolo)}</title></head>
<body style="margin:0;background:#f4f7f6;color:#10201d;font:16px/1.5 system-ui,-apple-system,'Segoe UI',sans-serif">
<div style="max-width:520px;margin:0 auto;padding:24px 18px 36px">
  <h1 style="font-size:20px;margin:0 0 12px">Scade tra 2 giorni nel tuo frigo</h1>
  <ul style="padding-left:20px;margin:0 0 18px">${nomi.slice(0, 15).map((n) => `<li>${esc(n)}</li>`).join('')}</ul>
  <p style="margin:0 0 22px">Usali prima che si buttino: FrigoRadar ti suggerisce una ricetta con quello che hai.</p>
  <p style="margin:0 0 28px"><a href="https://app.frigoradar.it/?tab=recipes" style="background:#00a77a;color:#fff;text-decoration:none;padding:12px 20px;border-radius:24px;font-weight:700;display:inline-block">Apri FrigoRadar</a></p>
  <p style="font-size:13px;color:#5a6b67;margin:0">Ricevi questa email perché hai un account FrigoRadar con prodotti in scadenza.
  <a href="${stop}" style="color:#5a6b67">Non voglio più queste email</a>.</p>
</div></body></html>`;

    const s = await fetch('https://api.brevo.com/v3/smtp/email', {
      method: 'POST',
      headers: { 'api-key': brevo, 'content-type': 'application/json' },
      body: JSON.stringify({
        sender: { name: 'FrigoRadar', email: process.env.EMAIL_MITTENTE || 'modulo@vincenzodurante.it' },
        to: [{ email: u.email }],
        subject: titolo,
        htmlContent: html,
        headers: { 'List-Unsubscribe': `<${stop}>` },
      }),
      signal: AbortSignal.timeout(8000),
    });
    if (s.ok) inviate++;
    else console.error(`Brevo ${s.status}: ${(await s.text()).slice(0, 200)}`);
  }
  return `${inviate} inviate su ${perUtente.size} utenti con scadenze il ${tra2}`;
}

// Il pezzo che mancava: la edge function check_expirations era deployata ma
// non la chiamava nessuno, quindi nessun utente ha mai ricevuto una notifica.
// Vercel invoca questa rotta secondo il "crons" in vercel.json e ci mette
// dentro l'header con CRON_SECRET; senza quel segreto la rotta non fa nulla,
// altrimenti chiunque potrebbe far partire l'invio a raffica.

export default async function handler(req: VercelRequest, res: VercelResponse) {
  const atteso = process.env.CRON_SECRET;
  const ricevuto = String(req.headers.authorization || '').replace(/^Bearer\s+/i, '');
  if (!atteso || ricevuto !== atteso) {
    return res.status(401).json({ error: 'Non autorizzato.' });
  }

  const url = process.env.SUPABASE_URL || process.env.VITE_SUPABASE_URL || '';
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY || '';
  if (!url || !serviceKey) {
    console.error('Config Supabase mancante: notifiche non inviate.');
    return res.status(500).json({ error: 'Configurazione server mancante.' });
  }

  try {
    const r = await fetch(`${url}/functions/v1/check_expirations`, {
      method: 'POST',
      headers: {
        authorization: `Bearer ${serviceKey}`,
        apikey: serviceKey,
        'content-type': 'application/json',
      },
      body: '{}',
    });
    const testo = await r.text();
    // L'esito finisce nei log di Vercel: e' l'unico posto dove si vede se le
    // notifiche stanno davvero partendo.
    console.error(`check_expirations: ${r.status} ${testo.slice(0, 300)}`);
    const email = await emailScadenze(url, serviceKey).catch((e: any) => `errore: ${e.message}`);
    console.error(`email scadenze: ${email}`);
    return res.status(r.ok ? 200 : 502).json({ stato: r.status, esito: testo.slice(0, 500), email });
  } catch (e: any) {
    console.error('Cron notifiche:', e);
    return res.status(502).json({ error: 'Invio notifiche fallito', details: e.message });
  }
}
