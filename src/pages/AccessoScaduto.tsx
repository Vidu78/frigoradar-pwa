import { useState, useEffect, lazy } from 'react';
import { ChevronLeft } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import ProUpgradePage from './ProUpgradePage';
import { useInventoryStore } from '../store/inventoryStore';
const Profile = lazy(() => import('./Profile'));

// Prova gratuita finita e niente PRO, solo sul web: l'app si ferma qui.
// I dati non si toccano. Dal Profilo restano raggiungibili esportazione,
// eliminazione account, lingua ed Esci (GDPR); il PRO si attiva dal checkout.
export default function AccessoScaduto() {
  const { t } = useTranslation();
  const [account, setAccount] = useState(false);
  // L'esportazione CSV del Profilo legge l'inventario dallo store: qui la
  // Dashboard non c'e', quindi lo si carica (i dati sono dell'utente).
  useEffect(() => { void useInventoryStore.getState().fetchItems(); }, []);

  if (!account) return <ProUpgradePage scaduto onAccount={() => setAccount(true)} />;

  return (
    <div style={{ height: '100dvh', overflowY: 'auto' }}>
      <div style={{ padding: '12px 16px 0' }}>
        <button onClick={() => setAccount(false)} className="btn-secondary" style={{ gap: '6px', fontSize: '0.95rem' }}>
          <ChevronLeft size={18} aria-hidden="true" /> {t('pro.title')}
        </button>
      </div>
      <Profile />
    </div>
  );
}
