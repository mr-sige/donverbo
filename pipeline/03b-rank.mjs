// Step 3: rank verbs by corpus frequency.
//
// Sources (in data/raw/, see 00-download.sh):
//   Leipzig spa_news_2024_1M + spa_web_2016_1M  (written: news/web)
//   OpenSubtitles 2018 es_full                   (spoken)
// Each source is normalized to counts per million word tokens. The two Leipzig corpora are averaged
// into one written score, which is then averaged with the subtitle score (written 50%, spoken 50%).
//
// Every word is mapped to the verbs it can be a form of, through the generated forms and through
// clitic stripping (dímelo → decir). Only exact-accent matches count.
//
// Homographs (casa = noun / casar, una = article / unir) would inflate some verbs. A word is
// dropped from the counts when:
//   - it is in data/stoplist.txt (hand-picked: mostly not a verb), or
//   - Wiktionary lists it with a non-verb part of speech (data/interim/nonverbs.json from step 3a)
//     and it is not in data/keeplist.txt (hand-picked: mostly a verb, e.g. era, mira, poder).
//   Exceptions to the automatic rule: a participle listed only as an adjective (cansado), and a
//   word listed only as an interjection (oye, vamos), still count.
// data/interim/homographs-review.csv lists every dropped word, by frequency, for review.
// An ambiguous word (fue = ser/ir) is split between its verbs in proportion to their
// unambiguous evidence (a few rounds of EM), not evenly, so a rare verb that happens to share
// a common form (dimir: dime) does not inherit half of it.
//
// Outputs:
//   data/ranking.csv            rank, infinitive, score, written_pm, spoken_pm, top forms
//   data/tense-frequency.csv    share of verb tokens per tense (used to order tenses in the table)
//   data/interim/ranking.json   lemma → { rank, score }
import { readFileSync, writeFileSync } from 'node:fs';
import { buildIndex, analyze } from '../app/js/lib/lookup.js';
import { fold } from '../app/js/lib/spanish.js';
import { TENSES } from '../app/js/lib/tenses.js';

const verbs = JSON.parse(readFileSync('data/interim/forms.json', 'utf8'));
const index = buildIndex(verbs);
const readList = (p) => new Set(readFileSync(p, 'utf8').split('\n').map((l) => l.replace(/#.*/, '').trim()).filter(Boolean));
const stoplist = readList('data/stoplist.txt');
const keeplist = readList('data/keeplist.txt');
const nonverbs = JSON.parse(readFileSync('data/interim/nonverbs.json', 'utf8'));

const WORD = /^[a-záéíóúüñ]+$/;

const capitalised = new Map(); // lowercase word → [capitalised count, total count] (Leipzig is case-sensitive)
function readCounts(path, parse, trackCase = false) {
  const counts = new Map();
  let total = 0;
  for (const line of readFileSync(path, 'utf8').split('\n')) {
    const r = parse(line);
    if (!r) continue;
    const w = r[0].toLowerCase();
    if (!WORD.test(w)) continue;
    total += r[1];
    counts.set(w, (counts.get(w) || 0) + r[1]);
    if (trackCase) {
      const c = capitalised.get(w) || [0, 0];
      if (r[0] !== w) c[0] += r[1];
      c[1] += r[1];
      capitalised.set(w, c);
    }
  }
  const perMillion = new Map();
  for (const [w, c] of counts) perMillion.set(w, (c / total) * 1e6);
  return { perMillion, total };
}

const leipzig = (l) => {
  const p = l.split('\t');
  return p.length === 3 ? [p[1], +p[2]] : null;
};
const subs = (l) => {
  const i = l.lastIndexOf(' ');
  return i > 0 ? [l.slice(0, i), +l.slice(i + 1)] : null;
};

const sources = {
  news: readCounts('data/raw/leipzig/spa_news_2024_1M-words.txt', leipzig, true),
  web: readCounts('data/raw/leipzig/spa_web_2016_1M-words.txt', leipzig, true),
  subs: readCounts('data/raw/opensubtitles/es_full.txt', subs),
};
for (const [k, s] of Object.entries(sources)) console.log(`${k}: ${Math.round(s.total / 1e6)}M tokens, ${s.perMillion.size} types`);

// Per word: written pm, spoken pm, combined pm
const words = new Map();
for (const w of new Set([...sources.news.perMillion.keys(), ...sources.web.perMillion.keys(), ...sources.subs.perMillion.keys()])) {
  const written = ((sources.news.perMillion.get(w) || 0) + (sources.web.perMillion.get(w) || 0)) / 2;
  const spoken = sources.subs.perMillion.get(w) || 0;
  words.set(w, { written, spoken, pm: (written + spoken) / 2 });
}

writeFileSync('data/interim/wordfreq.json', JSON.stringify(Object.fromEntries([...words].map(([w, c]) => [w, +c.pm.toPrecision(4)]))));

// Most frequent spelling per accent-folded key, to spot accentless misspellings (numero for número).
const bestSpelling = new Map();
for (const [w, c] of words) {
  const k = fold(w);
  const b = bestSpelling.get(k);
  if (!b || c.pm > b.pm) bestSpelling.set(k, { w, pm: c.pm });
}

function dropReason(w, entries) {
  if (stoplist.has(w)) return 'stoplist';
  if (keeplist.has(w)) return null;
  const cap = capitalised.get(w);
  // Names are almost always capitalised. Imperatives often start a sentence, so they need more.
  const capLimit = entries.some((e) => e.t === 'imp') ? 0.9 : 0.6;
  if (cap && cap[1] >= 20 && cap[0] / cap[1] > capLimit) return 'mostly-capitalised';
  // An unaccented word whose accented spelling is a far more frequent non-verb: numero → número.
  const best = bestSpelling.get(fold(w));
  if (fold(w) === w && best.w !== w && nonverbs[best.w] && best.pm >= 10 * words.get(w).pm) return 'misspelling-of:' + best.w;
  const pos = nonverbs[w];
  if (!pos) return null;
  const isPart = entries.some((e) => e.t === 'part');
  const relevant = pos.filter((p) => !(p === 'adj' && isPart) && p !== 'intj');
  return relevant.length ? 'wiktionary:' + relevant.join('/') : null;
}

// Analyse each word: candidate entries (exact matches only)
const analysed = [];
const dropped = [];
for (const [w, c] of words) {
  const { direct, clitic } = analyze(index, w);
  const entries = [...direct, ...clitic].filter((e) => e.exact);
  if (entries.length === 0) continue;
  const vs = [...new Set(entries.map((e) => e.v))];
  const why = dropReason(w, entries);
  if (why) {
    dropped.push({ w, pm: c.pm, why, verbs: vs.map((v) => verbs[v].lemma).join(' ') });
    continue;
  }
  analysed.push({ w, ...c, entries, vs });
}
dropped.sort((a, b) => b.pm - a.pm);
writeFileSync(
  'data/interim/homographs-review.csv',
  'word,per_million,reason,verbs\n' + dropped.map((d) => `${d.w},${d.pm.toFixed(2)},${d.why},${d.verbs}`).join('\n') + '\n',
);
console.log(`words that are verb forms: ${analysed.length} counted, ${dropped.length} dropped as homographs`);

// EM: split ambiguous words in proportion to verb scores; start from unambiguous evidence.
const N = verbs.length;
let score = new Float64Array(N);
for (const a of analysed) if (a.vs.length === 1) score[a.vs[0]] += a.pm;
const ALPHA = 0.01; // per-million smoothing, so verbs with no unambiguous evidence still get a share
const share = (a, sc) => {
  const tot = a.vs.reduce((s, v) => s + sc[v] + ALPHA, 0);
  return a.vs.map((v) => (sc[v] + ALPHA) / tot);
};
for (let iter = 0; iter < 5; iter++) {
  const next = new Float64Array(N);
  for (const a of analysed) share(a, score).forEach((p, i) => (next[a.vs[i]] += a.pm * p));
  score = next;
}

// Final attribution: per verb written/spoken totals, top contributing forms, tense shares.
const written = new Float64Array(N);
const spoken = new Float64Array(N);
const contrib = Array.from({ length: N }, () => new Map());
const tense = Object.fromEntries(Object.keys(TENSES).map((t) => [t, 0]));
const haberTense = Object.fromEntries(Object.keys(TENSES).map((t) => [t, 0])); // proxy for compound tenses
const HABER = verbs.findIndex((x) => x.lemma === 'haber');
for (const a of analysed) {
  share(a, score).forEach((p, i) => {
    const v = a.vs[i];
    written[v] += a.written * p;
    spoken[v] += a.spoken * p;
    contrib[v].set(a.w, (contrib[v].get(a.w) || 0) + a.pm * p);
    const mine = a.entries.filter((e) => e.v === v);
    for (const e of mine) tense[e.t] += (a.pm * p) / mine.length;
    if (v === HABER && a.w !== 'hay') for (const e of mine) haberTense[e.t] += (a.pm * p) / mine.length;
  });
}

// Concentration cap: a single form may contribute at most 4x the rest of the verb's forms.
// Real verbs spread over many forms; artifacts (names, English words) sit on one.
const MAX_RATIO = 4;
const capped = new Uint8Array(N);
for (let v = 0; v < N; v++) {
  const top = Math.max(0, ...contrib[v].values());
  const rest = Math.max(0, score[v] - top);
  if (top > MAX_RATIO * rest) {
    const f = score[v] > 0 ? ((MAX_RATIO + 1) * rest) / score[v] : 0;
    score[v] *= f;
    written[v] *= f;
    spoken[v] *= f;
    capped[v] = 1;
  }
}

const order = [...Array(N).keys()].sort((x, y) => score[y] - score[x] || verbs[x].lemma.localeCompare(verbs[y].lemma, 'es'));
const fmt = (x) => (x >= 10 ? x.toFixed(1) : x >= 0.01 ? x.toFixed(3) : x.toExponential(2));
const csv = ['rank,infinitive,score_pm,written_pm,spoken_pm,top_form_share,capped,top_forms'];
const ranking = {};
order.forEach((v, i) => {
  const total = score[v];
  const top = [...contrib[v]].sort((a, b) => b[1] - a[1]).slice(0, 4);
  const raw = [...contrib[v].values()].reduce((a, b) => a + b, 0);
  const topShare = raw > 0 && top.length ? top[0][1] / raw : 0;
  const topStr = top.map(([w, c]) => `${w} ${Math.round((c / raw) * 100)}%`).join(' ');
  csv.push([i + 1, verbs[v].lemma, fmt(total), fmt(written[v]), fmt(spoken[v]), topShare.toFixed(2), capped[v] ? 'yes' : '', `"${topStr}"`].join(','));
  ranking[verbs[v].lemma] = { rank: i + 1, score: +total.toPrecision(4) };
});
writeFileSync('data/ranking.csv', csv.join('\n') + '\n');
writeFileSync('data/interim/ranking.json', JSON.stringify(ranking));

const tTotal = Object.values(tense).reduce((a, b) => a + b, 0);
const tRows = Object.entries(tense).sort((a, b) => b[1] - a[1]);
writeFileSync(
  'data/tense-frequency.csv',
  'tense,mood,share_pct\n' + tRows.map(([t, c]) => `${t},${TENSES[t].mood},${((c / tTotal) * 100).toFixed(2)}`).join('\n') + '\n',
);

// Compound tenses = haber (in that tense) + participle. Estimate their popularity from haber's tenses.
const COMPOUND = { pres: 'perfecto (he hablado)', impf: 'pluscuamperfecto (había hablado)', fut: 'futuro perfecto (habré hablado)',
  cond: 'condicional perfecto (habría hablado)', psub: 'perfecto de subjuntivo (haya hablado)',
  isra: 'pluscuamperfecto de subjuntivo -ra (hubiera hablado)', isse: 'pluscuamperfecto de subjuntivo -se (hubiese hablado)',
  fsub: 'futuro perfecto de subjuntivo (hubiere hablado)', pret: 'pretérito anterior (hube hablado)' };
const hTotal = Object.keys(COMPOUND).reduce((a, t) => a + haberTense[t], 0);
writeFileSync(
  'data/tense-frequency-compound.csv',
  'haber_tense,compound_tense,share_pct\n' +
    Object.keys(COMPOUND).sort((a, b) => haberTense[b] - haberTense[a]).map((t) => `${t},${COMPOUND[t]},${((haberTense[t] / hTotal) * 100).toFixed(2)}`).join('\n') + '\n',
);

const nonzero = [...score].filter((s) => s > 0).length;
console.log(`verbs with corpus evidence: ${nonzero} of ${N}`);
console.log('tense shares:', tRows.map(([t, c]) => `${t} ${((c / tTotal) * 100).toFixed(1)}%`).join(', '));
