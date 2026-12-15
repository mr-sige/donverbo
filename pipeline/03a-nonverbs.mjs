// Step 3a: words that Wiktionary lists with a non-verb part of speech (noun, adjective, adverb...).
// Used by 03b-rank.mjs to keep noun/adjective homographs (casa, una, así, nada) out of verb counts.
// Input:  data/raw/kaikki/kaikki.org-dictionary-Spanish.jsonl.gz
// Output: data/interim/nonverbs.json  { word: [pos, ...] }
import { createReadStream, writeFileSync } from 'node:fs';
import { createGunzip } from 'node:zlib';
import { createInterface } from 'node:readline';

const NON_VERB = new Set(['noun', 'adj', 'adv', 'pron', 'prep', 'num', 'conj', 'det', 'article', 'intj', 'contraction', 'particle', 'name']);
const out = Object.create(null);
const rl = createInterface({ input: createReadStream('data/raw/kaikki/kaikki.org-dictionary-Spanish.jsonl.gz').pipe(createGunzip()), crlfDelay: Infinity });
for await (const line of rl) {
  if (!line) continue;
  const e = JSON.parse(line);
  if (!NON_VERB.has(e.pos) || !e.word) continue;
  const w = e.word.toLowerCase();
  if (!/^[a-záéíóúüñ]+$/.test(w)) continue;
  // skip entries whose every sense is obsolete/archaic/rare: they rarely explain corpus counts
  const senses = e.senses || [];
  if (senses.length && senses.every((s) => (s.tags || []).some((t) => ['obsolete', 'archaic', 'rare'].includes(t)))) continue;
  (out[w] ||= []).includes(e.pos) || out[w].push(e.pos);
}
writeFileSync('data/interim/nonverbs.json', JSON.stringify(out));
console.log(`non-verb words: ${Object.keys(out).length}`);
