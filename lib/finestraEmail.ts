// Quali scadenze vanno nell'email delle scadenze di oggi (date AAAA-MM-GG, ora italiana).
// Il lunedi' parte il riepilogo della settimana, da oggi a domenica, e prende il
// posto dell'email "tra 2 giorni": i prodotti di mercoledi' sono gia' li' dentro,
// cosi' nessuno riceve due email lo stesso giorno. Gli altri giorni resta
// l'email di sempre, solo i prodotti che scadono esattamente tra 2 giorni.
export function finestraEmail(adesso: Date): { settimanale: boolean; da: string; a: string } {
  const giorno = (n: number) =>
    new Date(adesso.getTime() + n * 864e5).toLocaleDateString('sv-SE', { timeZone: 'Europe/Rome' });
  const lunedi = new Intl.DateTimeFormat('en-US', { weekday: 'short', timeZone: 'Europe/Rome' }).format(adesso) === 'Mon';
  return lunedi
    ? { settimanale: true, da: giorno(0), a: giorno(6) }
    : { settimanale: false, da: giorno(2), a: giorno(2) };
}
