// Step 5: short English meanings for every candidate verb, from the kaikki.org English-Wiktionary
// extract. At most MAX senses per group, in Wiktionary's order (most common first), with
// obsolete/archaic/rare senses only when nothing else is left.
//
// Pronominal senses (Wiktionary tags them "reflexive" or "pronominal" on the base verb's page:
// levantar → "to get up; to get out of bed" (reflexive)) go to a separate group. For
// pronominal-only verbs (arrepentirse) every sense is in the main group.
// Verbs whose only senses are "alternative form of X" take X's glosses and record alt: X.
//
// Hand-written glosses for a few real verbs Wiktionary lacks: data/glosses-extra.json.
//
// Output: data/interim/glosses.json  { lemma: { en: [...], enPron: [...], alt?: X } }
//         data/glosses-missing.csv   verbs with no gloss, by rank (flagged for review)
import { createReadStream, readFileSync, writeFileSync } from 'node:fs';
import { createGunzip } from 'node:zlib';
import { createInterface } from 'node:readline';

const MAX = 5;
const MAX_LEN = 70;
const candidates = JSON.parse(readFileSync('data/interim/candidates.json', 'utf8'));
const ranking = JSON.parse(readFileSync('data/interim/ranking.json', 'utf8'));

// Tags shown as a short label before the gloss, and tags that push a sense to the back.
const LABEL = {
  colloquial: 'colloquial', informal: 'informal', vulgar: 'vulgar', slang: 'slang', figuratively: 'figurative',
  Spain: 'Spain', 'Latin-America': 'Latin America', Mexico: 'Mexico', Rioplatense: 'River Plate', Argentina: 'Argentina',
  Chile: 'Chile', Caribbean: 'Caribbean', 'Central-America': 'Central America', 'South-America': 'South America',
  Colombia: 'Colombia', Venezuela: 'Venezuela', Peru: 'Peru', Cuba: 'Cuba', 'Puerto-Rico': 'Puerto Rico', US: 'US',
  literary: 'literary', formal: 'formal', impersonal: 'impersonal', dated: 'dated', rare: 'rare',
};
const BACK = new Set(['obsolete', 'archaic', 'rare', 'dated', 'uncommon', 'nonstandard', 'proscribed', 'dialectal']);
const SKIP = new Set(['form-of', 'misspelling', 'no-gloss']);
const REGION = /^[A-Z]/;

/** Shorten a Wiktionary gloss: drop long explanatory parentheses, cut at a clause boundary. */
export function shorten(g) {
  // Innermost parentheses first, so nested ones go too: "to come (move closer (most often…))".
  let s = g;
  for (let prev = ''; prev !== s;) {
    prev = s;
    s = s.replace(/\s*\(([^()]*)\)/g, (m, inner) => (inner.length > 28 || /^to /.test(inner) ? '' : m.replace('(', '\u0001').replace(')', '\u0002')));
  }
  s = s.replace(/\u0001/g, '(').replace(/\u0002/g, ')').trim();
  s = s.replace(/\.$/, '').replace(/\s+/g, ' ');
  if (s.length > MAX_LEN) {
    const parts = s.split(/(?<=[;,])\s/);
    let out = '';
    for (const p of parts) {
      if ((out + ' ' + p).trim().length > MAX_LEN) break;
      out = (out + ' ' + p).trim();
    }
    s = (out || s.slice(0, MAX_LEN).replace(/\s\S*$/, '') + '…').replace(/[;,]$/, '');
  }
  // Never leave an unclosed parenthesis behind.
  while ((s.match(/\(/g) || []).length > (s.match(/\)/g) || []).length) s = s.slice(0, s.lastIndexOf('(')).trim();
  return s;
}

function label(tags) {
  const regions = tags.filter((t) => REGION.test(t) && LABEL[t]);
  const others = tags.filter((t) => !REGION.test(t) && LABEL[t]);
  // Many regions → just say "regional"
  const r = regions.length > 2 ? ['regional'] : regions.map((t) => LABEL[t]);
  const all = [...r, ...others.map((t) => LABEL[t])];
  return all.length ? `(${all.join(', ')}) ` : '';
}

// ---- read Wiktionary senses for the words we need ----
const need = new Set();
for (const c of candidates) {
  need.add(c.lemma);
  need.add(c.base);
}
const senses = new Map(); // word → [{ gloss, tags, alt }]
const rl = createInterface({ input: createReadStream('data/raw/kaikki/kaikki.org-dictionary-Spanish.jsonl.gz').pipe(createGunzip()), crlfDelay: Infinity });
for await (const line of rl) {
  if (!line.includes('"pos": "verb"')) continue;
  const e = JSON.parse(line);
  if (e.pos !== 'verb' || !need.has(e.word)) continue;
  const list = senses.get(e.word) || [];
  for (const s of e.senses || []) {
    const tags = s.tags || [];
    if (tags.some((t) => SKIP.has(t))) continue;
    if (tags.includes('alt-of') || s.alt_of) {
      for (const a of s.alt_of || []) list.push({ alt: a.word, tags });
      continue;
    }
    const g = (s.glosses || []).at(-1);
    if (!g) continue;
    list.push({ gloss: g, tags });
  }
  senses.set(e.word, list);
}

// ---- pick senses per verb ----
// Reflexive/pronominal senses go to the pronominal group (quedar: "to stay" is reflexive +
// intransitive → quedarse), unless the pronoun is optional ("sometimes", "also") or the sense is
// also transitive (poner: "to put on (clothes)").
const isPronSense = (tags) => (tags.includes('reflexive') || tags.includes('pronominal'))
  && !tags.some((t) => ['transitive', 'ditransitive', 'sometimes', 'also', 'optionally'].includes(t));

function pick(list) {
  const front = list.filter((s) => !s.tags.some((t) => BACK.has(t) || t === 'obsolete' || t === 'archaic'));
  const back = list.filter((s) => !front.includes(s) && !s.tags.some((t) => t === 'obsolete' || t === 'archaic'));
  const last = list.filter((s) => !front.includes(s) && !back.includes(s));
  const out = [];
  for (const s of [...front, ...back, ...(front.length + back.length ? [] : last)]) {
    const g = label(s.tags) + shorten(s.gloss);
    if (!out.some((o) => o.toLowerCase() === g.toLowerCase())) out.push(g);
    if (out.length === MAX) break;
  }
  return out;
}

function glossesFor(word, pronOnly, seen = new Set()) {
  if (seen.has(word)) return null;
  seen.add(word);
  const list = senses.get(word) || [];
  const real = list.filter((s) => s.gloss);
  if (!real.length) {
    const alt = list.find((s) => s.alt && senses.has(s.alt));
    if (!alt) return null;
    const r = glossesFor(alt.alt, pronOnly, seen);
    return r && { ...r, alt: alt.alt };
  }
  if (pronOnly) return { en: pick(real), enPron: [] };
  return { en: pick(real.filter((s) => !isPronSense(s.tags))), enPron: pick(real.filter((s) => isPronSense(s.tags))) };
}

const extra = JSON.parse(readFileSync('data/glosses-extra.json', 'utf8')).verbs;
const out = {};
const missing = [];
for (const c of candidates) {
  const pronOnly = c.pron === 'only';
  // Pronominal-only verbs are described on the base page (arrepentir), sometimes on the -se page.
  if (extra[c.lemma]) {
    out[c.lemma] = { en: extra[c.lemma].en || [], enPron: extra[c.lemma].enPron || [], hand: true };
    continue;
  }
  const g = glossesFor(pronOnly ? c.base : c.lemma, pronOnly) || (pronOnly ? glossesFor(c.lemma, true) : null);
  if (g && (g.en.length || g.enPron.length)) {
    // A verb with only pronominal senses but stored as 'both' keeps them in the pronominal group.
    out[c.lemma] = g;
  } else missing.push(c.lemma);
}

writeFileSync('data/interim/glosses.json', JSON.stringify(out));
const rankOf = (l) => ranking[l]?.rank ?? Infinity;
missing.sort((a, b) => rankOf(a) - rankOf(b));
writeFileSync('data/glosses-missing.csv', 'rank,infinitive,score_pm\n' + missing.map((l) => `${ranking[l]?.rank ?? ''},${l},${ranking[l]?.score ?? 0}`).join('\n') + '\n');

const withEvidence = (l) => (ranking[l]?.score ?? 0) > 0;
console.log(`verbs with glosses: ${Object.keys(out).length} of ${candidates.length}`);
console.log(`no gloss: ${missing.length} (with corpus evidence: ${missing.filter(withEvidence).length}); top: ${missing.slice(0, 25).join(', ')}`);
console.log(`with pronominal senses: ${Object.values(out).filter((g) => g.enPron.length).length}, alt-of: ${Object.values(out).filter((g) => g.alt).length}`);

// A readable sample for review: the 150 most frequent verbs.
const top = Object.keys(out).filter((l) => ranking[l]?.score > 0).sort((a, b) => rankOf(a) - rankOf(b)).slice(0, 150);
writeFileSync('data/glosses-sample.md', `# Meanings of the 150 most frequent verbs\n\nGenerated by \`pipeline/05-glosses.mjs\`. Full data: \`app/data/verbs.json\`.\n\n`
  + top.map((l) => {
    const g = out[l];
    let s = `**${l}** (#${rankOf(l)}${g.alt ? `, = ${g.alt}` : ''}): ${g.en.join(' · ')}`;
    if (g.enPron.length) s += `<br>&nbsp;&nbsp;*${l.replace(/(ar|er|ir|ír)$/, '$1se')}:* ${g.enPron.join(' · ')}`;
    return s;
  }).join('\n\n') + '\n');
