import i18n from '../i18n/config';

export type ExpirationStatus = 'EXPIRED' | 'URGENT' | 'SOON' | 'NORMAL' | 'NO_DATE';

// I colori sono token CSS (index.css): rosso solo oggi/scaduto, pesca vicina, verde tranquillo
export function getExpirationStatus(expirationDate: string | null): { status: ExpirationStatus, days: number, color: string, text: string } {
  if (!expirationDate) {
    return { status: 'NO_DATE', days: 0, color: 'var(--c-muted)', text: i18n.t('expiry.none') };
  }

  const today = new Date();
  today.setHours(0, 0, 0, 0);
  
  const expDate = new Date(expirationDate);
  expDate.setHours(0, 0, 0, 0);

  const diffTime = expDate.getTime() - today.getTime();
  const diffDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24));

  if (diffDays < 0) {
    return { status: 'EXPIRED', days: diffDays, color: 'var(--c-late)', text: i18n.t('expiry.expired') }; // Rosso: solo scaduto e oggi
  }
  
  if (diffDays === 0 || diffDays === 1) {
    return { status: 'URGENT', days: diffDays, color: diffDays === 0 ? 'var(--c-late)' : 'var(--c-accent)', text: diffDays === 0 ? i18n.t('expiry.today') : i18n.t('expiry.tomorrow') }; // oggi rosso, domani pesca
  }
  
  if (diffDays <= 3) {
    return { status: 'SOON', days: diffDays, color: 'var(--c-accent)', text: i18n.t('expiry.in_days', { count: diffDays }) }; // Pesca: scadenza vicina
  }

  return { status: 'NORMAL', days: diffDays, color: 'var(--c-brand)', text: i18n.t('expiry.in_days', { count: diffDays }) }; // Verde: tranquillo
}
