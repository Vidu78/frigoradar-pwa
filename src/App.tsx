import React, { useEffect, useState, lazy, Suspense } from 'react';
import { useTranslation } from 'react-i18next';
import { BrowserRouter as Router, Routes, Route, Navigate, useLocation } from 'react-router-dom';
import { useAuthStore } from './store/authStore';
import { Loader2 } from 'lucide-react';
import { supabase } from './lib/supabase';
import { inNativeApp } from './lib/nativeApp';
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
  
  useEffect(() => {
    const handleTabChange = (e: Event) => {
      const customEvent = e as CustomEvent<TabType>;
      setActiveTab(customEvent.detail);
    };
    const handleOpenReceipt = () => setShowReceiptScanner(true);
    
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
        <div style={{ background: 'linear-gradient(135deg, var(--primary) 0%, #27AE60 100%)', padding: '12px 16px', display: 'flex', alignItems: 'center', justifyContent: 'space-between', zIndex: 1000, position: 'relative', flexShrink: 0 }}>
          <button type="button" style={{ display: 'flex', alignItems: 'center', gap: '12px', color: 'black', background: 'none', border: 'none', padding: 0, font: 'inherit', textAlign: 'left', cursor: 'pointer' }} onClick={handleInstallApp}>
            <Download size={20} />
            <div style={{ display: 'flex', flexDirection: 'column' }}>
              <span style={{ fontWeight: 700, fontSize: '0.9rem' }}>{t('app.install_title')}</span>
              <span style={{ fontSize: '0.75rem', opacity: 0.8 }}>{t('app.install_sub')}</span>
            </div>
          </button>
          <button aria-label={t('common.close')} onClick={() => setDeferredPrompt(null)} style={{ background: 'rgba(0,0,0,0.1)', border: 'none', color: 'black', width: '28px', height: '28px', borderRadius: '50%', display: 'flex', alignItems: 'center', justifyContent: 'center', cursor: 'pointer' }}>
            <X size={16} />
          </button>
        </div>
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
          background: 'rgba(0,0,0,0.6)', backdropFilter: 'blur(4px)',
          zIndex: 1000, display: 'flex', alignItems: 'flex-end'
        }} onClick={() => setShowActionSheet(false)}>
          <div style={{
            background: 'var(--bg-panel-solid)', width: '100%',
            padding: '24px 16px calc(24px + env(safe-area-inset-bottom)) 16px',
            borderTopLeftRadius: '24px', borderTopRightRadius: '24px',
            animation: 'slideUp 0.3s ease-out', display: 'flex', flexDirection: 'column', gap: '12px'
          }} onClick={e => e.stopPropagation()}>
            <h3 id="titolo-aggiunta" style={{ margin: '0 0 16px 0', textAlign: 'center', fontSize: '1.1rem' }}>{t('app.add_mode_title')}</h3>
            
            <button onClick={() => { setShowActionSheet(false); setShowReceiptScanner(true); }} style={{
              background: 'rgba(255,255,255,0.05)', border: '1px solid var(--primary)', color: 'white',
              padding: '16px', borderRadius: '16px', display: 'flex', alignItems: 'center', gap: '16px', cursor: 'pointer'
            }}>
              <div style={{ background: 'var(--primary)', padding: '10px', borderRadius: '50%', color: 'black' }}><Receipt size={24} /></div>
              <div style={{ textAlign: 'left' }}>
                <div style={{ fontWeight: 700, fontSize: '1rem' }}>{t('app.mode_receipt')}</div>
                <div style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>{t('app.mode_receipt_sub')}</div>
              </div>
            </button>
            
            <button onClick={() => { setShowActionSheet(false); setAddMode('photo'); setShowAddModal(true); }} style={{
              background: 'rgba(255,255,255,0.05)', border: 'none', color: 'white',
              padding: '16px', borderRadius: '16px', display: 'flex', alignItems: 'center', gap: '16px', cursor: 'pointer'
            }}>
              <div style={{ background: 'rgba(46, 204, 113, 0.2)', padding: '10px', borderRadius: '50%', color: '#2ECC71' }}><Camera size={24} /></div>
              <div style={{ textAlign: 'left' }}>
                <div style={{ fontWeight: 700, fontSize: '1rem' }}>{t('app.mode_photo')}</div>
                <div style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>{t('app.mode_photo_sub')}</div>
              </div>
            </button>

            <button onClick={() => { setShowActionSheet(false); setAddMode('manual'); setShowAddModal(true); }} style={{
              background: 'rgba(255,255,255,0.05)', border: 'none', color: 'white',
              padding: '16px', borderRadius: '16px', display: 'flex', alignItems: 'center', gap: '16px', cursor: 'pointer'
            }}>
              <div style={{ background: 'rgba(255, 107, 91, 0.2)', padding: '10px', borderRadius: '50%', color: 'var(--accent)' }}><PlusIcon size={24} /></div>
              <div style={{ textAlign: 'left' }}>
                <div style={{ fontWeight: 700, fontSize: '1rem' }}>{t('app.mode_manual')}</div>
                <div style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>{t('app.mode_manual_sub')}</div>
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
  const { session, loading, hasCompletedOnboarding } = useAuthStore();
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
        <Loader2 className="animate-spin" size={40} color="#00FFAA" />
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

  // Il tutorial vive nella Dashboard, dove stanno gli elementi che indica
  // ([data-tour=...]). Qui ce n'era una seconda copia che partiva su qualunque
  // rotta: puntava a bersagli inesistenti e ricompariva a ogni accesso.

  return (
    <Router>
      <PremiumDialog />
      <Suspense fallback={
        <div style={{ height: '100dvh', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
          <Loader2 className="animate-spin" size={40} color="#00FFAA" />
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
