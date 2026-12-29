// The tense guide: every Spanish form in it must agree with the shipped data.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { decodeData } from '../app/js/lib/data.js';
import { createDB, search } from '../app/js/search.js';
import { DISPLAY_GROUPS, COMPOUND } from '../app/js/lib/tenses.js';
import { ENTRIES, REGULAR, HABER, guideEntry, regularForms, irregularForms } from '../app/js/lib/guide.js';

const db = createDB(decodeData(JSON.parse(readFileSync(new URL('../app/data/verbs.json', import.meta.url), 'utf8'))));
const verb = (lemma) => db.verbs[db.byLemma.get(lemma)];
const marked = (es) => [...es.matchAll(/\*([^*]+)\*/g)].map((m) => m[1]);

/** The exact matches of a form: [{ lemma, t, s }]. */
const analyses = (form) => search(db, form).results
  .flatMap((r) => r.matches.filter((m) => m.exact).map((m) => ({ lemma: r.verb.lemma, t: m.t, s: m.s })));

test('every tense in the conjugation table is explained once', () => {
  const shown = DISPLAY_GROUPS.flatMap((g) => g.tenses).sort();
  assert.deepEqual(ENTRIES.flatMap((e) => [e.t, ...(e.covers || [])]).sort(), shown);
});

test('forms of haber', () => {
  for (const [t, forms] of Object.entries(HABER)) {
    assert.deepEqual(forms, verb('haber').forms[t].map((c) => c[0]), t);
  }
  for (const e of ENTRIES) if (COMPOUND[e.t]) assert.ok(HABER[COMPOUND[e.t].haber], e.t);
});

test('model verb tables', () => {
  for (const e of ENTRIES) {
    const tables = REGULAR.map((l) => [l, regularForms(l, e.t)]);
    if (e.irr) tables.push([e.irr.lemma, irregularForms(e)]);
    for (const [lemma, forms] of tables) {
      forms.forEach((f, s) => {
        if (f == null) return assert.ok(/^imp/.test(e.t) && s === 0, `${e.t} ${lemma} ${s}`);
        assert.ok(analyses(f).some((a) => a.lemma === lemma && a.t === e.t && a.s === s), `${lemma} ${e.t}.${s}: ${f}`);
      });
    }
  }
});

test('other irregular forms belong to the verb and tense given', () => {
  for (const e of ENTRIES) {
    const t = COMPOUND[e.t] ? 'part' : e.t;
    for (const [f, lemma] of e.more || []) {
      assert.ok(analyses(f).some((a) => a.lemma === lemma && a.t === t), `${e.t}: ${f} (${lemma})`);
    }
  }
});

test('marked forms in the examples are in the tense they illustrate', () => {
  for (const e of ENTRIES) {
    for (const u of e.uses) {
      for (const [es, en] of u.ex) {
        assert.ok(en && marked(es).length, `${e.t}: ${es}`);
        for (const f of marked(es)) assert.ok(analyses(f).some((a) => a.t === e.t), `${e.t}: ${f}`);
      }
    }
    for (const c of e.compare || []) {
      assert.ok(guideEntry(c.with), c.with);
      for (const [es] of c.ex) {
        for (const f of marked(es)) assert.ok(analyses(f).some((a) => a.t === e.t || a.t === c.with), `${e.t}/${c.with}: ${f}`);
      }
    }
  }
});
