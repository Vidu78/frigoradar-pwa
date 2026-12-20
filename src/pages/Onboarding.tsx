import { useState } from 'react';
import { useAuthStore } from '../store/authStore';
import { ChevronRight, CheckCircle2, Refrigerator, Milk, Package, Beef, ScanBarcode, PenLine, BellRing, Mail, Loader2 } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import i18n from '../i18n/config';
import { nienteAcquisto } from '../lib/nativeApp';

// Tre schermate e basta: cosa fa l'app, come entra il primo prodotto, come
// arrivano gli avvisi. Prima erano 6 slide + un tour di 6 passi sulla Dashboard.
// Bancarella: niente sfumature ne' emoji, solo icone SVG e cartellini.
const voce = (Icona: typeof Milk, testo: string, i: number) => (
  <div key={i} style={{
    display: 'flex', alignItems: 'center', gap: '10px',
    background: 'var(--c-surface)', borderRadius: 'var(--radius-control)', padding: '10px 14px',
    color: 'var(--c-text)', fontSize: '0.9rem', fontWeight: 700,
    animation: `slideIn 0.3s ${i * 0.1}s both ease-out`
  }}>
    <Icona size={18} color="var(--c-muted)" aria-hidden="true" style={{ flexShrink: 0 }} />{testo}
  </div>
);

const SLIDES = [
  {
    id: 'intro',
    visual: (
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', minHeight: '160px', gap: '16px' }}>
        <div aria-hidden="true" style={{ display: 'grid', placeItems: 'center', width: '84px', height: '84px', flexShrink: 0, borderRadius: 'var(--radius-card)', background: 'var(--c-brand)', color: 'var(--c-brand-ink)' }}>
          <Refrigerator size={44} strokeWidth={2} />
        </div>
        <div style={{ display: 'flex', flexDirection: 'column', gap: '8px', minWidth: 0 }}>
          {voce(Milk, i18n.t('onboarding.demo_milk'), 0)}
          {voce(Package, i18n.t('onboarding.demo_cheese'), 1)}
          {voce(Beef, i18n.t('onboarding.demo_meat'), 2)}
        </div>
      </div>
    )
  },
  {
    id: 'add',
    visual: (
      // Solo cio' che e' per tutti: foto e scontrino con l'AI sono del PRO
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, 1fr)', alignItems: 'start', minHeight: '160px', gap: '8px', paddingTop: '12px' }}>
        {([[ScanBarcode, 'demo_barcode'], [PenLine, 'demo_manual']] as const).map(([Icona, chiave]) => (
          <div key={chiave} style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '10px', textAlign: 'center' }}>
            <div aria-hidden="true" style={{ display: 'grid', placeItems: 'center', width: '72px', height: '72px', borderRadius: 'var(--radius-pill)', background: 'var(--c-bar)', color: 'var(--c-accent)' }}>
              <Icona size={32} />
            </div>
            <div style={{ fontSize: '0.875rem', color: 'var(--c-text)', fontWeight: 700, lineHeight: 1.25 }}>{i18n.t(`onboarding.${chiave}`)}</div>
          </div>
        ))}
      </div>
    )
  },
  {
    id: 'alerts',
    visual: (
      <div style={{ display: 'flex', flexDirection: 'column', justifyContent: 'center', minHeight: '160px', gap: '10px' }}>
        {voce(BellRing, i18n.t('onboarding.demo_alert'), 0)}
        {voce(Mail, i18n.t('onboarding.demo_weekly'), 1)}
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
      background: 'var(--c-bg)',
      display: 'flex', flexDirection: 'column', color: 'var(--c-text)',
      overflow: 'hidden', position: 'relative',
      paddingTop: 'env(safe-area-inset-top, 0px)', paddingBottom: 'env(safe-area-inset-bottom, 0px)'
    }}>

      {/* Top bar */}
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '12px 16px 12px 24px' }}>
        <div style={{ display: 'flex', gap: '6px' }}>
          {SLIDES.map((_, i) => (
            <div key={i} onClick={() => setCurrentSlide(i)} style={{
              height: '6px',
              width: i === currentSlide ? '28px' : '10px',
              borderRadius: 'var(--radius-pill)',
              background: i <= currentSlide ? 'var(--c-accent)' : 'var(--c-rule)',
              transition: 'width 0.2s ease-out',
              cursor: 'pointer'
            }} />
          ))}
        </div>
        <button
          onClick={handleSkip}
          style={{ background: 'none', border: 'none', color: 'var(--c-muted)', fontSize: '0.95rem', cursor: 'pointer', fontWeight: 700, minHeight: '44px', padding: '0 8px' }}
        >
          {t('common.skip')}
        </button>
      </div>

      {/* Main slide area */}
      <div style={{ flex: 1, display: 'flex', flexDirection: 'column', padding: '0 24px 32px' }} key={currentSlide}>

        {/* Badge */}
        <div style={{ display: 'flex', marginBottom: '16px' }}>
          <div style={{
            background: 'var(--c-surface)',
            borderRadius: 'var(--radius-pill)', padding: '6px 14px',
            color: 'var(--c-text)', fontSize: '0.8125rem', fontWeight: 700
          }}>
            {t(`onboarding.${slide.id}_badge`)}
          </div>
        </div>

        {/* Visual area */}
        <div style={{
          background: 'var(--c-bar)',
          borderRadius: 'var(--radius-card)', marginBottom: '28px',
          padding: '20px 16px', overflow: 'hidden',
          animation: 'slideUp 0.3s ease-out'
        }}>
          {slide.visual}
        </div>

        {/* Text */}
        <div style={{ marginBottom: '32px', animation: 'slideUp 0.3s 0.05s ease-out both' }}>
          <h1 style={{ margin: '0 0 12px', fontSize: '2.1rem', lineHeight: 1.05 }}>
            {t(`onboarding.${slide.id}_title`)}
          </h1>
          <p style={{ margin: 0, color: 'var(--c-muted)', fontSize: '1.05rem', lineHeight: '1.5' }}>
            {t(`onboarding.${slide.id}_desc`)}
          </p>
          {/* Sul web la prova e il prezzo si dicono subito, non a prova finita */}
          {isLast && !nienteAcquisto() && (
            <p style={{ margin: '16px 0 0', color: 'var(--c-text)', fontSize: '0.95rem', lineHeight: '1.5' }}>
              {t('onboarding.trial_note')}
            </p>
          )}
        </div>

        {/* CTA Button */}
        <button
          onClick={handleNext}
          disabled={isSubmitting}
          className="btn-primary"
          style={{ width: '100%', marginTop: 'auto', padding: '16px', fontSize: '1.1rem', fontWeight: 800 }}
        >
          {isLast
            ? <><CheckCircle2 size={22} aria-hidden="true" /> {t('onboarding.start')}</>
            : <>{t('common.next')} <ChevronRight size={22} aria-hidden="true" /></>}
        </button>
      </div>

      {isSubmitting && (
        <div style={{ position: 'absolute', inset: 0, background: 'var(--c-scrim)', display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 100 }}>
          <div style={{ textAlign: 'center' }}>
            <Loader2 size={44} className="animate-spin" color="var(--c-accent)" aria-hidden="true" style={{ marginBottom: '16px' }} />
            <h2 style={{ margin: 0, color: 'var(--c-text)' }}>{t('onboarding.configuring')}</h2>
          </div>
        </div>
      )}

      <style>{`
        @keyframes slideUp {
          from { transform: translateY(24px); opacity: 0; }
          to   { transform: translateY(0);    opacity: 1; }
        }
        @keyframes slideIn {
          from { transform: translateX(-20px); opacity: 0; }
          to   { transform: translateX(0);     opacity: 1; }
        }
      `}</style>
    </div>
  );
}
