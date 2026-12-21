import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Tag, Star, MapPin, Search, Plus, X, Navigation, Store, Check } from 'lucide-react';
import { CATENE, nomeCatena } from '../data/catene';
import { useOfferteStore, type Supermercati } from '../store/offerteStore';
import { corrisponde, euro, giornoMese, type Offerta } from '../utils/offerte';
import { authHeaders } from '../lib/api';
import { useDialog } from '../lib/useDialog';

// Bancarella: il prezzo e' il cartellino (Gabarito, testo chiaro); il pesca resta ai comandi
const GIALLO = 'var(--c-text)';
const pannello = { background: 'var(--c-surface)', border: '2px solid transparent', borderRadius: 'var(--radius-card)', padding: '16px' } as const;

// Un volantino che parte fra qualche giorno (es. MD dal 28) non deve sembrare
// valido gia' oggi: in quel caso si dice "dal ... al ...".
type TFn = ReturnType<typeof useTranslation>['t'];
const periodo = (t: TFn, o: Offerta) =>
  o.valida_dal && o.valida_dal > new Date().toLocaleDateString('sv-SE')
    ? t('offers.from_to', { defaultValue: 'dal {{a}} al {{b}}', a: giornoMese(o.valida_dal), b: giornoMese(o.valida_al) })
    : t('offers.until', { defaultValue: 'fino al {{d}}', d: giornoMese(o.valida_al) });

// ---------- Avviso sotto la voce della lista ----------

export function OffertaSuVoce({ trovate, prima }: { trovate: Offerta[]; prima: string | null }) {
  const { t } = useTranslation();
  const [aperto, setAperto] = useState(false);
  if (!trovate.length) return null;
  const riga = (o: Offerta) => (
    <span key={o.id} style={{ display: 'block' }}>
      {o.catena === prima && <Star size={12} fill={GIALLO} color={GIALLO} aria-hidden="true" style={{ verticalAlign: '-1px', marginRight: 3 }} />}
      {nomeCatena(o.catena)}: <b className="num" style={{ fontSize: '1rem' }}>{euro(o.prezzo)}</b>
      {o.formato ? ` ${o.formato}` : ''}
      {' '}<span style={{ color: 'var(--c-muted)' }}>{periodo(t, o)}</span>
      <span style={{ display: 'block', fontSize: '0.8125rem', color: 'var(--c-muted)', fontWeight: 500 }}>{o.nome}</span>
    </span>
  );
  return (
    <span style={{ display: 'block', marginTop: 6, fontSize: '0.875rem', color: GIALLO, fontWeight: 600 }}>
      <Tag size={14} aria-hidden="true" style={{ verticalAlign: '-2px', marginRight: 6, color: 'var(--c-muted)' }} />
      {riga(trovate[0])}
      {trovate.length > 1 && (
        <>
          {aperto && trovate.slice(1, 6).map(riga)}
          <button onClick={() => setAperto(!aperto)} aria-expanded={aperto}
            style={{ background: 'none', border: 'none', color: 'var(--c-accent)', minHeight: '44px', padding: '0', fontSize: '0.875rem', fontWeight: 700, textDecoration: 'underline', cursor: 'pointer' }}>
            {aperto ? t('offers.less', { defaultValue: 'Mostra meno' })
              : t('offers.more', { defaultValue: 'Altre {{n}} offerte', n: trovate.length - 1 })}
          </button>
        </>
      )}
    </span>
  );
}

// ---------- Scelta dei supermercati ----------

export function SceltaSupermercati({ onClose }: { onClose: () => void }) {
  const { t } = useTranslation();
  const { scelta, salvaScelta } = useOfferteStore();
  const [s, setS] = useState<Supermercati>(scelta());
  const [salvo, setSalvo] = useState(false);
  const [errore, setErrore] = useState('');
  const dialogo = useDialog(onClose);

  const tocca = (id: string) => setS((p) => {
    const catene = p.catene.includes(id) ? p.catene.filter((c) => c !== id) : [...p.catene, id];
    const prima = catene.includes(p.prima || '') ? p.prima : catene[0] ?? null;
    return { catene, prima };
  });

  const salva = async () => {
    setSalvo(true); setErrore('');
    try { await salvaScelta(s); onClose(); }
    catch { setErrore(t('common.save_error', { defaultValue: 'Salvataggio non riuscito, riprova.' })); }
    finally { setSalvo(false); }
  };

  return (
    <div {...dialogo} role="dialog" aria-modal="true" aria-labelledby="titolo-super" onClick={onClose}
      style={{ position: 'fixed', inset: 0, background: 'var(--c-scrim)', zIndex: 1000, display: 'flex', alignItems: 'flex-end' }}>
      <div onClick={(e) => e.stopPropagation()}
        style={{ background: 'var(--c-bg)', width: '100%', maxHeight: '85dvh', overflowY: 'auto', borderTopLeftRadius: 'var(--radius-card)', borderTopRightRadius: 'var(--radius-card)', padding: '20px 16px calc(20px + env(safe-area-inset-bottom))', color: 'var(--c-text)' }}>
        <div style={{ display: 'flex', alignItems: 'center', marginBottom: 6 }}>
          <h2 id="titolo-super" style={{ flex: 1, margin: 0, fontSize: '1.25rem' }}>{t('offers.where', { defaultValue: 'Dove fai la spesa?' })}</h2>
          <button onClick={onClose} aria-label={t('common.close')} className="icon-button"><X size={22} /></button>
        </div>
        <p style={{ margin: '0 0 14px', color: 'var(--c-muted)', fontSize: '0.9rem', lineHeight: 1.45 }}>
          {t('offers.where_sub', { defaultValue: 'Scegli i tuoi supermercati e tocca la stella su quello dove vai più spesso: le sue offerte vengono mostrate per prime.' })}
        </p>
        <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
          {/* prima le catene col volantino collegato: sono quelle che danno offerte */}
          {[...CATENE].sort((a, b) => Number(!!b.volantino) - Number(!!a.volantino)).map((c) => {
            const on = s.catene.includes(c.id);
            const prima = s.prima === c.id;
            return (
              <div key={c.id} style={{ display: 'flex', alignItems: 'center', gap: 8, ...pannello, borderRadius: 'var(--radius-control)', padding: '4px 6px 4px 4px', borderColor: on ? 'var(--c-accent)' : 'transparent' }}>
                <label style={{ flex: 1, display: 'flex', alignItems: 'center', gap: 12, padding: '10px', cursor: 'pointer', fontWeight: on ? 700 : 500 }}>
                  <input type="checkbox" checked={on} onChange={() => tocca(c.id)} style={{ width: 20, height: 20, accentColor: 'var(--c-accent)' }} />
                  <span>
                    {c.nome}
                    {!c.volantino && <span style={{ display: 'block', fontSize: '0.8125rem', fontWeight: 500, color: 'var(--c-muted)' }}>
                      {c.sito ? t('offers.link_only', { defaultValue: 'Volantino da sfogliare sul sito ufficiale' })
                        : t('offers.no_flyer', { defaultValue: 'Volantino non ancora collegato: solo negozi vicini' })}
                    </span>}
                  </span>
                </label>
                {on && (
                  <button onClick={() => setS({ ...s, prima: c.id })} aria-pressed={prima}
                    aria-label={t('offers.set_first', { defaultValue: 'Prima scelta: {{c}}', c: c.nome })}
                    style={{ background: prima ? 'var(--c-accent)' : 'transparent', border: 'none', borderRadius: 'var(--radius-pill)', minHeight: '44px', minWidth: '44px', padding: '8px 12px', color: prima ? 'var(--c-accent-ink)' : 'var(--c-muted)', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 6, fontSize: '0.8125rem', fontWeight: 700, cursor: 'pointer' }}>
                    <Star size={16} fill={prima ? 'currentColor' : 'none'} aria-hidden="true" />
                    {prima ? t('offers.first', { defaultValue: 'Prima scelta' }) : ''}
                  </button>
                )}
              </div>
            );
          })}
        </div>
        {errore && <p role="alert" style={{ color: 'var(--c-text)', margin: '12px 0 0' }}>{errore}</p>}
        <button onClick={salva} disabled={salvo}
          className="btn-primary" style={{ width: '100%', marginTop: 16, opacity: salvo ? 0.6 : 1 }}>
          {t('offers.save', { defaultValue: 'Salva supermercati' })}
        </button>
      </div>
    </div>
  );
}

// ---------- Ricerca nei volantini ----------

export function CercaOfferte({ prima, onAggiungi, giaInCasa }: {
  prima: string | null;
  onAggiungi: (o: Offerta) => Promise<void>;
  giaInCasa: (nome: string) => number;
}) {
  const { t } = useTranslation();
  const { offerte } = useOfferteStore();
  const [q, setQ] = useState('');
  const [cat, setCat] = useState<string | null>(null);
  const [quante, setQuante] = useState(30);
  const [aggiunte, setAggiunte] = useState<number[]>([]);
  const cerca = q.trim();
  // Senza ricerca si sfoglia il volantino: prima scelta in cima, poi i piu' scontati
  const sconto = (o: Offerta) => (o.prezzo_pieno && o.prezzo_pieno > o.prezzo ? 1 - o.prezzo / o.prezzo_pieno : 0);
  const catenePresenti = [...new Set(offerte.map((o) => o.catena))];
  const tutti = offerte
    .filter((o) => !cat || o.catena === cat)
    .filter((o) => cerca.length < 2 || corrisponde(cerca, o.nome) || o.nome.toLowerCase().includes(cerca.toLowerCase()))
    .sort((a, b) => Number(b.catena === prima) - Number(a.catena === prima)
      || (cerca.length < 2 ? sconto(b) - sconto(a) : a.prezzo - b.prezzo));
  const risultati = tutti.slice(0, quante);

  return (
    <section aria-labelledby="titolo-cerca" style={{ ...pannello, marginTop: 24 }}>
      <h2 id="titolo-cerca" style={{ margin: '0 0 4px', fontSize: '1.3rem' }}>{t('offers.flyers_title', { defaultValue: 'Offerte dei volantini' })}</h2>
      <p style={{ margin: '0 0 12px', color: 'var(--c-muted)', fontSize: '0.9rem' }}>
        {t('offers.search_count', { defaultValue: '{{n}} offerte valide nei tuoi supermercati', n: offerte.length })}
      </p>
      <p style={{ margin: '-8px 0 12px', color: 'var(--c-muted)', fontSize: '0.8125rem' }}>{t('offers.disclaimer')}</p>
      <div style={{ position: 'relative' }}>
        <Search size={18} style={{ position: 'absolute', left: 14, top: '50%', transform: 'translateY(-50%)', color: 'var(--c-muted)' }} aria-hidden="true" />
        <input type="search" value={q} onChange={(e) => setQ(e.target.value)}
          aria-label={t('offers.search_title', { defaultValue: 'Cerca nei volantini' })}
          placeholder={t('offers.search_ph', { defaultValue: 'Pasta, latte, detersivo…' })}
          className="input-field" style={{ width: '100%', paddingLeft: 42 }} />
      </div>
      {catenePresenti.length > 1 && (
        <div role="group" aria-label={t('offers.filter', { defaultValue: 'Filtra per supermercato' })}
          style={{ display: 'flex', gap: 8, flexWrap: 'wrap', marginTop: 12 }}>
          {[null, ...catenePresenti].map((c) => (
            <button key={c ?? 'tutti'} onClick={() => { setCat(c); setQuante(30); }} aria-pressed={cat === c}
              style={{ minHeight: 40, padding: '6px 14px', borderRadius: 'var(--radius-pill)', border: 'none', cursor: 'pointer', fontWeight: 700, fontSize: '0.875rem',
                background: cat === c ? 'var(--c-accent)' : 'var(--c-bar)', color: cat === c ? 'var(--c-accent-ink)' : 'var(--c-text)' }}>
              {c ? nomeCatena(c) : t('offers.all', { defaultValue: 'Tutti' })}
            </button>
          ))}
        </div>
      )}
      {cerca.length >= 2 && !risultati.length && (
        <p style={{ margin: '12px 0 0', color: 'var(--c-muted)', fontSize: '0.9rem' }}>
          {t('offers.none', { defaultValue: 'Nessuna offerta per "{{q}}" nei volantini di questa settimana.', q: cerca })}
        </p>
      )}
      <ul style={{ listStyle: 'none', margin: risultati.length ? '12px 0 0' : 0, padding: 0, display: 'flex', flexDirection: 'column' }}>
        {risultati.map((o) => {
          const fatto = aggiunte.includes(o.id);
          const inCasa = giaInCasa(o.nome);
          return (
            <li key={o.id} style={{ display: 'flex', alignItems: 'center', gap: 12, padding: '10px 0', borderTop: '1px solid var(--c-rule)' }}>
              <div style={{ flex: 1, minWidth: 0 }}>
                <div style={{ fontWeight: 700, fontSize: '0.95rem' }}>{o.nome}</div>
                <div style={{ fontSize: '0.8125rem', color: 'var(--c-muted)' }}>
                  {o.catena === prima && <Star size={12} aria-hidden="true" fill={GIALLO} color={GIALLO} style={{ verticalAlign: '-1px', marginRight: 3 }} />}
                  {nomeCatena(o.catena)}{o.formato ? `, ${o.formato}` : ''}, {periodo(t, o)}
                </div>
                {inCasa > 0 && <div style={{ fontSize: '0.8125rem', color: 'var(--c-muted)', fontWeight: 600 }}>{t('shopping.already_have', { count: inCasa })}</div>}
              </div>
              <div style={{ textAlign: 'right' }}>
                <div className="num" style={{ color: GIALLO, fontSize: '1.25rem' }}>{euro(o.prezzo)}</div>
                {o.prezzo_pieno && o.prezzo_pieno > o.prezzo && <div style={{ fontSize: '0.8125rem', color: 'var(--c-muted)', textDecoration: 'line-through' }}>{euro(o.prezzo_pieno)}</div>}
              </div>
              <button disabled={fatto} aria-label={t('offers.add_cart', { defaultValue: 'Metti {{p}} nel carrello offerte', p: o.nome })}
                onClick={async () => { await onAggiungi(o); setAggiunte((a) => [...a, o.id]); }}
                style={{ width: 44, height: 44, borderRadius: 'var(--radius-control)', border: 'none', background: fatto ? 'var(--c-bar)' : 'var(--c-accent)', color: fatto ? 'var(--c-brand)' : 'var(--c-accent-ink)', display: 'flex', alignItems: 'center', justifyContent: 'center', cursor: fatto ? 'default' : 'pointer', flexShrink: 0 }}>
                {fatto ? <Check size={20} aria-hidden="true" /> : <Plus size={20} aria-hidden="true" />}
              </button>
            </li>
          );
        })}
      </ul>
      {tutti.length > quante && (
        <button onClick={() => setQuante(quante + 30)} className="btn-secondary"
          style={{ width: '100%', marginTop: 12, minHeight: 44 }}>
          {t('offers.show_more', { defaultValue: 'Mostra altre offerte ({{n}})', n: tutti.length - quante })}
        </button>
      )}
    </section>
  );
}

// ---------- Supermercati vicini ----------

interface Negozio { nome: string; catena: string | null; indirizzo: string | null; lat: number; lon: number; km: number }

export function NegoziVicini({ scelte, prima }: { scelte: string[]; prima: string | null }) {
  const { t } = useTranslation();
  const [stato, setStato] = useState<'fermo' | 'cerco' | 'fatto' | 'errore'>('fermo');
  const [msg, setMsg] = useState('');
  const [negozi, setNegozi] = useState<Negozio[]>([]);
  const [tutti, setTutti] = useState(false);

  const trova = () => {
    if (!navigator.geolocation) { setStato('errore'); setMsg(t('offers.geo_no', { defaultValue: 'Questo dispositivo non condivide la posizione.' })); return; }
    setStato('cerco');
    navigator.geolocation.getCurrentPosition(async ({ coords }) => {
      try {
        const r = await fetch('/api/negoziVicini', { method: 'POST', headers: await authHeaders(), body: JSON.stringify({ lat: coords.latitude, lon: coords.longitude }) });
        const d = await r.json().catch(() => ({}));
        if (!r.ok) throw new Error(d.error || '');
        setNegozi(d.negozi || []); setStato('fatto');
      } catch (e: any) {
        setStato('errore'); setMsg(e?.message || t('common.connection_error_msg'));
      }
    }, (e) => {
      setStato('errore');
      setMsg(e.code === 1
        ? t('offers.geo_denied', { defaultValue: 'Posizione non consentita. Attivala per FrigoRadar nelle impostazioni del telefono e riprova.' })
        : t('offers.geo_fail', { defaultValue: 'Posizione non trovata, riprova tra poco.' }));
    }, { timeout: 15000, maximumAge: 600000 });
  };

  const miei = negozi.filter((n) => n.catena && scelte.includes(n.catena));
  const mostrati = tutti || !scelte.length ? negozi : miei;

  return (
    <section aria-labelledby="titolo-vicini" style={{ ...pannello, marginTop: 16 }}>
      <h2 id="titolo-vicini" style={{ margin: '0 0 4px', fontSize: '1.3rem' }}>{t('offers.near_title', { defaultValue: 'Supermercati vicino a te' })}</h2>
      <p style={{ margin: '0 0 12px', color: 'var(--c-muted)', fontSize: '0.9rem' }}>
        {t('offers.near_sub', { defaultValue: 'Entro 5 km. La posizione serve solo per questa ricerca e non viene salvata.' })}
      </p>
      {stato !== 'fatto' && (
        <button onClick={trova} disabled={stato === 'cerco'}
          className="btn-secondary" style={{ width: '100%', opacity: stato === 'cerco' ? 0.6 : 1 }}>
          <MapPin size={18} aria-hidden="true" />
          {stato === 'cerco' ? t('offers.near_loading', { defaultValue: 'Cerco i negozi…' }) : t('offers.near_btn', { defaultValue: 'Trova i supermercati vicini' })}
        </button>
      )}
      {stato === 'errore' && <p role="alert" style={{ color: 'var(--c-text)', margin: '10px 0 0', fontSize: '0.9rem' }}>{msg}</p>}
      {stato === 'fatto' && (
        <>
          {scelte.length > 0 && (
            <p style={{ margin: '0 0 8px', fontSize: '0.9rem' }}>
              {t('offers.near_mine', { defaultValue: '{{n}} dei tuoi supermercati su {{tot}} trovati', n: miei.length, tot: negozi.length })}
            </p>
          )}
          {!mostrati.length && <p style={{ color: 'var(--c-muted)', fontSize: '0.9rem' }}>{t('offers.near_none', { defaultValue: 'Nessun supermercato trovato qui intorno.' })}</p>}
          <ul style={{ listStyle: 'none', margin: 0, padding: 0 }}>
            {mostrati.map((n, i) => (
              <li key={i} style={{ display: 'flex', alignItems: 'center', gap: 12, padding: '10px 0', borderTop: '1px solid var(--c-rule)' }}>
                <Store size={20} color={n.catena === prima ? GIALLO : 'var(--c-muted)'} aria-hidden="true" />
                <div style={{ flex: 1, minWidth: 0 }}>
                  <div style={{ fontWeight: 600 }}>{n.nome}{n.catena === prima && <Star size={12} fill={GIALLO} color={GIALLO} style={{ marginLeft: 6, verticalAlign: '-1px' }} />}</div>
                  <div style={{ fontSize: '0.8125rem', color: 'var(--c-muted)' }}>{n.km.toLocaleString('it-IT')} km{n.indirizzo ? `, ${n.indirizzo}` : ''}</div>
                </div>
                <a href={`https://www.google.com/maps/dir/?api=1&destination=${n.lat},${n.lon}`} target="_blank" rel="noopener noreferrer"
                  aria-label={t('offers.directions_to', { defaultValue: 'Indicazioni per {{n}}', n: n.nome })}
                  style={{ display: 'flex', alignItems: 'center', gap: 6, color: 'var(--c-accent)', fontWeight: 700, fontSize: '0.9rem', textDecoration: 'none', minHeight: 44, padding: '0 8px' }}>
                  <Navigation size={16} aria-hidden="true" /> {t('offers.directions', { defaultValue: 'Vai' })}
                </a>
              </li>
            ))}
          </ul>
          {scelte.length > 0 && negozi.length > miei.length && (
            <button onClick={() => setTutti(!tutti)}
              style={{ background: 'none', border: 'none', color: 'var(--c-accent)', minHeight: 44, padding: 0, fontWeight: 700, cursor: 'pointer' }}>
              {tutti ? t('offers.near_only_mine', { defaultValue: 'Solo i miei supermercati' }) : t('offers.near_all', { defaultValue: 'Mostra tutti i supermercati' })}
            </button>
          )}
          <p style={{ margin: '10px 0 0', fontSize: '0.8125rem', color: 'var(--c-muted)' }}>
            {t('offers.osm', { defaultValue: 'Dati dei negozi' })} © <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener noreferrer" style={{ color: 'var(--c-muted)' }}>OpenStreetMap</a>
          </p>
        </>
      )}
    </section>
  );
}
