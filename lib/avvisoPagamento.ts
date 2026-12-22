// Email al titolare a ogni pagamento (nuovo abbonamento, rinnovo, rimborso),
// via Brevo come le email delle scadenze. Mai bloccante: se Brevo non risponde
// il pagamento resta registrato e l'avviso si perde, niente di piu'.
const DESTINATARIO = process.env.AVVISI_PAGAMENTI || 'info@vincenzodurante.it';

export async function avvisoPagamento(a: {
  tipo: 'nuovo' | 'rinnovo' | 'rimborso';
  canale: 'Apple' | 'Stripe';
  piano?: string;
  importo?: string;
  prova?: boolean; // ambiente di prova (sandbox Apple): soldi finti
  famiglia?: string;
}) {
  const brevo = process.env.BREVO_API_KEY;
  if (!brevo) return;
  const cosa = { nuovo: 'Nuovo abbonamento PRO', rinnovo: 'Rinnovo PRO', rimborso: 'Rimborso PRO' }[a.tipo];
  const oggetto = `${a.prova ? '[PROVA] ' : ''}FrigoRadar: ${cosa} (${a.canale}${a.importo ? `, ${a.importo}` : ''})`;
  const righe = [
    `${cosa} su FrigoRadar.`,
    `Canale: ${a.canale}${a.prova ? ' (ambiente di prova, nessun incasso reale)' : ''}`,
    a.piano && `Piano: ${a.piano}`,
    a.importo && `Importo: ${a.importo}${a.canale === 'Apple' ? ' (lordo, prima della quota Apple e delle tasse)' : ''}`,
    a.famiglia && `Famiglia: ${a.famiglia}`,
    `Quando: ${new Date().toLocaleString('it-IT', { timeZone: 'Europe/Rome' })}`,
  ].filter(Boolean);
  try {
    const r = await fetch('https://api.brevo.com/v3/smtp/email', {
      method: 'POST',
      headers: { 'api-key': brevo, 'content-type': 'application/json' },
      body: JSON.stringify({
        sender: { name: 'FrigoRadar', email: process.env.EMAIL_MITTENTE || 'modulo@vincenzodurante.it' },
        to: [{ email: DESTINATARIO }],
        subject: oggetto,
        textContent: righe.join('\n'),
      }),
      signal: AbortSignal.timeout(3000),
    });
    if (!r.ok) console.error(`Avviso pagamento, Brevo ${r.status}`);
  } catch (e: any) {
    console.error('Avviso pagamento non inviato:', e?.message);
  }
}
