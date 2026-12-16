// Step 4c: turn the 'add' / 'remove' resolutions (data/verification-resolutions.json) into
// explicit entries in data/overrides.json ("fromVerification"), which step 2 applies.
// Hand-written entries ("overrides") are left untouched.
// Not part of `npm run data`: run `npm run data:resolve` after changing the resolutions,
// then rebuild from step 2.
import { readFileSync, writeFileSync } from 'node:fs';

const resolutions = JSON.parse(readFileSync('data/verification-resolutions.json', 'utf8')).patterns;
const overrides = JSON.parse(readFileSync('data/overrides.json', 'utf8'));
const byId = new Map(resolutions.map((r) => [r.id, r]));

// minimal CSV parser for our own quoted output
function parseCsv(text) {
  const rows = [];
  for (const line of text.trim().split('\n').slice(1)) {
    const cells = [];
    let cur = '';
    let q = false;
    for (let i = 0; i < line.length; i++) {
      const c = line[i];
      if (q) {
        if (c === '"' && line[i + 1] === '"') (cur += '"'), i++;
        else if (c === '"') q = false;
        else cur += c;
      } else if (c === '"') q = true;
      else if (c === ',') cells.push(cur), (cur = '');
      else cur += c;
    }
    cells.push(cur);
    rows.push(cells);
  }
  return rows;
}

const rows = parseCsv(readFileSync('data/verification/disagreements.csv', 'utf8'));
const out = [];
const seen = new Set();
for (const [, lemma, , tense, slot, source, , a, other, , resId] of rows) {
  const res = byId.get(resId);
  if (!res || res.action === 'keep') continue;
  const A = a ? a.split('/') : [];
  const O = other ? other.split('/') : [];
  const forms = res.action === 'add' ? O.filter((f) => !A.includes(f)) : A.filter((f) => !O.includes(f));
  const key = `${lemma}.${tense}.${slot}.${res.action}`;
  if (forms.length === 0 || seen.has(key)) continue;
  seen.add(key);
  out.push({ verb: lemma, tense, slot: +slot, op: res.action, forms, resolution: resId, source: source === 'B' ? 'Wiktionary' : 'Jehle' });
}
overrides.fromVerification = out;
writeFileSync('data/overrides.json', JSON.stringify(overrides, null, 2) + '\n');
console.log(`overrides from verification: ${out.length}`);
for (const id of new Set(out.map((o) => o.resolution))) console.log(`  ${id}: ${out.filter((o) => o.resolution === id).length}`);
