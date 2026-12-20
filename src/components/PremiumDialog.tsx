import { useDialogStore } from '../store/dialogStore';
import { AlertCircle, CheckCircle2, Info, AlertTriangle } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { useDialog } from '../lib/useDialog';

export default function PremiumDialog() {
  const { isOpen, options } = useDialogStore();
  // Montata solo quando e' aperta: cosi' useDialog prende e restituisce il fuoco
  return isOpen && options ? <Finestra /> : null;
}

function Finestra() {
  const { t } = useTranslation();
  const { options, closeDialog } = useDialogStore();
  const dialogo = useDialog(() => closeDialog(false));

  if (!options) return null;

  const {
    title,
    message,
    confirmText = t('common.confirm'),
    cancelText = t('common.cancel'),
    isAlert = false,
    type = 'warning'
  } = options;

  // Scegli icone e colori basati sul type
  let Icon = AlertTriangle;
  // Bancarella: il rosso e' solo per le scadenze, qui l'icona dice il tipo
  let accentColor = 'var(--c-accent)'; // warning

  if (type === 'danger') {
    Icon = AlertCircle;
    accentColor = 'var(--c-text)';
  } else if (type === 'success') {
    Icon = CheckCircle2;
    accentColor = 'var(--c-brand)';
  } else if (type === 'info') {
    Icon = Info;
    accentColor = 'var(--c-muted)';
  }

  return (
    <div {...dialogo} role="dialog" aria-modal="true" aria-labelledby="titolo-avviso" style={{
      position: 'fixed', inset: 0, zIndex: 100000,
      background: 'var(--c-scrim)',
      display: 'flex', alignItems: 'center', justifyContent: 'center',
      padding: '24px', animation: 'fadeIn 0.2s ease-out'
    }}>
      <div style={{
        background: 'var(--c-bg)',
        borderRadius: 'var(--radius-card)', width: '100%', maxWidth: '360px',
        padding: '28px 24px', display: 'flex', flexDirection: 'column',
        alignItems: 'center', textAlign: 'center',
        boxShadow: `var(--shadow-card)`,
        animation: 'scaleUp 0.2s ease-out'
      }}>
        
        {/* Icona circolare animata */}
        <div style={{
          width: '72px', height: '72px', borderRadius: '36px',
          background: 'var(--c-bar)', color: accentColor,
          display: 'flex', alignItems: 'center', justifyContent: 'center',
          marginBottom: '20px'
        }}>
          <Icon size={36} strokeWidth={2.2} aria-hidden="true" />
        </div>

        {/* Testo */}
        <h2 id="titolo-avviso" style={{ margin: '0 0 12px 0', fontSize: '1.5rem', fontWeight: 800, color: 'var(--c-text)' }}>
          {title}
        </h2>
        <div style={{ margin: '0 0 28px 0', color: 'var(--c-muted)', fontSize: '0.95rem', lineHeight: '1.5', whiteSpace: 'pre-wrap' }}>
          {message}
        </div>

        {/* Bottoni */}
        <div style={{ display: 'flex', gap: '12px', width: '100%', flexDirection: isAlert ? 'column' : 'row' }}>
          {!isAlert && (
            <button
              onClick={() => closeDialog(false)}
              style={{
                flex: 1, padding: '16px', borderRadius: 'var(--radius-control)',
                background: 'var(--c-surface)', border: '1px solid var(--c-field)',
                color: 'var(--c-text)', fontWeight: 700, fontSize: '1rem', cursor: 'pointer'
              }}
            >
              {cancelText}
            </button>
          )}
          <button
            onClick={() => closeDialog(true)}
            style={{
              flex: 1, padding: '16px', borderRadius: 'var(--radius-control)',
              background: 'var(--c-accent)',
              border: 'none', color: 'var(--c-accent-ink)', fontWeight: 800, fontSize: '1rem', cursor: 'pointer'
            }}
          >
            {confirmText}
          </button>
        </div>
      </div>

      <style>{`
        @keyframes fadeIn {
          from { opacity: 0; }
          to { opacity: 1; }
        }
        @keyframes scaleUp {
          from { transform: scale(0.9); opacity: 0; }
          to { transform: scale(1); opacity: 1; }
        }
      `}</style>
    </div>
  );
}
