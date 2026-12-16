import { test } from 'node:test';
import assert from 'node:assert/strict';
import { attachClitics, cliticSplits, fold, nuclei, stressedNucleus } from '../app/js/lib/spanish.js';

test('fold removes accents, ñ and ü, and lowercases', () => {
  assert.equal(fold('Habló'), 'hablo');
  assert.equal(fold('niño'), 'nino');
  assert.equal(fold('averigüé'), 'averigue');
});

test('syllable nuclei and stress', () => {
  assert.equal(nuclei('queda').length, 2); // silent u
  assert.equal(nuclei('oír').length, 2); // hiatus
  assert.equal(nuclei('levantando').length, 4);
  assert.equal(stressedNucleus('hablar'), 1);
  assert.equal(stressedNucleus('habla'), 0);
  assert.equal(stressedNucleus('poniendo'), 1);
});

test('attachClitics: accent placement and spelling changes', () => {
  const cases = [
    ['di', ['me', 'lo'], 'dímelo'],
    ['da', ['se', 'lo'], 'dáselo'],
    ['levantad', ['os'], 'levantaos'],
    ['id', ['os'], 'idos'],
    ['vestid', ['os'], 'vestíos'],
    ['huid', ['os'], 'huíos'],
    ['vamos', ['nos'], 'vámonos'],
    ['demos', ['se', 'lo'], 'démoselo'],
    ['demos', ['os'], 'démoos'],
    ['levantando', ['se'], 'levantándose'],
    ['poniendo', ['se', 'lo'], 'poniéndoselo'],
    ['decir', ['se', 'lo'], 'decírselo'],
    ['hacer', ['lo'], 'hacerlo'],
    ['oír', ['lo'], 'oírlo'],
    ['reír', ['se'], 'reírse'],
    ['dé', ['me'], 'deme'],
    ['está', ['te'], 'estate'],
    ['queda', ['te'], 'quédate'],
    ['siente', ['se'], 'siéntese'],
    ['haz', ['lo'], 'hazlo'],
    ['pon', ['te'], 'ponte'],
    ['averigua', ['lo'], 'averígualo'],
    ['construye', ['lo'], 'constrúyelo'],
    ['di', ['me'], 'dime'],
  ];
  for (const [host, cl, expected] of cases) assert.equal(attachClitics(host, cl), expected, `${host} + ${cl.join(' + ')}`);
});

test('cliticSplits respects pronoun order', () => {
  const splits = cliticSplits('dímelo').map((s) => `${s.hostRaw}|${s.clitics.join('+')}`);
  assert.ok(splits.includes('dí|me+lo'));
  assert.ok(splits.includes('díme|lo'));
  // "lo" before "me" is not a valid order
  assert.ok(!cliticSplits('dílome').some((s) => s.clitics.join('+') === 'lo+me'));
});
