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
