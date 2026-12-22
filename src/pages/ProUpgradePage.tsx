import { useState, useEffect } from 'react';
import { useAuthStore } from '../store/authStore';
import { authHeaders, limiteRaggiunto } from '../lib/api';
import { Sparkles, Refrigerator, Camera, CheckCircle2, ChevronLeft, Loader2, Star, Home, Settings, User, LogOut } from 'lucide-react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { useDialogStore } from '../store/dialogStore';
import { useTranslation } from 'react-i18next';
import { nienteAcquisto, acquistoApple, askNativeApp } from '../lib/nativeApp';
import { supabase } from '../lib/supabase';

const SKU_MESE = 'it.frigoradar.app.pro.monthly';
const SKU_ANNO = 'it.frigoradar.app.pro.yearly';
// guscio iOS 1.2.0: il PRO si compra con Apple (StoreKit), il server verifica
const apple = acquistoApple();

// ponytail: dentro la app Android (TWA) Google Play pretende il suo billing,
// quindi li' l'acquisto Stripe non si mostra affatto. Il referrer c'e' solo
// all'avvio freddo (dopo il login Google diventa Supabase), percio' il flag
// si tiene in sessionStorage: sopravvive al giro OAuth, non a Chrome.
// il flag lo scrive main.tsx all'avvio: questa pagina e' lazy e arriverebbe tardi.
// stessa regola nell'app iOS: niente acquisti fuori dal sistema di Apple
const niente_acquisto = nienteAcquisto();

// scaduto = prova finita senza PRO (solo web): la pagina diventa la schermata
// che ferma l'app. Restano raggiungibili account, dati ed Esci.
export default function ProUpgradePage({ scaduto = false, onAccount }: { scaduto?: boolean; onAccount?: () => void }) {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const { isPro, refreshPlan, signOut } = useAuthStore();
  const { showDialog } = useDialogStore();
  const [loading, setLoading] = useState(false);
  const [searchParams, setSearchParams] = useSearchParams();
  const [attesaPagamento, setAttesaPagamento] = useState(false);

  // Al ritorno da Stripe il piano lo scrive il webhook, che puo' arrivare un
  // istante dopo: si ricontrolla per qualche secondo invece di dire di no.
  useEffect(() => {
    if (searchParams.get('pagamento') !== 'ok') return;
    let vivo = true;
    setAttesaPagamento(true);

    (async () => {
      for (let tentativo = 0; tentativo < 10 && vivo; tentativo++) {
        if (await refreshPlan()) break;
        await new Promise((r) => setTimeout(r, 2000));
      }
      if (!vivo) return;
      setAttesaPagamento(false);
      setSearchParams({}, { replace: true });
    })();

    return () => { vivo = false; };
  }, [searchParams, refreshPlan, setSearchParams]);


  const apriGestione = async () => {
    setLoading(true);
    try {
      const res = await fetch('/api/billingPortal', { method: 'POST', headers: await authHeaders() });
      const dati = await res.json().catch(() => ({}));
      if (res.ok && dati.url) {
        window.location.assign(dati.url);
        return;
      }
      showDialog({
        title: t('common.error'),
        message: dati.error || t('pro.portal_error'),
        type: 'danger', isAlert: true, confirmText: 'Ok'
      });
    } finally {
      setLoading(false);
    }
  };

  // Prezzi localizzati da Apple (li mostra lo store, non noi a mano)
  const [prezzi, setPrezzi] = useState<Record<string, string>>({});
  useEffect(() => {
    if (!apple) return;
    const suPrezzi = (e: Event) => {
      const lista = (e as CustomEvent).detail as { id: string; price: string }[];
      setPrezzi(Object.fromEntries((lista || []).map((p) => [p.id, p.price])));
    };
    // esito di acquisto o ripristino: il piano lo ha gia' scritto il server
    const suEsito = async (e: Event) => {
      const d = (e as CustomEvent).detail as { ok: boolean; cancelled?: boolean; restore?: boolean; error?: string };
      if (d.ok) {
        setAttesaPagamento(true);
        for (let i = 0; i < 5; i++) {
          if (await refreshPlan()) break;
          await new Promise((r) => setTimeout(r, 1500));
        }
        setAttesaPagamento(false);
      } else if (!d.cancelled) {
        showDialog({
          title: t('common.error'),
          message: d.restore && !d.error ? t('pro.restore_none') : d.error || t('pro.checkout_error'),
          type: 'danger', isAlert: true, confirmText: 'Ok'
        });
      }
      setLoading(false);
    };
    window.addEventListener('native-iap-products', suPrezzi);
    window.addEventListener('native-iap', suEsito);
    askNativeApp({ type: 'iap-products' });
    return () => {
      window.removeEventListener('native-iap-products', suPrezzi);
      window.removeEventListener('native-iap', suEsito);
    };
  }, [refreshPlan, showDialog, t]);

  const compraApple = async (sku: string | null) => {
    const { data } = await supabase.auth.getSession();
    const utente = data.session?.user;
    // l'abbonamento si lega a un account: un ospite pagherebbe senza poterlo ritrovare
    if (!utente || utente.is_anonymous) {
      showDialog({ title: t('pro.title'), message: t('pro.need_account'), type: 'info', isAlert: true, confirmText: 'Ok' });
      return;
    }
    setLoading(true);
    const token = data.session!.access_token;
    if (!sku) return askNativeApp({ type: 'iap-restore', token });
    const famiglia = String(utente.user_metadata?.family_id || utente.id);
    askNativeApp({ type: 'iap-buy', sku, account: famiglia, token });
  };

  const handleUpgrade = async (piano: 'mensile' | 'annuale' = 'mensile') => {
    if (apple) return compraApple(piano === 'annuale' ? SKU_ANNO : SKU_MESE);
    setLoading(true);
    try {
      const res = await fetch('/api/createCheckout', {
        method: 'POST',
        headers: await authHeaders(),
        body: JSON.stringify({ piano })
      });
      if (await limiteRaggiunto(res)) return;

      const dati = await res.json().catch(() => ({}));

      if (res.ok && dati.url) {
        window.location.assign(dati.url);
        return;
      }

      showDialog({
        title: res.status === 503 ? t('pro.almost_ready') : t('common.error'),
        message: dati.error || t('pro.checkout_error'),
        type: res.status === 503 ? 'info' : 'danger',
        isAlert: true,
        confirmText: 'Ok'
      });
    } catch (err) {
      console.error(err);
      showDialog({
        title: t('common.connection_error'),
        message: t('common.connection_error_msg'),
        type: 'danger',
        isAlert: true,
        confirmText: 'Ok'
      });
    } finally {
      setLoading(false);
    }
  };

  return (
    <div style={{ padding: '20px', paddingBottom: 'calc(24px + env(safe-area-inset-bottom, 0px))', minHeight: '100%', color: 'var(--c-text)', background: 'var(--c-bg)' }}>
      
      {/* HEADER */}
      <div style={{ display: 'flex', alignItems: 'center', gap: '16px', marginBottom: '32px' }}>
        {!scaduto && <button 
          onClick={() => navigate(-1)} 
          aria-label={t('common.back')}
          className="icon-button"
        >
          <ChevronLeft size={24} aria-hidden="true" />
        </button>}
        <div>
          <h1 style={{ fontSize: '1.8rem', margin: 0, color: 'var(--c-text)' }}>{t('pro.title')}</h1>
          <p style={{ color: 'var(--text-muted)', fontSize: '0.9rem', margin: 0 }}>{t('pro.subtitle')}</p>
        </div>
      </div>

      <div style={{ textAlign: 'center', marginBottom: '40px' }}>
        <div style={{ 
          width: '80px', height: '80px', borderRadius: '50%', background: 'var(--c-accent)', 
          display: 'flex', alignItems: 'center', justifyContent: 'center', margin: '0 auto 20px auto'
        }}>
          <Star size={40} color="var(--c-accent-ink)" aria-hidden="true" />
        </div>
        <h2 style={{ fontSize: '1.6rem', marginBottom: '8px' }}>{scaduto ? t('pro.ended_title') : t('pro.headline')}</h2>
        <p style={{ color: 'var(--text-muted)', lineHeight: '1.5', maxWidth: '320px', margin: '0 auto' }}>
          {scaduto ? t('pro.ended_sub') : t('pro.headline_sub')}
        </p>
      </div>

      {/* FEATURES */}
      <div style={{ display: 'flex', flexDirection: 'column', gap: '16px', marginBottom: '40px' }}>
        
        {([
          [Refrigerator, 'feat_app'],
          [Camera, 'feat_scan'],
          [Sparkles, 'feat_chef'],
        ] as const).map(([Icona, chiave]) => (
          <div key={chiave} className="glass-panel" style={{ padding: '20px', display: 'flex', gap: '16px' }}>
            <div style={{ background: 'var(--c-bar)', padding: '12px', borderRadius: 'var(--radius-control)', height: 'fit-content' }}>
              <Icona size={24} color="var(--c-accent)" aria-hidden="true" />
            </div>
            <div>
              <h3 style={{ margin: '0 0 4px 0', fontSize: '1.1rem' }}>{t(`pro.${chiave}`)}</h3>
              <p style={{ margin: 0, fontSize: '0.85rem', color: 'var(--text-muted)', lineHeight: '1.4' }}>{t(`pro.${chiave}_sub`)}</p>
            </div>
          </div>
        ))}

      </div>

      {/* CTA */}
      {attesaPagamento ? (
        <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '12px', padding: '24px' }}>
          <Loader2 size={32} className="animate-spin" color="var(--c-accent)" />
          <p style={{ margin: 0, color: 'var(--text-muted)', textAlign: 'center' }}>
            {t('pro.activating')}
          </p>
        </div>
      ) : isPro ? (
        <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '12px', padding: '24px', background: 'var(--c-surface)', borderRadius: 'var(--radius-card)' }}>
          <CheckCircle2 size={40} color="var(--c-brand)" aria-hidden="true" />
          <h3 style={{ margin: 0, fontSize: '1.25rem', color: 'var(--c-text)' }}>{t('pro.already_pro')}</h3>
          <p style={{ margin: 0, fontSize: '0.9rem', color: 'var(--text-muted)', textAlign: 'center' }}>
            {t('pro.already_pro_sub')}
          </p>
          {/* nelle app (iOS/Android) niente link alla gestione Stripe: Apple e Play lo contano come acquisto esterno */}
          {!niente_acquisto && <button
            onClick={apple ? () => askNativeApp({ type: 'iap-manage' }) : apriGestione}
            disabled={loading}
            className="btn-secondary"
            style={{ marginTop: '8px', width: '100%', background: 'transparent', fontSize: '0.95rem' }}
          >
            <Settings size={18} aria-hidden="true" /> {t('pro.manage')}
          </button>}
          <button
            onClick={() => navigate('/')}
            className="btn-primary"
            style={{ marginTop: '8px', width: '100%', fontWeight: 800 }}
          >
            <Home size={20} aria-hidden="true" /> {t('pro.back_to_fridge')}
          </button>
        </div>
      ) : niente_acquisto ? (
        <div style={{ padding: '20px', background: 'var(--c-surface)', borderRadius: 'var(--radius-card)', textAlign: 'center' }}>
          <p style={{ margin: 0, color: 'var(--text-muted)', lineHeight: '1.5' }}>
            {t('pro.unavailable')}
          </p>
        </div>
      ) : (
        // Cartellino del prezzo: cartoncino chiaro, prezzi in Gabarito
        <div className="card-paper" style={{ padding: '20px' }}>
        <button 
          onClick={() => handleUpgrade('mensile')}
          disabled={loading}
          className="btn-primary"
          style={{
            width: '100%', padding: '18px', minHeight: '60px',
            border: '2px solid var(--c-accent-ink)',
            fontFamily: 'var(--font-display)', fontSize: '1.3rem', fontWeight: 800
          }}
        >
          {loading ? <Loader2 size={24} className="animate-spin" /> : apple && prezzi[SKU_MESE] ? t('pro.cta_monthly_price', { price: prezzi[SKU_MESE] }) : t('pro.cta_monthly')}
        </button>
        <button
          onClick={() => handleUpgrade('annuale')}
          disabled={loading}
          style={{
            width: '100%', marginTop: '12px', padding: '12px', minHeight: '48px', borderRadius: 'var(--radius-control)',
            border: '1px solid var(--c-card-muted)', background: 'transparent',
            color: 'var(--c-card-ink)', fontFamily: 'var(--font-display)', fontSize: '1.05rem', fontWeight: 800, cursor: 'pointer'
          }}
        >
          {apple && prezzi[SKU_ANNO] ? t('pro.cta_yearly_price', { price: prezzi[SKU_ANNO] }) : t('pro.cta_yearly')}
        </button>
        {apple && (
          <button
            onClick={() => compraApple(null)}
            disabled={loading}
            style={{ width: '100%', marginTop: '8px', padding: '10px', minHeight: '44px', border: 'none', background: 'transparent', color: 'var(--c-card-ink)', fontSize: '0.95rem', fontWeight: 700, textDecoration: 'underline', cursor: 'pointer' }}
          >
            {t('pro.restore')}
          </button>
        )}
        <p style={{ fontSize: '0.8125rem', color: 'var(--c-card-muted)', lineHeight: 1.5, margin: '12px 0 0', textAlign: 'center' }}>
          {apple ? t('pro.legal_note_apple') : t('pro.legal_note', { manage: t('pro.manage') })}{' '}
          <a href="https://frigoradar.it/termini" target="_blank" rel="noopener" style={{ color: 'var(--c-card-ink)', fontWeight: 700 }}>{t('pro.terms_link')}</a>
          {' · '}
          <a href="https://frigoradar.it/privacy" target="_blank" rel="noopener" style={{ color: 'var(--c-card-ink)', fontWeight: 700 }}>{t('auth.privacy')}</a>
        </p>
        </div>
      )}

      {/* Prova finita: account, dati (esporta, elimina) ed Esci restano a portata */}
      {scaduto && (
        <div style={{ display: 'flex', gap: '12px', marginTop: '20px' }}>
          <button onClick={onAccount} className="btn-secondary" style={{ flex: 1, fontSize: '0.95rem' }}>
            <User size={18} aria-hidden="true" /> {t('pro.ended_account')}
          </button>
          <button onClick={() => void signOut()} className="btn-secondary" style={{ flex: 1, fontSize: '0.95rem' }}>
            <LogOut size={18} aria-hidden="true" /> {t('pro.ended_logout')}
          </button>
        </div>
      )}

    </div>
  );
}
