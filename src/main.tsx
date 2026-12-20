import React from 'react';
import ReactDOM from 'react-dom/client';
import App from './App.tsx';
import './index.css';
import './i18n/config';
import { registerSW } from 'virtual:pwa-register';

// Senza questa riga il service worker veniva costruito e servito su /sw.js ma
// non lo registrava nessuno: niente notifiche push (navigator.serviceWorker.ready
// non si risolveva mai e l'interruttore restava appeso), niente offline, niente
// aggiornamenti. immediate: true registra subito, senza aspettare il load.
registerSW({ immediate: true });

// App Android (TWA): il referrer android-app:// c'e' solo qui, all'avvio. Va letto
// subito: la pagina PRO e' lazy e, se si apre dopo il login Google, il referrer e'
// gia' Supabase e il checkout Stripe ricompariva dentro l'app (vietato da Play).
// App Android (TWA): riconosciuta dal referrer o da ?twa=1 (launchUrl della prossima build).
// localStorage e non sessionStorage: aperta da una notifica il referrer manca, e li'
// il blocco a pagamento con Stripe violerebbe le regole di Google Play.
// ponytail: TWA e Chrome condividono lo storage, quindi chi ha l'app vede anche Chrome
// senza blocco; l'AI resta comunque solo PRO lato server.
if (document.referrer.startsWith('android-app://') || new URLSearchParams(location.search).has('twa')) localStorage.setItem('twa', '1');

ReactDOM.createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    <App />
  </React.StrictMode>,
);
