import { supabase } from './supabase';

// Le notifiche del sito esistono solo dove c'e' PushManager: Chrome/Android e
// browser desktop. Nell'app iOS (WebView) non c'e', quindi non le proponiamo.
export const pushDisponibile = (): boolean =>
  typeof window !== 'undefined' && 'serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window;

function chiaveVapid(base64String: string) {
  const padding = '='.repeat((4 - (base64String.length % 4)) % 4);
  const base64 = (base64String + padding).replace(/-/g, '+').replace(/_/g, '/');
  return Uint8Array.from(window.atob(base64), (c) => c.charCodeAt(0));
}

// Chiede il permesso e salva l'iscrizione: la usano il Profilo e l'invito dopo il primo prodotto.
export async function attivaPush(userId: string): Promise<'ok' | 'negato' | 'errore'> {
  const permission = await Notification.requestPermission();
  if (permission !== 'granted') return 'negato';
  const vapid = import.meta.env.VITE_VAPID_PUBLIC_KEY;
  if (!vapid) return 'errore';

  const registration = await navigator.serviceWorker.ready;
  const subscription = await registration.pushManager.subscribe({
    userVisibleOnly: true,
    applicationServerKey: chiaveVapid(vapid),
  });
  const subJson = subscription.toJSON();
  // La tabella ha endpoint/p256dh/auth: scrivere un campo "subscription"
  // faceva fallire l'insert, quindi nessuna notifica e' mai partita.
  const { error } = await supabase.from('push_subscriptions').upsert({
    user_id: userId,
    endpoint: subJson.endpoint,
    p256dh: subJson.keys?.p256dh,
    auth: subJson.keys?.auth,
  }, { onConflict: 'user_id' });
  if (error) {
    console.error(error);
    await subscription.unsubscribe();
    return 'errore';
  }
  return 'ok';
}
