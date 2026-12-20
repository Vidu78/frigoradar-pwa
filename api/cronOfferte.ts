import type { VercelRequest, VercelResponse } from '@vercel/node';
import { FONTI, type OffertaGrezza } from '../lib/volantini.js';

// Ogni mattina scarica le offerte dei volantini dalle fonti in lib/volantini.ts
// e le carica nella tabella offerte. Cosi' i prezzi in app seguono da soli i
// volantini nuovi. Le scadute si cancellano: la policy gia' le nasconde.
// Come cronNotifiche: senza CRON_SECRET la rotta non fa nulla.

export default async function handler(req: VercelRequest, res: VercelResponse) {
  const atteso = process.env.CRON_SECRET;
  if (!atteso || String(req.headers.authorization || '') !== `Bearer ${atteso}`) {
    return res.status(401).json({ error: 'Non autorizzato.' });
  }
  const url = process.env.SUPABASE_URL || process.env.VITE_SUPABASE_URL || '';
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY || '';
  if (!url || !key) return res.status(500).json({ error: 'Configurazione server mancante.' });
  const h = { apikey: key, authorization: `Bearer ${key}`, 'content-type': 'application/json' };

  const esiti: Record<string, string> = {};
  // Una fonte alla volta: poche richieste, e un guasto di una non ferma le altre
  for (const [catena, scarica] of Object.entries(FONTI)) {
    try {
      const righe = pulisci(catena, await scarica());
      if (!righe.length) { esiti[catena] = 'vuota'; continue; }
      for (let i = 0; i < righe.length; i += 500) {
        const r = await fetch(`${url}/rest/v1/offerte?on_conflict=catena,nome,formato,valida_al`, {
          method: 'POST',
          headers: { ...h, prefer: 'resolution=merge-duplicates,return=minimal' },
          body: JSON.stringify(righe.slice(i, i + 500)),
        });
        if (!r.ok) throw new Error(`upsert ${r.status} ${(await r.text()).slice(0, 200)}`);
      }
      esiti[catena] = `${righe.length}`;
    } catch (e: any) {
      esiti[catena] = `errore: ${String(e?.message).slice(0, 200)}`;
    }
  }

  const oggi = new Date().toLocaleDateString('sv-SE', { timeZone: 'Europe/Rome' });
  // Se la pulizia fallisce va saputo: le scadute non si vedono ma la tabella cresce.
  const pulizia = await fetch(`${url}/rest/v1/offerte?valida_al=lt.${oggi}`, { method: 'DELETE', headers: h }).catch(() => null);
  if (!pulizia?.ok) esiti._pulizia = `errore ${pulizia?.status ?? 'rete'}`;

  console.error(`offerte: ${JSON.stringify(esiti)}`);
  return res.status(200).json(esiti);
}

const DATA = /^\d{4}-\d{2}-\d{2}$/;

// Il DB ha i suoi check: qui si scarta prima cio' che li violerebbe, cosi' una
// riga storta non fa fallire l'intero lotto.
function pulisci(catena: string, grezze: OffertaGrezza[]) {
  const viste = new Set<string>();
  return grezze.flatMap((o) => {
    const nome = String(o.nome || '').replace(/\s+/g, ' ').trim().slice(0, 200);
    const formato = String(o.formato || '').replace(/\s+/g, ' ').trim().slice(0, 80);
    const prezzo = Math.round(Number(o.prezzo) * 100) / 100;
    const pieno = o.prezzo_pieno == null ? null : Math.round(Number(o.prezzo_pieno) * 100) / 100;
    if (nome.length < 2 || !(prezzo > 0 && prezzo < 10000) || !DATA.test(o.valida_al || '')) return [];
    const k = `${nome}|${formato}|${o.valida_al}`;
    if (viste.has(k)) return [];
    viste.add(k);
    return [{
      catena, nome, formato, prezzo,
      prezzo_pieno: pieno && pieno > prezzo ? pieno : null,
      valida_dal: o.valida_dal && DATA.test(o.valida_dal) ? o.valida_dal : null,
      valida_al: o.valida_al,
      fonte: o.fonte ? String(o.fonte).slice(0, 300) : null,
      aggiornata: new Date().toISOString(),
    }];
  });
}
