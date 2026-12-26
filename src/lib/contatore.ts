import { appStore, inNativeApp } from './nativeApp';

// Contatore visite del Cruscotto (lo stesso di frigoradar.it): nessun cookie, nessun dato dell'account.
// Conta solo la pagina di accesso aperta dal browser: mai nelle app degli store ne' dentro il frigo,
// cosi' le dichiarazioni sulla privacy degli store restano vere.
const CRUSCOTTO = 'https://cruscotto-fawn.vercel.app/api/v';

export function contaVista(pagina: string) {
  if (location.hostname !== 'app.frigoradar.it' || navigator.doNotTrack === '1' || navigator.webdriver) return;
  if (inNativeApp() || appStore() || window.matchMedia('(display-mode: standalone)').matches) return;
  try {
    navigator.sendBeacon(CRUSCOTTO, JSON.stringify({ t: 'vista', p: pagina, r: document.referrer }));
  } catch { /* contatore facoltativo */ }
}
