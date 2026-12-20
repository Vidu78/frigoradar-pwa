import { X, Plus, Link as LinkIcon, Image as ImageIcon } from 'lucide-react';
import { useDialog } from '../lib/useDialog';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';

interface BarcodeAssociationModalProps {
  scannedData: any;
  candidates: any[];
  onClose: () => void;
  onAddNew: () => void;
  onAssociate: (itemId: string, updates: any) => Promise<void>;
}

export default function BarcodeAssociationModal({ scannedData, candidates, onClose, onAddNew, onAssociate }: BarcodeAssociationModalProps) {
  const dialogo = useDialog(onClose);
  const { t } = useTranslation();
  const [associating, setAssociating] = useState<string | null>(null);

  const handleAssociate = async (itemId: string) => {
    setAssociating(itemId);
    const updates: any = { barcode: scannedData.barcode };
    if (scannedData.imageUrl) updates.image_url = scannedData.imageUrl;
    if (scannedData.brand) updates.brand = scannedData.brand;
    if (scannedData.ingredients) updates.ingredients = scannedData.ingredients;
    if (scannedData.nutriscore) updates.nutriscore = scannedData.nutriscore;
    if (scannedData.nutritional_info) updates.nutritional_info = scannedData.nutritional_info;
    if (scannedData.health_score && scannedData.health_score !== 'Sconosciuto') updates.health_score = scannedData.health_score;

    await onAssociate(itemId, updates);
    setAssociating(null);
  };

  return (
    <div {...dialogo} role="dialog" aria-modal="true" aria-labelledby="titolo-associa" style={{
      position: 'fixed', top: 0, left: 0, right: 0, bottom: 0,
      background: 'var(--c-scrim)', zIndex: 1100,
      display: 'flex', alignItems: 'center', justifyContent: 'center', padding: '20px',
      backdropFilter: 'blur(5px)'
    }}>
      <div style={{
        background: 'var(--bg-panel-solid)', width: '100%', maxWidth: '400px',
        borderRadius: '24px', overflow: 'hidden',
        boxShadow: 'var(--shadow-card)'
      }}>
        <div style={{ padding: '20px', borderBottom: '1px solid var(--c-rule)', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <h3 id="titolo-associa" style={{ margin: 0, fontSize: '1.2rem', fontWeight: 700 }}>{t('barcode_assoc.title')}</h3>
          <button aria-label={t('common.close')} onClick={onClose} style={{ background: 'transparent', border: 'none', color: 'var(--c-text)', cursor: 'pointer' }}><X size={24} /></button>
        </div>

        <div style={{ padding: '20px' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '16px', marginBottom: '24px' }}>
            {scannedData.imageUrl ? (
              <img src={scannedData.imageUrl} alt="" style={{ width: '60px', height: '60px', borderRadius: '12px', objectFit: 'cover' }} />
            ) : (
              <div style={{ width: '60px', height: '60px', borderRadius: '12px', background: 'var(--c-surface)', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                <ImageIcon size={24} color="var(--c-muted)" />
              </div>
            )}
            <div>
              <div style={{ fontWeight: 700, fontSize: '1.1rem' }}>{scannedData.name}</div>
              <div style={{ fontSize: '0.85rem', color: 'var(--text-muted)' }}>{scannedData.brand || scannedData.category}</div>
            </div>
          </div>

          <button 
            onClick={onAddNew}
            style={{
              width: '100%', padding: '14px', background: 'var(--primary)', color: 'var(--c-accent-ink)',
              border: 'none', borderRadius: '16px', fontWeight: 700, fontSize: '1rem',
              display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '8px', cursor: 'pointer', marginBottom: '24px'
            }}
          >
            <Plus size={20} /> {t('barcode_assoc.add_new')}
          </button>

          {candidates.length > 0 && (
            <>
              <div style={{ fontSize: '0.9rem', color: 'var(--text-muted)', marginBottom: '12px', fontWeight: 600 }}>{t('barcode_assoc.or_link')}</div>
              <div style={{ display: 'flex', flexDirection: 'column', gap: '8px', maxHeight: '250px', overflowY: 'auto' }}>
                {candidates.map(c => (
                  <button
                    key={c.id}
                    onClick={() => handleAssociate(c.id)}
                    disabled={associating !== null}
                    style={{
                      display: 'flex', alignItems: 'center', justifyContent: 'space-between',
                      padding: '12px', background: 'var(--c-surface)', border: '1px solid var(--c-rule)',
                      borderRadius: '12px', color: 'var(--c-text)', cursor: associating === c.id ? 'wait' : 'pointer',
                      textAlign: 'left'
                    }}
                  >
                    <div style={{ flex: 1, paddingRight: '8px' }}>
                      <div style={{ fontWeight: 600, color: 'var(--c-text)' }}>{c.custom_name || c.name}</div>
                      <div style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>{c.category} • {c.location}</div>
                    </div>
                    {associating === c.id ? <div className="animate-spin" style={{ width: '20px', height: '20px', border: '2px solid var(--primary)', borderTopColor: 'transparent', borderRadius: '50%', flexShrink: 0 }} /> : <LinkIcon size={18} color="var(--primary)" style={{ flexShrink: 0 }} />}
                  </button>
                ))}
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
