import { useToastStore } from '../store/toastStore';
import { CheckCircle2, AlertTriangle, Info, X } from 'lucide-react';
import { useTranslation } from 'react-i18next';

export default function Toast() {
  const { t } = useTranslation();
  const { message, type, hideToast } = useToastStore();

  if (!message) return null;

  const config = {
    // Bancarella: fondo scuro unico, il tipo lo dice l'icona (rosso solo per le scadenze)
    success: { border: 'var(--c-brand)', color: 'var(--c-brand)', icon: CheckCircle2 },
    error: { border: 'var(--c-accent)', color: 'var(--c-accent)', icon: AlertTriangle },
    info: { border: 'var(--c-field)', color: 'var(--c-muted)', icon: Info },
  }[type];

  const Icon = config.icon;

  return (
    <div role={type === 'error' ? 'alert' : 'status'} style={{
      position: 'fixed',
      top: 'calc(16px + env(safe-area-inset-top, 0px))',
      left: '50%',
      transform: 'translateX(-50%)',
      zIndex: 9999,
      display: 'flex',
      alignItems: 'center',
      gap: '12px',
      padding: '6px 6px 6px 16px',
      minHeight: '56px',
      borderRadius: 'var(--radius-control)',
      background: 'var(--c-bar)',
      border: `1px solid ${config.border}`,
      boxShadow: 'var(--shadow-card)',
      width: 'calc(100% - 40px)',
      maxWidth: '400px',
      animation: 'slideDown 0.25s ease-out',
    }}>
      <div style={{ color: config.color, display: 'flex', flexShrink: 0 }}>
        <Icon size={22} aria-hidden="true" />
      </div>
      
      <p style={{ flex: 1, margin: 0, color: 'var(--c-text)', fontSize: '0.95rem', fontWeight: 600, lineHeight: '1.35' }}>
        {message}
      </p>
      
      <button aria-label={t('common.close')} 
        onClick={hideToast} 
        style={{ 
          background: 'none', border: 'none', color: 'var(--c-muted)', 
 
          cursor: 'pointer', width: '44px', height: '44px', flexShrink: 0, display: 'grid', placeItems: 'center' 
        }}
      >
        <X size={18} />
      </button>

      <style>{`
        @keyframes slideDown {
          from { transform: translate(-50%, -20px); opacity: 0; }
          to { transform: translate(-50%, 0); opacity: 1; }
        }
      `}</style>
    </div>
  );
}
