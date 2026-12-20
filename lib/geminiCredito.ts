// Gemini senza credito: credito prepagato finito, quota esaurita o fatturazione
// sospesa. Vale per tutti i modelli della stessa chiave, quindi cambiare modello
// non serve: va ricaricata la chiave. Senza import, cosi' il test lo carica con node.
export function senzaCredito(e: { status?: number; message?: string } | null | undefined): boolean {
  const status = e?.status;
  const testo = String(e?.message ?? '').toLowerCase();
  const parla = /billing|quota|resource[_ ]exhausted|prepa(y|id)|credit|insufficient (funds|balance)/.test(testo);
  // 402 = pagamento richiesto; 429 = RESOURCE_EXHAUSTED (quota o credito)
  if (status === 402 || status === 429) return true;
  // 400/403 per fatturazione assente o sospesa; senza status solo se il testo lo dice
  if (status === 400 || status === 403 || status === undefined) return parla;
  return false;
}
