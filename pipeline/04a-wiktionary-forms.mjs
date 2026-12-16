// Step 4a: extract conjugation tables from the kaikki.org English-Wiktionary Spanish extract
// (Source B for verification), in the same layout as data/interim/forms.json.
// Also keeps Wiktionary's "combined forms" (infinitive/gerund/imperative + clitics: dímelo)
// so the clitic logic can be checked against them.
// Output: data/interim/wiktionary-forms.json
//   { word: { forms: {tense: [[variants] per slot]}, combined: [form...], tags: {cellKey: [extra tags]} } }
import { createReadStream, writeFileSync } from 'node:fs';
import { createGunzip } from 'node:zlib';
import { createInterface } from 'node:readline';
import { TENSES } from '../app/js/lib/tenses.js';

const emptyTable = () => Object.fromEntries(Object.entries(TENSES).map(([k, t]) => [k, Array.from({ length: t.slots }, () => [])]));
const PRONOUN = /^(me|te|se|nos|os) /;
const NOTE_TAGS = ['archaic', 'obsolete', 'rare', 'dated', 'nonstandard', 'proscribed', 'uncommon', 'colloquial', 'Spain', 'Latin-America'];

function personSlot(tags) {
  const p = tags.includes('first-person') ? 0 : tags.includes('second-person') ? 1 : tags.includes('third-person') ? 2 : -1;
  if (p < 0) return -1;
  return tags.includes('plural') ? p + 3 : p;
}

/** Map a Wiktionary form's tags to [tense, slot] or null. */
function cellOf(tags) {
  const t = new Set(tags);
  if (t.has('vos-form') || t.has('combined-form') || t.has('negative')) return null;
  if (t.has('infinitive')) return ['inf', 0];
  if (t.has('gerund')) return ['ger', 0];
  if (t.has('participle')) {
    if (!t.has('singular') && !t.has('plural')) return null; // headword summary line
    return ['part', (t.has('feminine') ? 1 : 0) + (t.has('plural') ? 2 : 0)];
  }
  if (t.has('imperative')) {
    const s = personSlot(tags);
    // tú = 2nd sg (1); usted = 3rd sg (2); nosotros (3); vosotros (4); ustedes = 3rd pl (5)
    return s > 0 ? ['imp', s] : null;
  }
  const s = personSlot(tags);
  if (s < 0) return null;
  if (t.has('subjunctive')) {
    if (t.has('imperfect-se')) return ['isse', s];
    if (t.has('imperfect')) return ['isra', s];
    if (t.has('future')) return ['fsub', s];
    if (t.has('present')) return ['psub', s];
    return null;
  }
  if (!t.has('indicative') && !t.has('conditional')) return null;
  if (t.has('conditional')) return ['cond', s];
  if (t.has('present')) return ['pres', s];
  if (t.has('imperfect')) return ['impf', s];
  if (t.has('preterite')) return ['pret', s];
  if (t.has('future')) return ['fut', s];
  return null;
}

const out = Object.create(null);
const rl = createInterface({ input: createReadStream('data/raw/kaikki/kaikki.org-dictionary-Spanish.jsonl.gz').pipe(createGunzip()), crlfDelay: Infinity });
for await (const line of rl) {
  if (!line.includes('"pos": "verb"') || !line.includes('"conjugation"')) continue;
  const e = JSON.parse(line);
  if (e.pos !== 'verb' || !Array.isArray(e.forms)) continue;
  const conj = e.forms.filter((f) => f.source === 'conjugation');
  if (conj.length === 0) continue;
  // A page can hold several tables (plain, combined forms, and a pronominal "venirse" table),
  // each starting with a 'table-tags' marker. On a base-verb page the pronominal table is skipped;
  // on a pronominal-only page (arrepentirse) it is the conjugation (pron = true).
  const tables = [];
  for (const f of conj) {
    if ((f.tags || []).includes('table-tags') || tables.length === 0) tables.push([]);
    tables[tables.length - 1].push(f);
  }
  const pageIsPron = /se$/.test(e.word);
  const rec = (out[e.word] ||= { forms: emptyTable(), combined: [], tags: {}, pron: pageIsPron, flags: null });
  // Flags shared by every sense (misspelling, obsolete, archaic, alt-of...): used to filter verbs to add.
  const senseTags = (e.senses || []).map((x) => new Set(x.tags || []));
  const common = senseTags.length ? [...senseTags[0]].filter((t) => senseTags.every((st) => st.has(t))) : [];
  const flags = common.filter((t) => ['misspelling', 'obsolete', 'archaic', 'alt-of', 'nonstandard', 'rare', 'dated'].includes(t));
  rec.flags = rec.flags === null ? flags : rec.flags.filter((t) => flags.includes(t));
  const altOf = (e.senses || []).flatMap((x) => (x.alt_of || []).map((a) => a.word));
  if (altOf.length) rec.altOf = [...new Set([...(rec.altOf || []), ...altOf])];
  for (const f of tables.flatMap((tb) => {
    const inf = tb.find((x) => (x.tags || []).length === 1 && x.tags[0] === 'infinitive');
    const tableIsPron = inf ? /se$/.test(inf.form) && inf.form !== e.word.replace(/se$/, '') : false;
    return tableIsPron === pageIsPron || !inf ? tb : [];
  })) {
    const tags = f.tags || [];
    if (!f.form || tags.includes('table-tags') || tags.includes('inflection-template') || tags.includes('class')) continue;
    if (f.form === '-' || f.form === '—') continue;
    if (tags.includes('combined-form')) {
      if (tags.includes('with-vos') || tags.includes('with-voseo') || tags.includes('vos-form')) continue;
      if (!rec.combined.includes(f.form)) rec.combined.push(f.form);
      continue;
    }
    const cell = cellOf(tags);
    if (!cell) continue;
    let form = f.form.replace(PRONOUN, '');
    if (form.includes(' ')) continue;
    const variants = rec.forms[cell[0]][cell[1]];
    if (!variants.includes(form)) variants.push(form);
    const notes = tags.filter((x) => NOTE_TAGS.includes(x));
    if (notes.length) rec.tags[`${cell[0]}.${cell[1]}.${form}`] = notes;
  }
}
writeFileSync('data/interim/wiktionary-forms.json', JSON.stringify(out));
console.log(`Wiktionary verbs with conjugation tables: ${Object.keys(out).length}`);
