// Practice: chooses questions and checks answers. Pure logic (no DOM), so it is tested in Node.
//
// An item is one table cell to practice: { v: verb index, t: tense key, s: slot }.
//   recognize  the form is shown; pick its verb, tense and person
//   produce    verb, tense and person are shown; type the form
import { cellForms } from './lib/cells.js';
import { fold } from './lib/spanish.js';
import { COMPOUND, DISPLAY_GROUPS } from './lib/tenses.js';

/** Tenses that have persons, in table order. */
export const QUIZ_TENSES = DISPLAY_GROUPS.filter((g) => g.id !== 'nf').flatMap((g) => g.tenses);
export const DEFAULT_TENSES = ['pres', 'pret', 'impf', 'perf', 'fut'];
export const SIZES = [50, 100, 500];
/** Which verbs to ask, by their irregularity level. Spelling-change verbs (busqué, leyó) are only in "all". */
const KINDS = { all: () => true, regular: (irr) => irr === 0, irregular: (irr) => irr === 2 };
export const ROUND = 10;
const MAX_MISSED_FIRST = 3; // forms missed before that open a round
const MAX_TENSE_OPTIONS = 6;
const VOSOTROS = 4;

export const DEFAULT_SETTINGS = { mode: 'recognize', tenses: DEFAULT_TENSES, size: 100, kind: 'all', vosotros: true };

/** Settings read from storage: anything missing or unknown falls back to the default. */
export function cleanSettings(raw) {
  const r = raw && typeof raw === 'object' ? raw : {};
  const tenses = Array.isArray(r.tenses) ? QUIZ_TENSES.filter((t) => r.tenses.includes(t)) : [];
  return {
    mode: r.mode === 'produce' ? 'produce' : 'recognize',
    tenses: tenses.length ? tenses : [...DEFAULT_TENSES],
    size: SIZES.includes(r.size) ? r.size : DEFAULT_SETTINGS.size,
    kind: Object.hasOwn(KINDS, r.kind) ? r.kind : r.irregular === true ? 'irregular' : 'all', // r.irregular: saved by an older version
    vosotros: r.vosotros !== false,
  };
}

export function createQuizDB(verbs) {
  const byLemma = new Map(verbs.map((v, i) => [v.lemma, i]));
  return { verbs, byLemma, haber: byLemma.get('haber') };
}

// Things that happen, not things people do: only the third persons are in normal use.
const THIRD_PERSON_ONLY = new Set(['ocurrir', 'suceder', 'acontecer', 'llover', 'nevar', 'atañer', 'concernir']);

/** The forms accepted for an item ([] if the cell is empty or not worth asking). */
export function answers(db, { v, t, s }) {
  const verb = db.verbs[v];
  if ((t === 'imp' || t === 'impneg') && s === 0) return [];
  // The auxiliary: "hay" is impersonal, and compound or imperative forms of haber are not used.
  if (v === db.haber && (COMPOUND[t] || t === 'imp' || t === 'impneg')) return [];
  return cellForms(verb, t, s, verb.pron === 2, db).filter((f) => !f.note).map((f) => f.text);
}

/** Every tense and person of a verb that a form can be: hablamos → present and preterite, nosotros. */
export function readings(db, v, form) {
  const out = [];
  for (const t of QUIZ_TENSES) for (let s = 0; s < 6; s++) if (answers(db, { v, t, s }).includes(form)) out.push({ t, s });
  // "no hables" is the negative imperative, but also "no" + present subjunctive
  if (form.startsWith('no ')) {
    for (let s = 0; s < 6; s++) if (answers(db, { v, t: 'psub', s }).includes(form.slice(3))) out.push({ t: 'psub', s });
  }
  return out;
}

/** The items the settings allow; `only` limits them to one verb (index). */
export function pool(db, settings, only = null) {
  const verbs = only != null ? [only] : db.verbs.flatMap((v, i) => (
    v.rank && v.rank <= settings.size && !v.alt && KINDS[settings.kind](v.irr) ? [i] : []));
  const items = [];
  for (const v of verbs) {
    const thirdOnly = THIRD_PERSON_ONLY.has(db.verbs[v].lemma);
    for (const t of settings.tenses) {
      for (let s = 0; s < 6; s++) {
        if (s === VOSOTROS && !settings.vosotros) continue;
        if (thirdOnly && s !== 2 && s !== 5) continue;
        items.push({ v, t, s });
      }
    }
  }
  return items;
}

export const itemKey = (db, mode, { v, t, s }) => [mode, db.verbs[v].lemma, t, s].join('|');

/** Take up to `n` random items out of `items`, skipping empty cells and those already in `taken`. */
function draw(db, items, n, taken, random) {
  const rest = [...items];
  const out = [];
  while (out.length < n && rest.length) {
    const i = Math.floor(random() * rest.length);
    const item = rest[i];
    rest[i] = rest[rest.length - 1];
    rest.pop();
    const key = itemKey(db, '', item);
    if (taken.has(key) || !answers(db, item).length) continue;
    taken.add(key);
    out.push(item);
  }
  return out;
}

/** Items of the pool that were missed before in this mode. */
export function missedIn(db, settings, items, missed) {
  if (!missed.length) return [];
  const keys = new Set(missed);
  return items.filter((it) => keys.has(itemKey(db, settings.mode, it)) && answers(db, it).length);
}

/** The items of a new round: a few missed before, then new ones. */
export function newRound(db, settings, { only = null, missed = [], random = Math.random } = {}) {
  const items = pool(db, settings, only);
  const taken = new Set();
  const first = draw(db, missedIn(db, settings, items, missed), MAX_MISSED_FIRST, taken, random);
  return [...first, ...draw(db, items, ROUND - first.length, taken, random)];
}

// ---- recognize ----

const ending = (lemma) => fold(lemma).replace(/se$/, '').slice(-2);
function likeness(a, b) {
  let n = 0;
  while (n < a.length && a[n] === b[n]) n++;
  return Math.min(n, 3) + (ending(a) === ending(b) ? 1 : 0);
}

/** Three other frequent verbs, preferably similar ones, that do not share the form. */
function otherVerbs(db, v, form, random) {
  const lemma = db.verbs[v].lemma;
  return db.verbs
    .flatMap((o, i) => (i !== v && o.rank && o.rank <= 300 && !o.alt ? [{ i, score: likeness(lemma, o.lemma) + random() * 2 }] : []))
    .sort((a, b) => b.score - a.score)
    .slice(0, 20)
    .filter(({ i }) => !readings(db, i, form).length)
    .slice(0, 3)
    .map(({ i }) => i);
}

function shuffled(list, random) {
  const a = [...list];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

/** The question for an item: the form and the options. `only`: the verb is known, so it is not asked. */
export function recognizeQuestion(db, item, settings, { only = null, random = Math.random } = {}) {
  const form = answers(db, item)[0];
  const others = shuffled(settings.tenses.filter((t) => t !== item.t), random);
  for (const t of DEFAULT_TENSES) if (others.length < 3 && t !== item.t && !others.includes(t)) others.push(t);
  const chosen = new Set([item.t, ...others.slice(0, MAX_TENSE_OPTIONS - 1)]);
  return {
    item,
    form,
    readings: readings(db, item.v, form),
    verbs: only != null ? null : shuffled([item.v, ...otherVerbs(db, item.v, form, random)], random),
    tenses: QUIZ_TENSES.filter((t) => chosen.has(t)),
    persons: [0, 1, 2, 3, 4, 5].filter((s) => settings.vosotros || s !== VOSOTROS || item.s === VOSOTROS),
  };
}

/**
 * Check { v, t, s }. Every reading of the form counts as right; a wrong answer is compared with
 * the nearest reading. Returns { right, hits, total, good: { v, t: Set, s: Set }, also, picked }:
 *   good    the options to mark as right
 *   also    other readings of the form (when the answer is right)
 *   picked  the form the answer would have been (when it is wrong), or null
 */
export function checkRecognize(db, q, pick) {
  const target = q.item.v;
  const v = q.verbs ? pick.v : target;
  const score = (r) => (r.t === pick.t) + (r.s === pick.s);
  const intended = q.readings.find((r) => r.t === q.item.t && r.s === q.item.s);
  const best = q.readings.reduce((a, b) => (score(b) > score(a) ? b : a), intended);
  const hits = score(best) + (q.verbs ? Number(v === target) : 0);
  const total = q.verbs ? 3 : 2;
  const right = hits === total;
  const good = { v: target, t: new Set([best.t]), s: new Set([best.s]) };
  for (const r of q.readings) {
    if (r.s === best.s) good.t.add(r.t);
    if (r.t === best.t) good.s.add(r.s);
  }
  return {
    right, hits, total, good, reading: best,
    also: right ? q.readings.filter((r) => r !== best) : [],
    picked: right ? null : answers(db, { v, t: pick.t, s: pick.s })[0] ?? null,
  };
}

// ---- produce ----

const tidy = (s) => s.normalize('NFC').toLowerCase().replace(/[¿?¡!.,]/g, ' ').trim().replace(/\s+/g, ' ');
/** Without á é í ó ú ü, but keeping ñ, which is a different letter. */
const unaccented = (s) => s.normalize('NFD').replace(/[\u0301\u0308]/g, '').normalize('NFC');

/**
 * Check a typed form. result: 'right', 'accent' (only an accent is wrong), 'wrong' or 'empty'.
 * `is`: what the typed word is, when it is another form of the same verb (hablo → present, yo).
 */
export function checkProduce(db, item, input) {
  const typed = tidy(input);
  const accepted = answers(db, item);
  const answer = accepted[0];
  if (!typed) return { result: 'empty', typed, answer, is: null };
  if (accepted.includes(typed)) return { result: 'right', typed, answer: typed, is: null };
  const near = accepted.find((a) => unaccented(a) === unaccented(typed));
  return { result: near ? 'accent' : 'wrong', typed, answer: near || answer, is: readings(db, item.v, typed)[0] || null };
}
