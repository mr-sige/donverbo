// Irregularity marking, shared by the pipeline (stats, tests) and the app.
//
// Each form is compared with the form a regular -ar/-er/-ir verb would have (stem + regular ending):
//   0  regular            hablo, comí
//   1  spelling only      saqué, pagué, venzo, cojo, distingo, actúo, leyó, tañó: same sounds as the
//                         regular form, but different letters or accent
//   2  irregular          quepo, tuve, duermo, pido, conduzco, dicho, huyo

// Regular endings: [ar, er, ir] per tense and slot. Future/conditional are added to the infinitive.
const E = {
  pres: [['o', 'as', 'a', 'amos', 'áis', 'an'], ['o', 'es', 'e', 'emos', 'éis', 'en'], ['o', 'es', 'e', 'imos', 'ís', 'en']],
  impf: [['aba', 'abas', 'aba', 'ábamos', 'abais', 'aban'], ['ía', 'ías', 'ía', 'íamos', 'íais', 'ían'], null],
  pret: [['é', 'aste', 'ó', 'amos', 'asteis', 'aron'], ['í', 'iste', 'ió', 'imos', 'isteis', 'ieron'], null],
  psub: [['e', 'es', 'e', 'emos', 'éis', 'en'], ['a', 'as', 'a', 'amos', 'áis', 'an'], null],
  isra: [['ara', 'aras', 'ara', 'áramos', 'arais', 'aran'], ['iera', 'ieras', 'iera', 'iéramos', 'ierais', 'ieran'], null],
  isse: [['ase', 'ases', 'ase', 'ásemos', 'aseis', 'asen'], ['iese', 'ieses', 'iese', 'iésemos', 'ieseis', 'iesen'], null],
  fsub: [['are', 'ares', 'are', 'áremos', 'areis', 'aren'], ['iere', 'ieres', 'iere', 'iéremos', 'iereis', 'ieren'], null],
  imp: [[null, 'a', 'e', 'emos', 'ad', 'en'], [null, 'e', 'a', 'amos', 'ed', 'an'], [null, 'e', 'a', 'amos', 'id', 'an']],
  ger: [['ando'], ['iendo'], null],
  part: [['ado', 'ada', 'ados', 'adas'], ['ido', 'ida', 'idos', 'idas'], null],
};
const FUT = ['é', 'ás', 'á', 'emos', 'éis', 'án'];
const COND = ['ía', 'ías', 'ía', 'íamos', 'íais', 'ían'];

/** Infinitive without the pronominal -se: arrepentirse → arrepentir. */
export function baseInfinitive(lemma) {
  return /(ar|er|ir|ír)se$/.test(lemma) ? lemma.slice(0, -2) : lemma;
}

/** The regular form for this verb, tense and slot (null if there is none). */
export function regularForm(lemma, tense, slot) {
  const inf = baseInfinitive(lemma).replace(/ír$/, 'ir');
  const conj = inf.endsWith('ar') ? 0 : inf.endsWith('er') ? 1 : 2;
  const stem = inf.slice(0, -2);
  if (tense === 'inf') return inf;
  if (tense === 'fut') return inf + FUT[slot];
  if (tense === 'cond') return inf + COND[slot];
  const table = E[tense];
  if (!table) return null;
  const row = table[conj] || table[1]; // -ir shares the -er endings except where listed
  const end = row[slot];
  return end == null ? null : stem + end;
}

const PLAIN = { á: 'a', é: 'e', í: 'i', ó: 'o', ú: 'u', ü: 'u' };

/** Letters → sounds (G hard g, x the j sound, k, s), accents removed; ñ kept. */
function sounds(word) {
  let w = word.toLowerCase();
  w = w.replace(/gü/g, 'Gw').replace(/gu(?=[aoáó])/g, 'Gw');
  w = w.replace(/qu(?=[eiéí])/g, 'k').replace(/gu(?=[eiéí])/g, 'G');
  w = w.replace(/[áéíóúü]/g, (c) => PLAIN[c]);
  w = w.replace(/c(?=[ei])/g, 's').replace(/c/g, 'k').replace(/z/g, 's');
  w = w.replace(/g(?=[ei])/g, 'x').replace(/g/g, 'G').replace(/j/g, 'x');
  return w;
}
/** Rules across the stem/ending join: intervocalic y → i; the i after ñ/ll before a vowel drops (tañió = tañó). */
function join(w) {
  return w.replace(/([aeiou])y(?=[aeiou])/g, '$1i').replace(/(ñ|ll)i(?=[aeiou])/g, '$1');
}

/**
 * Spell a word by sound, so that spelling-only changes compare equal:
 * c/qu → k, c(e,i)/z → s, g(e,i)/j → x, g/gu(e,i) → G, gü/gu(a,o) → Gw, intervocalic y → i,
 * the i after ñ/ll before a vowel dropped, accents removed.
 */
export function phonetic(word) {
  return join(sounds(word));
}

/** The sound of the regular form: the stem keeps the sound it has in the infinitive (sac-ar → sak-é). */
function regularSound(lemma, tense, reg) {
  if (tense === 'inf' || tense === 'fut' || tense === 'cond') return phonetic(reg);
  const inf = baseInfinitive(lemma).replace(/ír$/, 'ir');
  const stem = inf.slice(0, -2);
  return join(sounds(inf).slice(0, -2) + sounds(reg.slice(stem.length)));
}

/** 0 regular, 1 spelling only, 2 irregular. */
export function irregularity(lemma, tense, slot, form) {
  const reg = regularForm(lemma, tense, slot);
  if (reg == null || reg === form) return 0;
  return regularSound(lemma, tense, reg) === phonetic(form) ? 1 : 2;
}

/** Highest level over all forms of a verb ({tense: [[variants]]}). */
export function verbIrregularity(lemma, forms) {
  let max = 0;
  for (const [t, cells] of Object.entries(forms)) {
    cells.forEach((vs, s) => vs.forEach((f) => (max = Math.max(max, irregularity(lemma, t, s, f)))));
    if (max === 2) break;
  }
  return max;
}
