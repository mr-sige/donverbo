import { test } from 'node:test';
import assert from 'node:assert/strict';
import { encodeForms, decodeForms } from '../app/js/lib/data.js';
import { TENSES } from '../app/js/lib/tenses.js';

test('forms round trip, with variants and empty slots', () => {
  const forms = Object.fromEntries(Object.entries(TENSES).map(([t, d]) => [t, Array.from({ length: d.slots }, (_, s) => [`${t}${s}`])]));
  forms.imp[0] = [];
  forms.imp[3] = ['vayamos', 'vamos'];
  forms.pres[0] = [];
  const back = decodeForms(encodeForms(forms));
  assert.deepEqual(back, forms);
});
