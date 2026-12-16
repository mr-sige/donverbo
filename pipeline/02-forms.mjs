// Step 2: conjugate every candidate with conjugate-esp, then apply data/overrides.json.
// Output: data/interim/forms.json  [{ lemma, model, pron, defective, forms: { tense: [[variants] per slot] }, notes }]
import { readFileSync, writeFileSync } from 'node:fs';
import { makeConjugator } from './lib/conjugator.mjs';
import { TENSES } from '../app/js/lib/tenses.js';

const candidates = JSON.parse(readFileSync('data/interim/candidates.json', 'utf8'));
const overridesFile = JSON.parse(readFileSync('data/overrides.json', 'utf8'));
// hand-written corrections, then the ones generated from verification resolutions (step 4c)
const overrides = [...overridesFile.overrides, ...(overridesFile.fromVerification || [])];
const cng = makeConjugator(candidates.filter((c) => c.pron === 'only').map((c) => c.base));

const MAP = {
  Indicativo: { Presente: 'pres', PreteritoImperfecto: 'impf', PreteritoIndefinido: 'pret', FuturoImperfecto: 'fut', CondicionalSimple: 'cond' },
  Subjuntivo: { Presente: 'psub', PreteritoImperfectoRa: 'isra', PreteritoImperfectoSe: 'isse', FuturoImperfecto: 'fsub' },
};

const emptyTable = () => Object.fromEntries(Object.entries(TENSES).map(([k, t]) => [k, Array.from({ length: t.slots }, () => [])]));
// conjugate-esp occasionally packs two variants into one string ("descrito/descripto")
const add = (cell, f) => {
  if (!f) return;
  for (const x of f.split('/')) if (x && x !== '-' && !cell.includes(x)) cell.push(x);
};

function feminineAndPlural(p) {
  if (!p.endsWith('o')) return [null, null, null];
  const stem = p.slice(0, -1);
  return [stem + 'a', stem + 'os', stem + 'as'];
}

function conjugate(c) {
  const cast = cng.conjugateSync(c.base, 'castellano');
  const formal = cng.conjugateSync(c.base, 'formal');
  if (typeof cast === 'string') throw new Error(`${c.base}: ${cast}`);
  // Use non-defective conjugations when any exist; otherwise the defective ones.
  const pick = (rs) => (rs.some((r) => !r.info.defective) ? rs.filter((r) => !r.info.defective) : rs);
  const castR = pick(cast);
  const formalR = pick(formal);
  const forms = emptyTable();

  for (const r of castR) {
    const cj = r.conjugation;
    for (const [mood, tenses] of Object.entries(MAP)) {
      for (const [name, key] of Object.entries(tenses)) cj[mood][name].forEach((f, s) => add(forms[key][s], f));
    }
    add(forms.inf[0], cj.Impersonal.Infinitivo);
    add(forms.ger[0], cj.Impersonal.Gerundio);
    for (const p of (cj.Impersonal.Participio || '').split('/')) {
      if (!p || p === '-') continue;
      add(forms.part[0], p);
      feminineAndPlural(p).forEach((f, i) => add(forms.part[i + 1], f));
    }
    const imp = cj.Imperativo.Afirmativo; // [-, tú, -, nosotros, vosotros, -]
    add(forms.imp[1], imp[1]);
    add(forms.imp[3], imp[3]);
    add(forms.imp[4], imp[4]);
  }
  for (const r of formalR) {
    const imp = r.conjugation.Imperativo.Afirmativo; // [-, usted, -, nosotros, ustedes, -]
    add(forms.imp[2], imp[1]);
    add(forms.imp[5], imp[4]);
  }
  return {
    lemma: c.lemma,
    model: c.model,
    pron: c.pron,
    defective: castR.every((r) => r.info.defective),
    forms,
    notes: {},
  };
}

const verbs = candidates.map(conjugate);
// Raw conjugate-esp output, before overrides: step 4 verifies this, so a correction never hides its own disagreement.
writeFileSync('data/interim/forms-raw.json', '[\n' + verbs.map((v) => JSON.stringify(v)).join(',\n') + '\n]\n');
const byLemma = new Map(verbs.map((v) => [v.lemma, v]));

let applied = 0;
for (const o of overrides) {
  const v = byLemma.get(o.verb);
  if (!v) throw new Error(`override for unknown verb ${o.verb}`);
  const cell = v.forms[o.tense][o.slot];
  if (o.op === 'set') cell.splice(0, cell.length, ...o.forms);
  else if (o.op === 'add') o.forms.forEach((f) => add(cell, f));
  else if (o.op === 'remove') o.forms.forEach((f) => cell.includes(f) && cell.splice(cell.indexOf(f), 1));
  else throw new Error(`bad op ${o.op}`);
  if (o.note) for (const f of o.forms) v.notes[`${o.tense}.${o.slot}.${f}`] = o.note;
  applied++;
}

writeFileSync('data/interim/forms.json', '[\n' + verbs.map((v) => JSON.stringify(v)).join(',\n') + '\n]\n');
const nForms = verbs.reduce((n, v) => n + Object.values(v.forms).flat(2).length, 0);
console.log(`verbs: ${verbs.length}, forms: ${nForms}, overrides applied: ${applied}`);
console.log(`defective-only: ${verbs.filter((v) => v.defective).length}`);
