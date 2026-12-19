import { useState, useEffect } from 'react';
import { useShoppingStore } from '../store/shoppingStore';
import { useInventoryStore } from '../store/inventoryStore';
import { useAuthStore } from '../store/authStore';
import { ShoppingCart, CheckCircle2, Circle, Plus, Trash2, ArrowRight, Lock } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import AddItemModal from '../components/AddItemModal';
import { LoyaltyWalletModal } from './LoyaltyWallet';
import { CreditCard } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { inNativeApp } from '../lib/nativeApp';
import { useOfferteStore } from '../store/offerteStore';
import { offertePer } from '../utils/offerte';
import { nomeCatena } from '../data/catene';
import { OffertaSuVoce, SceltaSupermercati, CercaOfferte, NegoziVicini } from '../components/Volantini';
import { Star, Tag } from 'lucide-react';

export default function ShoppingList() {
  const navigate = useNavigate();
  const { t } = useTranslation();
  const { isPro } = useAuthStore();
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
  useEffect(() => { void carica(); }, [carica]);
  const offerteVoce = (name: string) => offertePer(name, offerte, prima);
  const inOfferta = items.filter((i) => !i.checked && offerteVoce(i.name).length > 0).length;
  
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
    await addItem(newItemName.trim());
    setNewItemName('');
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

  return (
    <div style={{ padding: '20px', paddingBottom: '120px', minHeight: '100%', color: 'white' }}>
      <div style={{ display: 'flex', alignItems: 'center', gap: '12px', marginBottom: '24px' }}>
        <div style={{ background: 'var(--primary)', padding: '10px', borderRadius: '14px', color: 'black' }}>
          <ShoppingCart size={24} />
        </div>
        <div style={{ flex: 1 }}>
          <h1 style={{ fontSize: '1.8rem', fontWeight: 800, margin: 0 }}>{t('shopping.title')}</h1>
          <p style={{ color: 'var(--text-muted)', fontSize: '0.9rem', margin: 0 }}>
            {items.filter(i => !i.checked).length} {t('shopping.items')}
          </p>
        </div>
        <button 
          onClick={() => setShowWallet(true)}
          style={{ background: 'rgba(255,255,255,0.1)', border: 'none', color: 'white', padding: '10px 14px', borderRadius: '12px', display: 'flex', alignItems: 'center', gap: '8px', cursor: 'pointer', fontWeight: 'bold' }}
        >
          <CreditCard size={18} /> {t('nav.loyalty')}
        </button>
      </div>

      {!isPro && (
        <div style={{ position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, backdropFilter: 'blur(12px)', background: 'rgba(0,0,0,0.4)', zIndex: 50, display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', padding: '20px', textAlign: 'center' }}>
          <div style={{ width: '80px', height: '80px', borderRadius: '50%', background: 'linear-gradient(135deg, #FFD700 0%, #FFA500 100%)', display: 'flex', alignItems: 'center', justifyContent: 'center', marginBottom: '24px', boxShadow: '0 0 30px rgba(255,215,0,0.4)' }}>
            <Lock size={40} color="black" />
          </div>
          <h2 style={{ fontSize: '1.8rem', marginBottom: '12px', color: '#FFD700' }}>{t('common.premium_feature')}</h2>
          <p style={{ color: 'white', fontSize: '1.1rem', marginBottom: '32px', maxWidth: '300px', lineHeight: '1.5' }}>{t('shopping.premium_sub')}</p>
          {!inNativeApp() && <button 
            onClick={() => navigate('/pro')}
            style={{ padding: '16px 32px', borderRadius: '16px', border: 'none', background: 'linear-gradient(135deg, #FFD700 0%, #FFA500 100%)', color: 'black', fontSize: '1.1rem', fontWeight: 800, cursor: 'pointer', boxShadow: '0 8px 20px rgba(255, 215, 0, 0.4)' }}
          >
            {t('common.discover_pro')}
          </button>}
        </div>
      )}

      {/* I tuoi supermercati */}
      {catene.length === 0 ? (
        <button onClick={() => setSceltaAperta(true)} style={{
          width: '100%', textAlign: 'left', marginBottom: '20px', padding: '16px', borderRadius: '16px',
          background: 'rgba(255,214,10,0.08)', border: '1px solid rgba(255,214,10,0.4)', color: 'white', cursor: 'pointer'
        }}>
          <span style={{ display: 'flex', alignItems: 'center', gap: 8, fontWeight: 700, fontSize: '1rem' }}>
            <Tag size={18} color="#FFD60A" /> {t('offers.where', { defaultValue: 'Dove fai la spesa?' })}
          </span>
          <span style={{ display: 'block', marginTop: 4, fontSize: '0.88rem', color: 'var(--text-muted)', lineHeight: 1.4 }}>
            {t('offers.invite', { defaultValue: 'Scegli i tuoi supermercati: ti avvisiamo quando un prodotto della lista è in offerta nei loro volantini.' })}
          </span>
        </button>
      ) : (
        <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: '20px', flexWrap: 'wrap' }}>
          {catene.map((c) => (
            <span key={c} style={{
              display: 'inline-flex', alignItems: 'center', gap: 4, padding: '6px 10px', borderRadius: 999, fontSize: '0.8rem', fontWeight: 600,
              background: c === prima ? 'rgba(255,214,10,0.15)' : 'rgba(255,255,255,0.08)', color: c === prima ? '#FFD60A' : 'white'
            }}>
              {c === prima && <Star size={12} fill="#FFD60A" />}{nomeCatena(c)}
            </span>
          ))}
          <button onClick={() => setSceltaAperta(true)} style={{ background: 'none', border: 'none', color: 'var(--primary)', fontWeight: 700, fontSize: '0.85rem', cursor: 'pointer', padding: '6px 4px' }}>
            {t('offers.change', { defaultValue: 'Cambia' })}
          </button>
          {caricate && inOfferta > 0 && (
            <p style={{ width: '100%', margin: '6px 0 0', color: '#FFD60A', fontWeight: 700, fontSize: '0.9rem' }}>
              <Tag size={14} style={{ verticalAlign: '-2px', marginRight: 6 }} />
              {t('offers.on_list', { defaultValue: '{{n}} prodotti della tua lista sono in offerta', n: inOfferta })}
            </p>
          )}
        </div>
      )}

      {/* Add form */}
      <form onSubmit={handleAdd} style={{ display: 'flex', gap: '12px', marginBottom: '24px' }}>
        <input 
          type="text" 
          value={newItemName}
          onChange={e => setNewItemName(e.target.value)}
          placeholder={t('shopping.add_placeholder')} 
          style={{
            flex: 1, padding: '16px', borderRadius: '16px',
            background: 'var(--bg-panel)', border: '1px solid var(--border)',
            color: 'white', fontSize: '1rem'
          }}
        />
        <button type="submit" disabled={!newItemName.trim()} style={{
          background: 'var(--primary)', color: 'black', border: 'none',
          borderRadius: '16px', width: '54px', display: 'flex', alignItems: 'center', justifyContent: 'center',
          opacity: newItemName.trim() ? 1 : 0.5
        }}>
          <Plus size={24} />
        </button>
      </form>

      {/* Items list */}
      <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
        {items.map(item => (
          <div key={item.id} style={{
            background: 'var(--bg-panel)', border: `1px solid ${!item.checked && offerteVoce(item.name).length ? 'rgba(255,214,10,0.55)' : 'var(--border)'}`,
            padding: '16px', borderRadius: '16px', display: 'flex', alignItems: 'center', gap: '16px',
            opacity: item.checked ? 0.6 : 1, transition: 'all 0.3s ease'
          }}>
            <button 
              onClick={() => toggleItemCheck(item.id, !item.checked)}
              style={{ background: 'none', border: 'none', color: item.checked ? 'var(--primary)' : 'var(--text-muted)', padding: 0, cursor: 'pointer' }}
            >
              {item.checked ? <CheckCircle2 size={24} /> : <Circle size={24} />}
            </button>
            
            <span style={{ flex: 1, fontSize: '1.1rem', textDecoration: item.checked ? 'line-through' : 'none' }}>
              {item.name}
              {!item.checked && giaInCasa(item.name) > 0 && (
                <span style={{ display: 'block', fontSize: '0.75rem', color: '#FF9F0A', fontWeight: 600, marginTop: '2px' }}>
                  {t('shopping.already_have', { count: giaInCasa(item.name) })}
                </span>
              )}
              {!item.checked && <OffertaSuVoce trovate={offerteVoce(item.name)} prima={prima} />}
            </span>

            {item.checked && (
              <button 
                onClick={() => setTransferItem({ id: item.id, name: item.name })}
                style={{
                  background: 'rgba(50, 215, 75, 0.2)', color: '#32D74B', border: 'none',
                  padding: '8px 12px', borderRadius: '8px', fontSize: '0.8rem', fontWeight: 600,
                  display: 'flex', alignItems: 'center', gap: '6px', cursor: 'pointer'
                }}
              >
                {t('shopping.to_fridge')} <ArrowRight size={14} />
              </button>
            )}

            <button 
              onClick={() => removeItem(item.id)}
              style={{ background: 'none', border: 'none', color: '#FF453A', padding: '4px', cursor: 'pointer' }}
            >
              <Trash2 size={20} />
            </button>
          </div>
        ))}
        {items.length === 0 && (
          <div style={{ textAlign: 'center', padding: '40px 20px', color: 'var(--text-muted)' }}>
            <ShoppingCart size={48} style={{ opacity: 0.2, marginBottom: '16px' }} />
            <p>{t('shopping.empty')}</p>
          </div>
        )}
      </div>

      {catene.length > 0 && (
        <CercaOfferte prima={prima} giaInCasa={giaInCasa} onAggiungi={(nome) => addItem(nome)} />
      )}
      <NegoziVicini scelte={catene} prima={prima} />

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
