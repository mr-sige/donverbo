// The shipped data format (app/data/verbs.json), shared by the build (encode) and the app (decode).
//
// {
//   format: 1, built: ISO date, tenses: [tense keys in the order of `forms`], counts: {...},
//   verbs: [ {                              ordered by frequency (most frequent first)
//     lemma: 'ir',                          infinitive (with -se for pronominal-only verbs)
//     rank: 7,                              frequency rank; 0 = no corpus evidence
//     pron: 1,                              0 no pronominal use, 1 also pronominal (irse), 2 pronominal only
//     irr: 2,                               0 regular, 1 spelling changes only, 2 irregular
//     glosses: { en: [...] },               meanings
//     glossesPron: { en: [...] },           meanings of the pronominal verb (irse), if any
//     alt: 'transmitir',                    set when this is an alternative spelling of another verb
//     forms: 'voy vas va vamos vais van|iba ...|...',
//     notes: { 'pres.2.hay': '...' },       notes on single forms, if any
//   } ]
// }
//
// `forms`: tenses separated by "|", in the order of `tenses`; slots by " "; variants by "/";
// an empty slot is "-" (defective verbs, imperative slot 0).
import { TENSES, TENSE_KEYS } from './tenses.js';

export const FORMAT = 1;

export function encodeForms(forms) {
  return TENSE_KEYS.map((t) => {
    const cells = forms[t] || [];
    return Array.from({ length: TENSES[t].slots }, (_, s) => (cells[s] && cells[s].length ? cells[s].join('/') : '-')).join(' ');
  }).join('|');
}

export function decodeForms(str, tenses = TENSE_KEYS) {
  const out = {};
  str.split('|').forEach((cells, i) => {
    out[tenses[i]] = cells.split(' ').map((c) => (c === '-' ? [] : c.split('/')));
  });
  return out;
}

/** Decode the shipped file into verbs with `forms` as { tense: [[variants]] } (the shape lookup.js indexes). */
export function decodeData(json) {
  if (json.format !== FORMAT) throw new Error(`Unsupported data format ${json.format}`);
  return json.verbs.map((v) => ({ ...v, forms: decodeForms(v.forms, json.tenses) }));
}
