// Le catene che l'utente puo' scegliere. L'id e' quello delle offerte nel DB
// e dei negozi vicini (api/negoziVicini.ts): vanno tenuti uguali.
// volantino: true = le offerte arrivano davvero dal cron (lib/volantini.ts FONTI)
// sito: pagina ufficiale del volantino, per le catene che non si possono importare
// (Eurospin e Penny: termini che vietano la ripubblicazione; Dok: robots.txt
// blocca i robot). Solo un link: il volantino lo si sfoglia da loro.
export const CATENE: { id: string; nome: string; volantino?: boolean; sito?: string }[] = [
  { id: 'lidl', nome: 'Lidl', volantino: true },
  { id: 'eurospin', nome: 'Eurospin', sito: 'https://www.eurospin.com/it-it/volantino/' },
  { id: 'md', nome: 'MD', volantino: true },
  { id: 'aldi', nome: 'Aldi' },
  { id: 'penny', nome: 'Penny', sito: 'https://www.penny.it/volantino' },
  { id: 'conad', nome: 'Conad' },
  { id: 'coop', nome: 'Coop', volantino: true },
  { id: 'esselunga', nome: 'Esselunga', sito: 'https://www.esselunga.it/it-it/promozioni/volantini.html' },
  { id: 'carrefour', nome: 'Carrefour', sito: 'https://www.carrefour.it/volantino' },
  { id: 'famila', nome: 'Famila' },
  { id: 'despar', nome: 'Despar' },
  { id: 'todis', nome: 'Todis' },
  { id: 'ins', nome: "iN's", sito: 'https://www.insmercato.it/volantino' },
  { id: 'crai', nome: 'Crai' },
  { id: 'sigma', nome: 'Sigma' },
  { id: 'pam', nome: 'Pam Panorama', sito: 'https://www.pampanorama.it/volantini' },
  { id: 'dok', nome: 'Dok', sito: 'https://www.supermercatidok.it/volantino/' },
  { id: 'tigre', nome: 'Tigre' },
  { id: 'deco', nome: 'Decò' },
];

export const nomeCatena = (id: string | null | undefined): string =>
  CATENE.find((c) => c.id === id)?.nome ?? (id || '');
