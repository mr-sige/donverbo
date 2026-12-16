// Spanish text helpers shared by the build pipeline and the app.
// Pure functions, no dependencies, ES module.

/** Lowercase and strip all diacritics (á→a, ü→u, ñ→n). Used for lenient matching. */
export function fold(s) {
  return s.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '');
}

const ACUTE = { á: 'a', é: 'e', í: 'i', ó: 'o', ú: 'u' };
const ADD_ACUTE = { a: 'á', e: 'é', i: 'í', o: 'ó', u: 'ú' };

/** Remove acute accents only (keeps ñ and ü). */
export function stripAcute(s) {
  return s.replace(/[áéíóú]/g, (c) => ACUTE[c]);
}

const isStrong = (c) => 'aeoáéó'.includes(c) || c === 'í' || c === 'ú';
const isVowelChar = (c) => 'aeiouáéíóúü'.includes(c);

/**
 * Find the vowel nuclei (syllable peaks) of a word.
 * Returns [{start, end}] (end exclusive). Handles diphthongs, hiatus with í/ú,
 * and the silent u in que/qui/gue/gui.
 */
export function nuclei(word) {
  const w = word.toLowerCase();
  const out = [];
  let cur = null;
  for (let i = 0; i < w.length; i++) {
    const c = w[i];
    const silentU = c === 'u' && i > 0 && 'qg'.includes(w[i - 1]) && 'eéií'.includes(w[i + 1] || '');
    if (!isVowelChar(c) || silentU) {
      cur = null;
      continue;
    }
    if (cur) {
      const prev = w[cur.end - 1];
      // two strong vowels, or an accented í/ú next to any vowel, split into separate syllables
      const split = (isStrong(prev) && isStrong(c)) || 'íú'.includes(prev) || 'íú'.includes(c);
      if (!split) {
        cur.end = i + 1;
        continue;
      }
    }
    cur = { start: i, end: i + 1 };
    out.push(cur);
  }
  return out;
}

/** Index (into nuclei()) of the stressed syllable, by written accent or default rules. */
export function stressedNucleus(word) {
  const w = word.toLowerCase();
  const nu = nuclei(w);
  if (nu.length === 0) return -1;
  for (let k = 0; k < nu.length; k++) {
    for (let i = nu[k].start; i < nu[k].end; i++) if ('áéíóú'.includes(w[i])) return k;
  }
  if (nu.length === 1) return 0;
  const last = w[w.length - 1];
  return 'aeiouns'.includes(last) ? nu.length - 2 : nu.length - 1;
}

/** Which character of a nucleus carries the written accent. */
function accentPos(w, n) {
  for (let i = n.start; i < n.end; i++) if ('aeoáéó'.includes(w[i])) return i;
  return n.end - 1; // weak+weak (ui, iu): the second vowel
}

export const CLITICS = ['me', 'te', 'se', 'lo', 'la', 'le', 'nos', 'os', 'los', 'las', 'les'];
// Clitics must appear in this order: se < te/os < me/nos < lo/la/le/los/las/les
const CLITIC_CLASS = { se: 0, te: 1, os: 1, me: 2, nos: 2, lo: 3, la: 3, le: 3, los: 3, las: 3, les: 3 };

export function validCliticSequence(cl) {
  if (cl.length === 0 || cl.length > 3) return false;
  for (let i = 1; i < cl.length; i++) if (CLITIC_CLASS[cl[i]] <= CLITIC_CLASS[cl[i - 1]]) return false;
  return true;
}

/**
 * Attach enclitic pronouns to a host form (infinitive, gerund, affirmative imperative),
 * applying the spelling rules: -mos + nos/se/os drops the s (vamos+nos → vámonos, demos+os → démoos),
 * -d + os drops the d (levantad+os → levantaos, except id+os → idos),
 * and the accent is placed by the standard stress rules (di+me+lo → dímelo, dé+me → deme).
 */
export function attachClitics(host, clitics) {
  const h = host.toLowerCase();
  const stressed = stressedNucleus(h);
  const hostNu = nuclei(h);
  let base = h;
  const first = clitics[0];
  if ((first === 'nos' || first === 'se' || first === 'os') && base.endsWith('mos')) base = base.slice(0, -1);
  else if (first === 'os' && base.endsWith('d') && base !== 'id') base = base.slice(0, -1);

  const plain = stripAcute(base);
  const word = plain + clitics.join('');
  if (stressed < 0) return word;
  const n = hostNu[stressed];
  const after = hostNu.length - 1 - stressed + clitics.length; // syllables after the stress

  const pos = accentPos(word, n);
  let needAccent = after >= 2; // esdrújula / sobresdrújula
  if (!needAccent && 'iu'.includes(word[pos])) {
    // hiatus: a stressed i/u next to a strong vowel keeps its accent (oírlo, vestíos, huíos)
    const before = n.start > 0 ? word[n.start - 1] : '';
    const next = n.end < word.length ? word[n.end] : '';
    if ((before && 'aeo'.includes(before)) || (next && 'aeo'.includes(next))) needAccent = true;
  }
  if (!needAccent) return word;
  return word.slice(0, pos) + (ADD_ACUTE[word[pos]] || word[pos]) + word.slice(pos + 1);
}

/**
 * All ways to split a word into host + 1..3 clitics (valid order only).
 * Returns [{hostRaw, clitics}] where hostRaw is the leftover prefix as typed.
 */
export function cliticSplits(word) {
  const w = word.toLowerCase();
  const out = [];
  const rec = (end, acc) => {
    if (acc.length > 0 && end >= 2) {
      const cl = [...acc].reverse();
      if (validCliticSequence(cl)) out.push({ hostRaw: w.slice(0, end), clitics: cl });
    }
    if (acc.length === 3) return;
    for (const c of CLITICS) {
      if (end - c.length >= 2 && fold(w.slice(end - c.length, end)) === c) rec(end - c.length, [...acc, c]);
    }
  };
  rec(w.length, []);
  return out;
}

/** Candidate host spellings for a split, restoring dropped -s / -d. Returned folded. */
export function hostCandidates({ hostRaw, clitics }) {
  const f = fold(hostRaw);
  const out = [{ key: f, restored: '' }];
  if (clitics[0] === 'nos' || clitics[0] === 'se' || clitics[0] === 'os') out.push({ key: f + 's', restored: 's' });
  if (clitics[0] === 'os') out.push({ key: f + 'd', restored: 'd' });
  return out;
}
