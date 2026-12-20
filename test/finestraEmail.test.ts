// Date dell'email delle scadenze (giornaliera e riepilogo del lunedi').
// Avvio: node test/finestraEmail.test.ts
import assert from 'node:assert/strict';
import { finestraEmail } from '../lib/finestraEmail.ts';

// Lunedi' alle 7 UTC (orario del cron): riepilogo da oggi a domenica
assert.deepEqual(finestraEmail(new Date('2026-12-21T07:00:00Z')), { settimanale: true, da: '2026-12-21', a: '2026-12-27' });

// Martedi': solo i prodotti che scadono tra 2 giorni
assert.deepEqual(finestraEmail(new Date('2026-12-22T07:00:00Z')), { settimanale: false, da: '2026-12-24', a: '2026-12-24' });

// Domenica: niente riepilogo
assert.equal(finestraEmail(new Date('2026-12-27T07:00:00Z')).settimanale, false);

// Il giorno conta in ora italiana: domenica 23:30 UTC e' gia' lunedi' a Roma
assert.deepEqual(finestraEmail(new Date('2026-12-20T23:30:00Z')), { settimanale: true, da: '2026-12-21', a: '2026-12-27' });

// Settimana col cambio d'ora (domenica 28/03/2027): la domenica resta la 28
assert.deepEqual(finestraEmail(new Date('2027-03-22T07:00:00Z')), { settimanale: true, da: '2027-03-22', a: '2027-03-28' });

// Fine anno: il riepilogo attraversa il capodanno
assert.deepEqual(finestraEmail(new Date('2026-12-28T07:00:00Z')), { settimanale: true, da: '2026-12-28', a: '2027-01-03' });

console.log('finestraEmail: ok');
