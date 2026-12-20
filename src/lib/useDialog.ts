import { useEffect, useRef, type KeyboardEvent } from 'react';

// Finestre modali usabili da tastiera e lettori di schermo (WCAG 2.1.2, 2.4.3):
// all'apertura il fuoco entra nella finestra, Esc la chiude, alla chiusura il
// fuoco torna dove era. Uso: <div {...useDialog(onClose)} role="dialog" aria-modal="true" ...>
export function useDialog(onClose: () => void) {
  const ref = useRef<HTMLDivElement>(null);
  const chiudi = useRef(onClose);
  useEffect(() => { chiudi.current = onClose; });

  useEffect(() => {
    const prima = document.activeElement as HTMLElement | null;
    ref.current?.focus();
    return () => prima?.focus?.();
  }, []);

  return {
    ref,
    tabIndex: -1,
    onKeyDown: (e: KeyboardEvent) => {
      // stopPropagation: con due finestre una dentro l'altra si chiude solo quella sopra
      if (e.key === 'Escape') { e.stopPropagation(); chiudi.current(); }
    },
  };
}
