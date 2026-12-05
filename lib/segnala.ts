// Consumo AI e guasti al cruscotto (cruscotto-fawn.vercel.app/api/evento): token e costo
// di Gemini, errori che meritano un'email. Mai bloccante: se il cruscotto non risponde
// entro 2 secondi l'app va avanti come se niente fosse. Senza CRUSCOTTO_EVENTI non fa nulla.
export async function segnala(evento: { tipo: 'ai'; modello: string; in: number; out: number } | { tipo: 'errore'; dove: string; messaggio: string }) {
  const segreto = process.env.CRUSCOTTO_EVENTI;
  if (!segreto) return;
  try {
    await fetch('https://cruscotto-fawn.vercel.app/api/evento', {
      method: 'POST',
      headers: { authorization: `Bearer ${segreto}`, 'content-type': 'application/json' },
      body: JSON.stringify({ app: 'frigoradar', ...evento }),
      signal: AbortSignal.timeout(2000),
    });
  } catch {
    // il cruscotto e' un di piu': un suo guasto non deve diventare un guasto dell'app
  }
}
