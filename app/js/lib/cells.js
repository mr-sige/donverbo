// The forms of one table cell, for any tense (stored, compound or negative imperative).
// Shared by the conjugation table and the practice questions.
import { attachClitics } from './spanish.js';
import { irregularity } from './irregular.js';
import { COMPOUND, REFLEXIVE, IMP_REFLEXIVE } from './tenses.js';

/** The forms shown in one cell: [{ text, key, level, note }]. */
export function cellForms(verb, t, s, pron, db) {
  const lemma = verb.lemma;
  const notes = verb.notes || {};
  if (COMPOUND[t]) {
    const haber = db.verbs[db.haber].forms[COMPOUND[t].haber][s][0];
    return verb.forms.part[0].map((p) => ({
      text: (pron ? REFLEXIVE[s] + ' ' : '') + `${haber} ${p}`,
      key: `${haber} ${p}`,
      level: irregularity(lemma, 'part', 0, p),
    }));
  }
  if (t === 'impneg') {
    return verb.forms.psub[s].map((f) => ({
      text: 'no ' + (pron ? IMP_REFLEXIVE[s] + ' ' : '') + f,
      key: f,
      level: irregularity(lemma, 'psub', s, f),
    }));
  }
  return (verb.forms[t][s] || []).map((f) => {
    let text = f;
    if (pron) {
      if (t === 'imp') text = attachClitics(f, [IMP_REFLEXIVE[s]]);
      else if (t === 'inf' || t === 'ger') text = attachClitics(f, ['se']);
      else if (t !== 'part') text = REFLEXIVE[s] + ' ' + f;
    }
    return { text, key: f, level: irregularity(lemma, t, s, f), note: notes[`${t}.${s}.${f}`] };
  });
}
