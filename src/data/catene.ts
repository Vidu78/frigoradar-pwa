// Le catene che l'utente puo' scegliere. L'id e' quello delle offerte nel DB
// e dei negozi vicini (api/negoziVicini.ts): vanno tenuti uguali.
// volantino: true = le offerte arrivano davvero dal cron (lib/volantini.ts FONTI)
export const CATENE: { id: string; nome: string; volantino?: boolean }[] = [
  { id: 'lidl', nome: 'Lidl', volantino: true },
  { id: 'eurospin', nome: 'Eurospin' },
  { id: 'md', nome: 'MD', volantino: true },
  { id: 'aldi', nome: 'Aldi' },
  { id: 'penny', nome: 'Penny' },
  { id: 'conad', nome: 'Conad' },
  { id: 'coop', nome: 'Coop', volantino: true },
  { id: 'esselunga', nome: 'Esselunga' },
  { id: 'carrefour', nome: 'Carrefour' },
  { id: 'famila', nome: 'Famila' },
  { id: 'despar', nome: 'Despar' },
  { id: 'todis', nome: 'Todis' },
  { id: 'ins', nome: "iN's" },
  { id: 'crai', nome: 'Crai' },
  { id: 'sigma', nome: 'Sigma' },
  { id: 'pam', nome: 'Pam Panorama' },
  { id: 'dok', nome: 'Dok' },
  { id: 'tigre', nome: 'Tigre' },
  { id: 'deco', nome: 'Decò' },
];

export const nomeCatena = (id: string | null | undefined): string =>
  CATENE.find((c) => c.id === id)?.nome ?? (id || '');
