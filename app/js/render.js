// Rendering: search results, verb details and the conjugation table (DOM, no framework).
import { attachClitics } from './lib/spanish.js';
import { irregularity } from './lib/irregular.js';
import { DISPLAY_GROUPS, COMPOUND, REFLEXIVE, IMP_REFLEXIVE, tenseInfo, personLabel } from './lib/tenses.js';
import { guideHref } from './lib/guide.js';

/** URL hash for a query and an optional selected verb: "#hubiera+dicho/decir". */
export function hashFor(query, lemma) {
  return '#' + encodeURIComponent(query.trim()).replace(/%20/g, '+') + (lemma ? '/' + encodeURIComponent(lemma) : '');
}

/** Tiny element builder: h('p', { class: 'x' }, 'text', child, ...). */
export function h(tag, attrs, ...children) {
  const el = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs || {})) {
    if (v == null || v === false) continue;
    if (k.startsWith('on')) el.addEventListener(k.slice(2), v);
    else el.setAttribute(k, v === true ? '' : v);
  }
  for (const c of children.flat(Infinity)) if (c != null && c !== false) el.append(c);
  return el;
}

const IRR_LABEL = ['regular', 'spelling changes', 'irregular'];
const pronominal = (lemma) => (/se$/.test(lemma) ? lemma : lemma.replace(/(ar|er|ir|ír)$/, '$1se'));

// ---- describing a match ----

/** How the typed word breaks down: "di + me + lo", "me + levanto", "hubiera + dicho". */
function breakdown(m) {
  if (m.clitics.length) return [m.f, ...m.clitics].join(' + ');
  if (m.proclitics.length) return [...m.proclitics, m.f].join(' + ');
  if (m.f.includes(' ')) return m.f.split(' ').join(' + ');
  return null;
}
function describeMatch(m) {
  const info = tenseInfo(m.t);
  const p = personLabel(m.t, m.s);
  return {
    en: info.en + (p ? ` · ${p.en}` : ''),
    es: info.es + (p ? ` · ${p.es}` : ''),
  };
}

// ---- table ----

/** The forms shown in one cell: [{ text, bare, level, note }]. */
function cellForms(verb, t, s, pron, db) {
  const lemma = verb.lemma;
  const notes = verb.notes || {};
  if (COMPOUND[t]) {
    const haber = db.verbs[db.haber].forms[COMPOUND[t].haber][s][0];
    return verb.forms.part[0].map((p) => ({
      text: (pron ? REFLEXIVE[s] + ' ' : '') + `${haber} ${p}`,
      key: `${haber} ${p}`,
      level: irregularity(lemma, 'part', 0, p),
    }));
  }
  if (t === 'impneg') {
    return verb.forms.psub[s].map((f) => ({
      text: 'no ' + (pron ? IMP_REFLEXIVE[s] + ' ' : '') + f,
      key: f,
      level: irregularity(lemma, 'psub', s, f),
    }));
  }
  return (verb.forms[t][s] || []).map((f) => {
    let text = f;
    if (pron) {
      if (t === 'imp') text = attachClitics(f, [IMP_REFLEXIVE[s]]);
      else if (t === 'inf' || t === 'ger') text = attachClitics(f, ['se']);
      else if (t !== 'part') text = REFLEXIVE[s] + ' ' + f;
    }
    return { text, key: f, level: irregularity(lemma, t, s, f), note: notes[`${t}.${s}.${f}`] };
  });
}

function tenseCard(verb, t, pron, db, hits) {
  const info = tenseInfo(t);
  const rows = [];
  for (let s = 0; s < info.slots; s++) {
    if ((t === 'imp' || t === 'impneg') && s === 0) continue;
    const forms = cellForms(verb, t, s, pron, db);
    const p = personLabel(t, s);
    const hit = hits.some((m) => m.t === t && m.s === s);
    const cells = forms.length
      ? forms.map((f, i) => [
        i ? h('span', { class: 'or' }, ' / ') : null,
        h('a', {
          href: hashFor(f.text),
          class: ['form', f.level ? `irr${f.level}` : '', hits.some((m) => m.t === t && m.s === s && m.f === f.key) ? 'hit' : ''].join(' ').trim(),
          title: f.note || (f.level ? IRR_LABEL[f.level] : null),
        }, f.text, f.note ? h('sup', {}, '*') : null),
      ])
      : [h('span', { class: 'none', title: 'this form does not exist (defective verb)' }, '—')];
    rows.push(h('tr', { class: hit ? 'hit-row' : null },
      // a break opportunity after each slash, so 'ellos/ellas/ustedes' can wrap and keep the column narrow
      p ? h('th', { scope: 'row', title: p.en }, p.es.replace(/\//g, '/\u200b')) : null,
      h('td', { colspan: p ? null : 2 }, cells)));
  }
  return h('section', { class: 'tense' + (hits.some((m) => m.t === t) ? ' has-hit' : ''), id: `t-${t}` },
    h('h3', {}, info.en, h('small', { lang: 'es' }, info.es),
      h('a', { class: 'guide-link', href: guideHref(t), 'aria-label': `When to use it: ${info.en}` }, '?')),
    h('table', {}, h('tbody', {}, rows)));
}

function conjugationTable(verb, pron, db, hits) {
  return h('div', { class: 'groups' }, DISPLAY_GROUPS.map((g) => h('section', { class: `group group-${g.id}` },
    h('h2', {}, g.en, h('small', { lang: 'es' }, g.es)),
    h('div', { class: 'tenses' }, g.tenses.map((t) => tenseCard(verb, t, pron, db, hits))))));
}

// ---- verb detail ----

function meanings(title, list) {
  if (!list || !list.length) return null;
  return h('div', { class: 'meaning' }, h('h3', { lang: 'es' }, title), h('ol', {}, list.map((g) => h('li', {}, g))));
}

function detail(result, query, db) {
  const verb = result.verb;
  const hits = result.matches;
  let pron = verb.pron === 2 || result.reflexive;
  const name = verb.pron === 2 ? verb.lemma : pron ? pronominal(verb.lemma) : verb.lemma;

  const matchList = h('ul', { class: 'matches' }, hits.map((m) => {
    const d = describeMatch(m);
    const parts = breakdown(m);
    return h('li', {},
      parts ? h('span', { class: 'parts', lang: 'es' }, parts) : null,
      h('span', { class: 'what' }, d.en),
      h('span', { class: 'what-es', lang: 'es' }, d.es),
      h('a', { class: 'when', href: guideHref(m.t) }, 'When is it used?'));
  }));

  const enPron = verb.glossesPron?.en;
  const blocks = verb.pron === 2
    ? [meanings(verb.lemma, verb.glosses.en)]
    : [meanings(verb.lemma, verb.glosses.en), meanings(pronominal(verb.lemma), enPron)];
  if (pron && verb.pron === 1) blocks.reverse();

  const tableHolder = h('div', { class: 'table-holder' });
  const drawTable = () => tableHolder.replaceChildren(conjugationTable(verb, pron, db, hits));
  drawTable();

  let toggle = null;
  if (verb.pron === 1) {
    const btn = (on, label) => h('button', {
      type: 'button', 'aria-pressed': String(pron === on), lang: 'es',
      onclick: (e) => {
        pron = on;
        toggle.querySelectorAll('button').forEach((b) => b.setAttribute('aria-pressed', String(b === e.currentTarget)));
        drawTable();
      },
    }, label);
    toggle = h('div', { class: 'toggle', role: 'group', 'aria-label': 'Show the table' },
      btn(false, verb.lemma), btn(true, pronominal(verb.lemma)));
  }

  return h('article', { class: 'verb' },
    h('header', { class: 'verb-head' },
      h('h1', { lang: 'es' }, name),
      h('div', { class: 'badges' },
        h('span', { class: `badge irr-badge-${verb.irr}` }, IRR_LABEL[verb.irr]),
        h('span', { class: 'badge', title: verb.rank ? 'frequency rank in news, web and film subtitles' : 'not found in the corpora' },
          verb.rank ? `#${verb.rank.toLocaleString('en')} most used` : 'rare'))),
    matchList,
    verb.alt ? h('p', { class: 'alt' }, 'Also spelled ', h('a', { href: hashFor(verb.alt), lang: 'es' }, verb.alt), '.') : null,
    h('div', { class: 'meanings' }, blocks),
    h('div', { class: 'table-bar' },
      toggle,
      h('p', { class: 'legend' },
        h('span', { class: 'form irr2' }, 'irregular'), ' ',
        h('span', { class: 'form irr1' }, 'spelling change'), ' ',
        h('span', { class: 'form hit' }, 'your form'))),
    tableHolder,
    verb.notes ? h('p', { class: 'notes' }, Object.entries(verb.notes).map(([k, n]) => h('span', {}, `* ${k.split('.')[2]}: ${n}`))) : null);
}

// ---- results ----

export function renderResults(result, lemma, db) {
  const frag = document.createDocumentFragment();
  if (result.kind === 'empty') return frag;
  if (result.kind === 'none') {
    frag.append(h('section', { class: 'nothing' },
      h('p', {}, 'No verb form matches ', h('strong', { lang: 'es' }, result.query), '.'),
      result.suggestions.length
        ? h('p', {}, 'Did you mean ', result.suggestions.map((s, i) => [
          i ? ', ' : '',
          h('a', { href: hashFor(s.form), lang: 'es' }, s.form), h('span', { class: 'sugg-verb' }, ` (${s.lemma})`)]), '?')
        : null));
    return frag;
  }
  const selected = result.results.find((r) => r.verb.lemma === lemma) || result.results[0];
  if (result.results.length > 1) {
    frag.append(h('nav', { class: 'choices', 'aria-label': 'Matching verbs' },
      h('p', {}, `${result.results.length} verbs have this form:`),
      h('ul', {}, result.results.map((r) => {
        const d = describeMatch(r.matches[0]);
        return h('li', {}, h('a', {
          href: hashFor(result.query, r.verb.lemma),
          'aria-current': r === selected ? 'true' : null,
        }, h('strong', { lang: 'es' }, r.verb.lemma), h('span', {}, d.en), h('span', { class: 'gloss' }, r.verb.glosses.en[0] || r.verb.glossesPron?.en[0] || '')));
      }))));
  }
  frag.append(detail(selected, result.query, db));
  return frag;
}
