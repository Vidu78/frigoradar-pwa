import React, { useEffect, useState, lazy, Suspense } from 'react';
import { useTranslation } from 'react-i18next';
import { BrowserRouter as Router, Routes, Route, Navigate, useLocation, Link } from 'react-router-dom';
import { useAuthStore, statoPiano } from './store/authStore';
import { Loader2 } from 'lucide-react';
import { supabase } from './lib/supabase';
import { inNativeApp, nienteAcquisto } from './lib/nativeApp';
import { invitoPro } from './lib/api';
const AuthPage = lazy(() => import('./pages/AuthPage'));
const Dashboard = lazy(() => import('./pages/Dashboard'));
const AiRecipes = lazy(() => import('./pages/AiRecipes'));
const ShoppingList = lazy(() => import('./pages/ShoppingList'));
const Profile = lazy(() => import('./pages/Profile'));
const ProUpgradePage = lazy(() => import('./pages/ProUpgradePage'));
const FeedbackPage = lazy(() => import('./pages/FeedbackPage'));
const EliminaAccountPage = lazy(() => import('./pages/EliminaAccountPage'));
const Onboarding = lazy(() => import('./pages/Onboarding'));
const FamilySharing = lazy(() => import('./pages/FamilySharing'));
const LoyaltyWallet = lazy(() => import('./pages/LoyaltyWallet'));
const AccessoScaduto = lazy(() => import('./pages/AccessoScaduto'));
import BottomNavigation, { type TabType } from './components/BottomNavigation';
import PendingRecipeBanner from './components/PendingRecipeBanner';
import Toast from './components/Toast';
import InvitoNotifiche from './components/InvitoNotifiche';
import { Download, X, Receipt, Camera, Plus as PlusIcon } from 'lucide-react';
const AddItemModal = lazy(() => import('./components/AddItemModal'));
const ReceiptScannerModal = lazy(() => import('./components/ReceiptScannerModal'));
import { useInventoryStore } from './store/inventoryStore';
import PremiumDialog from './components/PremiumDialog';
import Dialogo from './components/Dialogo';
import ReloadPrompt from './components/ReloadPrompt';
import OfflineBanner from './components/OfflineBanner';
import ProTag from './components/ProTag';

const AppContainer = () => {
  const { t } = useTranslation();
  // La notifica di scadenza apre direttamente la scheda giusta: senza questo
  // l'utente atterrava sul frigo e doveva ritrovare da solo cosa stava scadendo.
  const TAB_VALIDE: TabType[] = ['fridge', 'shopping', 'recipes', 'profile', 'family', 'loyalty'];
  const tabIniziale = () => {
    const chiesta = new URLSearchParams(window.location.search).get('tab') as TabType | null;
    return chiesta && TAB_VALIDE.includes(chiesta) ? chiesta : 'fridge';
  };
  const [activeTab, setActiveTab] = useState<TabType>(tabIniziale);
  const [showActionSheet, setShowActionSheet] = useState(false);
  const [showReceiptScanner, setShowReceiptScanner] = useState(false);
  const [showAddModal, setShowAddModal] = useState(false);
  const [addMode, setAddMode] = useState<'manual' | 'photo'>('manual');
  const { addItem } = useInventoryStore();
  const piano = useAuthStore();
  const { isPro } = piano;
  const { inProva, giorniProva } = statoPiano(piano);
  // Foto AI e scontrino sono solo PRO: sul web invito al PRO, negli store spariscono
  const aiNascosta = !isPro && nienteAcquisto();
  
  useEffect(() => {
    const handleTabChange = (e: Event) => {
      const customEvent = e as CustomEvent<TabType>;
      setActiveTab(customEvent.detail);
    };
    const handleOpenReceipt = () => {
      if (useAuthStore.getState().isPro) setShowReceiptScanner(true);
      else void invitoPro();
    };
    
    document.addEventListener('changeTab', handleTabChange);
    document.addEventListener('openReceiptScanner', handleOpenReceipt);

    // Il ?tab= ha gia' fatto il suo lavoro: via dall'indirizzo, altrimenti
    // resta appiccicato e un ricaricamento riporta sempre alla stessa scheda.
    if (new URLSearchParams(window.location.search).has('tab')) {
      window.history.replaceState({}, '', window.location.pathname);
    }
    return () => {
      document.removeEventListener('changeTab', handleTabChange);
      document.removeEventListener('openReceiptScanner', handleOpenReceipt);
    };
  }, []);
  const [deferredPrompt, setDeferredPrompt] = useState<any>(null);

  useEffect(() => {
    const handleBeforeInstall = (e: Event) => {
      e.preventDefault();
      setDeferredPrompt(e);
    };
    window.addEventListener('beforeinstallprompt', handleBeforeInstall);
    return () => window.removeEventListener('beforeinstallprompt', handleBeforeInstall);
  }, []);

  const handleInstallApp = async () => {
    if (deferredPrompt) {
      deferredPrompt.prompt();
      const { outcome } = await deferredPrompt.userChoice;
      if (outcome === 'accepted') {
        setDeferredPrompt(null);
      }
    }
  };

  return (
    <div style={{ height: '100dvh', width: '100vw', overflow: 'hidden', position: 'relative', display: 'flex', flexDirection: 'column' }}>
      <Toast />
      <InvitoNotifiche />

      {/* PWA Install Banner */}
      {deferredPrompt && (
        <div style={{ background: 'var(--c-bar)', borderBottom: '1px solid var(--c-rule)', padding: '8px 12px 8px 16px', display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '12px', zIndex: 1000, position: 'relative', flexShrink: 0 }}>
          <button type="button" style={{ display: 'flex', alignItems: 'center', gap: '12px', minHeight: '44px', color: 'var(--c-text)', background: 'none', border: 'none', padding: 0, font: 'inherit', textAlign: 'left', cursor: 'pointer' }} onClick={handleInstallApp}>
            <span style={{ width: '40px', height: '40px', borderRadius: '50%', background: 'var(--c-accent)', color: 'var(--c-accent-ink)', display: 'grid', placeItems: 'center', flexShrink: 0 }}>
              <Download size={20} aria-hidden="true" />
            </span>
            <div style={{ display: 'flex', flexDirection: 'column' }}>
              <span style={{ fontWeight: 700, fontSize: '0.95rem' }}>{t('app.install_title')}</span>
              <span style={{ fontSize: '0.8125rem', color: 'var(--c-muted)' }}>{t('app.install_sub')}</span>
            </div>
          </button>
          <button aria-label={t('common.close')} onClick={() => setDeferredPrompt(null)} className="icon-button">
            <X size={18} aria-hidden="true" />
          </button>
        </div>
      )}

      {/* Prova gratuita (solo web): un promemoria discreto, non un muro */}
      {inProva && !nienteAcquisto() && (
        <Link to="/pro" style={{ flexShrink: 0, display: 'flex', justifyContent: 'center', gap: '8px', padding: '6px 12px', fontSize: '0.8125rem', color: 'var(--c-muted)', background: 'var(--c-bar)', borderBottom: '1px solid var(--c-rule)', textDecoration: 'none' }}>
          <span>{t('pro.trial_left', { count: giorniProva })}</span>
          <span style={{ color: 'var(--c-accent)', fontWeight: 700 }}>{t('pro.trial_cta')}</span>
        </Link>
      )}

      <div style={{ flexShrink: 0 }}>
        <PendingRecipeBanner />
      </div>
      
      <div style={{ flex: 1, overflowY: 'auto', WebkitOverflowScrolling: 'touch', position: 'relative' }}>
        {activeTab === 'fridge' && <Dashboard />}
        {activeTab === 'shopping' && <ShoppingList />}
        {activeTab === 'recipes' && <AiRecipes />}
        {activeTab === 'profile' && <Profile />}
        {activeTab === 'family' && <FamilySharing />}
        {activeTab === 'loyalty' && <LoyaltyWallet />}
      </div>
      <BottomNavigation activeTab={activeTab} onTabChange={setActiveTab} onAddClick={() => setShowActionSheet(true)} />

      {/* ACTION SHEET */}
      {showActionSheet && (
        <Dialogo onClose={() => setShowActionSheet(false)} labelledBy="titolo-aggiunta" style={{
          position: 'fixed', top: 0, left: 0, right: 0, bottom: 0,
          background: 'var(--c-scrim)',
          zIndex: 1000, display: 'flex', alignItems: 'flex-end'
        }} onClick={() => setShowActionSheet(false)}>
          <div style={{
            background: 'var(--c-bg)', width: '100%',
            padding: '24px 16px calc(24px + env(safe-area-inset-bottom)) 16px',
            borderTopLeftRadius: 'var(--radius-card)', borderTopRightRadius: 'var(--radius-card)',
            borderTop: '1px solid var(--c-rule)',
            animation: 'slideUp 0.25s ease-out', display: 'flex', flexDirection: 'column', gap: '10px'
          }} onClick={e => e.stopPropagation()}>
            <h3 id="titolo-aggiunta" style={{ margin: '0 0 12px 0', textAlign: 'center', fontSize: '1.3rem', fontFamily: 'var(--font-display)', fontWeight: 800 }}>{t('app.add_mode_title')}</h3>

            {!aiNascosta && <button onClick={() => { setShowActionSheet(false); if (isPro) setShowReceiptScanner(true); else void invitoPro(); }} style={{
              background: 'var(--c-surface)', border: 'none', color: 'var(--c-text)',
              padding: '14px 16px', minHeight: '72px', borderRadius: 'var(--radius-card)', display: 'flex', alignItems: 'center', gap: '16px', cursor: 'pointer'
            }}>
              <div style={{ background: 'var(--c-bar)', width: '48px', height: '48px', borderRadius: '50%', color: 'var(--c-accent)', display: 'grid', placeItems: 'center', flexShrink: 0 }}><Receipt size={24} aria-hidden="true" /></div>
              <div style={{ textAlign: 'left' }}>
                <div style={{ fontWeight: 700, fontSize: '1rem' }}>{t('app.mode_receipt')}{!isPro && <ProTag />}</div>
                <div style={{ fontSize: '0.8125rem', color: 'var(--c-muted)' }}>{t('app.mode_receipt_sub')}</div>
              </div>
            </button>}

            {!aiNascosta && <button onClick={() => { setShowActionSheet(false); if (!isPro) { void invitoPro(); return; } setAddMode('photo'); setShowAddModal(true); }} style={{
              background: 'var(--c-surface)', border: 'none', color: 'var(--c-text)',
              padding: '14px 16px', minHeight: '72px', borderRadius: 'var(--radius-card)', display: 'flex', alignItems: 'center', gap: '16px', cursor: 'pointer'
            }}>
              <div style={{ background: 'var(--c-bar)', width: '48px', height: '48px', borderRadius: '50%', color: 'var(--c-accent)', display: 'grid', placeItems: 'center', flexShrink: 0 }}><Camera size={24} aria-hidden="true" /></div>
              <div style={{ textAlign: 'left' }}>
                <div style={{ fontWeight: 700, fontSize: '1rem' }}>{t('app.mode_photo')}{!isPro && <ProTag />}</div>
                <div style={{ fontSize: '0.8125rem', color: 'var(--c-muted)' }}>{t('app.mode_photo_sub')}</div>
              </div>
            </button>}

            <button onClick={() => { setShowActionSheet(false); setAddMode('manual'); setShowAddModal(true); }} style={{
              background: 'var(--c-surface)', border: 'none', color: 'var(--c-text)',
              padding: '14px 16px', minHeight: '72px', borderRadius: 'var(--radius-card)', display: 'flex', alignItems: 'center', gap: '16px', cursor: 'pointer'
            }}>
              <div style={{ background: 'var(--c-bar)', width: '48px', height: '48px', borderRadius: '50%', color: 'var(--c-accent)', display: 'grid', placeItems: 'center', flexShrink: 0 }}><PlusIcon size={24} aria-hidden="true" /></div>
              <div style={{ textAlign: 'left' }}>
                <div style={{ fontWeight: 700, fontSize: '1rem' }}>{t('app.mode_manual')}</div>
                <div style={{ fontSize: '0.8125rem', color: 'var(--c-muted)' }}>{t('app.mode_manual_sub')}</div>
              </div>
            </button>
          </div>
        </Dialogo>
      )}

      {showReceiptScanner && (
        <ReceiptScannerModal 
          onClose={() => setShowReceiptScanner(false)} 
          onSaveItem={async (data) => {
            await addItem(data);
          }}
        />
      )}

      {showAddModal && (
        <AddItemModal 
          initialData={null}
          initialInputMode={addMode}
          onSave={async (data) => {
            await addItem(data);
            setShowAddModal(false);
          }}
          onClose={() => setShowAddModal(false)}
        />
      )}

    </div>
  );
};

// Protected Route Component
let guestTried = false;
const ProtectedRoute = ({ children }: { children: React.ReactNode }) => {
  const piano = useAuthStore();
  const { session, loading, hasCompletedOnboarding } = piano;
  const location = useLocation();
  const [guestPending, setGuestPending] = useState(false);

  // Apple 5.1.1(v): nell'app iOS si entra senza account (utente anonimo
  // Supabase); il login resta facoltativo dal Profilo. Una volta per avvio:
  // dopo un logout si torna alla pagina di accesso.
  useEffect(() => {
    if (loading || session || !inNativeApp() || guestTried) return;
    guestTried = true;
    setGuestPending(true);
    void supabase.auth.signInAnonymously().finally(() => setGuestPending(false));
  }, [loading, session]);

  if (loading || guestPending || (!session && inNativeApp() && !guestTried)) {
    return (
      <div style={{ height: '100dvh', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
        <Loader2 className="animate-spin" size={40} color="var(--c-accent)" />
      </div>
    );
  }

  if (!session) {
    return <Navigate to="/auth" />;
  }

  // Se l'utente è loggato ma non ha finito l'onboarding e NON è già nella pagina onboarding
  if (session && !hasCompletedOnboarding && location.pathname !== '/onboarding') {
    return <Navigate to="/onboarding" replace />;
  }

  // Prova finita e niente PRO: sul web l'app si ferma su "Passa a PRO" (i dati
  // restano). /pro resta aperta per il ritorno dal pagamento Stripe.
  // Nelle app degli store no: li' il PRO non si puo' comprare (vedi nienteAcquisto).
  if (statoPiano(piano).scaduto && !nienteAcquisto() && location.pathname !== '/pro' && location.pathname !== '/onboarding') {
    return <AccessoScaduto />;
  }

  return <>{children}</>;
};

function App() {
  const { initialize } = useAuthStore();

  useEffect(() => {
    // Qui prima c'era una "pulizia cache" che a ogni primo avvio cancellava
    // TUTTE le cache e ricaricava la pagina. Cancellava anche il precache che
    // il service worker stava scrivendo in quel momento: l'installazione non
    // finiva mai, navigator.serviceWorker.ready non si risolveva e le notifiche
    // push non partivano su nessun dispositivo. Le versioni vecchie le pulisce
    // gia' il service worker con cleanupOutdatedCaches() + registerType autoUpdate.
    initialize();
  }, [initialize]);

  // Il benvenuto e' solo /onboarding (3 schermate): il tour guidato a 6 passi
  // sopra la Dashboard e' stato tolto il 21/12/2026.

  return (
    <Router>
      <PremiumDialog />
      <Suspense fallback={
        <div style={{ height: '100dvh', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
          <Loader2 className="animate-spin" size={40} color="var(--c-accent)" />
        </div>
      }>
      {/* stesso flex di #root: le pagine restano impaginate come prima */}
      <main style={{ flex: 1, display: 'flex', flexDirection: 'column' }}>
      <Routes>
        <Route path="/auth" element={<AuthPage />} />
        <Route path="/feedback" element={<FeedbackPage />} />
        <Route path="/elimina-account" element={<EliminaAccountPage />} />
        <Route 
          path="/onboarding" 
          element={
            <ProtectedRoute>
              <Onboarding />
            </ProtectedRoute>
          } 
        />
        <Route 
          path="/" 
          element={
            <ProtectedRoute>
              <AppContainer />
            </ProtectedRoute>
          } 
        />
        <Route 
          path="/pro" 
          element={
            <ProtectedRoute>
              <ProUpgradePage />
            </ProtectedRoute>
          } 
        />
        <Route path="/loyalty" element={
          <ProtectedRoute>
            <LoyaltyWallet />
          </ProtectedRoute>
        } />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
      </main>
      </Suspense>
      <OfflineBanner />
      <ReloadPrompt />
    </Router>
  );
}

export default App;
