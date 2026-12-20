import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Tag, Star, MapPin, Search, Plus, X, Navigation, Store } from 'lucide-react';
import { CATENE, nomeCatena } from '../data/catene';
import { useOfferteStore, type Supermercati } from '../store/offerteStore';
import { corrisponde, euro, giornoMese, type Offerta } from '../utils/offerte';
import { authHeaders } from '../lib/api';
import { useDialog } from '../lib/useDialog';

const GIALLO = 'var(--c-accent)'; // il cartellino del prezzo: distinto dall'arancio di "ce l'hai gia'"
const pannello = { background: 'var(--bg-panel)', border: '1px solid var(--border)', borderRadius: '16px', padding: '16px' } as const;

// ---------- Avviso sotto la voce della lista ----------

export function OffertaSuVoce({ trovate, prima }: { trovate: Offerta[]; prima: string | null }) {
  const { t } = useTranslation();
  const [aperto, setAperto] = useState(false);
  if (!trovate.length) return null;
  const riga = (o: Offerta) => (
    <span key={o.id} style={{ display: 'block' }}>
      {o.catena === prima && <Star size={11} fill={GIALLO} color={GIALLO} style={{ verticalAlign: '-1px', marginRight: 3 }} />}
      {nomeCatena(o.catena)}: <b>{euro(o.prezzo)}</b>
      {o.formato ? ` ${o.formato}` : ''}
      {' '}<span style={{ opacity: 0.75 }}>{t('offers.until', { defaultValue: 'fino al {{d}}', d: giornoMese(o.valida_al) })}</span>
      <span style={{ display: 'block', fontSize: '0.7rem', opacity: 0.7 }}>{o.nome}</span>
    </span>
  );
  return (
    <span style={{ display: 'block', marginTop: 6, fontSize: '0.78rem', color: GIALLO, fontWeight: 600 }}>
      <Tag size={12} style={{ verticalAlign: '-2px', marginRight: 4 }} />
      {riga(trovate[0])}
      {trovate.length > 1 && (
        <>
          {aperto && trovate.slice(1, 6).map(riga)}
          <button onClick={() => setAperto(!aperto)} aria-expanded={aperto}
            style={{ background: 'none', border: 'none', color: GIALLO, padding: '4px 0 0', fontSize: '0.75rem', textDecoration: 'underline', cursor: 'pointer' }}>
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
        style={{ background: 'var(--bg-panel-solid)', width: '100%', maxHeight: '85dvh', overflowY: 'auto', borderTopLeftRadius: 24, borderTopRightRadius: 24, padding: '20px 16px calc(20px + env(safe-area-inset-bottom))', color: 'var(--c-text)' }}>
        <div style={{ display: 'flex', alignItems: 'center', marginBottom: 6 }}>
          <h2 id="titolo-super" style={{ flex: 1, margin: 0, fontSize: '1.25rem' }}>{t('offers.where', { defaultValue: 'Dove fai la spesa?' })}</h2>
          <button onClick={onClose} aria-label={t('common.close')} style={{ background: 'none', border: 'none', color: 'var(--c-text)', padding: 6 }}><X size={22} /></button>
        </div>
        <p style={{ margin: '0 0 14px', color: 'var(--text-muted)', fontSize: '0.88rem', lineHeight: 1.45 }}>
          {t('offers.where_sub', { defaultValue: 'Scegli i tuoi supermercati e tocca la stella su quello dove vai più spesso: le sue offerte vengono mostrate per prime.' })}
        </p>
        <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
          {CATENE.map((c) => {
            const on = s.catene.includes(c.id);
            const prima = s.prima === c.id;
            return (
              <div key={c.id} style={{ display: 'flex', alignItems: 'center', gap: 8, ...pannello, padding: '4px 6px 4px 4px', borderColor: on ? 'var(--primary)' : 'var(--border)' }}>
                <label style={{ flex: 1, display: 'flex', alignItems: 'center', gap: 12, padding: '10px', cursor: 'pointer', fontWeight: on ? 700 : 500 }}>
                  <input type="checkbox" checked={on} onChange={() => tocca(c.id)} style={{ width: 20, height: 20, accentColor: 'var(--c-brand)' }} />
                  <span>
                    {c.nome}
                    {!c.volantino && <span style={{ display: 'block', fontSize: '0.72rem', fontWeight: 400, color: 'var(--text-muted)' }}>
                      {t('offers.no_flyer', { defaultValue: 'Volantino non ancora collegato: solo negozi vicini' })}
                    </span>}
                  </span>
                </label>
                {on && (
                  <button onClick={() => setS({ ...s, prima: c.id })} aria-pressed={prima}
                    aria-label={t('offers.set_first', { defaultValue: 'Prima scelta: {{c}}', c: c.nome })}
                    style={{ background: prima ? 'var(--c-surface)' : 'transparent', border: 'none', borderRadius: 10, padding: '8px 10px', color: prima ? GIALLO : 'var(--text-muted)', display: 'flex', alignItems: 'center', gap: 6, fontSize: '0.8rem', fontWeight: 600, cursor: 'pointer' }}>
                    <Star size={16} fill={prima ? GIALLO : 'none'} />
                    {prima ? t('offers.first', { defaultValue: 'Prima scelta' }) : ''}
                  </button>
                )}
              </div>
            );
          })}
        </div>
        {errore && <p role="alert" style={{ color: 'var(--c-text)', margin: '12px 0 0' }}>{errore}</p>}
        <button onClick={salva} disabled={salvo}
          style={{ width: '100%', marginTop: 16, padding: 16, borderRadius: 16, border: 'none', background: 'var(--primary)', color: 'var(--c-accent-ink)', fontWeight: 800, fontSize: '1rem', opacity: salvo ? 0.6 : 1, cursor: 'pointer' }}>
          {t('offers.save', { defaultValue: 'Salva supermercati' })}
        </button>
      </div>
    </div>
  );
}

// ---------- Ricerca nei volantini ----------

export function CercaOfferte({ prima, onAggiungi, giaInCasa }: {
  prima: string | null;
  onAggiungi: (nome: string) => Promise<void>;
  giaInCasa: (nome: string) => number;
}) {
  const { t } = useTranslation();
  const { offerte } = useOfferteStore();
  const [q, setQ] = useState('');
  const [aggiunte, setAggiunte] = useState<number[]>([]);
  const cerca = q.trim();
  const risultati = cerca.length < 2 ? [] : offerte
    .filter((o) => corrisponde(cerca, o.nome) || o.nome.toLowerCase().includes(cerca.toLowerCase()))
    .sort((a, b) => Number(b.catena === prima) - Number(a.catena === prima) || a.prezzo - b.prezzo)
    .slice(0, 30);

  return (
    <section aria-labelledby="titolo-cerca" style={{ ...pannello, marginTop: 24 }}>
      <h2 id="titolo-cerca" style={{ margin: '0 0 4px', fontSize: '1.1rem' }}>{t('offers.search_title', { defaultValue: 'Cerca nei volantini' })}</h2>
      <p style={{ margin: '0 0 12px', color: 'var(--text-muted)', fontSize: '0.85rem' }}>
        {t('offers.search_count', { defaultValue: '{{n}} offerte valide nei tuoi supermercati', n: offerte.length })}
      </p>
      <p style={{ margin: '-8px 0 12px', color: 'var(--text-muted)', fontSize: '0.75rem' }}>{t('offers.disclaimer')}</p>
      <div style={{ position: 'relative' }}>
        <Search size={18} style={{ position: 'absolute', left: 14, top: 15, color: 'var(--text-muted)' }} aria-hidden="true" />
        <input type="search" value={q} onChange={(e) => setQ(e.target.value)}
          aria-label={t('offers.search_title', { defaultValue: 'Cerca nei volantini' })}
          placeholder={t('offers.search_ph', { defaultValue: 'Pasta, latte, detersivo…' })}
          style={{ width: '100%', padding: '14px 14px 14px 42px', borderRadius: 14, background: 'var(--c-bar)', border: '1px solid var(--border)', color: 'var(--c-text)', fontSize: '1rem' }} />
      </div>
      {cerca.length >= 2 && !risultati.length && (
        <p style={{ margin: '12px 0 0', color: 'var(--text-muted)', fontSize: '0.9rem' }}>
          {t('offers.none', { defaultValue: 'Nessuna offerta per "{{q}}" nei volantini di questa settimana.', q: cerca })}
        </p>
      )}
      <ul style={{ listStyle: 'none', margin: risultati.length ? '12px 0 0' : 0, padding: 0, display: 'flex', flexDirection: 'column' }}>
        {risultati.map((o) => {
          const fatto = aggiunte.includes(o.id);
          const inCasa = giaInCasa(o.nome);
          return (
            <li key={o.id} style={{ display: 'flex', alignItems: 'center', gap: 12, padding: '10px 0', borderTop: '1px solid var(--border)' }}>
              <div style={{ flex: 1, minWidth: 0 }}>
                <div style={{ fontWeight: 600, fontSize: '0.95rem' }}>{o.nome}</div>
                <div style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>
                  {o.catena === prima && <Star size={11} fill={GIALLO} color={GIALLO} style={{ verticalAlign: '-1px', marginRight: 3 }} />}
                  {nomeCatena(o.catena)}{o.formato ? `, ${o.formato}` : ''}, {t('offers.until', { defaultValue: 'fino al {{d}}', d: giornoMese(o.valida_al) })}
                </div>
                {inCasa > 0 && <div style={{ fontSize: '0.75rem', color: 'var(--c-accent)', fontWeight: 600 }}>{t('shopping.already_have', { count: inCasa })}</div>}
              </div>
              <div style={{ textAlign: 'right' }}>
                <div style={{ color: GIALLO, fontWeight: 800 }}>{euro(o.prezzo)}</div>
                {o.prezzo_pieno && o.prezzo_pieno > o.prezzo && <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)', textDecoration: 'line-through' }}>{euro(o.prezzo_pieno)}</div>}
              </div>
              <button disabled={fatto} aria-label={t('offers.add', { defaultValue: 'Aggiungi {{p}} alla lista', p: o.nome })}
                onClick={async () => { await onAggiungi(o.nome); setAggiunte((a) => [...a, o.id]); }}
                style={{ width: 40, height: 40, borderRadius: 12, border: 'none', background: fatto ? 'var(--c-surface)' : 'var(--primary)', color: fatto ? 'var(--primary)' : 'black', display: 'flex', alignItems: 'center', justifyContent: 'center', cursor: fatto ? 'default' : 'pointer', flexShrink: 0 }}>
                {fatto ? '✓' : <Plus size={20} />}
              </button>
            </li>
          );
        })}
      </ul>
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
      <h2 id="titolo-vicini" style={{ margin: '0 0 4px', fontSize: '1.1rem' }}>{t('offers.near_title', { defaultValue: 'Supermercati vicino a te' })}</h2>
      <p style={{ margin: '0 0 12px', color: 'var(--text-muted)', fontSize: '0.85rem' }}>
        {t('offers.near_sub', { defaultValue: 'Entro 5 km. La posizione serve solo per questa ricerca e non viene salvata.' })}
      </p>
      {stato !== 'fatto' && (
        <button onClick={trova} disabled={stato === 'cerco'}
          style={{ width: '100%', padding: 14, borderRadius: 14, border: '1px solid var(--primary)', background: 'transparent', color: 'var(--c-text)', fontWeight: 700, display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 8, cursor: 'pointer', opacity: stato === 'cerco' ? 0.6 : 1 }}>
          <MapPin size={18} />
          {stato === 'cerco' ? t('offers.near_loading', { defaultValue: 'Cerco i negozi…' }) : t('offers.near_btn', { defaultValue: 'Trova i supermercati vicini' })}
        </button>
      )}
      {stato === 'errore' && <p role="alert" style={{ color: 'var(--c-accent)', margin: '10px 0 0', fontSize: '0.88rem' }}>{msg}</p>}
      {stato === 'fatto' && (
        <>
          {scelte.length > 0 && (
            <p style={{ margin: '0 0 8px', fontSize: '0.88rem' }}>
              {t('offers.near_mine', { defaultValue: '{{n}} dei tuoi supermercati su {{tot}} trovati', n: miei.length, tot: negozi.length })}
            </p>
          )}
          {!mostrati.length && <p style={{ color: 'var(--text-muted)', fontSize: '0.88rem' }}>{t('offers.near_none', { defaultValue: 'Nessun supermercato trovato qui intorno.' })}</p>}
          <ul style={{ listStyle: 'none', margin: 0, padding: 0 }}>
            {mostrati.map((n, i) => (
              <li key={i} style={{ display: 'flex', alignItems: 'center', gap: 12, padding: '10px 0', borderTop: '1px solid var(--border)' }}>
                <Store size={20} color={n.catena === prima ? GIALLO : 'var(--text-muted)'} aria-hidden="true" />
                <div style={{ flex: 1, minWidth: 0 }}>
                  <div style={{ fontWeight: 600 }}>{n.nome}{n.catena === prima && <Star size={12} fill={GIALLO} color={GIALLO} style={{ marginLeft: 6, verticalAlign: '-1px' }} />}</div>
                  <div style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>{n.km.toLocaleString('it-IT')} km{n.indirizzo ? `, ${n.indirizzo}` : ''}</div>
                </div>
                <a href={`https://www.google.com/maps/dir/?api=1&destination=${n.lat},${n.lon}`} target="_blank" rel="noopener noreferrer"
                  aria-label={t('offers.directions_to', { defaultValue: 'Indicazioni per {{n}}', n: n.nome })}
                  style={{ display: 'flex', alignItems: 'center', gap: 6, color: 'var(--primary)', fontWeight: 700, fontSize: '0.85rem', textDecoration: 'none', padding: 8 }}>
                  <Navigation size={16} /> {t('offers.directions', { defaultValue: 'Vai' })}
                </a>
              </li>
            ))}
          </ul>
          {scelte.length > 0 && negozi.length > miei.length && (
            <button onClick={() => setTutti(!tutti)}
              style={{ background: 'none', border: 'none', color: 'var(--primary)', padding: '10px 0 0', fontWeight: 600, cursor: 'pointer' }}>
              {tutti ? t('offers.near_only_mine', { defaultValue: 'Solo i miei supermercati' }) : t('offers.near_all', { defaultValue: 'Mostra tutti i supermercati' })}
            </button>
          )}
          <p style={{ margin: '10px 0 0', fontSize: '0.72rem', color: 'var(--text-muted)' }}>
            {t('offers.osm', { defaultValue: 'Dati dei negozi' })} © <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener noreferrer" style={{ color: 'var(--text-muted)' }}>OpenStreetMap</a>
          </p>
        </>
      )}
    </section>
  );
}
