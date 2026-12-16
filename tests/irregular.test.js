import { test } from 'node:test';
import assert from 'node:assert/strict';
import { irregularity, regularForm } from '../app/js/lib/irregular.js';

test('regular forms', () => {
  assert.equal(regularForm('hablar', 'pres', 0), 'hablo');
  assert.equal(regularForm('vivir', 'imp', 4), 'vivid');
  assert.equal(regularForm('reír', 'fut', 0), 'reiré');
  assert.equal(regularForm('arrepentirse', 'pres', 0), 'arrepento');
  assert.equal(regularForm('comer', 'imp', 0), null);
});

test('irregularity levels: 0 regular, 1 spelling only, 2 irregular', () => {
  const cases = [
    ['hablar', 'pres', 0, 'hablo', 0], ['vivir', 'imp', 4, 'vivid', 0], ['reír', 'fut', 0, 'reiré', 0],
    ['sacar', 'pret', 0, 'saqué', 1], ['pagar', 'pret', 0, 'pagué', 1], ['cazar', 'pret', 0, 'cacé', 1],
    ['vencer', 'pres', 0, 'venzo', 1], ['coger', 'pres', 0, 'cojo', 1], ['dirigir', 'pres', 0, 'dirijo', 1],
    ['distinguir', 'pres', 0, 'distingo', 1], ['delinquir', 'pres', 0, 'delinco', 1], ['averiguar', 'psub', 0, 'averigüe', 1],
    ['actuar', 'pres', 0, 'actúo', 1], ['enviar', 'pres', 0, 'envío', 1], ['reunir', 'pres', 0, 'reúno', 1],
    ['leer', 'pret', 2, 'leyó', 1], ['leer', 'ger', 0, 'leyendo', 1], ['oír', 'pret', 2, 'oyó', 1],
    ['tañer', 'pret', 2, 'tañó', 1], ['bullir', 'ger', 0, 'bullendo', 1], ['fiar', 'pret', 0, 'fie', 1],
    ['caber', 'pres', 0, 'quepo', 2], ['tener', 'pret', 0, 'tuve', 2], ['dormir', 'pres', 0, 'duermo', 2],
    ['pedir', 'pres', 0, 'pido', 2], ['elegir', 'pres', 0, 'elijo', 2], ['conducir', 'pres', 0, 'conduzco', 2],
    ['crecer', 'pres', 0, 'crezco', 2], ['decir', 'part', 0, 'dicho', 2], ['escribir', 'part', 1, 'escrita', 2],
    ['huir', 'pres', 0, 'huyo', 2], ['ir', 'ger', 0, 'yendo', 2], ['reír', 'pres', 0, 'río', 2],
    ['oír', 'pres', 0, 'oigo', 2], ['dar', 'pres', 0, 'doy', 2], ['arrepentirse', 'pres', 0, 'arrepiento', 2],
  ];
  for (const [lemma, t, s, form, level] of cases) assert.equal(irregularity(lemma, t, s, form), level, `${lemma} ${form}`);
});
