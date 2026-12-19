// Fonti delle offerte, una funzione per catena. Solo siti ufficiali delle catene
// con robots.txt che lo consente e termini che non lo vietano (verificato il
// 19/12/2026). Esclusi: aggregatori (termini vietano i robot), Eurospin e Penny
// (termini vietano la ripubblicazione senza consenso scritto: chiederlo prima),
// Aldi (sito bloccato ai robot). Poche richieste al giorno, nessun login.

export interface OffertaGrezza {
  nome: string;
  formato?: string | null;
  prezzo: number;
  prezzo_pieno?: number | null;
  valida_dal?: string | null; // AAAA-MM-GG
  valida_al: string;          // AAAA-MM-GG
  fonte?: string | null;
}

const UA = 'Mozilla/5.0 (compatible; FrigoRadarBot/1.0; +https://app.frigoradar.it)';
const scarica = async (url: string, init: RequestInit = {}) => {
  const r = await fetch(url, { ...init, headers: { 'user-agent': UA, ...(init.headers || {}) }, signal: AbortSignal.timeout(20000) });
  if (!r.ok) throw new Error(`${r.status} ${url}`);
  return r.text();
};
const giorno = (d: Date) => d.toLocaleDateString('sv-SE', { timeZone: 'Europe/Rome' });
const deHtml = (s: string) => s.replace(/&quot;/g, '"').replace(/&#0?39;|&apos;/g, "'").replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&amp;/g, '&');
const testo = (s: unknown) => String(s ?? '').replace(/<[^>]*>/g, ' ').replace(/\s+/g, ' ').trim();
// La marca davanti al nome, ma una volta sola ("ALLINI ALLINI Prosecco")
const conMarca = (marca: unknown, nome: unknown) => {
  const m = testo(marca), n = testo(nome);
  return m && !n.toLowerCase().startsWith(m.toLowerCase()) ? `${m} ${n}` : n;
};

// ---------- Lidl: pagine "offerte della settimana" per reparto ----------
// Ogni prodotto e' un JSON nell'attributo data-grid-data. Prezzi nazionali.
// ponytail: si saltano i reparti non alimentari dal nome della pagina.
const NON_CIBO = /crivit|livarno|parkside|silvercrest|crelando|fiori|esmara|lupilu|pepperts|ernesto|auriol|meradiso|sport|giardino|arredo|casalinghi|giocattoli|abbigliamento/;

async function lidl(): Promise<OffertaGrezza[]> {
  const home = await scarica('https://www.lidl.it/');
  const pagine = [...new Set(home.match(/\/c\/store\/[a-z0-9-]+-kw-\d+-\d+\/a\d+/g) || [])]
    .filter((p) => !NON_CIBO.test(p)).slice(0, 15);
  const out: OffertaGrezza[] = [];
  for (const p of pagine) {
    const h = await scarica('https://www.lidl.it' + p);
    for (const [, raw] of h.matchAll(/data-grid-data="([^"]*)"/g)) {
      try {
        const j = JSON.parse(deHtml(raw));
        if (!j.storeEndDate || !j.price?.price) continue;
        out.push({
          nome: conMarca(j.brand?.name, j.fullTitle || j.title),
          formato: testo(j.price.packaging?.text) || null,
          prezzo: j.price.price,
          prezzo_pieno: j.price.oldPrice ?? j.price.discount?.deletedPrice ?? null,
          valida_dal: j.storeStartDate ? giorno(new Date(j.storeStartDate * 1000)) : null,
          valida_al: giorno(new Date(j.storeEndDate * 1000)),
          fonte: 'https://www.lidl.it' + p,
        });
      } catch { /* prodotto illeggibile: si salta */ }
    }
  }
  return out;
}

// ---------- MD: volantino del negozio, dati nella pagina del visualizzatore ----------
// MD ha volantini per zona, non uno nazionale. ponytail: una zona sola, quella
// del negozio di Bari 1099 (Puglia); altre zone = altri id_pv qui sotto.
const MD_NEGOZIO = 1099;
const MESI = ['gennaio', 'febbraio', 'marzo', 'aprile', 'maggio', 'giugno', 'luglio', 'agosto', 'settembre', 'ottobre', 'novembre', 'dicembre'];

// "Dal 15 al 31 Dicembre 2026" / "Dal 28 Dicembre 2026 al 6 Gennaio 2027"
export function periodoMd(s: string): { dal: string | null; al: string } | null {
  const m = s.toLowerCase().match(/dal\s+(\d{1,2})(?:\s+([a-z]+))?(?:\s+(\d{4}))?\s+al\s+(\d{1,2})\s+([a-z]+)\s+(\d{4})/);
  if (!m) return null;
  const mA = MESI.indexOf(m[5]);
  if (mA < 0) return null;
  const aA = Number(m[6]);
  const mD = m[2] ? MESI.indexOf(m[2]) : mA;
  const aD = m[3] ? Number(m[3]) : mD > mA ? aA - 1 : aA;
  const iso = (a: number, me: number, g: string) => `${a}-${String(me + 1).padStart(2, '0')}-${g.padStart(2, '0')}`;
  return { dal: mD >= 0 ? iso(aD, mD, m[1]) : null, al: iso(aA, mA, m[4]) };
}

async function md(): Promise<OffertaGrezza[]> {
  const pv = JSON.parse(await scarica('https://www.mdspa.it/punti_vendita_admin/get_pv.php', {
    method: 'POST',
    headers: { 'content-type': 'application/x-www-form-urlencoded' },
    body: `pv=${MD_NEGOZIO}`,
  }));
  const periodo = periodoMd(String(pv?.pv?.breve_zona || ''));
  const sfoglia = await scarica(`https://www.mdspa.it/sfogliatore/?id_pv=${MD_NEGOZIO}`);
  const codice = sfoglia.match(/data-flyer-code="([a-z0-9_]+)"/)?.[1];
  if (!codice) throw new Error('codice volantino MD non trovato');
  const pagina = await scarica(`https://volantino.mdspa.it/${codice}.html`);
  const m = pagina.match(/var data\s*=\s*(\[[\s\S]*?\]);/);
  if (!m) throw new Error('dati volantino MD non trovati');
  const fonte = `https://www.mdspa.it/sfogliatore/?id_pv=${MD_NEGOZIO}`;
  return (JSON.parse(m[1]) as any[]).flatMap((p) => {
    const offerta = Number(p.priceOff) > 0 ? Number(p.priceOff) : Number(p.price);
    const al = (p.sellOutEnd ? String(p.sellOutEnd).slice(0, 10) : null) || periodo?.al;
    if (!al || !(offerta > 0)) return [];
    const peso = Number(p.weight) > 0 ? `${Number(p.weight)} ${p.weight_um || ''}`.trim() : '';
    return [{
      nome: [testo(p.name), testo(p.brand)].filter(Boolean).join(', '),
      formato: testo([testo(p.description), peso].filter(Boolean).join(' ')).slice(0, 80) || null,
      prezzo: offerta,
      prezzo_pieno: Number(p.priceOff) > 0 && Number(p.price) > offerta ? Number(p.price) : null,
      valida_dal: (p.sellOutStart ? String(p.sellOutStart).slice(0, 10) : null) || periodo?.dal || null,
      valida_al: al,
      fonte,
    }];
  });
}

// ---------- Coop Alleanza 3.0: JSON del volantino digitale del negozio ----------
// Volantini per negozio. ponytail: uno solo, Ipercoop Bari Japigia (pdv_id 9082,
// letto da data-pdv_id della sua pagina volantino); altre zone = altri pdv_id.
// Robots di www permette tutto; quello dell'host API risponde 403 (nessuna regola leggibile).
const COOP_PDV = 9082;
const COOP_API = 'https://svdgt.coopalleanza3-0.it/apim';
const euroNum = (s: string) => Number(s.replace(/[^\d,]/g, '').replace(',', '.'));
const dataIt = (s: string) => { const [g, m, a] = String(s || '').split('/'); return a ? `${a}-${m}-${g}` : null; };

async function coop(): Promise<OffertaGrezza[]> {
  const h = { accept: 'application/json', referer: 'https://www.coopalleanza3-0.it/' };
  const { leaflets = [] } = JSON.parse(await scarica(`${COOP_API}/leaflets/${COOP_PDV}`, { headers: h }));
  const oggi = giorno(new Date());
  const out: OffertaGrezza[] = [];
  // Cataloghi (regali, casa) e Coop Salute non sono la spesa di tutti i giorni
  for (const l of (leaflets as any[]).filter((l) => l.digitale && !['cataloghi', 'coopsalute'].includes(l.taxonomy?.tag)).slice(0, 4)) {
    const al = dataIt(l.valido_a);
    if (!al || al < oggi) continue;
    const { promos = [] } = JSON.parse(await scarica(`${COOP_API}/${l.id}/${COOP_PDV}/promos?`, { headers: h }));
    for (const p of promos as any[]) {
      if (p.item_type !== 'promo') continue;
      const txt: string[] = (p.DXTop?.txt || []).filter(Boolean);
      const pieno = txt.find((x) => x.startsWith('~'));
      const prezzo = txt.find((x) => !x.startsWith('~') && !x.startsWith('*') && !/ al (kg|litro|grammo|pezzo)/.test(x));
      if (!prezzo) continue;
      out.push({
        nome: conMarca(p.brand, testo(p.desc_promo).toLowerCase().replace(/^./, (c) => c.toUpperCase())),
        formato: testo(p.desc_promo2) || null,
        prezzo: euroNum(prezzo),
        prezzo_pieno: pieno ? euroNum(pieno) : null,
        valida_dal: dataIt(l.valido_da),
        valida_al: al,
        fonte: l.url || 'https://www.coopalleanza3-0.it/offerte-volantino-digitale.html',
      });
    }
  }
  return out;
}

export const FONTI: Record<string, () => Promise<OffertaGrezza[]>> = { lidl, md, coop };
