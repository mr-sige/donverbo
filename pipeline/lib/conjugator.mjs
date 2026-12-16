// Wrapper around @jirimracek/conjugate-esp.
// Lets us conjugate the bare base of pronominal-only verbs (arrepentirse → arrepentir)
// by registering the base under the same model before the conjugator is created.
import { createRequire } from 'node:module';
import { readFileSync } from 'node:fs';
const require = createRequire(import.meta.url);

const definitions = require('@jirimracek/conjugate-esp/dist/data/definitions.json');
const { Conjugator } = require('@jirimracek/conjugate-esp');

// Verbs that conjugate-esp lacks but Wiktionary has (data/added-verbs.json, from step 4e).
export function addedVerbs() {
  try {
    return JSON.parse(readFileSync('data/added-verbs.json', 'utf8')).verbs;
  } catch {
    return [];
  }
}

export function makeConjugator(extraBases = []) {
  for (const base of extraBases) {
    if (!definitions[base]) definitions[base] = definitions[base + 'se'];
  }
  for (const v of addedVerbs()) if (!definitions[v.lemma]) definitions[v.lemma] = v.model;
  return new Conjugator('2010');
}

// A definition is a model name, {model: options}, or an array of those (one per alternative conjugation).
export function modelOf(verb) {
  let d = definitions[verb];
  if (Array.isArray(d)) d = d[0];
  return typeof d === 'string' ? d : Object.keys(d)[0];
}
