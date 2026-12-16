// Step 1: candidate verb list from conjugate-esp.
// Pronominal verbs (quedarse) are folded into their base (quedar). Verbs that only exist
// pronominally (arrepentirse) keep the -se lemma but are conjugated without pronouns.
// Output: data/interim/candidates.json
import { writeFileSync, mkdirSync } from 'node:fs';
import { makeConjugator, modelOf, addedVerbs } from './lib/conjugator.mjs';

const added = addedVerbs();
const addedSet = new Set(added.map((v) => v.lemma));
const all = makeConjugator().getVerbListSync().filter((v) => !addedSet.has(v)); // conjugate-esp's own list
const set = new Set(all);
const candidates = [];

for (const v of all) {
  const isPron = v.endsWith('se') && v.length >= 4 && /(ar|er|ir|ír)se$/.test(v);
  if (isPron && set.has(v.slice(0, -2))) continue; // folded into the base verb
  if (isPron) {
    candidates.push({ lemma: v, base: v.slice(0, -2), model: modelOf(v), pron: 'only' });
  } else {
    candidates.push({ lemma: v, base: v, model: modelOf(v), pron: set.has(v + 'se') ? 'both' : 'none' });
  }
}

// Verbs that conjugate-esp lacks, found in Wiktionary (step 4e, data/added-verbs.json)
for (const v of added) {
  if (set.has(v.lemma)) continue;
  candidates.push({ lemma: v.lemma, base: v.lemma, model: v.model, pron: set.has(v.lemma + 'se') ? 'both' : 'none', source: 'wiktionary' });
}

mkdirSync('data/interim', { recursive: true });
writeFileSync('data/interim/candidates.json', JSON.stringify(candidates, null, 0).replace(/},{/g, '},\n{'));
const count = (p) => candidates.filter((c) => c.pron === p).length;
console.log(`conjugate-esp verbs: ${all.length}, added from Wiktionary: ${added.length}`);
console.log(`candidates: ${candidates.length} (no pronominal: ${count('none')}, both: ${count('both')}, pronominal only: ${count('only')})`);
