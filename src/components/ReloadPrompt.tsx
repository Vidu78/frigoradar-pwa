// @ts-ignore
import { useRegisterSW } from 'virtual:pwa-register/react';
import { RefreshCw, X } from 'lucide-react';
import { useTranslation } from 'react-i18next';

export default function ReloadPrompt() {
  const { t } = useTranslation();
  const {
    needRefresh: [needRefresh, setNeedRefresh],
    updateServiceWorker,
  } = useRegisterSW({
    onRegistered(r: any) {
      console.log('SW Registered: ' + r);
    },
    onRegisterError(error: any) {
      console.log('SW registration error', error);
    },
  });

  if (!needRefresh) return null;

  return (
    <div style={{
      position: 'fixed', bottom: '80px', left: '50%', transform: 'translateX(-50%)',
      zIndex: 100000, background: 'var(--c-bar)', border: '1px solid var(--c-rule)',
      padding: '16px', borderRadius: 'var(--radius-card)',
      display: 'flex', alignItems: 'center', gap: '12px', boxShadow: 'var(--shadow-card)',
      width: 'calc(100% - 40px)', maxWidth: '400px',
      animation: 'slideUp 0.2s ease-out'
    }}>
      <div style={{ color: 'var(--c-text)', flex: 1 }}>
        <h4 style={{ margin: '0 0 4px 0', fontFamily: 'var(--font-display)', fontWeight: 800, fontSize: '1.05rem', color: 'var(--c-text)' }}>{t('common.update_title')}</h4>
        <p style={{ margin: 0, fontSize: '0.875rem', color: 'var(--c-muted)' }}>
          {t('common.update_body')}
        </p>
      </div>
      <button 
        onClick={() => updateServiceWorker(true)}
        style={{
          background: 'var(--c-accent)', color: 'var(--c-accent-ink)', border: 'none', padding: '10px 14px',
          minHeight: '44px', flexShrink: 0, fontSize: '0.875rem',
          borderRadius: 'var(--radius-control)', fontWeight: 700, cursor: 'pointer', display: 'flex', alignItems: 'center', gap: '8px'
        }}
      >
        <RefreshCw size={16} aria-hidden="true" />
        {t('common.update_button')}
      </button>
      <button aria-label={t('common.close')} onClick={() => setNeedRefresh(false)} style={{ width: '44px', height: '44px', flexShrink: 0, display: 'grid', placeItems: 'center', background: 'none', border: 'none', borderRadius: 'var(--radius-pill)', color: 'var(--c-text)', cursor: 'pointer' }}>
        <X size={20} aria-hidden="true" />
      </button>

      <style>{`
        @keyframes slideUp {
          from { transform: translate(-50%, 100%); opacity: 0; }
          to { transform: translate(-50%, 0); opacity: 1; }
        }
      `}</style>
    </div>
  );
}
