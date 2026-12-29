// The tense guide page (tenses.html): one collapsible card per tense. "#pret" opens that tense.
import { h } from './lib/dom.js';
import { hashFor } from './render.js';
import { irregularity } from './lib/irregular.js';
import { COMPOUND, tenseInfo, personLabel } from './lib/tenses.js';
import { GUIDE, guideEntry, guideHref, regularForms, irregularForms } from './lib/guide.js';

const lookup = (form, text = form, cls = 'form') => h('a', { href: './' + hashFor(form), class: cls }, text);

/** "Ayer *hablé* con Ana." → text with the marked form as a link to its lookup. */
function sentence(es) {
  return es.split('*').map((part, i) => (i % 2 ? lookup(part, part, 'mark') : part));
}
function examples(list) {
  return h('ul', { class: 'ex' }, list.map(([es, en]) => h('li', {},
    h('span', { lang: 'es' }, sentence(es)), h('span', { class: 'en' }, en))));
}

/** Irregularity of a model form; for compound and negative forms only the verb itself counts. */
function level(entry, slot, form) {
  const word = form.split(' ').pop();
  if (COMPOUND[entry.t]) return irregularity(entry.irr.lemma, 'part', 0, word);
  return irregularity(entry.irr.lemma, entry.t === 'impneg' ? 'psub' : entry.t, slot, word);
}

function modelTable(entry) {
  const regular = regularForms('hablar', entry.t);
  const irregular = irregularForms(entry);
  const head = (label, lemma) => h('th', { scope: 'col' }, h('span', { lang: 'es' }, lemma), h('small', {}, label));
  const hasPersons = !!personLabel(entry.t, 1);
  return h('table', { class: 'model' },
    h('thead', {}, h('tr', {}, hasPersons ? h('td', {}) : null, head('regular', 'hablar'), head('irregular', entry.irr.lemma))),
    h('tbody', {}, regular.map((f, s) => f && h('tr', {},
      hasPersons ? h('th', { scope: 'row', lang: entry.t === 'part' ? null : 'es' }, personLabel(entry.t, s).es.replace(/\//g, '/\u200b')) : null,
      h('td', { lang: 'es' }, lookup(f)),
      h('td', { lang: 'es' }, lookup(irregular[s], irregular[s], `form irr${level(entry, s, irregular[s])}`))))));
}

function otherRegular(entry) {
  return h('dl', { class: 'other' }, ['comer', 'vivir'].map((lemma) => {
    const forms = regularForms(lemma, entry.t).filter(Boolean);
    // in compound tenses only haber changes, and the table above shows it
    const text = COMPOUND[entry.t] ? `${forms[0]}, ${forms[1]}…` : forms.join(', ');
    return h('div', {},
      h('dt', {}, h('span', { lang: 'es' }, lemma), h('small', {}, `regular -${lemma.slice(-2)} verb`)),
      h('dd', { lang: 'es' }, text));
  }));
}

function card(entry) {
  const info = tenseInfo(entry.t);
  // "-ra" and "-se" are explained together, so the title leaves the ending out
  const name = (s) => (entry.covers ? s.replace(/ \(-ra\)$/, '') : s);
  const sample = (entry.irr ? [regularForms('hablar', entry.t), irregularForms(entry)] : [['hablar']])
    .map((forms) => forms.find(Boolean)).join(' · ');
  return h('details', { class: 'tense guide-card', id: entry.t },
    h('summary', {},
      h('h3', {}, name(info.en), h('small', { lang: 'es' }, name(info.es))),
      h('p', { class: 'gist' }, entry.gist),
      h('p', { class: 'sample', lang: 'es' }, sample)),
    h('div', { class: 'guide-body' },
      h('h4', {}, 'When to use it'),
      entry.uses.map((u) => h('div', { class: 'use' }, h('p', {}, u.when), examples(u.ex))),
      entry.signals ? h('p', { class: 'signals' }, 'Often with: ', h('span', { lang: 'es' }, entry.signals)) : null,
      (entry.compare || []).map((c) => h('div', { class: 'compare' },
        h('h4', {}, 'Compare: ', h('a', { href: guideHref(c.with) }, tenseInfo(c.with).en)),
        h('p', {}, c.text), examples(c.ex))),
      h('h4', {}, 'How it looks'),
      entry.irr ? modelTable(entry) : null,
      otherRegular(entry),
      entry.more ? h('p', { class: 'more' }, 'Also irregular: ', entry.more.map(([f, lemma], i) => [
        i ? ', ' : '', h('span', { lang: 'es' }, lookup(f, f, 'form irr2'), ` (${lemma})`)])) : null,
      entry.note ? h('p', { class: 'guide-note' }, entry.note) : null));
}

document.getElementById('guide').append(...GUIDE.map((g) => h('section', { class: 'group' },
  h('h2', {}, g.title),
  g.intro ? h('p', { class: 'group-intro' }, g.intro) : null,
  h('div', { class: 'guide-cards' }, g.entries.map(card)))));

// ---- URL hash ⇄ open card ----

function openFromHash() {
  const entry = guideEntry(location.hash.slice(1));
  if (!entry) return;
  const el = document.getElementById(entry.t);
  el.open = true;
  el.scrollIntoView();
}
openFromHash();
window.addEventListener('hashchange', openFromHash);

// Remember the card opened last, so Back from a looked-up form returns to it.
document.getElementById('guide').addEventListener('click', (e) => {
  const el = e.target.closest('summary')?.parentElement;
  if (el && !el.open) history.replaceState(null, '', '#' + el.id);
});

// Coming from a looked-up word, "Back to search" returns to that word (the home-screen app has no
// back button). The word itself is not in the referrer, only that the previous page was the search.
document.querySelector('.back').addEventListener('click', (e) => {
  const home = new URL('./', location.href).href;
  if (cameFromSearch && document.referrer.replace(/index\.html$/, '') === home) {
    e.preventDefault();
    history.back();
  }
});
// Following a "Compare" link adds a history entry on this page; then Back would not leave the guide.
let cameFromSearch = true;
window.addEventListener('hashchange', () => (cameFromSearch = false));
