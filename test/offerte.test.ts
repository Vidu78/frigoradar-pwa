// Controllo dell'aggancio lista <-> volantino. Avvio: node test/offerte.test.ts
import assert from 'node:assert/strict';
import { corrisponde, offertePer, type Offerta } from '../src/utils/offerte.ts';

const si: [string, string][] = [
  ['latte', 'Latte parzialmente scremato 1 l'],
  ['Latte', 'Milbona Latte intero'],
  ['mele', 'Mela Golden'],
  ['uova', 'Uovo fresco allevato a terra'],
  ['arance', 'Arancia Navel'],
  ['detersivo piatti', 'Detersivo per piatti Svelto'],
  ['olio', "Olio extra vergine d'oliva"],
  ['🥛 latte', 'Latte UHT'],
  ['pancetta', 'Salumeo Pancetta affumicata'],
];
const no: [string, string][] = [
  ['latte', 'Cioccolato al latte'],
  ['olio', "Tonno all'olio di oliva"],
  ['pomodoro', 'Passata di pomodoro'],
  ['pane', 'Panna da cucina'],
  ['al', 'Tonno al naturale'],
  ['detersivo lavatrice', 'Detersivo per piatti Svelto'],
];
for (const [v, o] of si) assert.ok(corrisponde(v, o), `doveva agganciare: ${v} -> ${o}`);
for (const [v, o] of no) assert.ok(!corrisponde(v, o), `non doveva agganciare: ${v} -> ${o}`);

const o = (id: number, catena: string, nome: string, prezzo: number): Offerta =>
  ({ id, catena, nome, prezzo, formato: null, prezzo_pieno: null, valida_dal: null, valida_al: '2026-12-31' });
const trovate = offertePer('latte', [
  o(1, 'lidl', 'Latte intero', 0.99), o(2, 'eurospin', 'Latte UHT', 0.79),
  o(3, 'eurospin', 'Cioccolato al latte', 0.5), o(4, 'md', 'Latte fresco', 1.2),
], 'md');
assert.deepEqual(trovate.map((x) => x.id), [4, 2, 1], 'prima la catena preferita, poi il prezzo');

console.log('offerte.test: ok');
