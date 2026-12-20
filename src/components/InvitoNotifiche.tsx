import { useState } from 'react';
import { Bell } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { useAuthStore } from '../store/authStore';
import { useInventoryStore } from '../store/inventoryStore';
import { useToastStore } from '../store/toastStore';
import { attivaPush, pushDisponibile } from '../lib/push';

// Nessun utente vero aveva mai attivato le notifiche: l'interruttore stava solo
// nel Profilo. Le proponiamo appena c'e' il primo prodotto, una volta sola.
const CHIAVE = 'fr_invito_push';

export default function InvitoNotifiche() {
  const { t } = useTranslation();
  const userId = useAuthStore((s) => s.session?.user?.id);
  const ciSonoProdotti = useInventoryStore((s) => s.items.length > 0);
  const { showToast } = useToastStore();
  const [chiuso, setChiuso] = useState(() => localStorage.getItem(CHIAVE) === '1');
  const [attendo, setAttendo] = useState(false);

  if (chiuso || !userId || !ciSonoProdotti || !pushDisponibile() || Notification.permission !== 'default') return null;

  const chiudi = () => {
    localStorage.setItem(CHIAVE, '1');
    setChiuso(true);
  };

  const attiva = async () => {
    setAttendo(true);
    try {
      const esito = await attivaPush(userId);
      if (esito === 'ok') showToast(t('profile.push_on_ok'), 'success');
    } catch (e) {
      console.error(e);
    }
    chiudi();
  };

  return (
    <div role="region" aria-label={t('push_invite.title')} style={{ background: 'var(--c-bar)', borderBottom: '1px solid var(--c-rule)', padding: '10px 16px', display: 'flex', alignItems: 'center', gap: '10px', color: 'var(--c-text)', flexShrink: 0, zIndex: 999 }}>
      <Bell size={22} color="var(--c-accent)" aria-hidden="true" style={{ flexShrink: 0 }} />
      <div style={{ flex: 1, minWidth: 0 }}>
        <div style={{ fontFamily: 'var(--font-display)', fontWeight: 800, fontSize: '0.95rem' }}>{t('push_invite.title')}</div>
        <div style={{ fontSize: '0.8125rem', color: 'var(--c-muted)' }}>{t('push_invite.sub')}</div>
      </div>
      <button onClick={chiudi} disabled={attendo} style={{ background: 'transparent', border: '1px solid var(--c-field)', borderRadius: 'var(--radius-control)', color: 'var(--c-text)', fontSize: '0.875rem', fontWeight: 600, padding: '10px 12px', minHeight: '44px', flexShrink: 0, cursor: 'pointer' }}>
        {t('push_invite.later')}
      </button>
      <button onClick={attiva} disabled={attendo} style={{ background: 'var(--c-accent)', color: 'var(--c-accent-ink)', border: 'none', borderRadius: 'var(--radius-control)', fontWeight: 700, fontSize: '0.875rem', padding: '10px 14px', minHeight: '44px', flexShrink: 0, cursor: 'pointer' }}>
        {t('push_invite.yes')}
      </button>
    </div>
  );
}
