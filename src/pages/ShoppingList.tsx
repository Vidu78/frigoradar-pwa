import { useState, useEffect } from 'react';
import { useShoppingStore, type ShoppingItem, type OffertaSalvata } from '../store/shoppingStore';
import { useInventoryStore } from '../store/inventoryStore';
import { useToastStore } from '../store/toastStore';
import { ShoppingCart, CheckCircle2, Circle, Plus, Trash2, ArrowRight } from 'lucide-react';
import AddItemModal from '../components/AddItemModal';
import { LoyaltyWalletModal } from './LoyaltyWallet';
import { CreditCard } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { useOfferteStore } from '../store/offerteStore';
import { offertePer, euro, giornoMese } from '../utils/offerte';
import { nomeCatena, CATENE } from '../data/catene';
import { OffertaSuVoce, SceltaSupermercati, CercaOfferte, NegoziVicini } from '../components/Volantini';
import { Star, Tag, ExternalLink } from 'lucide-react';

export default function ShoppingList() {
  const { t } = useTranslation();
  const { items, fetchItems, addItem, toggleItemCheck, removeItem } = useShoppingStore();
  const { items: inventory, fetchItems: fetchInventory, addItem: addToInventory } = useInventoryStore();
  // Quanti ne hai gia' in casa, per non ricomprare cio' che c'e' (confronto per nome)
  const giaInCasa = (name: string) => {
    const n = name.toLowerCase().trim();
    if (n.length < 3) return 0;
    // ponytail: confronto per sottostringa, "latte" trova "Latte intero"; sinonimi esclusi
    return inventory.filter((i) => {
      const m = (i.custom_name || '').toLowerCase().replace(/^\P{L}+/u, '').trim(); // via emoji iniziale
      return m.length >= 3 && (m.includes(n) || n.includes(m));
    }).length;
  };
  const [newItemName, setNewItemName] = useState('');
  // Volantini: scelta dei supermercati e offerte valide delle catene scelte
  const { offerte, caricate, carica, scelta } = useOfferteStore();
  const { catene, prima } = scelta();
  const [sceltaAperta, setSceltaAperta] = useState(false);
  // Chi non ha ancora scelto i supermercati parte dalla lista; il cambio vista e' in alto
  const [vista, setVista] = useState<'lista' | 'volantini'>('lista');
  useEffect(() => { void carica(); }, [carica]);
  const offerteVoce = (name: string) => offertePer(name, offerte, prima);
  // Carrello offerte: le voci prese dai volantini, divise per supermercato
  // (prima scelta in cima). Restano anche a volantino scaduto, segnate "scaduta".
  const voci = items.filter((i) => !i.offerta);
  const carrello = items.filter((i) => i.offerta);
  const negozi = [...new Set(carrello.map((i) => i.offerta!.catena))]
    .sort((a, b) => Number(b === prima) - Number(a === prima) || nomeCatena(a).localeCompare(nomeCatena(b)));
  const inOfferta = voci.filter((i) => !i.checked && offerteVoce(i.name).length > 0).length;
  
  // State for magic flow
  // State for magic flow
  const [transferItem, setTransferItem] = useState<{ id: string, name: string } | null>(null);
  
  // Wallet State
  const [showWallet, setShowWallet] = useState(false);

  useEffect(() => {
    fetchItems();
    fetchInventory();
  }, [fetchItems, fetchInventory]);

  const handleAdd = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newItemName.trim()) return;
    try {
      await addItem(newItemName.trim());
      setNewItemName('');
    } catch {
      useToastStore.getState().showToast(t('common.save_error'), 'error');
    }
  };

  const handleTransferSubmit = async (data: any) => {
    if (!transferItem) return;
    
    // 1. Add to inventory
    await addToInventory({
      custom_name: data.custom_name,
      expiration_date: data.expiration_date,
      purchase_date: data.purchase_date,
      quantity: data.quantity,
      unit: data.unit,
      location: data.location,
      is_frozen: data.is_frozen,
      health_score: data.health_score,
      category: data.category,
      image_url: null
    });

    // 2. Remove from shopping list
    await removeItem(transferItem.id);
    setTransferItem(null);
  };

  // Una voce della lista: uguale per la spesa normale e per il carrello offerte
  const riga = (item: ShoppingItem) => (
    <div key={item.id} style={{
      // spuntata: fondo scuro invece della trasparenza (resta leggibile)
      background: item.checked ? 'var(--c-bar)' : 'var(--c-surface)',
      padding: '10px 8px 10px 6px', borderRadius: 'var(--radius-control)', display: 'flex', alignItems: 'center', gap: '8px'
    }}>
      <button 
        onClick={() => toggleItemCheck(item.id, !item.checked)}
        style={{ background: 'none', border: 'none', color: item.checked ? 'var(--c-brand)' : 'var(--c-muted)', width: '44px', height: '44px', flexShrink: 0, display: 'grid', placeItems: 'center', cursor: 'pointer' }}
      >
        {item.checked ? <CheckCircle2 size={24} /> : <Circle size={24} />}
      </button>
      
      <span style={{ flex: 1, minWidth: 0, fontSize: '1.05rem', fontWeight: 600, color: item.checked ? 'var(--c-muted)' : 'var(--c-text)', textDecoration: item.checked ? 'line-through' : 'none' }}>
        {item.name}
        {!item.checked && giaInCasa(item.name) > 0 && (
          <span style={{ display: 'block', fontSize: '0.8125rem', color: 'var(--c-muted)', fontWeight: 600, marginTop: '2px' }}>
            {t('shopping.already_have', { count: giaInCasa(item.name) })}
          </span>
        )}
        {item.offerta ? <OffertaPresa o={item.offerta} />
          : !item.checked && <OffertaSuVoce trovate={offerteVoce(item.name)} prima={prima} />}
      </span>

      {item.checked && (
        <button 
          onClick={() => setTransferItem({ id: item.id, name: item.name })}
          style={{
            background: 'var(--c-accent)', color: 'var(--c-accent-ink)', border: 'none',
            minHeight: '40px', padding: '8px 12px', borderRadius: 'var(--radius-pill)', fontSize: '0.875rem', fontWeight: 700, flexShrink: 0,
            display: 'flex', alignItems: 'center', gap: '6px', cursor: 'pointer'
          }}
        >
          {t('shopping.to_fridge')} <ArrowRight size={14} aria-hidden="true" />
        </button>
      )}

      <button 
        onClick={() => removeItem(item.id)}
        style={{ background: 'none', border: 'none', color: 'var(--c-muted)', width: '44px', height: '44px', flexShrink: 0, display: 'grid', placeItems: 'center', cursor: 'pointer' }}
      >
        <Trash2 size={20} />
      </button>
    </div>
  );

  return (
    <div style={{ padding: '20px', paddingBottom: 'var(--fab-space)', minHeight: '100%', color: 'var(--c-text)' }}>
      <div style={{ display: 'flex', alignItems: 'center', gap: '12px', marginBottom: '24px' }}>
        <div style={{ background: 'var(--c-surface)', padding: '10px', borderRadius: '14px', color: 'var(--c-muted)', display: 'grid', flexShrink: 0 }}>
          <ShoppingCart size={24} aria-hidden="true" />
        </div>
        <div style={{ flex: 1, minWidth: 0 }}>
          <h1 style={{ fontSize: '1.8rem', lineHeight: 1.05, margin: '0 0 4px' }}>{t('shopping.title')}</h1>
          <p style={{ color: 'var(--c-muted)', fontSize: '0.9rem', margin: 0 }}>
            {items.filter(i => !i.checked).length} {t('shopping.items')}
          </p>
        </div>
        <button 
          onClick={() => setShowWallet(true)}
          style={{ background: 'var(--c-surface)', border: 'none', color: 'var(--c-text)', minHeight: '44px', padding: '10px 14px', borderRadius: 'var(--radius-pill)', display: 'flex', alignItems: 'center', gap: '8px', cursor: 'pointer', fontWeight: 700, flexShrink: 0 }}
        >
          <CreditCard size={18} aria-hidden="true" /> {t('nav.loyalty')}
        </button>
      </div>

      {/* Due viste: la lista e i volantini, cosi' le offerte non stanno in fondo alla pagina */}
      <div role="tablist" aria-label={t('shopping.title')} style={{ display: 'flex', gap: 4, padding: 4, marginBottom: 20, background: 'var(--c-surface)', borderRadius: 'var(--radius-pill)' }}>
        {([['lista', t('offers.tab_list', { defaultValue: 'La mia lista' }), voci.filter((i) => !i.checked).length + carrello.length],
          ['volantini', t('offers.tab_flyers', { defaultValue: 'Volantini' }), offerte.length]] as const).map(([v, label, n]) => (
          <button key={v} role="tab" aria-selected={vista === v} onClick={() => setVista(v)}
            style={{ flex: 1, minHeight: 44, border: 'none', borderRadius: 'var(--radius-pill)', cursor: 'pointer', fontWeight: 700, fontSize: '0.95rem',
              display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 8,
              background: vista === v ? 'var(--c-accent)' : 'transparent', color: vista === v ? 'var(--c-accent-ink)' : 'var(--c-text)' }}>
            {v === 'volantini' ? <Tag size={16} aria-hidden="true" /> : <ShoppingCart size={16} aria-hidden="true" />}
            {label}{n > 0 && <span className="num" style={{ opacity: 0.8 }}>{n}</span>}
          </button>
        ))}
      </div>

      {vista === 'volantini' && (<>
      {/* I tuoi supermercati */}
      {catene.length === 0 ? (
        <button onClick={() => setSceltaAperta(true)} style={{
          width: '100%', textAlign: 'left', marginBottom: '20px', padding: '16px', borderRadius: 'var(--radius-card)',
          background: 'var(--c-surface)', border: 'none', color: 'var(--c-text)', cursor: 'pointer', font: 'inherit'
        }}>
          <span style={{ display: 'flex', alignItems: 'center', gap: 8, fontWeight: 700, fontSize: '1rem' }}>
            <Tag size={18} color="var(--c-muted)" aria-hidden="true" /> {t('offers.where', { defaultValue: 'Dove fai la spesa?' })}
          </span>
          <span style={{ display: 'block', marginTop: 4, fontSize: '0.9rem', color: 'var(--c-muted)', lineHeight: 1.4 }}>
            {t('offers.invite', { defaultValue: 'Scegli i tuoi supermercati: ti avvisiamo quando un prodotto della lista è in offerta nei loro volantini.' })}
          </span>
        </button>
      ) : (
        <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: '20px', flexWrap: 'wrap' }}>
          {catene.map((c) => (
            <span key={c} style={{
              display: 'inline-flex', alignItems: 'center', gap: 4, padding: '6px 12px', borderRadius: 999, fontSize: '0.875rem', fontWeight: 700,
              background: 'var(--c-surface)', color: 'var(--c-text)'
            }}>
              {c === prima && <Star size={13} fill="var(--c-muted)" color="var(--c-muted)" aria-hidden="true" />}{nomeCatena(c)}
            </span>
          ))}
          <button onClick={() => setSceltaAperta(true)} style={{ background: 'none', border: 'none', color: 'var(--c-accent)', fontWeight: 700, fontSize: '0.9rem', cursor: 'pointer', minHeight: '44px', padding: '0 8px', textDecoration: 'underline', textUnderlineOffset: '3px' }}>
            {t('offers.change', { defaultValue: 'Cambia' })}
          </button>
        </div>
      )}

      {/* Catene scelte il cui volantino non si puo' importare: si apre quello ufficiale */}
      {CATENE.filter((c) => catene.includes(c.id) && !c.volantino && c.sito).map((c) => (
        <a key={c.id} href={c.sito} target="_blank" rel="noopener noreferrer"
          style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 8, padding: '12px 16px', minHeight: 44, borderRadius: 'var(--radius-control)', background: 'var(--c-surface)', color: 'var(--c-text)', textDecoration: 'none', fontWeight: 700 }}>
          <Tag size={16} color="var(--c-muted)" aria-hidden="true" />
          <span style={{ flex: 1 }}>{t('offers.official', { defaultValue: 'Sfoglia il volantino {{c}}', c: c.nome })}
            <span style={{ display: 'block', fontSize: '0.8125rem', fontWeight: 500, color: 'var(--c-muted)' }}>{t('offers.official_sub', { defaultValue: 'Sul sito ufficiale: queste offerte non entrano nella ricerca' })}</span>
          </span>
          <ExternalLink size={16} aria-hidden="true" />
        </a>
      ))}

      {catene.length > 0 && (
        <CercaOfferte prima={prima} giaInCasa={giaInCasa} onAggiungi={(o) => {
          const { id: _id, nome, ...offerta } = o;
          return addItem(nome, 1, null, offerta)
            .then(() => useToastStore.getState().showToast(t('offers.added_cart', { defaultValue: 'Messa nel carrello offerte, in «La mia lista»' }), 'success'))
            .catch((e) => { useToastStore.getState().showToast(t('common.save_error'), 'error'); throw e; });
        }} />
      )}
      <NegoziVicini scelte={catene} prima={prima} />
      </>)}

      {vista === 'lista' && (<>
      {caricate && inOfferta > 0 && (
        <button onClick={() => setVista('volantini')} style={{ width: '100%', textAlign: 'left', marginBottom: 16, padding: '12px 16px', borderRadius: 'var(--radius-card)', background: 'var(--c-surface)', border: 'none', color: 'var(--c-text)', cursor: 'pointer', font: 'inherit', fontWeight: 700 }}>
          <Tag size={15} aria-hidden="true" style={{ verticalAlign: '-2px', marginRight: 6, color: 'var(--c-muted)' }} />
          {t('offers.on_list', { defaultValue: '{{n}} prodotti della tua lista sono in offerta', n: inOfferta })}
          <span style={{ display: 'block', marginTop: 2, color: 'var(--c-muted)', fontSize: '0.8125rem', fontWeight: 500 }}>{t('offers.disclaimer')}</span>
        </button>
      )}

      {/* Add form */}
      <form onSubmit={handleAdd} style={{ display: 'flex', gap: '8px', marginBottom: '20px' }}>
        <input 
          type="text" 
          value={newItemName}
          onChange={e => setNewItemName(e.target.value)}
          aria-label={t('shopping.add_placeholder')}
          placeholder={t('shopping.add_placeholder')} 
          className="input-field"
          style={{ flex: 1, minWidth: 0 }}
        />
        <button type="submit" disabled={!newItemName.trim()} style={{
          // disattivo: bordo invece del pesca pieno, cosi' resta leggibile
          background: newItemName.trim() ? 'var(--c-accent)' : 'var(--c-bar)', color: newItemName.trim() ? 'var(--c-accent-ink)' : 'var(--c-muted)',
          border: newItemName.trim() ? 'none' : '1px solid var(--c-field)',
          borderRadius: 'var(--radius-control)', width: '54px', flexShrink: 0, display: 'flex', alignItems: 'center', justifyContent: 'center'
        }}>
          <Plus size={24} aria-hidden="true" />
        </button>
      </form>

      {/* Items list */}
      <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
        {voci.map(riga)}
        {voci.length === 0 && (
          <div style={{ textAlign: 'center', padding: '40px 20px', color: 'var(--c-muted)' }}>
            <ShoppingCart size={48} aria-hidden="true" style={{ marginBottom: '16px', color: 'var(--c-rule)' }} />
            <p>{t('shopping.empty')}</p>
          </div>
        )}
      </div>

      {carrello.length > 0 && (
        <section aria-labelledby="titolo-carrello" style={{ marginTop: 24 }}>
          <h2 id="titolo-carrello" style={{ margin: '0 0 4px', fontSize: '1.3rem' }}>{t('offers.cart_title', { defaultValue: 'Carrello offerte' })}</h2>
          <p style={{ margin: '0 0 12px', color: 'var(--c-muted)', fontSize: '0.9rem' }}>{t('offers.cart_sub', { defaultValue: 'Le offerte che hai scelto dai volantini, per supermercato.' })}</p>
          {negozi.map((c) => (
            <div key={c} style={{ marginBottom: 16 }}>
              <h3 style={{ margin: '0 0 8px', fontSize: '1rem', display: 'flex', alignItems: 'center', gap: 6 }}>
                {c === prima && <Star size={14} fill="var(--c-muted)" color="var(--c-muted)" aria-hidden="true" />}{nomeCatena(c)}
              </h3>
              <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
                {carrello.filter((i) => i.offerta!.catena === c).map(riga)}
              </div>
            </div>
          ))}
        </section>
      )}
      </>)}

      {sceltaAperta && <SceltaSupermercati onClose={() => setSceltaAperta(false)} />}

      {transferItem && (
        <AddItemModal
          initialData={{ name: transferItem.name }}
          onSave={handleTransferSubmit}
          onClose={() => setTransferItem(null)}
        />
      )}

      {showWallet && <LoyaltyWalletModal onClose={() => setShowWallet(false)} />}
    </div>
  );
}

// Sotto una voce del carrello: supermercato, prezzo e periodo del volantino
function OffertaPresa({ o }: { o: OffertaSalvata }) {
  const { t } = useTranslation();
  const scaduta = o.valida_al < new Date().toLocaleDateString('sv-SE');
  const quando = o.valida_dal
    ? t('offers.from_to', { defaultValue: 'dal {{a}} al {{b}}', a: giornoMese(o.valida_dal), b: giornoMese(o.valida_al) })
    : t('offers.until', { defaultValue: 'fino al {{d}}', d: giornoMese(o.valida_al) });
  return (
    <span style={{ display: 'block', marginTop: 4, fontSize: '0.875rem', fontWeight: 500, color: 'var(--c-muted)', textDecoration: 'none' }}>
      <b className="num" style={{ color: 'var(--c-text)', fontSize: '1rem' }}>{euro(o.prezzo)}</b>
      {o.prezzo_pieno && o.prezzo_pieno > o.prezzo && <s style={{ marginLeft: 6 }}>{euro(o.prezzo_pieno)}</s>}
      {o.formato ? `, ${o.formato}` : ''}, {nomeCatena(o.catena)}
      <span style={{ display: 'block', fontWeight: scaduta ? 700 : 500 }}>
        {quando}{scaduta && ` · ${t('offers.expired', { defaultValue: 'offerta scaduta' })}`}
      </span>
    </span>
  );
}
