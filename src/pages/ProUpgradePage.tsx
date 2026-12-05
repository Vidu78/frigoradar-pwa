import { useState, useEffect } from 'react';
import { useAuthStore } from '../store/authStore';
import { authHeaders, limiteRaggiunto } from '../lib/api';
import { Sparkles, ShoppingCart, Users, CheckCircle2, ChevronLeft, Loader2, Star, Home, Settings } from 'lucide-react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { useDialogStore } from '../store/dialogStore';
import { useTranslation } from 'react-i18next';

// ponytail: dentro la app Android (TWA) Google Play pretende il suo billing,
// quindi li' l'acquisto Stripe non si mostra affatto. Il referrer c'e' solo
// all'avvio freddo (dopo il login Google diventa Supabase), percio' il flag
// si tiene in sessionStorage: sopravvive al giro OAuth, non a Chrome.
// il flag lo scrive main.tsx all'avvio: questa pagina e' lazy e arriverebbe tardi.
const inAppAndroid = sessionStorage.getItem('twa') === '1';
// stessa regola nell'app iOS: niente acquisti fuori dal sistema di Apple
const niente_acquisto = inAppAndroid || navigator.userAgent.includes('FrigoRadarApp');

export default function ProUpgradePage() {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const { isPro, refreshPlan } = useAuthStore();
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

  const handleUpgrade = async (piano: 'mensile' | 'annuale' = 'mensile') => {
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
    <div style={{ padding: '20px', paddingBottom: '120px', minHeight: '100%', color: 'white', background: 'radial-gradient(circle at 50% 0%, rgba(255,215,0,0.1) 0%, transparent 70%)' }}>
      
      {/* HEADER */}
      <div style={{ display: 'flex', alignItems: 'center', gap: '16px', marginBottom: '32px' }}>
        <button 
          onClick={() => navigate(-1)} 
          style={{ background: 'rgba(255,255,255,0.1)', border: 'none', color: 'white', width: '40px', height: '40px', borderRadius: '50%', display: 'flex', alignItems: 'center', justifyContent: 'center', cursor: 'pointer' }}
        >
          <ChevronLeft size={24} />
        </button>
        <div>
          <h1 style={{ fontSize: '1.8rem', fontWeight: 800, margin: 0, color: '#FFD700', textShadow: '0 0 20px rgba(255,215,0,0.3)' }}>{t('pro.title')}</h1>
          <p style={{ color: 'var(--text-muted)', fontSize: '0.9rem', margin: 0 }}>{t('pro.subtitle')}</p>
        </div>
      </div>

      <div style={{ textAlign: 'center', marginBottom: '40px' }}>
        <div style={{ 
          width: '80px', height: '80px', borderRadius: '50%', background: 'linear-gradient(135deg, #FFD700 0%, #FFA500 100%)', 
          display: 'flex', alignItems: 'center', justifyContent: 'center', margin: '0 auto 20px auto',
          boxShadow: '0 0 30px rgba(255,215,0,0.4)'
        }}>
          <Star size={40} color="black" />
        </div>
        <h2 style={{ fontSize: '1.5rem', marginBottom: '8px' }}>{t('pro.headline')}</h2>
        <p style={{ color: 'var(--text-muted)', lineHeight: '1.5', maxWidth: '300px', margin: '0 auto' }}>
          {t('pro.headline_sub')}
        </p>
      </div>

      {/* FEATURES */}
      <div style={{ display: 'flex', flexDirection: 'column', gap: '16px', marginBottom: '40px' }}>
        
        <div className="glass-panel" style={{ padding: '20px', borderRadius: '20px', display: 'flex', gap: '16px', border: '1px solid rgba(255,215,0,0.2)' }}>
          <div style={{ background: 'rgba(255,215,0,0.1)', padding: '12px', borderRadius: '14px', height: 'fit-content' }}>
            <Sparkles size={24} color="#FFD700" />
          </div>
          <div>
            <h3 style={{ margin: '0 0 4px 0', fontSize: '1.1rem' }}>{t('pro.feat_chef')}</h3>
            <p style={{ margin: 0, fontSize: '0.85rem', color: 'var(--text-muted)', lineHeight: '1.4' }}>{t('pro.feat_chef_sub')}</p>
          </div>
        </div>

        <div className="glass-panel" style={{ padding: '20px', borderRadius: '20px', display: 'flex', gap: '16px', border: '1px solid rgba(255,215,0,0.2)' }}>
          <div style={{ background: 'rgba(255,215,0,0.1)', padding: '12px', borderRadius: '14px', height: 'fit-content' }}>
            <ShoppingCart size={24} color="#FFD700" />
          </div>
          <div>
            <h3 style={{ margin: '0 0 4px 0', fontSize: '1.1rem' }}>{t('pro.feat_shopping')}</h3>
            <p style={{ margin: 0, fontSize: '0.85rem', color: 'var(--text-muted)', lineHeight: '1.4' }}>{t('pro.feat_shopping_sub')}</p>
          </div>
        </div>

        <div className="glass-panel" style={{ padding: '20px', borderRadius: '20px', display: 'flex', gap: '16px', border: '1px solid rgba(255,215,0,0.2)', opacity: 0.7 }}>
          <div style={{ background: 'rgba(255,215,0,0.1)', padding: '12px', borderRadius: '14px', height: 'fit-content' }}>
            <Users size={24} color="#FFD700" />
          </div>
          <div>
            <h3 style={{ margin: '0 0 4px 0', fontSize: '1.1rem' }}>{t('pro.feat_family')}</h3>
            <span style={{ fontSize: '0.7rem', background: '#FFD700', color: 'black', padding: '2px 6px', borderRadius: '8px', fontWeight: 700, marginBottom: '4px', display: 'inline-block' }}>{t('common.coming_soon')}</span>
            <p style={{ margin: 0, fontSize: '0.85rem', color: 'var(--text-muted)', lineHeight: '1.4' }}>{t('pro.feat_family_sub')}</p>
          </div>
        </div>

      </div>

      {/* CTA */}
      {attesaPagamento ? (
        <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '12px', padding: '24px' }}>
          <Loader2 size={32} className="animate-spin" color="#FFD700" />
          <p style={{ margin: 0, color: 'var(--text-muted)', textAlign: 'center' }}>
            {t('pro.activating')}
          </p>
        </div>
      ) : isPro ? (
        <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '12px', padding: '24px', background: 'rgba(50, 215, 75, 0.1)', borderRadius: '20px', border: '1px solid rgba(50, 215, 75, 0.3)' }}>
          <CheckCircle2 size={40} color="#32D74B" />
          <h3 style={{ margin: 0, color: '#32D74B' }}>{t('pro.already_pro')}</h3>
          <p style={{ margin: 0, fontSize: '0.9rem', color: 'var(--text-muted)', textAlign: 'center' }}>
            {t('pro.already_pro_sub')}
          </p>
          {/* nelle app (iOS/Android) niente link alla gestione Stripe: Apple e Play lo contano come acquisto esterno */}
          {!niente_acquisto && <button
            onClick={apriGestione}
            disabled={loading}
            style={{
              marginTop: '8px', width: '100%', padding: '14px', borderRadius: '14px',
              border: '1px solid rgba(255,255,255,0.2)', background: 'transparent',
              color: 'white', fontSize: '0.95rem', fontWeight: 600,
              display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '8px', cursor: 'pointer'
            }}
          >
            <Settings size={18} /> {t('pro.manage')}
          </button>}
          <button
            onClick={() => navigate('/')}
            style={{
              marginTop: '8px', width: '100%', padding: '16px', borderRadius: '14px', border: 'none',
              background: '#32D74B', color: 'black', fontSize: '1rem', fontWeight: 800,
              display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '8px', cursor: 'pointer'
            }}
          >
            <Home size={20} /> {t('pro.back_to_fridge')}
          </button>
        </div>
      ) : niente_acquisto ? (
        <div style={{ padding: '20px', background: 'rgba(255,255,255,0.05)', borderRadius: '20px', border: '1px solid rgba(255,255,255,0.1)', textAlign: 'center' }}>
          <p style={{ margin: 0, color: 'var(--text-muted)', lineHeight: '1.5' }}>
            {t('pro.unavailable')}
          </p>
        </div>
      ) : (
        <>
        <button 
          onClick={() => handleUpgrade('mensile')}
          disabled={loading}
          style={{
            width: '100%', padding: '18px', borderRadius: '16px', border: 'none',
            background: 'linear-gradient(135deg, #FFD700 0%, #FFA500 100%)',
            color: 'black', fontSize: '1.1rem', fontWeight: 800,
            display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '8px',
            cursor: 'pointer', boxShadow: '0 8px 30px rgba(255, 215, 0, 0.4)',
            transition: 'transform 0.2s',
            transform: loading ? 'scale(0.98)' : 'scale(1)'
          }}
        >
          {loading ? <Loader2 size={24} className="animate-spin" /> : t('pro.cta_monthly')}
        </button>
        <button
          onClick={() => handleUpgrade('annuale')}
          disabled={loading}
          style={{
            width: '100%', marginTop: '12px', padding: '12px', borderRadius: '12px',
            border: '1px solid rgba(255,215,0,0.35)', background: 'transparent',
            color: '#FFD700', fontSize: '0.9rem', fontWeight: 600, cursor: 'pointer'
          }}
        >
          {t('pro.cta_yearly')}
        </button>
        </>
      )}

    </div>
  );
}
