import { useState, useEffect } from 'react';
import { StorageImage } from '../components/StorageImage';
import { useAuthStore, statoPiano } from '../store/authStore';
import { supabase } from '../lib/supabase';
import { User, CheckCircle2, Loader2, LogOut, ChevronRight, Settings, Users, Bell, Palette, LifeBuoy, Globe, X, Receipt, Star } from 'lucide-react';
import Dialogo from '../components/Dialogo';
import SavingsStats from '../components/SavingsStats';
import { useTranslation } from 'react-i18next';
import { useDialogStore } from '../store/dialogStore';
import { useToastStore } from '../store/toastStore';
import { useInventoryStore } from '../store/inventoryStore';
import { authHeaders } from '../lib/api';
import { categoryLabel } from '../utils/labels';
import { inNativeApp, nienteAcquisto } from '../lib/nativeApp';
import { attivaPush } from '../lib/push';
import { useNavigate } from 'react-router-dom';

export default function Profile() {
  const { session, signOut, isPro, trialUntil, planLoaded } = useAuthStore();
  const { inProva, giorniProva } = statoPiano({ isPro, trialUntil, planLoaded });
  const navigate = useNavigate();
  const { showToast } = useToastStore();
  const [loading, setLoading] = useState(false);
  const { t, i18n } = useTranslation();

  const [name, setName] = useState(session?.user?.user_metadata?.display_name || '');
  const [saving, setSaving] = useState(false);
  const [success, setSuccess] = useState(false);
  const [registeringPasskey, setRegisteringPasskey] = useState(false);
  const [passkeySuccess, setPasskeySuccess] = useState(false);
  const [showNotificationsModal, setShowNotificationsModal] = useState(false);
  const [showPreferencesModal, setShowPreferencesModal] = useState(false);
  const [showSettingsModal, setShowSettingsModal] = useState(false);
  const [showReceiptsModal, setShowReceiptsModal] = useState(false);
  const { showDialog } = useDialogStore();
  const [receipts, setReceipts] = useState<any[]>([]);
  const [loadingReceipts, setLoadingReceipts] = useState(false);

  const [pushStatus, setPushStatus] = useState(t('profile.push_checking'));
  const [isPushEnabled, setIsPushEnabled] = useState(false);
  const [isTogglingPush, setIsTogglingPush] = useState(false);



  const checkPushSubscription = async () => {
    try {
      const registration = await navigator.serviceWorker.ready;
      const subscription = await registration.pushManager.getSubscription();
      setIsPushEnabled(!!subscription);
      setPushStatus(subscription ? t('profile.push_on') : t('profile.push_off'));
    } catch (err) {
      console.error(err);
      setPushStatus(t('profile.push_check_error'));
    }
  };

  const loadReceipts = async () => {
    setLoadingReceipts(true);
    const { data, error } = await supabase
      .from('receipts')
      .select('*')
      .order('created_at', { ascending: false });
    
    if (error) {
      console.error("Errore nel caricamento degli scontrini:", error);
    } else {
      setReceipts(data || []);
    }
    setLoadingReceipts(false);
  };

  useEffect(() => {
    if (session) {
      if (showReceiptsModal) loadReceipts();
      if (showNotificationsModal) checkPushSubscription();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [session, showReceiptsModal, showNotificationsModal]);

  const handleRegisterPasskey = async () => {
    setRegisteringPasskey(true);
    setPasskeySuccess(false);
    try {
      const { error } = await supabase.auth.registerPasskey();
      if (error) throw error;
      setPasskeySuccess(true);
    } catch (err: any) {
      console.error(err);
      console.error(err);
      showDialog({
        title: t('profile.passkey_error'),
        message: err.message || t('profile.passkey_error_msg'),
        type: 'danger',
        isAlert: true,
        confirmText: 'Ok'
      });
    } finally {
      setRegisteringPasskey(false);
    }
  };

  const handleUpdate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;

    setSaving(true);
    setSuccess(false);

    try {
      const { error } = await supabase.auth.updateUser({
        data: { display_name: name.trim() }
      });
      
      if (error) throw error;
      setSuccess(true);
      
      // Nascondi il messaggio di successo dopo 3 secondi
      setTimeout(() => setSuccess(false), 3000);
    } catch (err) {
      console.error(err);
      console.error(err);
      showDialog({
        title: t('common.error'),
        message: t('profile.update_error'),
        type: 'danger',
        isAlert: true,
        confirmText: 'Ok'
      });
    } finally {
      setSaving(false);
    }
  };

  const handleLogout = async () => {
    setLoading(true);
    await signOut();
    setLoading(false);
  };

  // Export CSV lato client: sono i dati che l'utente vede gia' nel frigo, niente server.
  const handleExportCsv = () => {
    const items = useInventoryStore.getState().items;
    if (items.length === 0) { showToast(t('profile.export_empty'), 'info'); return; }
    const righe = [
      ['name', 'category', 'location', 'quantity', 'unit', 'expiration_date', 'purchase_date', 'brand'],
      ...items.map((i: any) => [i.custom_name, categoryLabel(i.category, t), i.location, i.quantity, i.unit, i.expiration_date, i.purchase_date, i.brand]),
    ];
    const csv = righe.map(r => r.map(v => `"${String(v ?? '').replace(/"/g, '""')}"`).join(';')).join(String.fromCharCode(10));
    const url = URL.createObjectURL(new Blob([String.fromCharCode(0xFEFF) + csv], { type: 'text/csv;charset=utf-8' }));
    const a = Object.assign(document.createElement('a'), { href: url, download: `frigoradar-${new Date().toISOString().slice(0, 10)}.csv` });
    a.click();
    URL.revokeObjectURL(url);
  };

  // Cancellazione completa via /api/deleteAccount (service role): dati, foto e utente auth.
  const [deleting, setDeleting] = useState(false);
  const handleDeleteAccount = async () => {
    const ok = await showDialog({
      title: t('profile.delete_confirm_title'),
      message: t('profile.delete_confirm_msg'),
      type: 'danger',
      confirmText: t('profile.delete_account'),
      cancelText: t('common.cancel'),
    });
    if (!ok) return;
    setDeleting(true);
    try {
      const res = await fetch('/api/deleteAccount', { method: 'POST', headers: await authHeaders() });
      if (!res.ok) throw new Error(String(res.status));
      showToast(t('profile.deleted_ok'), 'success');
      localStorage.clear();
      await signOut();
    } catch (err) {
      console.error(err);
      showToast(t('profile.delete_error'), 'error');
    } finally {
      setDeleting(false);
    }
  };

  const handleTogglePush = async () => {
    if (isTogglingPush) return;
    setIsTogglingPush(true);
    setPushStatus('Elaborazione...');

    try {
      const registration = await navigator.serviceWorker.ready;

      if (isPushEnabled) {
        // DISATTIVA
        const subscription = await registration.pushManager.getSubscription();
        if (subscription) {
          await subscription.unsubscribe();
          await supabase.from('push_subscriptions').delete().eq('user_id', session?.user?.id);
        }
        setIsPushEnabled(false);
        setPushStatus(t('profile.push_off'));
        showToast(t('profile.push_off_ok'), 'success');
      } else {
        // ATTIVA
        const esito = await attivaPush(session?.user?.id as string);
        if (esito === 'ok') {
          setIsPushEnabled(true);
          setPushStatus(t('profile.push_on'));
          showToast(t('profile.push_on_ok'), 'success');
        } else {
          setPushStatus(esito === 'negato' ? t('profile.push_denied') : t('common.save_error'));
        }
      }
    } catch (e) {
      console.error(e);
      setPushStatus(t('common.error'));
    } finally {
      setIsTogglingPush(false);
    }
  };

  return (
    <div style={{ padding: '20px', color: 'var(--c-text)', paddingBottom: 'var(--fab-space)' }}>
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '32px' }}>
        <h1 style={{ fontSize: '2rem', margin: 0 }}>{t('profile.title')}</h1>
        <button onClick={() => setShowPreferencesModal(true)} style={{ background: 'var(--c-surface)', border: 'none', color: 'var(--c-text)', minHeight: '44px', padding: '8px 16px', borderRadius: 'var(--radius-pill)', cursor: 'pointer', display: 'flex', alignItems: 'center', gap: '8px', fontSize: '0.95rem', fontWeight: 700 }}>
          <Globe size={18} aria-hidden="true" />
          {i18n.language.toUpperCase().substring(0, 2)}
        </button>
      </div>

      <div style={{ display: 'flex', alignItems: 'center', gap: '12px', marginBottom: '32px' }}>
        <div style={{ background: 'var(--c-surface)', padding: '10px', borderRadius: '14px', color: 'var(--c-muted)', display: 'grid' }}>
          <User size={24} aria-hidden="true" />
        </div>
        <div>
          <h2 style={{ fontSize: '1.5rem', margin: 0 }}>{t('profile.title')}</h2>
          <p style={{ color: 'var(--c-muted)', fontSize: '0.9rem', margin: 0 }}>
            {session?.user?.is_anonymous ? t('auth.guest_name') : session?.user?.email}
          </p>
        </div>
      </div>

      {/* Ospite (utente anonimo): l'account e' facoltativo, qui lo si crea */}
      {session?.user?.is_anonymous && (
        <div className="glass-panel" style={{ padding: '16px', borderRadius: '20px', marginBottom: '24px' }}>
          <p style={{ color: 'var(--text-muted)', fontSize: '0.9rem', margin: '0 0 12px' }}>{t('auth.guest_hint')}</p>
          <button onClick={() => navigate('/auth')} className="btn-primary" style={{ width: '100%', padding: '12px' }}>
            {t('auth.guest_signin')}
          </button>
        </div>
      )}

      <SavingsStats />

      {/* Abbonamento: solo sul web, nelle app degli store il PRO non si vende */}
      {!nienteAcquisto() && (
        <button onClick={() => navigate('/pro')} className="glass-panel" style={{ width: '100%', border: 'none', padding: '12px 20px', minHeight: '64px', marginBottom: '24px', display: 'flex', alignItems: 'center', justifyContent: 'space-between', color: 'var(--c-text)', cursor: 'pointer', font: 'inherit', textAlign: 'left' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '16px' }}>
            <div style={{ background: 'var(--c-bar)', padding: '10px', borderRadius: '12px', display: 'grid' }}><Star size={20} color="var(--c-accent)" aria-hidden="true" /></div>
            <div>
              <div style={{ fontSize: '1.05rem', fontWeight: 600 }}>{t('pro.title')}</div>
              <div style={{ fontSize: '0.8125rem', color: 'var(--c-muted)' }}>
                {isPro ? t('pro.status_active') : inProva ? t('pro.trial_left', { count: giorniProva }) : t('pro.status_off')}
              </div>
            </div>
          </div>
          <ChevronRight size={20} color="var(--c-muted)" aria-hidden="true" />
        </button>
      )}

      {/* MENU PERSONALE */}
      <div className="glass-panel" style={{ padding: '4px 8px', marginBottom: '24px' }}>
        
        {/* Notifiche */}
        <button onClick={() => setShowNotificationsModal(true)} style={{ width: '100%', background: 'transparent', border: 'none', padding: '12px 12px', minHeight: '64px', display: 'flex', alignItems: 'center', justifyContent: 'space-between', color: 'var(--c-text)', cursor: 'pointer', font: 'inherit', borderBottom: '1px solid var(--c-rule)' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '16px' }}>
            <div style={{ background: 'var(--c-bar)', padding: '10px', borderRadius: '12px', display: 'grid' }}><Bell size={20} color="var(--c-muted)" aria-hidden="true" /></div>
            <span style={{ fontSize: '1.05rem', fontWeight: 600 }}>{t('profile.notifications')}</span>
          </div>
          <ChevronRight size={20} color="var(--c-muted)" aria-hidden="true" />
        </button>

        {/* Condivisione Familiare */}
        <button onClick={() => document.dispatchEvent(new CustomEvent('changeTab', { detail: 'family' }))} style={{ width: '100%', background: 'transparent', border: 'none', padding: '12px 12px', minHeight: '64px', display: 'flex', alignItems: 'center', justifyContent: 'space-between', color: 'var(--c-text)', cursor: 'pointer', font: 'inherit', borderBottom: '1px solid var(--c-rule)' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '16px' }}>
            <div style={{ background: 'var(--c-bar)', padding: '10px', borderRadius: '12px', display: 'grid' }}><Users size={20} color="var(--c-muted)" aria-hidden="true" /></div>
            <div style={{ textAlign: 'left' }}>
              <div style={{ fontSize: '1.05rem', fontWeight: 600 }}>{t('profile.family')}</div>
              <div style={{ fontSize: '0.875rem', color: 'var(--c-muted)' }}>{t('profile.family_sub')}</div>
            </div>
          </div>
          <ChevronRight size={20} color="var(--c-muted)" aria-hidden="true" />
        </button>

        {/* Storico Scontrini */}
        <button onClick={() => setShowReceiptsModal(true)} style={{ width: '100%', background: 'transparent', border: 'none', padding: '12px 12px', minHeight: '64px', display: 'flex', alignItems: 'center', justifyContent: 'space-between', color: 'var(--c-text)', cursor: 'pointer', font: 'inherit', borderBottom: '1px solid var(--c-rule)' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '16px' }}>
            <div style={{ background: 'var(--c-bar)', padding: '10px', borderRadius: '12px', display: 'grid' }}><Receipt size={20} color="var(--c-muted)" aria-hidden="true" /></div>
            <span style={{ fontSize: '1.05rem', fontWeight: 600 }}>{t('profile.receipts')}</span>
          </div>
          <ChevronRight size={20} color="var(--c-muted)" aria-hidden="true" />
        </button>

        {/* Guida all'Uso */}
        <button onClick={() => navigate('/onboarding')} style={{ width: '100%', background: 'transparent', border: 'none', padding: '12px 12px', minHeight: '64px', display: 'flex', alignItems: 'center', justifyContent: 'space-between', color: 'var(--c-text)', cursor: 'pointer', font: 'inherit', borderBottom: '1px solid var(--c-rule)' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '16px' }}>
            <div style={{ background: 'var(--c-bar)', padding: '10px', borderRadius: '12px', display: 'grid' }}><LifeBuoy size={20} color="var(--c-muted)" aria-hidden="true" /></div>
            <span style={{ fontSize: '1.05rem', fontWeight: 600 }}>{t('profile.guide')}</span>
          </div>
          <ChevronRight size={20} color="var(--c-muted)" aria-hidden="true" />
        </button>

        {/* Preferenze */}
        <button onClick={() => setShowPreferencesModal(true)} style={{ width: '100%', background: 'transparent', border: 'none', padding: '12px 12px', minHeight: '64px', display: 'flex', alignItems: 'center', justifyContent: 'space-between', color: 'var(--c-text)', cursor: 'pointer', font: 'inherit', borderBottom: '1px solid var(--c-rule)' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '16px' }}>
            <div style={{ background: 'var(--c-bar)', padding: '10px', borderRadius: '12px', display: 'grid' }}><Palette size={20} color="var(--c-muted)" aria-hidden="true" /></div>
            <span style={{ fontSize: '1.05rem', fontWeight: 600 }}>{t('profile.preferences')}</span>
          </div>
          <ChevronRight size={20} color="var(--c-muted)" aria-hidden="true" />
        </button>

        {/* Supporto */}
        <button onClick={() => window.location.href = 'mailto:info@vincenzodurante.it'} style={{ width: '100%', background: 'transparent', border: 'none', padding: '12px 12px', minHeight: '64px', display: 'flex', alignItems: 'center', justifyContent: 'space-between', color: 'var(--c-text)', cursor: 'pointer', font: 'inherit', borderBottom: '1px solid var(--c-rule)' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '16px' }}>
            <div style={{ background: 'var(--c-bar)', padding: '10px', borderRadius: '12px', display: 'grid' }}><LifeBuoy size={20} color="var(--c-muted)" aria-hidden="true" /></div>
            <span style={{ fontSize: '1.05rem', fontWeight: 600 }}>{t('profile.support')}</span>
          </div>
          <ChevronRight size={20} color="var(--c-muted)" aria-hidden="true" />
        </button>

        {/* Impostazioni */}
        <button onClick={() => setShowSettingsModal(true)} style={{ width: '100%', background: 'transparent', border: 'none', padding: '12px 12px', minHeight: '64px', display: 'flex', alignItems: 'center', justifyContent: 'space-between', color: 'var(--c-text)', cursor: 'pointer', font: 'inherit' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '16px' }}>
            <div style={{ background: 'var(--c-bar)', padding: '10px', borderRadius: '12px', display: 'grid' }}><Settings size={20} color="var(--c-muted)" aria-hidden="true" /></div>
            <span style={{ fontSize: '1.05rem', fontWeight: 600 }}>{t('profile.settings')}</span>
          </div>
          <ChevronRight size={20} color="var(--c-muted)" aria-hidden="true" />
        </button>
      </div>

      <p style={{ display: 'flex', justifyContent: 'center', gap: '20px', fontSize: '0.85rem', margin: '-8px 0 24px' }}>
        <a href="https://frigoradar.it/privacy" target="_blank" rel="noopener" style={{ color: 'var(--c-accent)', fontWeight: 600 }}>{t('auth.privacy')}</a>
        <a href="https://frigoradar.it/termini" target="_blank" rel="noopener" style={{ color: 'var(--c-accent)', fontWeight: 600 }}>{t('auth.terms')}</a>
      </p>

      {/* passkey: nella WebView dell'app iOS non funziona */}
      <div className="glass-panel" style={{ padding: '20px', marginBottom: '24px', display: inNativeApp() ? 'none' : undefined }}>
        <h3 style={{ margin: '0 0 16px 0', fontSize: '1.2rem' }}>{t('profile.biometric')}</h3>
        <p style={{ color: 'var(--c-muted)', fontSize: '0.9rem', marginBottom: '20px', lineHeight: '1.45' }}>
          {t('profile.biometric_desc')}
        </p>

        <button 
          onClick={handleRegisterPasskey}
          disabled={registeringPasskey}
          className="btn-secondary"
          style={{ width: '100%', opacity: registeringPasskey ? 0.7 : 1 }}
        >
          {registeringPasskey ? <Loader2 size={20} className="animate-spin" /> : t('profile.register_passkey')}
        </button>

        {passkeySuccess && (
          <div style={{ color: 'var(--c-brand)', display: 'flex', alignItems: 'center', gap: '8px', fontSize: '0.9rem', justifyContent: 'center', marginTop: '12px' }}>
            <CheckCircle2 size={16} /> {t('profile.passkey_ok')}
          </div>
        )}
      </div>

      <div className="glass-panel" style={{ padding: '20px', marginBottom: '24px' }}>
        <h3 style={{ margin: '0 0 16px 0', fontSize: '1.2rem' }}>{t('profile.fridge_settings')}</h3>
        
        <form onSubmit={handleUpdate} style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
          <div>
            <label htmlFor="profilo-nome" className="input-label" style={{ display: 'block', marginBottom: '8px' }}>
              {t('profile.display_name')}
            </label>
            <input 
              id="profilo-nome"
              type="text" 
              value={name}
              onChange={(e) => setName(e.target.value)}
              className="input-field"
              placeholder={t('profile.display_name_placeholder')}
              required
            />
          </div>

          <button 
            type="submit" 
            disabled={saving}
            className="btn-primary"
            style={{ opacity: saving ? 0.7 : 1 }}
          >
            {saving ? <Loader2 size={20} className="animate-spin" /> : t('profile.save_changes')}
          </button>
          
          {success && (
            <div style={{ color: 'var(--c-brand)', display: 'flex', alignItems: 'center', gap: '8px', fontSize: '0.9rem', justifyContent: 'center' }}>
              <CheckCircle2 size={16} /> {t('profile.updated')}
            </div>
          )}
        </form>
      </div>

      <button 
        onClick={handleLogout}
        disabled={loading}
        className="btn-secondary"
        style={{ width: '100%', gap: '12px' }}>
        {loading ? <Loader2 className="animate-spin" /> : (
          <>
            <LogOut size={20} />
            {t('profile.logout')}
          </>
        )}
      </button>

      {/* --- MODALS --- */}
      {/* NOTIFICATIONS MODAL */}
      {showNotificationsModal && (
        <Dialogo onClose={() => setShowNotificationsModal(false)} labelledBy="titolo-notifiche" style={{ position: 'fixed', top: 0, left: 0, right: 0, bottom: 0, background: 'var(--c-scrim)', zIndex: 1000, display: 'flex', alignItems: 'center', justifyContent: 'center', padding: '20px' }}>
          <div style={{ background: 'var(--c-bg)', width: '100%', maxWidth: '400px', borderRadius: 'var(--radius-card)', padding: '24px', position: 'relative' }}>
            <button aria-label={t('common.close')} onClick={() => setShowNotificationsModal(false)} className="icon-button" style={{ position: 'absolute', top: '12px', right: '12px' }}><X size={22} /></button>
            <h2 id="titolo-notifiche" style={{ marginTop: 0, marginBottom: '16px' }}>{t('profile.notifications')}</h2>
            <p style={{ color: 'var(--c-muted)', marginBottom: '16px' }}>{t('profile.notifications_sub')}</p>
            
            <div style={{ 
              background: 'var(--c-surface)', padding: '20px', borderRadius: '16px', 
              marginBottom: '24px', display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '12px'
            }}>
              <div>
                <div style={{ fontWeight: 600, fontSize: '1.05rem', marginBottom: '4px' }}>{t('profile.expiry_alerts')}</div>
                <div style={{ fontSize: '0.85rem', color: 'var(--c-muted)' }}>
                  {pushStatus}
                </div>
              </div>
              
              {/* Premium Toggle Switch */}
              <button 
                onClick={handleTogglePush}
                disabled={isTogglingPush}
                role="switch"
                aria-checked={isPushEnabled}
                aria-label={t('profile.expiry_alerts')}
                style={{
                  position: 'relative', width: '56px', height: '32px', 
                  borderRadius: '32px', flexShrink: 0,
                  border: isPushEnabled ? '1px solid var(--c-accent)' : '1px solid var(--c-field)',
                  background: isPushEnabled ? 'var(--c-accent)' : 'var(--c-bar)',
                  cursor: isTogglingPush ? 'not-allowed' : 'pointer',
                  transition: 'background 0.4s ease, opacity 0.3s',
                  opacity: isTogglingPush ? 0.7 : 1
                }}
              >
                <div style={{
                  position: 'absolute', top: '1px', left: isPushEnabled ? '25px' : '1px',
                  width: '28px', height: '28px', borderRadius: '50%',
                  background: isPushEnabled ? 'var(--c-accent-ink)' : 'var(--c-text)',
                  transition: 'left 0.2s ease-out'
                }} />
              </button>
            </div>
            
            {isPushEnabled && (
              <div style={{ fontSize: '0.85rem', color: 'var(--text-muted)', textAlign: 'center', padding: '0 10px' }}>
                <Bell size={14} style={{ display: 'inline', marginRight: '6px', verticalAlign: 'middle' }} />
                {t('profile.push_hint')}
              </div>
            )}
          </div>
        </Dialogo>
      )}

      {/* RECEIPTS MODAL */}
      {showReceiptsModal && (
        <Dialogo onClose={() => setShowReceiptsModal(false)} labelledBy="titolo-scontrini" style={{ position: 'fixed', top: 0, left: 0, right: 0, bottom: 0, background: 'var(--c-scrim)', zIndex: 1000, display: 'flex', alignItems: 'center', justifyContent: 'center', padding: '20px' }}>
          <div style={{ background: 'var(--c-bg)', width: '100%', maxWidth: '400px', maxHeight: '80vh', borderRadius: 'var(--radius-card)', padding: '24px', position: 'relative', display: 'flex', flexDirection: 'column' }}>
            <button aria-label={t('common.close')} onClick={() => setShowReceiptsModal(false)} className="icon-button" style={{ position: 'absolute', top: '12px', right: '12px' }}><X size={22} /></button>
            <h2 id="titolo-scontrini" style={{ marginTop: 0, marginBottom: '24px', display: 'flex', alignItems: 'center', gap: '8px' }}><Receipt size={24} color="var(--c-muted)" aria-hidden="true" /> {t('profile.my_receipts')}</h2>
            
            <div style={{ flex: 1, overflowY: 'auto', display: 'flex', flexDirection: 'column', gap: '12px' }}>
              {loadingReceipts ? (
                <div style={{ display: 'flex', justifyContent: 'center', padding: '40px' }}><Loader2 className="animate-spin" /></div>
              ) : receipts.length === 0 ? (
                <div style={{ textAlign: 'center', color: 'var(--text-muted)', padding: '40px 0' }}>{t('profile.no_receipts')}</div>
              ) : (
                receipts.map(r => (
                  <div key={r.id} style={{ background: 'var(--c-surface)', padding: '16px', borderRadius: '16px', display: 'flex', alignItems: 'center', gap: '16px' }}>
                    {r.image_url ? (
                      <StorageImage value={r.image_url} bucket="receipts" alt={t('dashboard.receipt')} openOnClick style={{ width: '60px', height: '60px', objectFit: 'cover', borderRadius: '12px', cursor: 'pointer' }} />
                    ) : (
                      <div style={{ width: '60px', height: '60px', background: 'var(--c-bar)', borderRadius: '12px', display: 'flex', alignItems: 'center', justifyContent: 'center', color: 'var(--c-muted)' }}><Receipt size={24} aria-hidden="true" /></div>
                    )}
                    <div style={{ flex: 1 }}>
                      <div style={{ fontWeight: 600, fontSize: '1rem' }}>{r.store_name || t('nav.shopping')}</div>
                      <div style={{ color: 'var(--text-muted)', fontSize: '0.85rem' }}>{new Date(r.created_at).toLocaleDateString(i18n.language)} • {t('profile.items_count', { count: r.items_count })}</div>
                    </div>
                    <div className="num" style={{ fontSize: '1.15rem', color: 'var(--c-text)' }}>
                      €{r.total_amount ? r.total_amount.toFixed(2) : "0.00"}
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>
        </Dialogo>
      )}

      {/* PREFERENCES MODAL */}
      {showPreferencesModal && (
        <Dialogo onClose={() => setShowPreferencesModal(false)} labelledBy="titolo-preferenze" style={{ position: 'fixed', top: 0, left: 0, right: 0, bottom: 0, background: 'var(--c-scrim)', zIndex: 1000, display: 'flex', alignItems: 'center', justifyContent: 'center', padding: '20px' }}>
          <div style={{ background: 'var(--c-bg)', width: '100%', maxWidth: '400px', borderRadius: 'var(--radius-card)', padding: '24px', position: 'relative' }}>
            <button aria-label={t('common.close')} onClick={() => setShowPreferencesModal(false)} className="icon-button" style={{ position: 'absolute', top: '12px', right: '12px' }}><X size={22} /></button>
            <h2 id="titolo-preferenze" style={{ marginTop: 0, marginBottom: '24px' }}>{t('profile.preferences')}</h2>
            
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '16px 0', borderBottom: '1px solid var(--c-rule)' }}>
              <label htmlFor="profilo-lingua">{t('profile.language')}</label>
              <select 
                id="profilo-lingua"
                value={i18n.language.substring(0, 2)} 
                onChange={(e) => i18n.changeLanguage(e.target.value)}
                className="input-field" style={{ padding: '10px 14px' }}
              >
                <option value="it">Italiano</option>
                <option value="en">English</option>
                <option value="es">Español</option>
                <option value="fr">Français</option>
                <option value="de">Deutsch</option>
                <option value="zh">中文</option>
                <option value="ja">日本語</option>
                <option value="ar">العربية</option>
                <option value="hi">हिन्दी</option>
                <option value="ka">ქართული</option>
              </select>
            </div>
            
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '16px 0' }}>
              <span>{t('profile.theme')}</span>
              <span style={{ color: 'var(--text-muted)', fontSize: '0.9rem' }}>{t('profile.theme_system')}</span>
            </div>
          </div>
        </Dialogo>
      )}

      {/* SETTINGS MODAL */}
      {showSettingsModal && (
        <Dialogo onClose={() => setShowSettingsModal(false)} labelledBy="titolo-impostazioni" style={{ position: 'fixed', top: 0, left: 0, right: 0, bottom: 0, background: 'var(--c-scrim)', zIndex: 1000, display: 'flex', alignItems: 'center', justifyContent: 'center', padding: '20px' }}>
          <div style={{ background: 'var(--c-bg)', width: '100%', maxWidth: '400px', borderRadius: 'var(--radius-card)', padding: '24px', position: 'relative' }}>
            <button aria-label={t('common.close')} onClick={() => setShowSettingsModal(false)} className="icon-button" style={{ position: 'absolute', top: '12px', right: '12px' }}><X size={22} /></button>
            <h2 id="titolo-impostazioni" style={{ marginTop: 0, marginBottom: '24px' }}>{t('profile.settings')}</h2>
            <p style={{ color: 'var(--c-muted)', marginBottom: '24px' }}>{t('profile.settings_sub')}</p>
            
            <button onClick={handleExportCsv} className="btn-secondary" style={{ width: '100%', marginBottom: '12px' }}>
              {t('profile.export_csv')}
            </button>
            
            <button onClick={handleDeleteAccount} disabled={deleting} className="btn-secondary" style={{ width: '100%', background: 'var(--c-bar)', opacity: deleting ? 0.6 : 1 }}>
              {deleting ? <Loader2 size={18} className="animate-spin" /> : t('profile.delete_account')}
            </button>
          </div>
        </Dialogo>
      )}

    </div>
  );
}
