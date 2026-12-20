import { useState } from 'react';
import { useInventoryStore } from '../store/inventoryStore';
import { UtensilsCrossed } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import ConfirmCookModal from './ConfirmCookModal';

export default function PendingRecipeBanner() {
  const { t } = useTranslation();
  const { pendingRecipe } = useInventoryStore();
  const [showModal, setShowModal] = useState(false);

  if (!pendingRecipe) return null;

  return (
    <>
      <div 
        onClick={() => setShowModal(true)}
        style={{
          position: 'fixed',
          top: '20px',
          left: '20px',
          right: '20px',
          background: 'var(--c-bar)',
          border: '1px solid var(--c-rule)',
          borderRadius: 'var(--radius-card)',
          padding: '16px',
          display: 'flex',
          alignItems: 'center',
          gap: '12px',
          boxShadow: 'var(--shadow-card)',
          zIndex: 90,
          cursor: 'pointer'
        }}
      >
        <div style={{ background: 'var(--c-accent)', padding: '10px', borderRadius: '50%', display: 'flex', flexShrink: 0 }}>
          <UtensilsCrossed size={20} color="var(--c-accent-ink)" aria-hidden="true" />
        </div>
        <div style={{ flex: 1 }}>
          <h4 style={{ margin: 0, color: 'var(--c-text)', fontFamily: 'var(--font-display)', fontSize: '1.05rem', fontWeight: 800 }}>{t('cook.title')}</h4>
          <p style={{ margin: 0, color: 'var(--c-muted)', fontSize: '0.875rem', fontWeight: 500 }}>
            {t('cook.banner_sub', { title: pendingRecipe.title })}
          </p>
        </div>
      </div>

      {showModal && (
        <ConfirmCookModal 
          recipe={pendingRecipe}
          onClose={() => setShowModal(false)}
        />
      )}
    </>
  );
}
