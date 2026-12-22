// L'app iOS e' questo stesso sito dentro una WebView (cartella ios-app/):
// si riconosce dallo user agent e le si chiede di fare cio' che il web non puo'.
export const inNativeApp = (): boolean =>
  typeof navigator !== 'undefined' && navigator.userAgent.includes('FrigoRadarApp');

export function askNativeApp(msg: Record<string, unknown>): void {
  (window as any).ReactNativeWebView?.postMessage(JSON.stringify(msg));
}

// App degli store: iOS (guscio nativo) e Android (TWA, flag scritto da main.tsx).
export const appStore = (): boolean =>
  inNativeApp() || (typeof localStorage !== 'undefined' && localStorage.getItem('twa') === '1');

// Guscio iOS dalla 1.2.0: vende il PRO con StoreKit (UA "FrigoRadarIAP").
export const acquistoApple = (): boolean =>
  inNativeApp() && navigator.userAgent.includes('FrigoRadarIAP');

// Dove il PRO non si puo' comprare: Android (Play vuole Play Billing, non ancora
// fatto) e i gusci iOS 1.0/1.1. Li' niente inviti a pagare, niente blocco a
// fine prova e niente voci AI per chi non e' PRO. Col guscio 1.2.0 l'app iOS
// si comporta come il web, ma paga con Apple.
export const nienteAcquisto = (): boolean => appStore() && !acquistoApple();

// Schede che nelle app degli store chi non e' PRO non vede proprio.
export const TAB_SOLO_PRO = ['recipes'];
export const nascondiPro = (isPro: boolean): boolean => nienteAcquisto() && !isPro;
