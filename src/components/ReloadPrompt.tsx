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
      zIndex: 100000, background: 'var(--c-scrim)', border: '1px solid var(--c-accent)',
      backdropFilter: 'blur(10px)', padding: '16px', borderRadius: '16px',
      display: 'flex', alignItems: 'center', gap: '16px', boxShadow: 'var(--shadow-card)',
      width: 'calc(100% - 40px)', maxWidth: '400px',
      animation: 'slideUp 0.3s cubic-bezier(0.16, 1, 0.3, 1)'
    }}>
      <div style={{ color: 'var(--c-text)', flex: 1 }}>
        <h4 style={{ margin: '0 0 4px 0', fontSize: '1rem', color: 'var(--c-accent)' }}>{t('common.update_title')}</h4>
        <p style={{ margin: 0, fontSize: '0.85rem', color: 'var(--c-muted)' }}>
          {t('common.update_body')}
        </p>
      </div>
      <button 
        onClick={() => updateServiceWorker(true)}
        style={{
          background: 'var(--c-accent)', color: 'var(--c-accent-ink)', border: 'none', padding: '10px 16px',
          borderRadius: '12px', fontWeight: 700, cursor: 'pointer', display: 'flex', alignItems: 'center', gap: '8px'
        }}
      >
        <RefreshCw size={16} />
        {t('common.update_button')}
      </button>
      <button aria-label={t('common.close')} onClick={() => setNeedRefresh(false)} style={{ background: 'none', border: 'none', color: 'var(--c-muted)', cursor: 'pointer' }}>
        <X size={20} />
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
