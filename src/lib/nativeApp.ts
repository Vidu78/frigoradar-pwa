// L'app iOS e' questo stesso sito dentro una WebView (cartella ios-app/):
// si riconosce dallo user agent e le si chiede di fare cio' che il web non puo'.
export const inNativeApp = (): boolean =>
  typeof navigator !== 'undefined' && navigator.userAgent.includes('FrigoRadarApp');

export function askNativeApp(msg: Record<string, unknown>): void {
  (window as any).ReactNativeWebView?.postMessage(JSON.stringify(msg));
}

// Nell'app iOS il PRO non si puo' comprare (Apple vieta pagamenti esterni):
// chi non e' PRO non vede inviti all'acquisto. Le schede ci sono tutte: lista
// spesa e offerte sono gratis dal 19/12/2026, Ricette AI ha 1 ricetta gratis
// a settimana dal 21/12/2026.
export const nascondiPro = (isPro: boolean): boolean => inNativeApp() && !isPro;
