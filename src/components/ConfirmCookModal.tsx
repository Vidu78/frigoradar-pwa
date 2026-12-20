import { useState } from 'react';
import { useDialog } from '../lib/useDialog';
import { useInventoryStore, type PendingRecipe } from '../store/inventoryStore';
import { useToastStore } from '../store/toastStore';
import { X, CheckCircle2 } from 'lucide-react';
import { useTranslation } from 'react-i18next';

interface ConfirmCookModalProps {
  recipe: PendingRecipe;
  onClose: () => void;
}

export default function ConfirmCookModal({ recipe, onClose }: ConfirmCookModalProps) {
  const dialogo = useDialog(onClose);
  const { t } = useTranslation();
  const { consumeRecipeIngredients, setPendingRecipe } = useInventoryStore();
  
  // Create a local state for editing ingredients before confirming
  const [ingredients, setIngredients] = useState(
    recipe.ingredients_used.map(ing => ({ ...ing }))
  );
  
  const [saving, setSaving] = useState(false);
  const [success, setSuccess] = useState(false);

  const handleUpdateQty = (index: number, delta: number) => {
    const newIngredients = [...ingredients];
    const newQty = Math.max(0, newIngredients[index].quantity_deducted + delta);
    newIngredients[index].quantity_deducted = newQty;
    setIngredients(newIngredients);
  };

  const handleConfirm = async () => {
    setSaving(true);
    // Filter out items that were set to 0
    const finalIngredients = ingredients.filter(i => i.quantity_deducted > 0);
    
    try {
      await consumeRecipeIngredients(finalIngredients);
    } catch {
      // Offline o errore DB: la ricetta resta in sospeso, si riprova dopo.
      setSaving(false);
      useToastStore.getState().showToast(t('common.save_error'), 'error');
      return;
    }
    setPendingRecipe(null);
    setSuccess(true);
    
    setTimeout(() => {
      onClose();
    }, 2000);
  };

  const handleDiscard = () => {
    setPendingRecipe(null);
    onClose();
  };

  if (success) {
    return (
      <div {...dialogo} role="dialog" aria-modal="true" aria-labelledby="titolo-cucinato" style={{
        position: 'fixed', top: 0, left: 0, right: 0, bottom: 0,
        background: 'var(--c-scrim)', zIndex: 1000,
        display: 'flex', alignItems: 'center', justifyContent: 'center',
        backdropFilter: 'blur(5px)'
      }}>
        <div style={{ textAlign: 'center', animation: 'slideUp 0.4s ease' }}>
          <div style={{ width: '80px', height: '80px', borderRadius: '50%', background: 'var(--c-surface)', display: 'flex', alignItems: 'center', justifyContent: 'center', margin: '0 auto 16px auto' }}>
            <CheckCircle2 size={48} color="var(--c-brand)" />
          </div>
          <h2 id="titolo-cucinato" style={{ color: 'var(--c-text)', margin: 0 }}>{t('cook.done_title')}</h2>
          <p style={{ color: 'var(--text-muted)' }}>{t('cook.done_sub')}</p>
        </div>
      </div>
    );
  }

  return (
    <div {...dialogo} role="dialog" aria-modal="true" aria-labelledby="titolo-cucina" style={{
      position: 'fixed', top: 0, left: 0, right: 0, bottom: 0,
      background: 'var(--c-scrim)', zIndex: 1000,
      display: 'flex', alignItems: 'flex-end',
      backdropFilter: 'blur(5px)'
    }}>
      <div style={{
        background: 'var(--bg-panel-solid)',
        width: '100%', borderTopLeftRadius: '24px', borderTopRightRadius: '24px',
        padding: '24px', paddingBottom: 'calc(24px + env(safe-area-inset-bottom))',
        borderTop: '1px solid var(--border)',
        boxShadow: 'var(--shadow-card)',
        animation: 'slideUp 0.3s cubic-bezier(0.16, 1, 0.3, 1)'
      }}>
        
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '16px' }}>
          <h3 id="titolo-cucina" style={{ margin: 0, fontSize: '1.3rem', fontWeight: 600, color: 'var(--c-text)' }}>
            {t('cook.title')}
          </h3>
          <button aria-label={t('common.close')} onClick={onClose} style={{ background: 'var(--c-surface)', border: 'none', color: 'var(--c-text)', borderRadius: '50%', padding: '8px', cursor: 'pointer' }}>
            <X size={20} />
          </button>
        </div>

        <p style={{ color: 'var(--primary)', marginBottom: '24px', fontSize: '1.1rem', fontWeight: 600 }}>
          {recipe.title}
        </p>
        <p style={{ color: 'var(--text-muted)', fontSize: '0.9rem', marginBottom: '16px' }}>
          {t('cook.sub')}
        </p>

        <div style={{ display: 'flex', flexDirection: 'column', gap: '12px', marginBottom: '32px', maxHeight: '40vh', overflowY: 'auto' }}>
          {ingredients.map((ing, idx) => (
            <div key={idx} style={{ 
              display: 'flex', justifyContent: 'space-between', alignItems: 'center', 
              background: 'var(--c-surface)', padding: '12px', borderRadius: '12px' 
            }}>
              <div style={{ display: 'flex', flexDirection: 'column' }}>
                <span style={{ color: 'var(--c-text)', fontWeight: 500 }}>{ing.name}</span>
                <span style={{ color: 'var(--text-muted)', fontSize: '0.8rem' }}>{ing.unit || 'pz'}</span>
              </div>
              <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
                <button onClick={() => handleUpdateQty(idx, -1)} style={{ background: 'var(--c-surface)', border: 'none', color: 'var(--c-text)', width: '32px', height: '32px', borderRadius: '8px', fontSize: '1.2rem', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>-</button>
                <span style={{ color: 'var(--c-text)', fontWeight: 700, width: '20px', textAlign: 'center' }}>{ing.quantity_deducted}</span>
                <button onClick={() => handleUpdateQty(idx, 1)} style={{ background: 'var(--c-surface)', border: 'none', color: 'var(--c-text)', width: '32px', height: '32px', borderRadius: '8px', fontSize: '1.2rem', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>+</button>
              </div>
            </div>
          ))}
        </div>

        <div style={{ display: 'flex', gap: '12px' }}>
          <button 
            onClick={handleDiscard}
            disabled={saving}
            style={{
              flex: 1, padding: '16px', borderRadius: '16px', border: '1px solid var(--c-field)',
              background: 'transparent', color: 'var(--c-text)', fontSize: '1rem', fontWeight: 600,
              cursor: 'pointer'
            }}
          >
            {t('common.cancel')}
          </button>
          <button 
            onClick={handleConfirm}
            disabled={saving}
            style={{
              flex: 2, padding: '16px', borderRadius: '16px', border: 'none',
              background: 'var(--c-brand)', color: 'var(--c-accent-ink)', fontSize: '1rem', fontWeight: 700,
              cursor: 'pointer', display: 'flex', justifyContent: 'center'
            }}
          >
            {saving ? t('common.saving') : t('cook.confirm')}
          </button>
        </div>

      </div>
    </div>
  );
}
