import { useState, useEffect, lazy } from 'react';
import { ChevronLeft } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import ProUpgradePage from './ProUpgradePage';
import { useInventoryStore } from '../store/inventoryStore';
const Profile = lazy(() => import('./Profile'));
const FamilySharing = lazy(() => import('./FamilySharing'));

// Prova gratuita finita e niente PRO, solo sul web: l'app si ferma qui.
// I dati non si toccano. Dal Profilo restano raggiungibili esportazione,
// eliminazione account, lingua ed Esci (GDPR); il PRO si attiva dal checkout.
// Anche Famiglia resta aperta: chi entra con il codice di una famiglia PRO
// diventa PRO, e chi e' in una famiglia non PRO deve poterne uscire.
export default function AccessoScaduto() {
  const { t } = useTranslation();
  const [vista, setVista] = useState<'pro' | 'account' | 'family'>('pro');
  // L'esportazione CSV del Profilo legge l'inventario dallo store: qui la
  // Dashboard non c'e', quindi lo si carica (i dati sono dell'utente).
  useEffect(() => { void useInventoryStore.getState().fetchItems(); }, []);
  // Il pulsante Famiglia del Profilo manda 'changeTab': qui non c'e' AppContainer ad ascoltarlo
  useEffect(() => {
    const apri = (e: Event) => { if ((e as CustomEvent).detail === 'family') setVista('family'); };
    document.addEventListener('changeTab', apri);
    return () => document.removeEventListener('changeTab', apri);
  }, []);

  if (vista === 'pro') return <ProUpgradePage scaduto onAccount={() => setVista('account')} />;

  return (
    <div style={{ height: '100dvh', overflowY: 'auto' }}>
      <div style={{ padding: '12px 16px 0' }}>
        <button onClick={() => setVista(vista === 'family' ? 'account' : 'pro')} className="btn-secondary" style={{ gap: '6px', fontSize: '0.95rem' }}>
          <ChevronLeft size={18} aria-hidden="true" /> {vista === 'family' ? t('nav.profile', { defaultValue: 'Profilo' }) : t('pro.title')}
        </button>
      </div>
      {vista === 'family' ? <FamilySharing /> : <Profile />}
    </div>
  );
}
