import { supabase } from './supabase';
import i18n from '../i18n/config';
import { nienteAcquisto } from './nativeApp';

// Gli endpoint /api/* ora richiedono la sessione Supabase.
export async function authHeaders(): Promise<Record<string, string>> {
  const { data } = await supabase.auth.getSession();
  return {
    'Content-Type': 'application/json',
    Authorization: `Bearer ${data.session?.access_token ?? ''}`,
  };
}

// Le funzioni AI (foto, scontrino, ricette) sono solo PRO. Sul web si invita al
// PRO; nelle app degli store il PRO non si compra, quindi solo un avviso neutro
// (di norma li' le voci AI per chi non e' PRO non si vedono proprio).
export async function invitoPro(): Promise<void> {
  const { useDialogStore } = await import('../store/dialogStore');
  if (nienteAcquisto()) {
    await useDialogStore.getState().showDialog({
      title: i18n.t('pro.ai_title'),
      message: i18n.t('pro.ai_store'),
      type: 'info',
      isAlert: true,
      confirmText: 'Ok',
    });
    return;
  }
  const vuolePro = await useDialogStore.getState().showDialog({
    title: i18n.t('pro.ai_title'),
    message: i18n.t('pro.ai_msg'),
    type: 'info',
    confirmText: i18n.t('pro.discover'),
    cancelText: i18n.t('common.cancel'),
  });
  if (vuolePro) window.location.assign('/pro');
}

// La function risponde 402 quando l'AI non e' concessa (serve il PRO, account
// mancante o tetto giornaliero): non e' un errore da mostrare come tale.
export async function limiteRaggiunto(res: Response): Promise<boolean> {
  if (res.status !== 402) return false;

  const dati = await res.json().catch(() => ({} as any));
  const { useDialogStore } = await import('../store/dialogStore');

  // Ospite: la funzione e' legata all'account, si invita a crearne uno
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

  // pro_required (e 'quota' dello SQL vecchio): serve il PRO
  await invitoPro();
  // il piano potrebbe essere cambiato (abbonamento scaduto): lo si rilegge
  const { useAuthStore } = await import('../store/authStore');
  void useAuthStore.getState().refreshPlan();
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
