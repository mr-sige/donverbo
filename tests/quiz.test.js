import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { decodeData } from '../app/js/lib/data.js';
import {
  QUIZ_TENSES, DEFAULT_SETTINGS, SIZES, cleanSettings, createQuizDB, answers, readings, pool, itemKey, newRound,
  recognizeQuestion, checkRecognize, checkProduce,
} from '../app/js/quiz.js';

const db = createQuizDB(decodeData(JSON.parse(readFileSync(new URL('../app/data/verbs.json', import.meta.url)))));
const id = (lemma) => db.byLemma.get(lemma);
const item = (lemma, t, s) => ({ v: id(lemma), t, s });

/** A repeatable random number generator. */
function seeded(n) {
  return () => {
    n = (n * 1103515245 + 12345) % 2147483648;
    return n / 2147483648;
  };
}

test('answers cover stored, compound, negative and pronominal forms', () => {
  assert.deepEqual(answers(db, item('tener', 'pret', 5)), ['tuvieron']);
  assert.deepEqual(answers(db, item('hacer', 'perf', 0)), ['he hecho']);
  assert.deepEqual(answers(db, item('hablar', 'impneg', 1)), ['no hables']);
  assert.deepEqual(answers(db, item('arrepentirse', 'pres', 0)), ['me arrepiento']);
  assert.deepEqual(answers(db, item('haber', 'pres', 2)), ['ha']); // not the impersonal "hay"
  assert.deepEqual(answers(db, item('haber', 'perf', 0)), []);
  assert.deepEqual(answers(db, item('hablar', 'imp', 0)), []);
});

test('readings list every tense and person of a form', () => {
  assert.deepEqual(readings(db, id('hablar'), 'hablamos'), [{ t: 'pres', s: 3 }, { t: 'pret', s: 3 }]);
  assert.deepEqual(readings(db, id('tener'), 'tenía'), [{ t: 'impf', s: 0 }, { t: 'impf', s: 2 }]);
  assert.deepEqual(readings(db, id('hablar'), 'no hables'), [{ t: 'impneg', s: 1 }, { t: 'psub', s: 1 }]);
});

test('the pool follows the settings', () => {
  const items = pool(db, { ...DEFAULT_SETTINGS, size: 50, tenses: ['pret'], kind: 'irregular', vosotros: false });
  assert.ok(items.length > 0);
  for (const it of items) {
    assert.ok(db.verbs[it.v].rank <= 50 && db.verbs[it.v].irr === 2 && it.t === 'pret' && it.s !== 4);
  }
  const regular = pool(db, { ...DEFAULT_SETTINGS, kind: 'regular' });
  const has = (lemma) => regular.some((it) => it.v === id(lemma));
  assert.ok(has('hablar') && has('comer') && has('vivir'));
  assert.ok(!has('tener') && !has('buscar') && !has('abrir')); // irregular, spelling change, irregular participle
  for (const size of SIZES) {
    assert.equal(newRound(db, { ...DEFAULT_SETTINGS, mode: 'produce', kind: 'regular', size, tenses: ['pres'] }).length, 10);
  }
  const persons = pool(db, DEFAULT_SETTINGS).filter((it) => it.v === id('ocurrir')).map((it) => it.s);
  assert.deepEqual([...new Set(persons)], [2, 5]);
  assert.ok(pool(db, DEFAULT_SETTINGS, id('venir')).every((it) => it.v === id('venir')));
});

test('a round has ten different items and opens with missed ones', () => {
  const missed = ['recognize|tener|pret|5', 'produce|ser|pres|0', 'recognize|nosuchverb|pres|0'];
  const round = newRound(db, DEFAULT_SETTINGS, { missed, random: seeded(1) });
  assert.equal(round.length, 10);
  assert.equal(new Set(round.map((it) => itemKey(db, '', it))).size, 10);
  assert.deepEqual(round[0], item('tener', 'pret', 5));
  assert.equal(newRound(db, { ...DEFAULT_SETTINGS, tenses: ['pret'] }, { only: id('venir') }).length, 6);
});

test('every question of many rounds can be answered', () => {
  const random = seeded(7);
  for (const settings of [DEFAULT_SETTINGS, { ...DEFAULT_SETTINGS, tenses: QUIZ_TENSES, size: 500 }, { ...DEFAULT_SETTINGS, tenses: ['imp'], vosotros: false }]) {
    for (let r = 0; r < 15; r++) {
      for (const it of newRound(db, settings, { random })) {
        const q = recognizeQuestion(db, it, settings, { random });
        assert.equal(q.verbs.length, 4);
        assert.equal(new Set(q.verbs).size, 4);
        assert.ok(q.tenses.length >= 4 && q.tenses.length <= 6);
        assert.ok(checkRecognize(db, q, it).right, q.form);
        for (const v of q.verbs) if (v !== it.v) assert.equal(readings(db, v, q.form).length, 0);
        assert.equal(checkProduce(db, it, q.form).result, 'right');
      }
    }
  }
});

test('recognize: any reading is right, a wrong answer is explained', () => {
  const both = recognizeQuestion(db, item('hablar', 'pret', 3), DEFAULT_SETTINGS);
  const r = checkRecognize(db, both, item('hablar', 'pres', 3));
  assert.ok(r.right);
  assert.deepEqual(r.also, [{ t: 'pret', s: 3 }]);
  assert.deepEqual([...r.good.t].sort(), ['pres', 'pret']);

  const q = recognizeQuestion(db, item('tener', 'pret', 5), DEFAULT_SETTINGS);
  const w = checkRecognize(db, q, item('tener', 'impf', 5));
  assert.deepEqual([w.right, w.hits, w.total, w.picked], [false, 2, 3, 'tenían']);

  const one = recognizeQuestion(db, item('venir', 'pres', 0), DEFAULT_SETTINGS, { only: id('venir') });
  assert.equal(one.verbs, null);
  assert.equal(checkRecognize(db, one, { t: 'pres', s: 0 }).total, 2);
});

test('produce: right, accent, wrong, empty', () => {
  const it = item('hablar', 'pret', 2);
  assert.equal(checkProduce(db, it, ' Habló ').result, 'right');
  const accent = checkProduce(db, it, 'hablo');
  assert.deepEqual([accent.result, accent.answer, accent.is], ['accent', 'habló', { t: 'pres', s: 0 }]);
  assert.equal(checkProduce(db, it, 'hablé').result, 'wrong');
  assert.equal(checkProduce(db, it, '').result, 'empty');
  assert.equal(checkProduce(db, item('soñar', 'pret', 0), 'soné').result, 'wrong'); // ñ is a letter, not an accent
  assert.equal(checkProduce(db, item('responder', 'pret', 0), 'repuse').result, 'right'); // a second variant
});

test('settings from storage are cleaned', () => {
  assert.deepEqual(cleanSettings(null), DEFAULT_SETTINGS);
  assert.deepEqual(cleanSettings({ mode: 'x', tenses: ['nope'], size: 7 }), DEFAULT_SETTINGS);
  assert.equal(cleanSettings({ kind: 'regular' }).kind, 'regular');
  assert.equal(cleanSettings({ kind: 'nope' }).kind, 'all');
  assert.equal(cleanSettings({ irregular: true }).kind, 'irregular'); // saved before "Regular only" existed
  assert.deepEqual(cleanSettings({ tenses: ['fut', 'pres'] }).tenses, ['pres', 'fut']);
});
