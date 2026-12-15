// Step 1: candidate verb list from conjugate-esp.
// Pronominal verbs (quedarse) are folded into their base (quedar). Verbs that only exist
// pronominally (arrepentirse) keep the -se lemma but are conjugated without pronouns.
// Output: data/interim/candidates.json
import { writeFileSync, mkdirSync } from 'node:fs';
import { makeConjugator, modelOf } from './lib/conjugator.mjs';

const all = makeConjugator().getVerbListSync();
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

mkdirSync('data/interim', { recursive: true });
writeFileSync('data/interim/candidates.json', JSON.stringify(candidates, null, 0).replace(/},{/g, '},\n{'));
const count = (p) => candidates.filter((c) => c.pron === p).length;
console.log(`conjugate-esp verbs: ${all.length}`);
console.log(`candidates: ${candidates.length} (no pronominal: ${count('none')}, both: ${count('both')}, pronominal only: ${count('only')})`);
