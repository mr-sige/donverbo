// Tense metadata shared by the pipeline and the app.
// Slot meaning: finite tenses use 0..5 = yo, tú, él/ella/usted, nosotros, vosotros, ellos/ellas/ustedes.
// Imperative uses the same slots: 1 tú, 2 usted, 3 nosotros, 4 vosotros, 5 ustedes (slot 0 unused).
// Participle slots: 0 m.sg, 1 f.sg, 2 m.pl, 3 f.pl.

export const PERSONS = ['yo', 'tú', 'él/ella/usted', 'nosotros', 'vosotros', 'ellos/ellas/ustedes'];
export const IMP_PERSONS = [null, 'tú', 'usted', 'nosotros', 'vosotros', 'ustedes'];
export const PART_LABELS = ['masc. sg.', 'fem. sg.', 'masc. pl.', 'fem. pl.'];

// Stored (single-word) tenses. `mood` groups them in the table.
export const TENSES = {
  pres: { mood: 'ind', es: 'presente', en: 'present', slots: 6 },
  impf: { mood: 'ind', es: 'pretérito imperfecto', en: 'imperfect', slots: 6 },
  pret: { mood: 'ind', es: 'pretérito indefinido', en: 'preterite', slots: 6 },
  fut: { mood: 'ind', es: 'futuro', en: 'future', slots: 6 },
  cond: { mood: 'ind', es: 'condicional', en: 'conditional', slots: 6 },
  psub: { mood: 'sub', es: 'presente de subjuntivo', en: 'present subjunctive', slots: 6 },
  isra: { mood: 'sub', es: 'pretérito imperfecto de subjuntivo (-ra)', en: 'imperfect subjunctive (-ra)', slots: 6 },
  isse: { mood: 'sub', es: 'pretérito imperfecto de subjuntivo (-se)', en: 'imperfect subjunctive (-se)', slots: 6 },
  fsub: { mood: 'sub', es: 'futuro de subjuntivo', en: 'future subjunctive (rare)', slots: 6 },
  imp: { mood: 'imp', es: 'imperativo afirmativo', en: 'affirmative imperative', slots: 6 },
  inf: { mood: 'nf', es: 'infinitivo', en: 'infinitive', slots: 1 },
  ger: { mood: 'nf', es: 'gerundio', en: 'gerund', slots: 1 },
  part: { mood: 'nf', es: 'participio', en: 'past participle', slots: 4 },
};
export const TENSE_KEYS = Object.keys(TENSES);

// Tenses that can host enclitic pronouns.
export const CLITIC_HOSTS = new Set(['inf', 'ger', 'imp']);

export function slotLabel(tense, slot) {
  if (tense === 'imp') return IMP_PERSONS[slot];
  if (tense === 'part') return PART_LABELS[slot];
  if (TENSES[tense].slots === 1) return null;
  return PERSONS[slot];
}

// ---- Display (app) ----

export const PERSONS_EN = ['I', 'you', 'he, she, it; you (formal)', 'we', 'you (plural)', 'they; you (plural formal)'];
export const IMP_PERSONS_EN = [null, 'you', 'you (formal)', 'let’s', 'you (plural)', 'you (plural formal)'];
// Reflexive pronoun per slot (finite tenses) and per imperative slot.
export const REFLEXIVE = ['me', 'te', 'se', 'nos', 'os', 'se'];
export const IMP_REFLEXIVE = [null, 'te', 'se', 'nos', 'os', 'se'];

// Negative imperative: "no" + present subjunctive (slots as in the affirmative imperative).
export const NEGATIVE_IMPERATIVE = { mood: 'imp', es: 'imperativo negativo', en: 'negative imperative', slots: 6 };

// Compound tenses: haber in `haber` tense + past participle (masc. sg.). Generated at runtime.
// Order: by frequency in the corpora (data/tense-frequency-compound.csv).
export const COMPOUND = {
  perf: { haber: 'pres', mood: 'ind', es: 'pretérito perfecto compuesto', en: 'present perfect' },
  plus: { haber: 'impf', mood: 'ind', es: 'pretérito pluscuamperfecto', en: 'past perfect' },
  psubp: { haber: 'psub', mood: 'sub', es: 'pretérito perfecto de subjuntivo', en: 'present perfect subjunctive' },
  plusra: { haber: 'isra', mood: 'sub', es: 'pretérito pluscuamperfecto de subjuntivo (-ra)', en: 'past perfect subjunctive (-ra)' },
  plusse: { haber: 'isse', mood: 'sub', es: 'pretérito pluscuamperfecto de subjuntivo (-se)', en: 'past perfect subjunctive (-se)' },
  condp: { haber: 'cond', mood: 'ind', es: 'condicional compuesto', en: 'conditional perfect' },
  futp: { haber: 'fut', mood: 'ind', es: 'futuro compuesto', en: 'future perfect' },
};
export const COMPOUND_BY_HABER = Object.fromEntries(Object.entries(COMPOUND).map(([k, c]) => [c.haber, k]));

// Table layout: groups in order, tenses within each group by frequency.
export const DISPLAY_GROUPS = [
  { id: 'ind', en: 'Indicative', es: 'Indicativo', tenses: ['pres', 'pret', 'impf', 'fut', 'cond'] },
  { id: 'sub', en: 'Subjunctive', es: 'Subjuntivo', tenses: ['psub', 'isra', 'isse', 'fsub'] },
  { id: 'imp', en: 'Imperative', es: 'Imperativo', tenses: ['imp', 'impneg'] },
  { id: 'nf', en: 'Non-finite forms', es: 'Formas no personales', tenses: ['inf', 'part', 'ger'] },
  { id: 'comp', en: 'Compound tenses', es: 'Tiempos compuestos', tenses: Object.keys(COMPOUND) },
];

/** Metadata for any tense key, stored, derived or compound. */
export function tenseInfo(t) {
  return TENSES[t] || (t === 'impneg' ? NEGATIVE_IMPERATIVE : COMPOUND[t] && { ...COMPOUND[t], slots: 6 });
}

/** Person label in Spanish and English: { es: 'tú', en: 'you' } (null for forms without person). */
export function personLabel(t, slot) {
  if (t === 'imp' || t === 'impneg') return { es: IMP_PERSONS[slot], en: IMP_PERSONS_EN[slot] };
  if (t === 'part') return { es: PART_LABELS[slot], en: PART_LABELS[slot] };
  if (tenseInfo(t).slots === 1) return null;
  return { es: PERSONS[slot], en: PERSONS_EN[slot] };
}
