// Search: turns what the user typed into verb matches. Pure logic (no DOM), so it is tested in Node.
//
// Understands, besides single forms (vinieras) and forms with attached pronouns (dímelo):
//   pronouns in front      me levanto, se lo dije     (proclitics)
//   negative imperative    no te vayas, no digas
//   compound tenses        he comido, hubiera dicho, me he levantado
import { buildIndex, analyze } from './lib/lookup.js';
import { fold, CLITICS } from './lib/spanish.js';
import { COMPOUND_BY_HABER, DISPLAY_GROUPS, REFLEXIVE, IMP_REFLEXIVE } from './lib/tenses.js';

const ORDER = new Map(DISPLAY_GROUPS.flatMap((g) => g.tenses).map((t, i) => [t, i]));
const FINITE = new Set(['pres', 'impf', 'pret', 'fut', 'cond', 'psub', 'isra', 'isse', 'fsub']);

export function createDB(verbs) {
  const index = buildIndex(verbs);
  const byLemma = new Map(verbs.map((v, i) => [v.lemma, i]));
  return { verbs, index, byLemma, haber: byLemma.get('haber'), keysByLength: null };
}

/** Does this match use the verb pronominally (levántate, me levanto, levantándose)? */
function isReflexive(verb, m) {
  if (verb.pron === 2) return true;
  if (!verb.pron) return false;
  const first = m.proclitics[0] ?? m.clitics[0];
  if (!first) return false;
  if (m.t === 'imp' || m.t === 'impneg') return first === IMP_REFLEXIVE[m.s];
  if (m.t === 'inf' || m.t === 'ger') return first === 'se' || (m.clitics.length === 1 && ['me', 'te', 'nos', 'os'].includes(first));
  if (m.t === 'part') return false;
  return first === REFLEXIVE[m.s];
}

function compoundMatches(db, auxWord, partWord, proclitics) {
  const out = [];
  const aux = analyze(db.index, auxWord).direct.filter((e) => e.v === db.haber && COMPOUND_BY_HABER[e.t]);
  if (!aux.length) return out;
  const parts = analyze(db.index, partWord).direct.filter((e) => e.t === 'part' && e.s === 0);
  for (const h of aux) {
    if (h.t === 'pres' && h.s === 2 && h.f === 'hay') continue;
    for (const p of parts) {
      out.push({ v: p.v, t: COMPOUND_BY_HABER[h.t], s: h.s, f: `${h.f} ${p.f}`, clitics: [], proclitics, exact: h.exact && p.exact });
    }
  }
  return out;
}

/**
 * @returns {
 *   query, kind: 'empty' | 'results' | 'none',
 *   results: [{ v, verb, matches: [{ t, s, f, clitics, proclitics, exact, reflexive }], exact, reflexive }],
 *   suggestions: [{ form, lemma }]   (when kind is 'none')
 * }
 */
/**
 * Clean up text shared from another app: Apple Books sends “word” plus an "Excerpt From…"
 * footer; selections often carry punctuation (dijo, / ¿Vienes?). Keeps the first line, drops
 * quotes and punctuation, lowercases.
 */
export function cleanQuery(input) {
  const firstLine = input.split(/\r?\n/).find((l) => l.trim()) || '';
  return firstLine
    .replace(/[“”„"«»‹›‘’'`´¿?¡!.,;:()[\]{}…–—*_/\\]/g, ' ')
    .trim().toLowerCase().replace(/\s+/g, ' ');
}

export function search(db, input) {
  const query = cleanQuery(input);
  if (!query) return { query, kind: 'empty', results: [], suggestions: [] };

  let tokens = query.split(' ');
  let negative = false;
  if (tokens[0] === 'no' && tokens.length > 1) {
    negative = true;
    tokens = tokens.slice(1);
  }
  const proclitics = [];
  while (tokens.length > 1 && CLITICS.includes(fold(tokens[0]))) proclitics.push(fold(tokens.shift()));

  let matches = [];
  if (tokens.length === 2) matches = compoundMatches(db, tokens[0], tokens[1], proclitics);
  const word = tokens[tokens.length - 1];
  if (!matches.length) {
    const r = analyze(db.index, word);
    let direct = r.direct.map((e) => ({ ...e, proclitics }));
    if (proclitics.length || negative) {
      // Pronouns in front of the verb, or "no": only finite forms make sense.
      const finite = direct.filter((e) => FINITE.has(e.t));
      if (finite.length) direct = finite;
    }
    if (negative) {
      // "no vengas": present subjunctive, also the negative imperative
      for (const e of direct) if (e.t === 'psub' && e.s > 0) direct.push({ ...e, t: 'impneg' });
    }
    matches = [...direct, ...(proclitics.length || negative ? [] : r.clitic.map((e) => ({ ...e, proclitics: [] })))];
  }

  if (!matches.length) return { query, kind: 'none', results: [], suggestions: suggest(db, word) };

  const byVerb = new Map();
  for (const m of matches) {
    const verb = db.verbs[m.v];
    const entry = byVerb.get(m.v) || { v: m.v, verb, matches: [] };
    entry.matches.push({ t: m.t, s: m.s, f: m.f, clitics: m.clitics, proclitics: m.proclitics, exact: m.exact, reflexive: isReflexive(verb, m) });
    byVerb.set(m.v, entry);
  }
  const results = [...byVerb.values()];
  for (const r of results) {
    r.matches.sort((a, b) => b.exact - a.exact || ORDER.get(a.t) - ORDER.get(b.t) || a.s - b.s);
    r.exact = r.matches.some((m) => m.exact);
    r.reflexive = r.matches.some((m) => m.reflexive);
  }
  // Exact-accent matches first, then the more frequent verb (verbs are stored by frequency).
  results.sort((a, b) => b.exact - a.exact || a.v - b.v);
  return { query, kind: 'results', results, suggestions: [] };
}

// ---- "Did you mean" ----

/** Edit distance (with transpositions), giving up once it exceeds `max`. */
function distance(a, b, max) {
  if (Math.abs(a.length - b.length) > max) return max + 1;
  let prev2 = null;
  let prev = Array.from({ length: b.length + 1 }, (_, j) => j);
  for (let i = 1; i <= a.length; i++) {
    const cur = [i];
    let best = i;
    for (let j = 1; j <= b.length; j++) {
      let d = Math.min(prev[j] + 1, cur[j - 1] + 1, prev[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
      if (prev2 && i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) d = Math.min(d, prev2[j - 2] + 1);
      cur.push(d);
      if (d < best) best = d;
    }
    if (best > max) return max + 1;
    prev2 = prev;
    prev = cur;
  }
  return prev[b.length];
}

export function suggest(db, word, limit = 6) {
  const key = fold(word);
  if (key.length < 3) return [];
  if (!db.keysByLength) {
    db.keysByLength = new Map();
    for (const k of db.index.keys()) {
      if (!db.keysByLength.has(k.length)) db.keysByLength.set(k.length, []);
      db.keysByLength.get(k.length).push(k);
    }
  }
  const max = key.length <= 4 ? 1 : 2;
  const found = [];
  for (let len = key.length - max; len <= key.length + max; len++) {
    for (const k of db.keysByLength.get(len) || []) {
      const d = distance(key, k, max);
      if (d <= max) {
        const entries = db.index.get(k);
        const best = entries.reduce((a, b) => (b.v < a.v ? b : a));
        found.push({ d, v: best.v, form: best.f, lemma: db.verbs[best.v].lemma });
      }
    }
  }
  found.sort((a, b) => a.d - b.d || a.v - b.v);
  const seen = new Set();
  return found.filter((x) => !seen.has(x.form) && seen.add(x.form)).slice(0, limit).map(({ form, lemma }) => ({ form, lemma }));
}
