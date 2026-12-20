import { useState, useEffect } from 'react';
import { useAuthStore } from '../store/authStore';
import { Mail, Refrigerator, Loader2, Lock, Fingerprint, Eye, EyeOff, ArrowRight } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { supabase } from '../lib/supabase';
import { useDialogStore } from '../store/dialogStore';
import { useTranslation } from 'react-i18next';
import { inNativeApp, askNativeApp } from '../lib/nativeApp';

export default function AuthPage() {
  const { t } = useTranslation();
  const { session, signInWithGoogle } = useAuthStore();
  const navigate = useNavigate();
  const { showDialog } = useDialogStore();
  
  const [isLogin, setIsLogin] = useState(true);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // LED States for the fridge design
  const [ledColor, setLedColor] = useState('#00FFAA');
  const [ledIntensity, setLedIntensity] = useState(100);

  // Un ospite (utente anonimo) arriva qui dal Profilo: resta sulla pagina
  const isGuest = !!session?.user?.is_anonymous;

  useEffect(() => {
    if (session && !isGuest) {
      navigate('/', { replace: true });
    }
  }, [session, isGuest, navigate]);

  const handleEmailAuth = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError(null);
    try {
      if (isLogin) {
        const { error } = await supabase.auth.signInWithPassword({ email, password });
        if (error) throw error;
      } else if (isGuest) {
        // L'ospite diventa account vero tenendo i suoi dati (stesso user id)
        const { error } = await supabase.auth.updateUser({ email, password });
        if (error) throw error;
      } else {
        const { error } = await supabase.auth.signUp({ email, password });
        if (error) throw error;
        showDialog({
          title: t('auth.email_sent'),
          message: t('auth.email_sent_msg'),
          type: 'info',
          isAlert: true,
          confirmText: 'Ok'
        });
      }
    } catch (err: any) {
      setError(err.message || t('auth.error'));
    } finally {
      setLoading(false);
    }
  };

  const handleGuest = async () => {
    if (isGuest) return navigate('/', { replace: true });
    setLoading(true);
    setError(null);
    const { error } = await supabase.auth.signInAnonymously();
    if (error) setError(error.message);
    setLoading(false);
  };

  const handlePasskey = async () => {
    setLoading(true);
    setError(null);
    try {
      // @ts-ignore
      const { error } = await supabase.auth.signInWithPasskey();
      if (error) throw error;
    } catch (err: any) {
      setError(err.message || t('auth.passkey_error'));
    } finally {
      setLoading(false);
    }
  };

  return (
    <div 
      className="auth-container animate-fade-up" 
      style={{ 
        display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', 
        minHeight: '100dvh', padding: '16px', gap: '20px',
        // Variabili CSS passate dinamicamente al container padre per alimentare gli effetti LED
        '--led-color': ledColor,
        '--led-color-transparent': `${ledColor}40`,
        '--led-color-subtle': `${ledColor}20`,
        '--led-intensity-val': ledIntensity / 100,
        '--led-glow': `${ledIntensity * 1.5}px`
      } as React.CSSProperties}
    >
      
      {/* Il corpo metallico del frigorifero con l'alone luminoso a LED */}
      <div className="fridge-panel" style={{ width: '100%', maxWidth: '460px', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: '24px' }}>
        
        {/* Faretto a terra (Underglow) */}
        <div className="fridge-underglow"></div>

        {/* Striscia LED interna lungo il bordo destro */}
        <div className="fridge-led-strip"></div>

        {/* Maniglia metallica 3D */}
        <div className="fridge-handle"></div>

        {/* Pannello Digitale FrigoRadar integrato nell'acciaio */}
        <div style={{ width: '100%', background: '#081414', border: '3px solid #000', borderRadius: '12px', padding: '16px', display: 'flex', justifyContent: 'center', alignItems: 'center', boxShadow: 'inset 0 0 20px rgba(0,0,0,0.9), 0 5px 15px rgba(0,0,0,0.6), inset 0px 1px 1px rgba(255,255,255,0.05)' }}>
          
          {/* Logo FrigoRadar Premium LED */}
          <h1 style={{ margin: 0, fontFamily: '"Outfit", sans-serif', fontWeight: 800, fontSize: '1.8rem', color: ledColor, textShadow: `0 0 12px ${ledColor}, 0 0 24px ${ledColor}`, letterSpacing: '1px', display: 'flex', alignItems: 'center', gap: '8px' }}>
            <Refrigerator size={28} aria-hidden="true" />
            FrigoRadar
          </h1>

        </div>

        {/* Lo Smart Display integrato nella porta */}
        <div className="smart-screen" style={{ padding: '20px 20px' }}>
          <p style={{ color: 'var(--text-muted)', textAlign: 'center', marginBottom: '16px', fontSize: '0.9rem' }}>
            {isLogin ? t('auth.welcome_back') : t('auth.create_account')}
          </p>

          {error && (
            <div role="alert" style={{ padding: '12px', borderRadius: '8px', marginBottom: '20px', backgroundColor: 'rgba(255, 99, 71, 0.1)', color: '#FF6B5B', fontSize: '0.9rem', textAlign: 'center' }}>
              {error}
            </div>
          )}

          <form onSubmit={handleEmailAuth} style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
            
            <div className="input-group" style={{ marginBottom: 0 }}>
              <label className="input-label" htmlFor="auth-email">{t('auth.email')}</label>
              <div style={{ position: 'relative' }}>
                <Mail size={18} style={{ position: 'absolute', left: '14px', top: '50%', transform: 'translateY(-50%)', color: 'var(--text-muted)' }} />
                <input id="auth-email" type="email" required value={email} onChange={(e) => setEmail(e.target.value)} className="input-field" placeholder={t('auth.email_placeholder')} style={{ width: '100%', paddingLeft: '42px' }} />
              </div>
            </div>

            <div className="input-group" style={{ marginBottom: '8px' }}>
              <label className="input-label" htmlFor="auth-password">{t('auth.password')}</label>
              <div style={{ position: 'relative' }}>
                <Lock size={18} style={{ position: 'absolute', left: '14px', top: '50%', transform: 'translateY(-50%)', color: 'var(--text-muted)' }} />
                <input
                  id="auth-password"
                  type={showPassword ? "text" : "password"}
                  required 
                  value={password} 
                  onChange={(e) => setPassword(e.target.value)} 
                  className="input-field" 
                  placeholder="••••••••" 
                  style={{ width: '100%', paddingLeft: '42px', paddingRight: '42px' }} 
                />
                <button 
                  type="button"
                  aria-label={t('auth.password')}
                  aria-pressed={showPassword}
                  onClick={() => setShowPassword(!showPassword)}
                  style={{ position: 'absolute', right: '14px', top: '50%', transform: 'translateY(-50%)', background: 'none', border: 'none', color: 'var(--text-muted)', cursor: 'pointer', padding: 0, display: 'flex', alignItems: 'center' }}
                >
                  {showPassword ? <EyeOff size={18} /> : <Eye size={18} />}
                </button>
              </div>
            </div>

            <button type="submit" className="btn-primary" disabled={loading} style={{ width: '100%', marginTop: '8px' }}>
              {loading ? <Loader2 className="animate-spin" /> : (isLogin ? t('auth.login') : t('auth.signup'))}
            </button>
          </form>

          <div style={{ display: 'flex', alignItems: 'center', gap: '16px', margin: '20px 0' }}>
            <div style={{ flex: 1, height: '1px', background: 'var(--border)' }} />
            <span style={{ color: 'var(--text-muted)', fontSize: '0.85rem' }}>{t('auth.or')}</span>
            <div style={{ flex: 1, height: '1px', background: 'var(--border)' }} />
          </div>

          <button 
            type="button"
            onClick={async () => {
              try {
                setLoading(true);
                setError(null);
                await signInWithGoogle();
              } catch (err: any) {
                setError(err.message || t('auth.google_error'));
              } finally {
                setLoading(false);
              }
            }}
            disabled={loading}
            style={{ 
              width: '100%', background: 'white', color: '#333', border: 'none', padding: '12px', borderRadius: '12px', 
              fontSize: '0.95rem', fontWeight: 600, cursor: 'pointer', display: 'flex', justifyContent: 'center', alignItems: 'center', gap: '12px',
              marginBottom: '12px'
            }}>
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
              <path d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z" fill="#4285F4"/>
              <path d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z" fill="#34A853"/>
              <path d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z" fill="#FBBC05"/>
              <path d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z" fill="#EA4335"/>
            </svg>
            {t('auth.google')}
          </button>

          {/* Apple: solo nell'app iOS, il login lo fa il guscio nativo */}
          {inNativeApp() && (
            <button
              type="button"
              onClick={() => askNativeApp({ type: 'apple-login' })}
              disabled={loading}
              style={{
                width: '100%', background: 'black', color: 'white', border: '1px solid rgba(255,255,255,0.25)', padding: '12px', borderRadius: '12px',
                fontSize: '0.95rem', fontWeight: 600, cursor: 'pointer', display: 'flex', justifyContent: 'center', alignItems: 'center', gap: '12px',
                marginBottom: '12px'
              }}>
              <svg width="16" height="19" viewBox="0 0 814 1000" fill="currentColor" aria-hidden="true">
                <path d="M788 340c-6 4-106 60-106 185 0 144 127 195 131 196-1 3-20 70-67 138-42 60-86 120-152 120s-83-38-159-38c-75 0-101 39-162 39s-103-56-152-124C64 777 16 646 16 521c0-199 130-305 257-305 68 0 124 44 167 44 41 0 104-47 181-47 30 0 134 3 167 127zM554 157c32-38 54-90 54-142 0-7-1-15-2-21-52 2-113 35-150 77-29 33-56 85-56 138 0 8 1 16 2 19 3 1 9 1 14 1 46 0 104-31 138-72z"/>
              </svg>
              {t('auth.apple', 'Accedi con Apple')}
            </button>
          )}

          {/* WebAuthn nella WebView iOS non funziona senza associated domains */}
          {isLogin && !inNativeApp() && (
            <button type="button" onClick={handlePasskey} className="btn-secondary" disabled={loading} style={{ width: '100%', padding: '10px', display: 'flex', justifyContent: 'center', alignItems: 'center', gap: '12px' }}>
              <Fingerprint size={24} style={{ color: ledColor, filter: `drop-shadow(0 0 6px ${ledColor}60)` }} />
              <span style={{ fontWeight: 500, fontSize: '0.95rem' }}>{t('auth.passkey')}</span>
            </button>
          )}

          <button type="button" onClick={handleGuest} className="btn-secondary" disabled={loading} style={{ width: '100%', padding: '12px', marginTop: '12px', fontWeight: 500, fontSize: '0.95rem' }}>
            {t('auth.guest')}
          </button>

          <p style={{ fontSize: '0.78rem', color: 'var(--text-muted)', textAlign: 'center', margin: '12px 0 0' }}>
            {t('auth.legal_pre')} <a href="https://frigoradar.it/termini" target="_blank" rel="noopener" style={{ color: 'var(--primary)' }}>{t('auth.terms')}</a>
            {' '}{t('auth.legal_mid')} <a href="https://frigoradar.it/privacy" target="_blank" rel="noopener" style={{ color: 'var(--primary)' }}>{t('auth.privacy')}</a>.
          </p>

          <div style={{ marginTop: '20px', display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '20px' }}>
            <button type="button" onClick={() => setIsLogin(!isLogin)} style={{ background: 'none', border: 'none', color: 'var(--primary)', fontSize: '0.85rem', cursor: 'pointer', fontWeight: 500 }}>
              {isLogin ? t('auth.no_account') : t('auth.have_account')} <ArrowRight size={14} style={{ verticalAlign: 'middle', marginLeft: '4px' }} />
            </button>
            
            {/* LED Controls */}
            <div style={{ display: 'flex', gap: '15px', alignItems: 'center', padding: '8px 16px', background: 'rgba(0,0,0,0.3)', borderRadius: '20px' }}>
              <span style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>{t('auth.led')}</span>
              <input type="color" value={ledColor} onChange={(e) => setLedColor(e.target.value)} style={{ width: '24px', height: '24px', padding: 0, border: 'none', borderRadius: '50%', background: 'transparent', cursor: 'pointer' }} title={t('auth.led_color')} />
              <input type="range" min="0" max="100" value={ledIntensity} onChange={(e) => setLedIntensity(Number(e.target.value))} style={{ width: '80px', accentColor: ledColor, height: '4px' }} title={t('auth.led_intensity')} />
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
