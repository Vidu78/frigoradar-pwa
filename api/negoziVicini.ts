import type { VercelRequest, VercelResponse } from '@vercel/node';
import { guard } from '../lib/guard.js';

// Supermercati intorno all'utente, da OpenStreetMap (Overpass, gratuito, ODbL:
// in app va l'attribuzione). La chiamata parte da qui e non dal telefono, cosi'
// Overpass non vede l'IP dell'utente; le coordinate arrivano gia' arrotondate
// a ~100 m e non si salvano da nessuna parte.
// ponytail: una chiamata a Overpass per richiesta, niente cache. Se l'uso
// cresce (limite di cortesia ~10.000 richieste al giorno) una cache per cella.

const CATENE: [string, RegExp][] = [
  ['lidl', /\blidl\b/i], ['eurospin', /eurospin/i], ['md', /^md\b|\bmd discount|\bmd spa/i],
  ['aldi', /\baldi\b/i], ['penny', /\bpenny\b/i], ['conad', /conad/i], ['coop', /\bcoop\b|ipercoop/i],
  ['esselunga', /esselunga/i], ['carrefour', /carrefour/i], ['famila', /famila/i],
  ['despar', /despar|eurospar|interspar|\bspar\b/i], ['todis', /todis/i], ['ins', /\bin'?s\b/i],
  ['crai', /\bcrai\b/i], ['sigma', /\bsigma\b/i], ['pam', /\bpam\b|panorama/i], ['dok', /\bdok\b/i],
  ['tigre', /\btigre\b/i], ['deco', /\bdec[oò]\b/i], ['iper', /^iper\b|iper la grande/i],
];
const catenaDi = (testo: string) => CATENE.find(([, re]) => re.test(testo))?.[0] ?? null;

const distanzaKm = (a: number, b: number, c: number, d: number) => {
  const r = Math.PI / 180;
  const x = Math.sin(((c - a) * r) / 2) ** 2 + Math.cos(a * r) * Math.cos(c * r) * Math.sin(((d - b) * r) / 2) ** 2;
  return 12742 * Math.asin(Math.sqrt(x));
};

export default async function handler(req: VercelRequest, res: VercelResponse) {
  if (!(await guard(req, res, true))) return;

  const lat = Math.round(Number(req.body?.lat) * 1000) / 1000;
  const lon = Math.round(Number(req.body?.lon) * 1000) / 1000;
  // Solo Italia (e un margine): blocca coordinate assurde e richieste pesanti
  if (!(lat > 35 && lat < 48 && lon > 6 && lon < 19)) {
    return res.status(400).json({ error: 'Posizione non valida.' });
  }

  const q = `[out:json][timeout:15];nwr["shop"="supermarket"](around:5000,${lat},${lon});out center tags 120;`;
  try {
    const r = await fetch('https://overpass-api.de/api/interpreter', {
      method: 'POST',
      headers: { 'content-type': 'application/x-www-form-urlencoded', 'user-agent': 'FrigoRadar/1.3 (app.frigoradar.it)' },
      body: 'data=' + encodeURIComponent(q),
      signal: AbortSignal.timeout(20000),
    });
    if (!r.ok) throw new Error(`overpass ${r.status}`);
    const { elements = [] } = (await r.json()) as { elements?: any[] };

    const negozi = elements
      .map((e) => {
        const t = e.tags || {};
        const la = e.lat ?? e.center?.lat, lo = e.lon ?? e.center?.lon;
        if (la == null || lo == null) return null;
        const nome = String(t.name || t.brand || 'Supermercato').slice(0, 80);
        return {
          nome,
          catena: catenaDi(`${t.brand || ''} ${t.name || ''} ${t.operator || ''}`),
          indirizzo: [t['addr:street'], t['addr:housenumber'], t['addr:city']].filter(Boolean).join(' ').slice(0, 120) || null,
          lat: la, lon: lo,
          km: Math.round(distanzaKm(lat, lon, la, lo) * 10) / 10,
        };
      })
      .filter(Boolean)
      .sort((a: any, b: any) => a.km - b.km)
      .slice(0, 40);

    // Il telefono puo' tenerla un'ora: i negozi non cambiano di continuo
    res.setHeader('cache-control', 'private, max-age=3600');
    return res.status(200).json({ negozi });
  } catch (e: any) {
    console.error('negoziVicini:', e?.message);
    return res.status(502).json({ error: 'Mappa dei negozi non raggiungibile, riprova tra poco.' });
  }
}
