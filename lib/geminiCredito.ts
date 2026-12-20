// Gemini senza credito: credito prepagato finito o fatturazione sospesa.
// Vale per tutti i modelli della stessa chiave, quindi cambiare modello non
// serve: va ricaricata la chiave. Senza import, cosi' il test lo carica con node.
// Un 429 generico ("Resource has been exhausted", "check quota") NON conta:
// spesso e' il limite al minuto di un solo modello, e il prossimo risponde.
export function senzaCredito(e: { status?: number; message?: string } | null | undefined): boolean {
  const status = e?.status;
  const testo = String(e?.message ?? '').toLowerCase();
  const soldi = /billing|prepa(y|id)|credit|insufficient (funds|balance)/.test(testo);
  if (status === 402) return true; // pagamento richiesto
  // 429/400/403 solo se parla di soldi; senza status (rete) idem
  if (status === 429 || status === 400 || status === 403 || status === undefined) return soldi;
  return false;
}
