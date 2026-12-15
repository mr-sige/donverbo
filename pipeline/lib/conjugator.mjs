// Wrapper around @jirimracek/conjugate-esp.
// Lets us conjugate the bare base of pronominal-only verbs (arrepentirse → arrepentir)
// by registering the base under the same model before the conjugator is created.
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);

const definitions = require('@jirimracek/conjugate-esp/dist/data/definitions.json');
const { Conjugator } = require('@jirimracek/conjugate-esp');

export function makeConjugator(extraBases = []) {
  for (const base of extraBases) {
    if (!definitions[base]) definitions[base] = definitions[base + 'se'];
  }
  return new Conjugator('2010');
}

export function modelOf(verb) {
  const d = definitions[verb];
  return typeof d === 'string' ? d : Object.keys(d)[0];
}
