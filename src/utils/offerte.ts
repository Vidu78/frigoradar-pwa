// Aggancio tra un prodotto scritto dall'utente ("latte", "detersivo piatti")
// e il nome di un'offerta di volantino ("Latte parzialmente scremato 1 l").
// ponytail: confronto a parole, senza sinonimi ne' categorie. Sbaglia sui nomi
// composti ("caffe' latte" aggancia "latte") e non lega "carne macinata" a
// "macinato di bovino". Se serve di piu': categorie merceologiche sull'offerta.

export interface Offerta {
  id: number;
  catena: string;
  nome: string;
  formato: string | null;
  prezzo: number;
  prezzo_pieno: number | null;
  valida_dal: string | null;
  valida_al: string;
}

// Parole che introducono un ingrediente secondario: "cioccolato AL latte",
// "tonno ALL'olio", "passata DI pomodoro". Cio' che le segue non e' il prodotto.
const LEGANTI = new Set([
  'al', 'allo', 'alla', 'ai', 'agli', 'alle', 'all', 'di', 'del', 'dello', 'della',
  'dei', 'degli', 'delle', 'dell', 'd', 'con', 'in', 'per', 'da', 'e', 'a', 'senza',
]);

const parole = (s: string): string[] =>
  s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]+/g, ' ').trim().split(' ').filter(Boolean);

// mela/mele, uovo/uova, arancia/arance: via le vocali finali
const radice = (w: string): string => (w.length > 3 ? w.replace(/[aeiou]+$/, '') : w);

export function corrisponde(voce: string, nomeOfferta: string): boolean {
  const v = parole(voce).filter((w) => w.length >= 3 && !LEGANTI.has(w) && !/^\d+$/.test(w)).map(radice);
  if (!v.length) return false;
  const o = parole(nomeOfferta);
  const oR = o.map(radice);
  // La prima parola della voce deve essere il prodotto, non un suo ingrediente
  const testa = oR.findIndex((w, k) => w === v[0] && !(k > 0 && LEGANTI.has(o[k - 1])));
  return testa >= 0 && v.slice(1).every((w) => oR.includes(w));
}

// Offerte che riguardano una voce della lista: prima la catena preferita, poi il prezzo
export function offertePer(voce: string, offerte: Offerta[], primaScelta: string | null): Offerta[] {
  return offerte
    .filter((o) => corrisponde(voce, o.nome))
    .sort((a, b) =>
      Number(b.catena === primaScelta) - Number(a.catena === primaScelta) || a.prezzo - b.prezzo);
}

export const euro = (n: number): string =>
  n.toLocaleString('it-IT', { minimumFractionDigits: 2, maximumFractionDigits: 2 }) + ' €';

// "2026-12-27" -> "27/12"
export const giornoMese = (iso: string): string => `${iso.slice(8, 10)}/${iso.slice(5, 7)}`;
