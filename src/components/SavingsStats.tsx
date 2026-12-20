import { useState } from 'react';
import { useAuthStore } from '../store/authStore';
import { PiggyBank, Leaf, TrendingUp, Trophy, Sprout } from 'lucide-react';
import { useTranslation } from 'react-i18next';

// Visibile a tutti, PRO o no: sono i numeri veri dell'utente (valore dei
// prodotti segnati come consumati o buttati), niente di inventato.
export default function SavingsStats() {
  const { t } = useTranslation();
  const { stats, session } = useAuthStore();
  const [adesso] = useState(() => Date.now());

  const total = stats.saved + stats.wasted;
  const savedPercentage = total > 0 ? (stats.saved / total) * 100 : 0;
  
  // Calcolo KPI Avanzati (Marketing & Executive Level)
  // Fattore medio indicativo senza fonte citabile: a schermo e' detto che e' una stima
  const co2SavedKg = (stats.saved * 0.45).toFixed(1);
  // Proiezione solo dai dati dell'utente: risparmio medio al giorno da quando
  // ha l'account (almeno 30 giorni, per non gonfiare i primi giorni) per 365.
  const giorni = Math.max(30, (adesso - new Date(session?.user?.created_at ?? adesso).getTime()) / 86_400_000);
  const estimatedAnnualSavings = (stats.saved / giorni * 365).toFixed(0);

  // Bancarella: il risparmio in grande come un cartellino, righe sotto
  const riga = { display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', gap: '12px', minHeight: '52px', padding: '14px 0 0', borderTop: '1px solid var(--c-rule)' } as const;
  const Badge = savedPercentage > 80 ? Trophy : savedPercentage > 50 ? Leaf : Sprout;

  return (
    <section style={{ marginBottom: '28px' }}>
      <h3 style={{ margin: 0, fontSize: '1rem', color: 'var(--c-muted)', display: 'flex', alignItems: 'center', gap: '8px', fontFamily: 'var(--font-body)', fontWeight: 700, letterSpacing: 0 }}>
        <PiggyBank size={20} aria-hidden="true" /> {t('stats.estimated_savings')}
      </h3>
      <div className="cartellino" style={{ fontSize: 'clamp(3.5rem, 19vw, 5.5rem)', color: 'var(--c-text)', margin: '10px 0 18px', lineHeight: 0.9 }}>
        €{stats.saved.toFixed(2)}
      </div>

      {/* Barra: quota salvata sul totale */}
      <div style={{ width: '100%', height: '12px', background: 'var(--c-bar)', borderRadius: 'var(--radius-pill)', overflow: 'hidden' }}>
        <div style={{ width: `${savedPercentage}%`, height: '100%', background: 'var(--c-brand)', borderRadius: 'var(--radius-pill)', transition: 'width 0.6s ease-out' }} />
      </div>

      <div style={{ marginTop: '18px' }}>
        <div style={riga}>
          <span style={{ color: 'var(--c-text)' }}>{savedPercentage.toFixed(0)}% Salvato</span>
          <TrendingUp size={22} color="var(--c-brand)" aria-hidden="true" />
        </div>
        <div style={riga}>
          <span style={{ color: 'var(--c-text)' }}>{t('stats.wasted')}</span>
          <strong className="num" style={{ fontSize: '1.5rem' }}>€{stats.wasted.toFixed(2)}</strong>
        </div>
        <div style={riga}>
          <span style={{ color: 'var(--c-text)', display: 'flex', alignItems: 'center', gap: '8px' }}><Leaf size={18} color="var(--c-muted)" aria-hidden="true" /> {t('stats.eco_impact')}</span>
          <strong className="num" style={{ fontSize: '1.5rem', whiteSpace: 'nowrap' }}>
            {co2SavedKg} kg <span style={{ fontSize: '0.8125rem', fontWeight: 600, fontFamily: 'var(--font-body)', color: 'var(--c-muted)' }}>{t('stats.co2_saved')}</span>
          </strong>
        </div>
        <div style={{ ...riga, borderBottom: '1px solid var(--c-rule)', paddingBottom: '14px' }}>
          <span style={{ color: 'var(--c-text)', display: 'flex', alignItems: 'center', gap: '8px' }}><TrendingUp size={18} color="var(--c-muted)" aria-hidden="true" /> {t('stats.year_projection')}</span>
          <strong className="num" style={{ fontSize: '1.5rem', whiteSpace: 'nowrap' }}>
            ~€{estimatedAnnualSavings} <span style={{ fontSize: '0.8125rem', fontWeight: 600, fontFamily: 'var(--font-body)', color: 'var(--c-muted)' }}>{t('stats.per_year')}</span>
          </strong>
        </div>
      </div>
      <p style={{ margin: '10px 0 0', fontSize: '0.8125rem', color: 'var(--c-muted)', lineHeight: 1.45 }}>{t('stats.estimate_note')}</p>

      {/* Livello */}
      <div style={{ marginTop: '14px', background: 'var(--c-surface)', padding: '12px 16px', borderRadius: 'var(--radius-control)', display: 'flex', alignItems: 'center', gap: '10px', fontSize: '0.9rem' }}>
        <Badge size={20} color="var(--c-muted)" aria-hidden="true" />
        <span style={{ color: 'var(--c-muted)' }}>{t('stats.badge')}: </span>
        <strong style={{ color: 'var(--c-text)' }}>
          {savedPercentage > 80 ? t('stats.badge_master') : savedPercentage > 50 ? t('stats.badge_expert') : t('stats.badge_keeper')}
        </strong>
      </div>
    </section>
  );
}
