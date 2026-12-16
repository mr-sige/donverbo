// Step 4b: compare conjugations from three independent sources, cell by cell.
//   A: conjugate-esp (data/interim/forms.json, already with overrides applied)
//   B: Wiktionary    (data/interim/wiktionary-forms.json, from step 4a)
//   C: Fred Jehle's database via the verbos package (653 frequent verbs; build-time only)
// Also checks clitic stripping against Wiktionary's combined forms (dímelo...).
//
// Outputs:
//   data/verification/disagreements.csv   every cell where the sources differ
//   data/verification/patterns.csv        disagreements grouped into patterns
//   data/verification/clitic-failures.csv Wiktionary combined forms the lookup cannot analyse
//   data/verification/stats.json          numbers for the report
import { readFileSync, writeFileSync, readdirSync, mkdirSync } from 'node:fs';
import { buildIndex, analyze } from '../app/js/lib/lookup.js';
import { TENSES } from '../app/js/lib/tenses.js';
import { fold } from '../app/js/lib/spanish.js';

const A = JSON.parse(readFileSync('data/interim/forms-raw.json', 'utf8')); // before overrides
const B = JSON.parse(readFileSync('data/interim/wiktionary-forms.json', 'utf8'));
const ranking = JSON.parse(readFileSync('data/interim/ranking.json', 'utf8'));
const resolutions = JSON.parse(readFileSync('data/verification-resolutions.json', 'utf8'));
mkdirSync('data/verification', { recursive: true });

const byLemma = new Map(A.map((v) => [v.lemma, v]));
const emptyTable = () => Object.fromEntries(Object.entries(TENSES).map(([k, t]) => [k, Array.from({ length: t.slots }, () => [])]));

// ---- Source C: verbos (Jehle) ----
const C = new Map();
const PRON = /^(me|te|se|nos|os) /;
const VERBOS_DIR = 'node_modules/verbos/verbs';
const files = readdirSync(VERBOS_DIR).filter((f) => f.endsWith('.json'));
const names = new Set(files.map((f) => f.slice(0, -5)));
for (const f of files) {
  const j = JSON.parse(readFileSync(`${VERBOS_DIR}/${f}`, 'utf8'));
  const name = j.infinitivo;
  const isPron = /se$/.test(name) && byLemma.has(name.slice(0, -2));
  if (isPron && names.has(name.slice(0, -2))) continue; // the base file is used instead
  const lemma = isPron ? name.slice(0, -2) : name;
  if (!byLemma.has(lemma)) continue;
  const reflexive = /se$/.test(name);
  const t = emptyTable();
  const P = ['yo', 'tu', 'ud', 'nosotros', 'vosotros', 'uds'];
  const put = (tense, obj) => obj && P.forEach((p, s) => obj[p] && t[tense][s].push(obj[p].replace(PRON, '')));
  put('pres', j.indicativo.presente);
  put('impf', j.indicativo.imperfecto);
  put('pret', j.indicativo.preterito);
  put('fut', j.indicativo.futuro);
  put('cond', j.indicativo.condicional);
  put('psub', j.subjuntivo.presente);
  put('isra', j.subjuntivo.imperfecto);
  put('isse', j.subjuntivo.imperfectoAlt);
  put('fsub', j.subjuntivo.futuro);
  if (!reflexive) {
    const imp = j.afirmativo || {};
    if (imp.tu) t.imp[1].push(imp.tu);
    if (imp.ud) t.imp[2].push(imp.ud);
    if (imp.vosotros) t.imp[4].push(imp.vosotros);
    if (imp.uds) t.imp[5].push(imp.uds);
    t.inf[0].push(j.infinitivo);
    t.ger[0].push(j.gerundio);
  }
  if (j.participioPasado) t.part[0].push(j.participioPasado);
  // Jehle gives some cells as "a, b" variants
  for (const cells of Object.values(t)) cells.forEach((c, i) => (cells[i] = c.flatMap((x) => x.split(/\s*[,/]\s*/)).filter(Boolean)));
  C.set(lemma, t);
}

// ---- Compare ----
const sameSet = (x, y) => x.length === y.length && x.every((f) => y.includes(f));
function classify(a, b) {
  if (sameSet(a, b)) return 'equal';
  if (a.every((f) => b.includes(f))) return 'extra-variant-in-other';
  if (b.every((f) => a.includes(f))) return 'extra-variant-in-A';
  const fa = a.map(fold).sort().join();
  const fb = b.map(fold).sort().join();
  if (fa === fb) return 'accent-only';
  return 'different';
}
// "rió" vs "rio" → "ó→o": strip the common prefix to get a compact signature of the change.
function changeSig(a, b) {
  const x = a.join('/');
  const y = b.join('/');
  let i = 0;
  while (i < x.length && i < y.length && x[i] === y[i]) i++;
  return `${x.slice(i) || '∅'}→${y.slice(i) || '∅'}`;
}

const stats = { verbs: A.length, inB: 0, inC: 0, cellsAB: 0, equalAB: 0, cellsC: 0, allThreeAgree: 0, cellsBMissing: 0, cellsMulti: 0, agreeMulti: 0 };
const rows = [];
for (const v of A) {
  const b = B[v.lemma];
  const c = C.get(v.lemma);
  if (b) stats.inB++;
  if (c) stats.inC++;
  const rank = ranking[v.lemma]?.rank ?? 99999;
  for (const [tense, cells] of Object.entries(v.forms)) {
    // pronominal-only pages carry clitics on inf/ger/imp in Wiktionary: skip those cells
    if (v.pron === 'only' && ['inf', 'ger', 'imp'].includes(tense)) continue;
    cells.forEach((a, slot) => {
      if (tense === 'imp' && slot === 0) return;
      const bb = b ? b.forms[tense][slot] : null;
      const cc = c ? c[tense][slot] : null;
      const hasB = bb && bb.length > 0;
      const hasC = cc && cc.length > 0;
      if (b && !hasB && a.length) stats.cellsBMissing++;
      if (hasB || hasC) {
        stats.cellsMulti++;
        if ((!hasB || sameSet(a, bb)) && (!hasC || sameSet(a, cc))) stats.agreeMulti++;
      }
      if (hasB) {
        stats.cellsAB++;
        const k = classify(a, bb);
        if (k === 'equal') stats.equalAB++;
        else rows.push({ lemma: v.lemma, rank, model: v.model, tense, slot, other: 'B', kind: k, a, o: bb });
      }
      if (hasC) {
        stats.cellsC++;
        const k = classify(a, cc);
        if (k === 'equal' && (!hasB || sameSet(a, bb))) stats.allThreeAgree++;
        if (k !== 'equal') rows.push({ lemma: v.lemma, rank, model: v.model, tense, slot, other: 'C', kind: k, a, o: cc });
      }
    });
  }
}

// Group into patterns: same source, kind, tense and change signature.
const patterns = new Map();
for (const r of rows) {
  let sig;
  if (r.a.length === 0) sig = 'empty-in-A';
  else if (r.kind === 'extra-variant-in-other') sig = 'extra:' + changeSig(r.a.slice(0, 1), r.o.filter((f) => !r.a.includes(f)).slice(0, 1));
  else if (r.kind === 'extra-variant-in-A') sig = 'extra:' + changeSig(r.o.slice(0, 1), r.a.filter((f) => !r.o.includes(f)).slice(0, 1));
  else sig = changeSig(r.a, r.o);
  r.pattern = r.a.length === 0 ? `${r.other}|empty-in-A` : `${r.other}|${r.kind}|${r.tense}|${sig}`;
  const p = patterns.get(r.pattern) || { key: r.pattern, n: 0, examples: [], bestRank: 99999 };
  p.n++;
  p.bestRank = Math.min(p.bestRank, r.rank);
  if (p.examples.length < 4) p.examples.push(`${r.lemma} ${r.tense}${r.slot}: ${r.a.join('/') || '∅'} vs ${r.o.join('/')}`);
  patterns.set(r.pattern, p);
}

// Resolutions: cells fixed by a hand-written override first, then the pattern rules.
const manual = new Set(JSON.parse(readFileSync('data/overrides.json', 'utf8')).overrides.map((o) => `${o.verb}.${o.tense}.${o.slot}`));
function resolutionFor(r) {
  if (manual.has(`${r.lemma}.${r.tense}.${r.slot}`)) return 'M-manual-override';
  for (const res of resolutions.patterns) if (new RegExp(res.match).test(r.pattern) && (!res.lemmas || res.lemmas.includes(r.lemma))) return res.id;
  return '';
}
const q = (s) => `"${String(s).replace(/"/g, '""')}"`;
rows.sort((x, y) => x.rank - y.rank || x.lemma.localeCompare(y.lemma) || x.tense.localeCompare(y.tense) || x.slot - y.slot);
writeFileSync(
  'data/verification/disagreements.csv',
  'rank,lemma,model,tense,slot,source,kind,conjugate_esp,other,pattern,resolution\n' +
    rows.map((r) => [r.rank, r.lemma, r.model, r.tense, r.slot, r.other, r.kind, q(r.a.join('/')), q(r.o.join('/')), q(r.pattern), resolutionFor(r)].join(',')).join('\n') + '\n',
);
const plist = [...patterns.values()].sort((x, y) => y.n - x.n);
writeFileSync(
  'data/verification/patterns.csv',
  'count,best_rank,pattern,examples\n' + plist.map((p) => [p.n, p.bestRank, q(p.key), q(p.examples.join(' | '))].join(',')).join('\n') + '\n',
);
stats.disagreements = rows.length;
stats.disagreementsAB = rows.filter((r) => r.other === 'B').length;
stats.disagreementsAC = rows.filter((r) => r.other === 'C').length;
stats.patterns = plist.length;
stats.unresolved = rows.filter((r) => !resolutionFor(r)).length;
stats.unresolvedTop3000 = rows.filter((r) => r.rank <= 3000 && !resolutionFor(r)).length;

// ---- Clitic check against Wiktionary combined forms (top 3000 verbs) ----
// The clitic check tests the app's lookup, so it uses the final forms (with overrides).
const FINAL = JSON.parse(readFileSync('data/interim/forms.json', 'utf8'));
const index = buildIndex(FINAL);
const lemmaIdx = new Map(FINAL.map((v, i) => [v.lemma, i]));
const cliticFail = [];
let cliticChecked = 0;
for (const v of A) {
  if ((ranking[v.lemma]?.rank ?? 99999) > 3000 || v.pron === 'only') continue;
  const b = B[v.lemma];
  if (!b) continue;
  for (const form of b.combined) {
    cliticChecked++;
    const { clitic } = analyze(index, form);
    if (!clitic.some((e) => e.v === lemmaIdx.get(v.lemma) && e.exact)) {
      const loose = clitic.some((e) => e.v === lemmaIdx.get(v.lemma));
      cliticFail.push(`${v.lemma},${form},${loose ? 'accent-mismatch' : 'not-found'}`);
    }
  }
}
writeFileSync('data/verification/clitic-failures.csv', 'lemma,form,kind\n' + cliticFail.join('\n') + '\n');
stats.cliticChecked = cliticChecked;
stats.cliticFailures = cliticFail.length;

writeFileSync('data/verification/stats.json', JSON.stringify(stats, null, 2));
console.log(stats);
console.log('top patterns:');
for (const p of plist.slice(0, 50)) console.log(String(p.n).padStart(6), String(p.bestRank).padStart(6), p.key.padEnd(55), p.examples[0]);
