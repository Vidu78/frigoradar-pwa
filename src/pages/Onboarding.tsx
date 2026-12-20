import { useState } from 'react';
import { useAuthStore } from '../store/authStore';
import { ChevronRight, CheckCircle2 } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import i18n from '../i18n/config';

// Tre schermate e basta: cosa fa l'app, come entra il primo prodotto, come
// arrivano gli avvisi. Prima erano 6 slide + un tour di 6 passi sulla Dashboard.
const SLIDES = [
  {
    gradient: 'linear-gradient(135deg, #00FFAA22, #00997744)',
    accent: '#00FFAA',
    id: 'intro',
    visual: (
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', height: '160px', gap: '20px' }}>
        <div aria-hidden="true" style={{ fontSize: '70px', animation: 'float 3s ease-in-out infinite' }}>🧊</div>
        <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
          {[`🥛 ${i18n.t('onboarding.demo_milk')}`, `🧀 ${i18n.t('onboarding.demo_cheese')}`, `🥩 ${i18n.t('onboarding.demo_meat')}`].map((item, i) => (
            <div key={i} style={{
              background: 'rgba(0,255,170,0.10)', border: '1px solid rgba(0,255,170,0.3)',
              borderRadius: '8px', padding: '6px 12px', color: 'white', fontSize: '0.8rem', fontWeight: 600,
              animation: `slideIn 0.4s ${i * 0.15}s both`
            }}>{item}</div>
          ))}
        </div>
      </div>
    )
  },
  {
    gradient: 'linear-gradient(135deg, #64C8FF22, #64C8FF44)',
    accent: '#64C8FF',
    id: 'add',
    visual: (
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', height: '160px', gap: '16px' }}>
        {[['📷', 'demo_barcode'], ['🧾', 'demo_photo'], ['✍️', 'demo_manual']].map(([emoji, chiave], i) => (
          <div key={chiave} style={{ display: 'flex', alignItems: 'center', gap: '16px' }}>
            {i > 0 && <div style={{ width: '1px', height: '80px', background: 'rgba(255,255,255,0.1)' }} />}
            <div style={{ textAlign: 'center' }}>
              <div aria-hidden="true" style={{ fontSize: '50px', marginBottom: '8px' }}>{emoji}</div>
              <div style={{ fontSize: '0.7rem', color: '#64C8FF', fontWeight: 700 }}>{i18n.t(`onboarding.${chiave}`)}</div>
            </div>
          </div>
        ))}
      </div>
    )
  },
  {
    gradient: 'linear-gradient(135deg, #FF9F0A22, #FF9F0A44)',
    accent: '#FF9F0A',
    id: 'alerts',
    visual: (
      <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', height: '160px', gap: '10px' }}>
        {[`🔔 ${i18n.t('onboarding.demo_alert')}`, `✉️ ${i18n.t('onboarding.demo_weekly')}`].map((item, i) => (
          <div key={i} style={{
            background: 'rgba(255,159,10,0.12)', border: '1px solid rgba(255,159,10,0.3)',
            borderRadius: '12px', padding: '10px 16px', color: 'white', fontSize: '0.85rem', fontWeight: 600,
            maxWidth: '260px', animation: `slideIn 0.4s ${i * 0.15}s both`
          }}>{item}</div>
        ))}
      </div>
    )
  }
];

export default function Onboarding() {
  const { t } = useTranslation();
  const [currentSlide, setCurrentSlide] = useState(0);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const { completeOnboarding } = useAuthStore();
  const navigate = useNavigate();

  const slide = SLIDES[currentSlide];
  const isLast = currentSlide === SLIDES.length - 1;

  const handleNext = async () => {
    if (!isLast) {
      setCurrentSlide(s => s + 1);
    } else {
      setIsSubmitting(true);
      try {
        await completeOnboarding({});
        navigate('/');
      } catch (err) {
        console.error("Errore durante l'onboarding:", err);
        setIsSubmitting(false);
      }
    }
  };

  const handleSkip = async () => {
    setIsSubmitting(true);
    try {
      await completeOnboarding({});
      navigate('/');
    } catch {
      setIsSubmitting(false);
    }
  };

  return (
    <div style={{
      minHeight: '100dvh',
      background: 'radial-gradient(circle at 30% 20%, rgba(0,255,170,0.06), transparent 50%), var(--bg-main)',
      display: 'flex', flexDirection: 'column', color: 'white',
      overflow: 'hidden', position: 'relative'
    }}>

      {/* Top bar */}
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '20px 24px' }}>
        <div style={{ display: 'flex', gap: '6px' }}>
          {SLIDES.map((_, i) => (
            <div key={i} onClick={() => setCurrentSlide(i)} style={{
              height: '4px',
              width: i === currentSlide ? '24px' : '8px',
              borderRadius: '2px',
              background: i <= currentSlide ? slide.accent : 'rgba(255,255,255,0.15)',
              transition: 'all 0.35s ease',
              cursor: 'pointer'
            }} />
          ))}
        </div>
        <button
          onClick={handleSkip}
          style={{ background: 'none', border: 'none', color: 'rgba(255,255,255,0.4)', fontSize: '0.9rem', cursor: 'pointer', fontWeight: 600 }}
        >
          {t('common.skip')}
        </button>
      </div>

      {/* Main slide area */}
      <div style={{ flex: 1, display: 'flex', flexDirection: 'column', padding: '0 24px 32px' }} key={currentSlide}>
        
        {/* Badge */}
        <div style={{ display: 'flex', justifyContent: 'center', marginBottom: '16px' }}>
          <div style={{
            background: `${slide.accent}20`, border: `1px solid ${slide.accent}50`,
            borderRadius: '20px', padding: '4px 14px',
            color: slide.accent, fontSize: '0.75rem', fontWeight: 700, letterSpacing: '0.5px'
          }}>
            ✦ {t(`onboarding.${slide.id}_badge`)}
          </div>
        </div>

        {/* Visual area */}
        <div style={{
          background: slide.gradient,
          border: `1px solid ${slide.accent}20`,
          borderRadius: '28px', marginBottom: '28px',
          padding: '24px 16px', overflow: 'hidden',
          animation: 'slideUp 0.4s cubic-bezier(0.16, 1, 0.3, 1)'
        }}>
          {slide.visual}
        </div>

        {/* Text */}
        <div style={{ marginBottom: '32px', animation: 'slideUp 0.4s 0.05s cubic-bezier(0.16, 1, 0.3, 1) both' }}>
          <h1 style={{ margin: '0 0 12px', fontSize: '1.9rem', fontWeight: 900, lineHeight: 1.1 }}>
            {t(`onboarding.${slide.id}_title`)}
          </h1>
          <p style={{ margin: 0, color: 'rgba(255,255,255,0.6)', fontSize: '1rem', lineHeight: '1.55' }}>
            {t(`onboarding.${slide.id}_desc`)}
          </p>
        </div>

        {/* CTA Button */}
        <button
          onClick={handleNext}
          disabled={isSubmitting}
          style={{
            width: '100%', padding: '18px',
            background: `linear-gradient(135deg, ${slide.accent}, ${slide.accent}99)`,
            border: 'none', borderRadius: '20px',
            color: '#000', fontWeight: 900, fontSize: '1.05rem',
            cursor: 'pointer',
            display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '8px',
            boxShadow: `0 12px 32px ${slide.accent}40`,
            transition: 'all 0.2s',
            animation: 'slideUp 0.4s 0.1s cubic-bezier(0.16, 1, 0.3, 1) both'
          }}
        >
          {isLast
            ? <><CheckCircle2 size={22} /> {t('onboarding.start')}</>
            : <>{t('common.next')} <ChevronRight size={22} /></>}
        </button>

        {/* Dots below button */}
        <div style={{ display: 'flex', justifyContent: 'center', gap: '6px', marginTop: '20px' }}>
          {SLIDES.map((_, i) => (
            <div key={i} style={{
              width: i === currentSlide ? '20px' : '6px', height: '6px',
              borderRadius: '3px',
              background: i === currentSlide ? slide.accent : 'rgba(255,255,255,0.15)',
              transition: 'all 0.3s'
            }} />
          ))}
        </div>
      </div>

      {isSubmitting && (
        <div style={{ position: 'absolute', inset: 0, background: 'rgba(0,0,0,0.85)', display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 100, backdropFilter: 'blur(10px)' }}>
          <div style={{ textAlign: 'center' }}>
            <div style={{ fontSize: '48px', marginBottom: '16px', animation: 'float 1s ease-in-out infinite' }}>🚀</div>
            <h2 style={{ margin: 0, color: 'white' }}>{t('onboarding.configuring')}</h2>
          </div>
        </div>
      )}

      <style>{`
        @keyframes slideUp {
          from { transform: translateY(24px); opacity: 0; }
          to   { transform: translateY(0);    opacity: 1; }
        }
        @keyframes float {
          0%, 100% { transform: translateY(0); }
          50%       { transform: translateY(-8px); }
        }
        @keyframes slideIn {
          from { transform: translateX(-20px); opacity: 0; }
          to   { transform: translateX(0);     opacity: 1; }
        }
      `}</style>
    </div>
  );
}
