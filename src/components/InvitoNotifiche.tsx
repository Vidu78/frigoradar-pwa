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
    <div role="region" aria-label={t('push_invite.title')} style={{ background: '#0B2E2A', borderBottom: '1px solid rgba(0,255,170,0.25)', padding: '12px 16px', display: 'flex', alignItems: 'center', gap: '12px', color: 'white', flexShrink: 0, zIndex: 999 }}>
      <Bell size={22} color="#00FFAA" aria-hidden="true" style={{ flexShrink: 0 }} />
      <div style={{ flex: 1, minWidth: 0 }}>
        <div style={{ fontWeight: 700, fontSize: '0.9rem' }}>{t('push_invite.title')}</div>
        <div style={{ fontSize: '0.78rem', opacity: 0.8 }}>{t('push_invite.sub')}</div>
      </div>
      <button onClick={chiudi} disabled={attendo} style={{ background: 'none', border: 'none', color: 'rgba(255,255,255,0.75)', fontSize: '0.85rem', padding: '10px 6px', cursor: 'pointer' }}>
        {t('push_invite.later')}
      </button>
      <button onClick={attiva} disabled={attendo} style={{ background: '#00FFAA', color: '#051A18', border: 'none', borderRadius: '20px', fontWeight: 700, fontSize: '0.85rem', padding: '10px 14px', cursor: 'pointer' }}>
        {t('push_invite.yes')}
      </button>
    </div>
  );
}
