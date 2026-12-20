// Riconoscimento di "Gemini senza credito" (avviso al titolare, niente altri modelli).
// Avvio: node test/geminiCredito.test.ts
import assert from 'node:assert/strict';
import { senzaCredito } from '../lib/geminiCredito.ts';

// 429 generico = limite al minuto di un modello: no, si prova il modello dopo
assert.equal(senzaCredito({ status: 429, message: '[429 Too Many Requests] Resource has been exhausted (e.g. check quota).' }), false);
// 429 che parla di credito prepagato: si'
assert.equal(senzaCredito({ status: 429, message: 'Your prepayment credits are depleted.' }), true);

// 402 pagamento richiesto
assert.equal(senzaCredito({ status: 402, message: 'Payment required' }), true);

// 403 / 400 con fatturazione: si'
assert.equal(senzaCredito({ status: 403, message: 'Billing account for project is disabled' }), true);
assert.equal(senzaCredito({ status: 400, message: 'FAILED_PRECONDITION: please enable billing' }), true);

// 403 / 400 per altri motivi: no (chiave errata, prompt rifiutato)
assert.equal(senzaCredito({ status: 403, message: 'Method doesn\'t allow unregistered callers' }), false);
assert.equal(senzaCredito({ status: 400, message: 'API key not valid. Please pass a valid API key.' }), false);

// Guasti passeggeri di Google: no, si prova il modello dopo
assert.equal(senzaCredito({ status: 503, message: 'The model is overloaded (quota non c\'entra)' }), false);
assert.equal(senzaCredito({ status: 500, message: 'Internal error' }), false);
assert.equal(senzaCredito({ status: 404, message: 'model not found' }), false);

// Senza status (rete): solo se il testo parla di credito
assert.equal(senzaCredito({ message: 'fetch failed' }), false);
assert.equal(senzaCredito({ message: 'RESOURCE_EXHAUSTED' }), false);
assert.equal(senzaCredito({ message: 'Your prepayment credits are depleted' }), true);
// Il caso vero del 20/12/2026
assert.equal(senzaCredito({ status: 402, message: '[402 Payment Required] Your prepayment credits are depleted.' }), true);
assert.equal(senzaCredito(null), false);

console.log('geminiCredito: ok');
