// Reverse lookup against the shipped data (app/data/verbs.json).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { decodeData } from '../app/js/lib/data.js';
import { createDB, search } from '../app/js/search.js';

const db = createDB(decodeData(JSON.parse(readFileSync(new URL('../app/data/verbs.json', import.meta.url), 'utf8'))));

/** "lemma tense.slot[+clitics]" for every match, in result order. */
function describe(query) {
  const r = search(db, query);
  return r.results.flatMap((x) => x.matches.map((m) => `${x.verb.lemma} ${m.t}.${m.s}${m.clitics.length ? '+' + m.clitics.join('+') : ''}`));
}
function expectFirst(query, expected) {
  const got = describe(query);
  assert.ok(got.length, `${query}: no result`);
  const firstVerb = got[0].split(' ')[0];
  assert.equal(firstVerb, expected.split(' ')[0], `${query}: first verb is ${firstVerb} (${got.join(', ')})`);
  assert.ok(got.includes(expected), `${query}: expected ${expected} in ${got.join(', ')}`);
}

test('forms from the spec', () => {
  expectFirst('vinieras', 'venir isra.1');
  expectFirst('dijeron', 'decir pret.5');
  expectFirst('supiéramos', 'saber isra.3');
  expectFirst('quepa', 'caber psub.0');
  expectFirst('oyendo', 'oír ger.0');
  expectFirst('yendo', 'ir ger.0');
  expectFirst('dímelo', 'decir imp.1+me+lo');
  expectFirst('dáselo', 'dar imp.1+se+lo');
  expectFirst('levantaos', 'levantar imp.4+os');
  expectFirst('vámonos', 'ir imp.3+nos');
  expectFirst('poniéndoselo', 'poner ger.0+se+lo');
  expectFirst('hubiese', 'haber isse.0');
  expectFirst('cupiera', 'caber isra.0');
  expectFirst('condujo', 'conducir pret.2');
  expectFirst('como', 'comer pres.0');
});

test('ambiguous forms list every verb, most frequent first', () => {
  const fue = search(db, 'fue').results.map((r) => r.verb.lemma);
  assert.deepEqual(fue.slice(0, 2), ['ser', 'ir']);
  const ve = describe('ve');
  assert.ok(ve.includes('ir imp.1') && ve.includes('ver pres.2'), ve.join(', '));
  const se = describe('sé');
  assert.ok(se.includes('saber pres.0') && se.includes('ser imp.1'), se.join(', '));
});

test('accents, case and ñ', () => {
  expectFirst('VINIERAS', 'venir isra.1');
  expectFirst('supieramos', 'saber isra.3');
  expectFirst('ensenar', 'enseñar inf.0');
  // exact accent first: "esta" has no exact match; "está" does
  assert.equal(search(db, 'está').results[0].exact, true);
  assert.equal(search(db, 'hablo').results[0].matches[0].exact, true);
  assert.equal(search(db, 'hablo').results[0].matches[0].t, 'pres');
});

test('typing an infinitive shows that verb', () => {
  expectFirst('comer', 'comer inf.0');
  expectFirst('arrepentirse', 'arrepentirse inf.0+se');
});

test('pronominal uses', () => {
  const r = search(db, 'levántate').results[0];
  assert.equal(r.verb.lemma, 'levantar');
  assert.equal(r.reflexive, true);
  assert.equal(search(db, 'dáselo').results[0].reflexive, false);
  expectFirst('me levanto', 'levantar pres.0');
  assert.equal(search(db, 'me levanto').results[0].reflexive, true);
  expectFirst('arrepiento', 'arrepentirse pres.0');
});

test('compound tenses and negative imperative', () => {
  expectFirst('he comido', 'comer perf.0');
  expectFirst('hubiera dicho', 'decir plusra.0');
  expectFirst('me he levantado', 'levantar perf.0');
  expectFirst('no vengas', 'venir impneg.1');
  expectFirst('no te vayas', 'ir impneg.1');
});

test('suggestions when nothing matches', () => {
  const r = search(db, 'vinieraz');
  assert.equal(r.kind, 'none');
  assert.ok(r.suggestions.some((s) => s.form === 'vinieras'), JSON.stringify(r.suggestions));
  assert.equal(search(db, '').kind, 'empty');
});

test('text shared from other apps is cleaned up', () => {
  expectFirst('“Vinieras”\n\nExcerpt From\nCien años de soledad\nGabriel García Márquez\nThis material may be protected by copyright.', 'venir isra.1');
  expectFirst('dijo,', 'decir pret.2');
  expectFirst('¿Vienes?', 'venir pres.1');
  expectFirst('  «levántate»  ', 'levantar imp.1+te');
});
