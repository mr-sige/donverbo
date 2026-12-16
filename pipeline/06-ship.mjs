// Step 6: write the compact data file the app loads: app/data/verbs.json (format in app/js/lib/data.js).
// Ships every verb that has an English meaning (step 5); verbs without one are listed in
// data/glosses-missing.csv instead. Also writes size statistics to data/ship-stats.json.
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { gzipSync, brotliCompressSync, constants } from 'node:zlib';
import { encodeForms, decodeData, FORMAT } from '../app/js/lib/data.js';
import { TENSE_KEYS } from '../app/js/lib/tenses.js';
import { verbIrregularity } from '../app/js/lib/irregular.js';
import { buildIndex, analyze } from '../app/js/lib/lookup.js';

const forms = JSON.parse(readFileSync('data/interim/forms.json', 'utf8'));
const ranking = JSON.parse(readFileSync('data/interim/ranking.json', 'utf8'));
const glosses = JSON.parse(readFileSync('data/interim/glosses.json', 'utf8'));

const PRON = { none: 0, both: 1, only: 2 };
const score = (l) => ranking[l]?.score ?? 0;
const verbs = forms
  .filter((v) => glosses[v.lemma])
  .sort((a, b) => score(b.lemma) - score(a.lemma) || a.lemma.localeCompare(b.lemma, 'es'))
  .map((v) => {
    const g = glosses[v.lemma];
    const out = {
      lemma: v.lemma,
      rank: score(v.lemma) > 0 ? ranking[v.lemma].rank : 0,
      pron: PRON[v.pron],
      irr: verbIrregularity(v.lemma, v.forms),
      glosses: { en: g.en },
    };
    if (g.enPron.length) out.glossesPron = { en: g.enPron };
    if (g.alt) out.alt = g.alt;
    out.forms = encodeForms(v.forms);
    if (v.notes && Object.keys(v.notes).length) out.notes = v.notes;
    return out;
  });

const counts = {
  verbs: verbs.length,
  withEvidence: verbs.filter((v) => v.rank > 0).length,
  pronominalOnly: verbs.filter((v) => v.pron === 2).length,
  alsoPronominal: verbs.filter((v) => v.pron === 1).length,
  irregular: verbs.filter((v) => v.irr === 2).length,
  spellingOnly: verbs.filter((v) => v.irr === 1).length,
  regular: verbs.filter((v) => v.irr === 0).length,
};
const data = { format: FORMAT, built: new Date().toISOString().slice(0, 10), tenses: TENSE_KEYS, counts, verbs };
// One verb per line: compact, but still readable in a diff.
const json = '{' + Object.entries(data).filter(([k]) => k !== 'verbs').map(([k, v]) => JSON.stringify(k) + ':' + JSON.stringify(v)).join(',')
  + ',"verbs":[\n' + verbs.map((v) => JSON.stringify(v)).join(',\n') + '\n]}\n';
mkdirSync('app/data', { recursive: true });
writeFileSync('app/data/verbs.json', json);

// ---- round trip + index statistics ----
const t0 = performance.now();
const decoded = decodeData(JSON.parse(json));
const t1 = performance.now();
const index = buildIndex(decoded);
const t2 = performance.now();
let formCount = 0;
for (const v of decoded) for (const cells of Object.values(v.forms)) for (const vs of cells) formCount += vs.length;
for (const w of ['vinieras', 'dímelo', 'levantaos', 'fue']) {
  const r = analyze(index, w);
  if (!r.direct.length && !r.clitic.length) throw new Error(`round trip: no match for ${w}`);
}

const buf = Buffer.from(json);
const stats = {
  ...counts,
  forms: formCount,
  indexKeys: index.size,
  bytes: buf.length,
  gzip: gzipSync(buf, { level: 9 }).length,
  brotli: brotliCompressSync(buf, { params: { [constants.BROTLI_PARAM_QUALITY]: 11 } }).length,
  parseMs: Math.round(t1 - t0),
  indexMs: Math.round(t2 - t1),
};
writeFileSync('data/ship-stats.json', JSON.stringify(stats, null, 2) + '\n');
const kb = (n) => (n / 1024).toFixed(0) + ' KB';
console.log(`verbs: ${stats.verbs} (with corpus evidence ${stats.withEvidence}), forms: ${stats.forms}, index keys: ${stats.indexKeys}`);
console.log(`irregular ${stats.irregular}, spelling-only ${stats.spellingOnly}, regular ${stats.regular}; pronominal-only ${stats.pronominalOnly}, also pronominal ${stats.alsoPronominal}`);
console.log(`size: ${kb(stats.bytes)} raw, ${kb(stats.gzip)} gzip, ${kb(stats.brotli)} brotli; parse ${stats.parseMs} ms, index ${stats.indexMs} ms (node)`);
