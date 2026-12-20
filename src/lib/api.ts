import { supabase } from './supabase';
import i18n from '../i18n/config';

// Gli endpoint /api/* ora richiedono la sessione Supabase.
export async function authHeaders(): Promise<Record<string, string>> {
  const { data } = await supabase.auth.getSession();
  return {
    'Content-Type': 'application/json',
    Authorization: `Bearer ${data.session?.access_token ?? ''}`,
  };
}

// Quando i crediti AI della settimana sono finiti la function risponde 402:
// non e' un errore da mostrare come tale, e' il momento del paywall.
export async function limiteRaggiunto(res: Response): Promise<boolean> {
  if (res.status !== 402) return false;

  const dati = await res.json().catch(() => ({} as any));
  const { useDialogStore } = await import('../store/dialogStore');

  // Ospite: la funzione e' legata all'account, si invita a crearne uno gratuito
  if (dati.reason === 'account') {
    const vuoleAccount = await useDialogStore.getState().showDialog({
      title: i18n.t('auth.account_needed'),
      message: i18n.t('auth.account_needed_msg'),
      type: 'info',
      confirmText: i18n.t('auth.guest_signin'),
      cancelText: i18n.t('common.cancel'),
    });
    if (vuoleAccount) window.location.assign('/auth');
    return true;
  }

  // Tetto giornaliero anti-abuso: vale anche per i PRO, quindi niente invito al PRO.
  if (dati.reason === 'daily_cap') {
    await useDialogStore.getState().showDialog({
      title: i18n.t('credits.title'),
      message: i18n.t('credits.daily_cap'),
      type: 'info',
      isAlert: true,
      confirmText: 'Ok',
    });
    return true;
  }

  // App iOS: il PRO li' non si vende, quindi solo l'avviso, senza invito all'acquisto
  if (navigator.userAgent.includes('FrigoRadarApp')) {
    await useDialogStore.getState().showDialog({
      title: i18n.t('credits.title'),
      message: `${dati.error ?? i18n.t('credits.exhausted')} ${i18n.t('credits.body_free', 'Puoi continuare ad aggiungere prodotti col barcode o a mano: quelli non hanno limiti. I crediti si ricaricano ogni settimana.')}`,
      type: 'info',
      isAlert: true,
      confirmText: i18n.t('credits.continue_free'),
    });
    return true;
  }

  const vuolePro = await useDialogStore.getState().showDialog({
    title: i18n.t('credits.title'),
    message: `${dati.error ?? i18n.t('credits.exhausted')} ${i18n.t('credits.body')}`,
    type: 'info',
    confirmText: i18n.t('credits.discover_pro'),
    cancelText: i18n.t('credits.continue_free'),
  });

  if (vuolePro) window.location.assign('/pro');
  return true;
}

// Quando Google non ha capacita' la function risponde 503: non e' colpa
// dell'utente ne' un bug, passa da solo. Merita "riprova tra poco", non un
// errore del server con dentro i nomi dei modelli.
export async function aiOccupata(res: Response): Promise<boolean> {
  if (res.status !== 503) return false;

  const { useDialogStore } = await import('../store/dialogStore');
  await useDialogStore.getState().showDialog({
    title: i18n.t('common.ai_busy'),
    message: i18n.t('common.ai_busy_msg'),
    type: 'info',
    isAlert: true,
    confirmText: 'Ok',
  });
  return true;
}
