// Step 4e: verbs that Wiktionary has but conjugate-esp does not (neologisms like monitorear,
// hackear, viralizar; RAE-accepted spellings like trasmitir). Writes data/added-verbs.json, which
// step 1 adds to the candidates. Each verb gets the conjugate-esp model whose output best matches
// Wiktionary's table, and is only added if that match is at least 95%.
//
// Filters: Wiktionary does not flag every sense as misspelling/obsolete/archaic/dated; the
// infinitive itself occurs in the corpora (>= 0.02 per million); no attached clitics (haberlo); the infinitive is not
// an unaccented spelling of a non-verb (dolar for dólar); corpus score >= MIN_PM.
// Not part of `npm run data` (its output is a reviewed, committed input): run `npm run data:resolve`.
import { readFileSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { makeConjugator } from './lib/conjugator.mjs';
import { buildIndex } from '../app/js/lib/lookup.js';
import { fold } from '../app/js/lib/spanish.js';

const require = createRequire(import.meta.url);
const definitions = require('@jirimracek/conjugate-esp/dist/data/definitions.json');
const A = JSON.parse(readFileSync('data/interim/forms-raw.json', 'utf8'));
const B = JSON.parse(readFileSync('data/interim/wiktionary-forms.json', 'utf8'));
const wordfreq = JSON.parse(readFileSync('data/interim/wordfreq.json', 'utf8'));
const nonverbs = JSON.parse(readFileSync('data/interim/nonverbs.json', 'utf8'));
const previous = (() => { try { return JSON.parse(readFileSync('data/added-verbs.json', 'utf8')).verbs; } catch { return []; } })();
const known = new Set(A.map((v) => v.lemma).filter((l) => !previous.some((p) => p.lemma === l)));

const MIN_PM = 0.3; // whole verb
const MIN_INF_PM = 0.02; // the infinitive itself
const BAD_FLAGS = ['misspelling', 'obsolete', 'archaic', 'dated'];
const CLITIC_END = /(r|ndo)(lo|la|los|las|le|les|me|te|nos|os|se)+$/;
const index = buildIndex(A);
const wordsByFold = new Map();
for (const w of Object.keys(wordfreq)) {
  const k = fold(w);
  if (!wordsByFold.has(k)) wordsByFold.set(k, []);
  wordsByFold.get(k).push(w);
}

// Corpus score: per-million counts of the verb's forms that are not also forms of a known verb or non-verbs.
function score(rec) {
  let pm = 0;
  for (const f of new Set(Object.values(rec.forms).flat(2))) {
    if ((index.get(fold(f)) || []).some((e) => e.f === f)) continue;
    if (nonverbs[f]) continue;
    pm += wordfreq[f] || 0;
  }
  return pm;
}

const cng = makeConjugator();
// Try regular and spelling-change-only models first, so that among equally good fits the plain one wins.
const PREFERRED = ['hablar', 'temer', 'partir', 'sacar', 'pagar', 'rozar', 'coger', 'dirigir', 'nacer', 'escribir', 'huir', 'contar', 'acertar', 'sentir', 'servir', 'conducir', 'tender', 'actuar', 'vaciar'];
const rankOf = (m) => (PREFERRED.includes(m) ? PREFERRED.indexOf(m) : PREFERRED.length);
const models = cng.getModelsSync().sort((a, b) => rankOf(a) - rankOf(b));
const ending = (v) => v.replace(/^.*(ar|er|ir|ír)$/, '$1');

function fitModel(word, rec) {
  let best = null;
  for (const m of models) {
    if (ending(m) !== ending(word)) continue;
    definitions[word] = m;
    const r = cng.conjugateSync(word, 'castellano');
    if (typeof r === 'string') continue;
    const cj = r[0].conjugation;
    const pairs = [
      ['pres', cj.Indicativo.Presente], ['impf', cj.Indicativo.PreteritoImperfecto], ['pret', cj.Indicativo.PreteritoIndefinido],
      ['fut', cj.Indicativo.FuturoImperfecto], ['cond', cj.Indicativo.CondicionalSimple], ['psub', cj.Subjuntivo.Presente],
      ['isra', cj.Subjuntivo.PreteritoImperfectoRa], ['isse', cj.Subjuntivo.PreteritoImperfectoSe],
    ];
    pairs.push(['ger', [cj.Impersonal.Gerundio]], ['part', [cj.Impersonal.Participio]]);
    let n = 0;
    let ok = 0;
    for (const [t, arr] of pairs) arr.forEach((f, s) => {
      const b = rec.forms[t][s];
      if (!b.length) return;
      n++;
      if (b.includes(f)) ok++;
    });
    if (n && (!best || ok / n > best.match)) best = { model: m, match: ok / n };
    if (best && best.match === 1) break;
  }
  delete definitions[word];
  return best;
}

const added = [];
const rejected = [];
for (const [word, rec] of Object.entries(B)) {
  if (known.has(word) || rec.pron || !/(ar|er|ir|ír)$/.test(word)) continue;
  if (CLITIC_END.test(word)) continue;
  if ((rec.flags || []).some((f) => BAD_FLAGS.includes(f))) continue;
  if (!(wordfreq[word] >= MIN_INF_PM)) continue;
  const spelled = (wordsByFold.get(fold(word)) || []).filter((w) => w !== word && nonverbs[w] && wordfreq[w] > wordfreq[word]);
  if (spelled.length) continue;
  const pm = score(rec);
  if (pm < MIN_PM) continue;
  const fit = fitModel(word, rec);
  const entry = { lemma: word, model: fit?.model, match: fit ? +fit.match.toFixed(3) : 0, score_pm: +pm.toFixed(3), altOf: rec.altOf?.[0] };
  if (fit && fit.match >= 0.95) added.push(entry);
  else rejected.push(entry);
}
added.sort((a, b) => b.score_pm - a.score_pm);
writeFileSync('data/added-verbs.json', JSON.stringify({
  _doc: 'Verbs Wiktionary has but conjugate-esp lacks, added to the candidates by pipeline/01-candidates.mjs. Generated by pipeline/04e-missing-verbs.mjs: model = the conjugate-esp model whose output best matches the Wiktionary table (match = share of finite cells that agree).',
  verbs: added,
  rejected,
}, null, 1) + '\n');
console.log(`added: ${added.length}, rejected (model match < 95%): ${rejected.length}`);
console.log(added.map((a) => `${a.lemma}(${a.model}${a.altOf ? ', =' + a.altOf : ''})`).join(' '));
console.log('rejected:', rejected.map((a) => `${a.lemma}(${a.match})`).join(' '));
