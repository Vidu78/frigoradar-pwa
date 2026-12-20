import { useState } from 'react';
import { useDialog } from '../lib/useDialog';
import { authHeaders, limiteRaggiunto, aiOccupata } from '../lib/api';
import { X, Camera, Loader2, Check, Receipt, AlertTriangle, CircleCheck } from 'lucide-react';
import { useToastStore } from '../store/toastStore';
import { addDays, format } from 'date-fns';
import AddItemModal from './AddItemModal';
import { useAuthStore } from '../store/authStore';
import { supabase } from '../lib/supabase';
import { useLoyaltyStore } from '../store/loyaltyStore';
import { useTranslation } from 'react-i18next';
import { categoryLabel } from '../utils/labels';

interface ReceiptScannerModalProps {
  onClose: () => void;
  onSaveItem: (data: any) => Promise<void>;
}

export default function ReceiptScannerModal({ onClose, onSaveItem }: ReceiptScannerModalProps) {
  const dialogo = useDialog(onClose);
  const { session } = useAuthStore();
  const { t, i18n } = useTranslation();
  const { showToast } = useToastStore();
  const [scanning, setScanning] = useState(false);
  const [items, setItems] = useState<any[]>([]);
  const [step, setStep] = useState<'camera' | 'review'>('camera');
  
  // State per gestire l'apertura di AddItemModal per un singolo item dallo scontrino
  const [enrichingItemIndex, setEnrichingItemIndex] = useState<number | null>(null);

  const handlePhotoScan = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setScanning(true);

    const compressImage = (fileToCompress: File): Promise<string> => {
      return new Promise((resolve, reject) => {
        const reader = new FileReader();
        reader.readAsDataURL(fileToCompress);
        reader.onload = (event) => {
          const img = new Image();
          img.src = event.target?.result as string;
          img.onload = () => {
            const canvas = document.createElement('canvas');
            // Risoluzione più alta per gli scontrini (testo piccolo)
            const MAX_WIDTH = 1200; 
            const MAX_HEIGHT = 1600;
            let width = img.width;
            let height = img.height;

            if (width > height) {
              if (width > MAX_WIDTH) {
                height *= MAX_WIDTH / width;
                width = MAX_WIDTH;
              }
            } else {
              if (height > MAX_HEIGHT) {
                width *= MAX_HEIGHT / height;
                height = MAX_HEIGHT;
              }
            }
            canvas.width = width;
            canvas.height = height;
            const ctx = canvas.getContext('2d');
            ctx?.drawImage(img, 0, 0, width, height);
            resolve(canvas.toDataURL('image/jpeg', 0.7)); 
          };
          img.onerror = (err) => reject(err);
        };
        reader.onerror = (err) => reject(err);
      });
    };

    try {
      showToast(t('receipt.analyzing'), 'info');
      const base64String = await compressImage(file);
      
      const res = await fetch('/api/analyzeReceipt', {
        method: 'POST',
        headers: await authHeaders(),
        body: JSON.stringify({ image: base64String, language: i18n.language })
      });

      if (await limiteRaggiunto(res)) return;
      if (await aiOccupata(res)) return;

      if (res.ok) {
        const data = await res.json();
        if (data.items && Array.isArray(data.items) && data.items.length > 0) {
          // Aggiunge stato locale per ogni riga
          const itemsWithState = data.items.map((item: any) => ({
            ...item,
            status: 'pending' // 'pending', 'saved'
          }));
          setItems(itemsWithState);
          setStep('review');
          setStep('review');
          showToast(t('receipt.found', { count: itemsWithState.length }), 'success');
          
          // Gestione Punti e Sconti Fedeltà
          if (data.store_name) {
            const loyaltyStore = useLoyaltyStore.getState();
            // Assicuriamoci di avere le carte caricate
            if (loyaltyStore.cards.length === 0) await loyaltyStore.fetchCards();
            
            const match = loyaltyStore.cards.find(c => 
              c.store_name.toLowerCase().includes(data.store_name.toLowerCase()) || 
              data.store_name.toLowerCase().includes(c.store_name.toLowerCase())
            );
            
            if (match) {
              if (data.loyalty_points !== undefined && data.loyalty_points !== null) {
                await loyaltyStore.updatePoints(match.id, data.loyalty_points);
                showToast(t('receipt.points_updated', { points: data.loyalty_points, store: match.store_name }), 'success');
              }
              if (data.discounts && Array.isArray(data.discounts) && data.discounts.length > 0) {
                await loyaltyStore.addDiscounts(data.discounts, match.id, match.store_name);
                showToast(t('receipt.discounts_found', { count: data.discounts.length, store: match.store_name }), 'success');
              }
            }
          }
          
          // Salvataggio scontrino in background
          if (session?.user?.id) {
            const fileName = `${session.user.id}/${Date.now()}.jpg`;
            const { data: uploadData, error: uploadError } = await supabase.storage
              .from('receipts')
              .upload(fileName, file);
              
            if (!uploadError && uploadData) {
              const totalAmount = data.items.reduce((acc: number, item: any) => acc + (item.price || 0) * (item.quantity || 1), 0);
              
              await supabase.from('receipts').insert({
                user_id: session.user.id,
                store_name: t('receipt.scanned_store'),
                total_amount: totalAmount,
                items_count: data.items.length,
                image_url: fileName
              });
            }
          }

        } else {
          showToast(t('receipt.no_food'), 'error');
        }
      } else {
        showToast(t('receipt.analyze_error'), 'error');
      }
    } catch (error) {
      console.error("Errore scanner scontrino:", error);
      showToast(t('common.network_error'), 'error');
    } finally {
      setScanning(false);
      e.target.value = '';
    }
  };

  const handleQuickSave = async (index: number) => {
    const item = items[index];
    const presumedExpiry = format(addDays(new Date(), item.estimated_shelf_life_days || 7), 'yyyy-MM-dd');
    
    try {
      await onSaveItem({
        custom_name: item.name || item.raw_name,
        expiration_date: presumedExpiry,
        purchase_date: format(new Date(), 'yyyy-MM-dd'),
        quantity: item.quantity || 1,
        unit: item.unit || 'pz',
        location: item.storage_type || 'PANTRY',
        is_frozen: item.storage_type === 'FREEZER',
        category: item.category || 'Altro',
        price: item.price || null,
        health_score: "Sconosciuto"
      });
      
      const newItems = [...items];
      newItems[index].status = 'saved';
      setItems(newItems);
      showToast(t('receipt.item_saved', { name: item.name }), 'success');
    } catch (err) {
      console.error(err);
      showToast(t('common.save_error'), 'error');
    }
  };

  const handleEnrichedSave = async (data: any) => {
    if (enrichingItemIndex === null) return;
    
    try {
      // Uniamo il prezzo originario dello scontrino ai dati salvati
      const itemFromReceipt = items[enrichingItemIndex];
      const payload = {
        ...data,
        price: itemFromReceipt.price || null
      };
      
      await onSaveItem(payload);
      
      const newItems = [...items];
      newItems[enrichingItemIndex].status = 'saved';
      setItems(newItems);
      setEnrichingItemIndex(null);
    } catch (err) {
      console.error(err);
      showToast(t('common.save_error'), 'error');
    }
  };

  const handleImportAll = async () => {
    setScanning(true); // Uso scanning come stato di caricamento generico
    try {
      let savedCount = 0;
      for (let i = 0; i < items.length; i++) {
        const item = items[i];
        if (item.status === 'pending') {
          const productData = {
            custom_name: item.name || item.raw_name,
            quantity: item.quantity || 1,
            unit: item.unit || 'pz',
            category: item.category || 'Altro',
            location: item.storage_type || 'FRIDGE',
            expiration_date: format(addDays(new Date(), item.default_shelf_life_days || 7), 'yyyy-MM-dd'),
            purchase_date: format(new Date(), 'yyyy-MM-dd'),
          };
          await onSaveItem(productData);
          setItems(prev => {
            const next = [...prev];
            next[i].status = 'saved';
            return next;
          });
          savedCount++;
        }
      }
      showToast(t('receipt.imported', { count: savedCount }), 'success');
    } catch (e) {
      console.error(e);
      showToast(t('receipt.import_error'), 'error');
    } finally {
      setScanning(false);
    }
  };

  const allSaved = items.length > 0 && items.every(i => i.status === 'saved');

  return (
    <div {...dialogo} role="dialog" aria-modal="true" aria-labelledby="titolo-scontrino" style={{
      position: 'fixed', top: 0, left: 0, right: 0, bottom: 0,
      background: 'var(--c-scrim)', zIndex: 1200,
      display: 'flex', alignItems: 'flex-end'
    }}>
      <div style={{
        background: 'var(--c-bg)', width: '100%', height: '90vh',
        borderTopLeftRadius: 'var(--radius-card)', borderTopRightRadius: 'var(--radius-card)',
        padding: '24px', paddingBottom: 'calc(24px + env(safe-area-inset-bottom))',
        display: 'flex', flexDirection: 'column',
        boxShadow: 'var(--shadow-card)',
        animation: 'slideUp 0.3s ease-out'
      }}>
        
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '20px' }}>
          <h3 id="titolo-scontrino" style={{ margin: 0, fontSize: '1.4rem', fontFamily: 'var(--font-display)', fontWeight: 800, display: 'flex', alignItems: 'center', gap: '8px' }}>
            <Receipt size={24} color="var(--c-accent)" aria-hidden="true" />
            {step === 'camera' ? t('receipt.title') : t('receipt.cart_title')}
          </h3>
          <button aria-label={t('common.close')} onClick={onClose} className="icon-button">
            <X size={20} aria-hidden="true" />
          </button>
        </div>

        {step === 'camera' && (
          <div style={{ flex: 1, display: 'flex', flexDirection: 'column', justifyContent: 'center', alignItems: 'center', gap: '20px' }}>
            <div style={{ textAlign: 'center', color: 'var(--c-muted)' }}>
              <p>{t('receipt.intro')}</p>
              <p>{t('receipt.intro_sub')}</p>
            </div>
            
            <label 
              style={{
                width: '100%', maxWidth: '300px', height: '200px',
                background: 'var(--c-surface)',
                border: '2px dashed var(--c-accent)', borderRadius: 'var(--radius-card)',
                display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: '16px',
                cursor: 'pointer', color: 'var(--c-accent)'
              }}
            >
              <input 
                type="file" accept="image/*" capture="environment" 
                onChange={handlePhotoScan} style={{ display: 'none' }} disabled={scanning}
              />
              {scanning ? (
                <>
                  <Loader2 size={48} className="animate-spin" aria-hidden="true" />
                  <span style={{ fontWeight: 600 }}>{t('receipt.reading')}</span>
                </>
              ) : (
                <>
                  <Camera size={48} aria-hidden="true" />
                  <span style={{ fontFamily: 'var(--font-display)', fontWeight: 800, fontSize: '1.15rem' }}>{t('receipt.take_photo')}</span>
                </>
              )}
            </label>
          </div>
        )}

        {step === 'review' && (
          <div style={{ flex: 1, overflowY: 'auto', display: 'flex', flexDirection: 'column', gap: '12px' }}>
            {allSaved && (
              <div style={{ background: 'var(--c-bar)', color: 'var(--c-text)', padding: '20px 16px', borderRadius: 'var(--radius-card)', textAlign: 'center', marginBottom: '10px', display: 'flex', flexDirection: 'column', alignItems: 'center' }}>
                <CircleCheck size={36} color="var(--c-brand)" aria-hidden="true" style={{ marginBottom: '8px' }} />
                <h4 style={{ margin: '0 0 8px 0', fontSize: '1.2rem', fontFamily: 'var(--font-display)', fontWeight: 800 }}>{t('receipt.all_saved')}</h4>
                <p style={{ margin: 0, fontSize: '0.9rem', color: 'var(--c-muted)' }}>{t('receipt.all_saved_sub')}</p>
                <button onClick={onClose} className="btn-primary" style={{ marginTop: '16px', minWidth: '160px' }}>{t('common.close')}</button>
              </div>
            )}

            {!allSaved && (
               <>
                 <div style={{ display: 'flex', alignItems: 'center', gap: '8px', background: 'var(--c-surface)', color: 'var(--c-accent)', padding: '12px', borderRadius: 'var(--radius-control)', marginBottom: '8px' }}>
                   <AlertTriangle size={20} style={{ flexShrink: 0 }} aria-hidden="true" />
                   <span style={{ fontSize: '0.85rem', lineHeight: '1.3' }}>{t('receipt.approve_hint')}</span>
                 </div>
                 
                 <button 
                   onClick={handleImportAll}
                   disabled={scanning}
                   className="btn-primary"
                   style={{
                     width: '100%',
                     fontWeight: 800,
                     fontSize: '1.05rem',
                     gap: '10px',
                     marginBottom: '16px'
                   }}
                 >
                   {scanning ? <Loader2 size={22} className="animate-spin" aria-hidden="true" /> : <Check size={22} aria-hidden="true" />}
                   Importa Tutto Rapidamente
                 </button>
               </>
            )}

            {items.map((item, index) => (
              <div key={index} style={{ 
                background: item.status === 'saved' ? 'var(--c-bar)' : 'var(--c-surface)', 
                border: item.status === 'saved' ? '1px solid var(--c-bar)' : '1px solid var(--c-rule)',
                padding: '16px', borderRadius: 'var(--radius-card)',
                display: 'flex', flexDirection: 'column', gap: '12px'
              }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start' }}>
                  <div style={{ flex: 1, paddingRight: '12px' }}>
                    <h4 style={{ margin: '0 0 4px 0', fontSize: '1rem', color: 'var(--c-text)' }}>{item.name || item.raw_name}</h4>
                    <p style={{ margin: 0, fontSize: '0.8125rem', color: 'var(--c-muted)' }}>
                      {categoryLabel(item.category, t)} • {item.storage_type === 'FRIDGE' ? t('dashboard.fridge') : item.storage_type === 'FREEZER' ? t('dashboard.freezer') : t('dashboard.pantry')}
                    </p>
                  </div>
                  <div style={{ textAlign: 'right' }}>
                    <span className="num" style={{ display: 'block', fontSize: '1.2rem', color: 'var(--c-accent)' }}>
                      {item.price ? `€${item.price.toFixed(2)}` : '--'}
                    </span>
                    <span style={{ fontSize: '0.8125rem', color: 'var(--c-muted)' }}>x{item.quantity} {item.unit}</span>
                  </div>
                </div>

                {item.status === 'pending' && (
                  <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '8px', marginTop: '8px' }}>
                    <button 
                      onClick={() => handleQuickSave(index)}
                      style={{ background: 'transparent', color: 'var(--c-text)', border: '1px solid var(--c-field)', minHeight: '44px', padding: '10px', borderRadius: 'var(--radius-control)', fontWeight: 700, display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '6px', cursor: 'pointer' }}
                    >
                      <Check size={18} aria-hidden="true" /> {t('receipt.quick_save')}
                    </button>
                    <button 
                      onClick={() => setEnrichingItemIndex(index)}
                      style={{ background: 'var(--c-bar)', color: 'var(--c-accent)', border: '1px solid var(--c-accent)', minHeight: '44px', padding: '10px', borderRadius: 'var(--radius-control)', fontWeight: 700, display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '6px', cursor: 'pointer' }}
                    >
                      <Camera size={18} aria-hidden="true" /> {t('receipt.expiry_photo')}
                    </button>
                  </div>
                )}
                {item.status === 'saved' && (
                  <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '6px', color: 'var(--c-brand)', fontSize: '0.9rem', fontWeight: 700 }}>
                    <CircleCheck size={16} aria-hidden="true" /> {t('receipt.saved_in_fridge')}
                  </div>
                )}
              </div>
            ))}
          </div>
        )}

      </div>

      {enrichingItemIndex !== null && (
        <AddItemModal
          initialData={{
            name: items[enrichingItemIndex].name,
            category: items[enrichingItemIndex].category,
            location: items[enrichingItemIndex].storage_type,
            quantity: items[enrichingItemIndex].quantity,
            unit: items[enrichingItemIndex].unit
          }}
          initialInputMode="photo"
          onSave={handleEnrichedSave}
          onClose={() => setEnrichingItemIndex(null)}
        />
      )}
    </div>
  );
}
