// Reverse lookup: verb form → [{verb, tense, slot, form, clitics, exact}].
// Shared by the build pipeline (frequency counting) and the app.

import { fold, attachClitics, cliticSplits, hostCandidates } from './spanish.js';
import { CLITIC_HOSTS } from './tenses.js';

/**
 * Build the reverse index.
 * @param verbs array of { forms: { tenseKey: [[variant, ...] per slot] } }
 * @returns Map foldedForm → [{ v, t, s, f }]  (verb index, tense, slot, exact form)
 */
export function buildIndex(verbs) {
  const index = new Map();
  verbs.forEach((verb, v) => {
    for (const [t, cells] of Object.entries(verb.forms)) {
      cells.forEach((variants, s) => {
        for (const f of variants) {
          const key = fold(f);
          let list = index.get(key);
          if (!list) index.set(key, (list = []));
          if (!list.some((e) => e.v === v && e.t === t && e.s === s && e.f === f)) list.push({ v, t, s, f });
        }
      });
    }
  });
  return index;
}

// Second-person pronouns that clash with the imperative's addressee:
// tú takes te but not os; vosotros takes os but not te; usted/ustedes take neither.
// nosotros takes both as indirect objects (comprémoste un regalo), as Wiktionary lists them.
const FORBIDDEN = { 1: ['os'], 2: ['te', 'os'], 4: ['te'], 5: ['te', 'os'] };
function personAllowsClitics(slot, clitics) {
  return !clitics.some((c) => (FORBIDDEN[slot] || []).includes(c));
}

/**
 * Analyse a typed word.
 * Returns { direct: [...], clitic: [...] }.
 *  direct: entries whose form matches ignoring accents; `exact` is true if accents match too.
 *  clitic: host + pronoun analyses (dímelo → di + me + lo); `form` is the host form,
 *          `exact` is true if re-attaching the pronouns gives back exactly what was typed.
 */
export function analyze(index, input) {
  const word = input.trim().toLowerCase();
  const direct = (index.get(fold(word)) || []).map((e) => ({ ...e, clitics: [], exact: e.f === word }));

  const clitic = [];
  for (const split of cliticSplits(word)) {
    for (const cand of hostCandidates(split)) {
      for (const e of index.get(cand.key) || []) {
        if (!CLITIC_HOSTS.has(e.t)) continue;
        if (e.t === 'imp' && e.s === 0) continue;
        if (cand.restored === 's' && !(e.t === 'imp' && e.s === 3)) continue;
        if (cand.restored === 'd' && !(e.t === 'imp' && e.s === 4)) continue;
        if (e.t === 'imp' && !personAllowsClitics(e.s, split.clitics)) continue;
        const rebuilt = attachClitics(e.f, split.clitics);
        if (fold(rebuilt) !== fold(word)) continue;
        if (clitic.some((c) => c.v === e.v && c.t === e.t && c.s === e.s && c.f === e.f && c.clitics.join() === split.clitics.join())) continue;
        clitic.push({ ...e, clitics: split.clitics, exact: rebuilt === word });
      }
    }
  }
  return { direct, clitic };
}
