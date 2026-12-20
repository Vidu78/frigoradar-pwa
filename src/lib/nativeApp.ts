// L'app iOS e' questo stesso sito dentro una WebView (cartella ios-app/):
// si riconosce dallo user agent e le si chiede di fare cio' che il web non puo'.
export const inNativeApp = (): boolean =>
  typeof navigator !== 'undefined' && navigator.userAgent.includes('FrigoRadarApp');

export function askNativeApp(msg: Record<string, unknown>): void {
  (window as any).ReactNativeWebView?.postMessage(JSON.stringify(msg));
}

// App degli store: iOS (guscio nativo) e Android (TWA, flag scritto da main.tsx).
// Li' il PRO non si puo' comprare: Apple 3.1.1 vuole l'acquisto in-app, Play
// vuole Play Billing. Quindi niente inviti a pagare, niente blocco a fine prova
// e niente voci AI per chi non e' PRO.
// TODO(1.2.0 StoreKit / Play Billing): quando l'acquisto in-app c'e', anche le
// app degli store possono avere prova e "Passa a PRO" come il web.
export const nienteAcquisto = (): boolean =>
  inNativeApp() || (typeof sessionStorage !== 'undefined' && sessionStorage.getItem('twa') === '1');

// Schede che nelle app degli store chi non e' PRO non vede proprio.
export const TAB_SOLO_PRO = ['recipes'];
export const nascondiPro = (isPro: boolean): boolean => nienteAcquisto() && !isPro;
