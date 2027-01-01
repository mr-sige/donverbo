// DonVerbo practice page: setup → ten questions → summary. The questions come from quiz.js.
// practice.html#venir practices one verb. (After the #, so analytics never sees the verb.)
import { decodeData } from './lib/data.js';
import { h } from './lib/dom.js';
import { switcher } from './switcher.js';
import { PERSONS, IMP_PERSONS, tenseInfo } from './lib/tenses.js';
import {
  QUIZ_TENSES, DEFAULT_TENSES, SIZES, ROUND, cleanSettings, createQuizDB, itemKey, pool, missedIn, newRound,
  recognizeQuestion, checkRecognize, checkProduce,
} from './quiz.js';

const top = document.getElementById('top');
const main = document.getElementById('main');
const homeHeader = [...top.childNodes];
let db = null;
let only = null; // index of the one verb to practice, or null

// ---- saved on this device only ----

const STORE = 'donverbo.practice';
const MAX_MISSED = 300;
function load() {
  try {
    return JSON.parse(localStorage.getItem(STORE)) || {};
  } catch {
    return {}; // storage blocked or damaged: start fresh
  }
}
const saved = load();
const settings = cleanSettings(saved.settings);
let missed = Array.isArray(saved.missed) ? saved.missed.filter((k) => typeof k === 'string') : [];
function save() {
  try {
    localStorage.setItem(STORE, JSON.stringify({ settings, missed }));
  } catch {
    // storage blocked or full: practice still works, it just does not remember
  }
}

// ---- wording ----

const SHORT_ES = (t) => tenseInfo(t).es.replace(/^pretérito /, '').replace(' compuesto', t === 'perf' ? '' : ' compuesto');
const person = (t, s) => (t === 'imp' || t === 'impneg' ? IMP_PERSONS[s] : PERSONS[s]);
const noBreak = (label) => label.replace('(-', '(\u2011'); // keeps "(-ra)" on one line
const breakable = (label) => label.replace(/\//g, '/\u200b');
const describe = ({ t, s }) => `${tenseInfo(t).en}, ${person(t, s)}`;
const gloss = (verb) => (verb.pron === 2 ? null : verb.glosses.en[0]) || verb.glossesPron?.en[0] || verb.glosses.en[0] || '';
const es = (text) => h('span', { lang: 'es' }, text);

// ---- screens ----

function show(header, view, cls) {
  top.replaceChildren(...header.filter((el) => el !== switcher), switcher);
  main.className = cls;
  main.replaceChildren(...view.filter(Boolean));
  window.scrollTo(0, 0);
}

function option(label, sub, on, pick, extra = {}) {
  return h('button', { type: 'button', class: 'opt', 'aria-pressed': String(on), onclick: pick, ...extra },
    label, sub ? h('small', { lang: 'es' }, sub) : null);
}
const group = (title, cols, children) => h('section', { class: 'opts', role: 'group', 'aria-label': title },
  h('h2', {}, title), h('div', { class: `grid cols-${cols}` }, children));

// ---- setup ----

let allTenses = false;

function setup() {
  const set = (change) => () => {
    Object.assign(settings, change);
    save();
    const y = window.scrollY;
    const index = [...main.querySelectorAll('button, input')].indexOf(document.activeElement);
    setup();
    window.scrollTo(0, y);
    main.querySelectorAll('button, input')[index]?.focus({ preventScroll: true });
  };
  const mode = (id, label, example, sub) => h('button', { type: 'button', class: 'mode', 'aria-pressed': String(settings.mode === id), onclick: set({ mode: id }) },
    h('strong', {}, label), h('span', { class: 'example', lang: 'es' }, example), h('span', {}, sub));

  const listed = QUIZ_TENSES.filter((t) => allTenses || DEFAULT_TENSES.includes(t) || settings.tenses.includes(t));
  const hidden = QUIZ_TENSES.length - listed.length;
  const toggleTense = (t) => (settings.tenses.includes(t)
    ? settings.tenses.filter((x) => x !== t)
    : QUIZ_TENSES.filter((x) => x === t || settings.tenses.includes(x)));
  const tenses = listed.map((t) => option(noBreak(tenseInfo(t).en), noBreak(SHORT_ES(t)), settings.tenses.includes(t), set({ tenses: toggleTense(t) })));
  if (hidden || allTenses) {
    tenses.push(h('button', { type: 'button', class: 'opt', 'aria-expanded': String(allTenses), onclick: () => { allTenses = !allTenses; set({})(); } },
      allTenses ? 'Show fewer' : `+ ${hidden} more`));
  }

  const items = pool(db, settings, only);
  const again = Math.min(3, missedIn(db, settings, items, missed).length);
  let note = `${ROUND} questions${again ? `, starting with ${again} you missed before` : ''}.`;
  if (!settings.tenses.length) note = 'Pick at least one tense.';
  else if (only != null && items.length < ROUND) note = 'A short round: every form of this verb in these tenses.';

  show(homeHeader, [
    only != null ? h('p', { class: 'only' }, 'Only ', h('strong', { lang: 'es' }, db.verbs[only].lemma), ' ',
      h('a', { href: 'practice.html', onclick: allVerbs }, 'Practice all verbs')) : null,
    h('div', { class: 'modes', role: 'group', 'aria-label': 'Exercise' },
      mode('recognize', 'Recognize', 'tuvieron → ?', only != null ? 'Tap the tense and person' : 'Tap the verb, tense and person'),
      mode('produce', 'Produce', 'tener → ?', 'Type the form yourself')),
    group('Tenses', 3, tenses),
    only == null ? group('Most used verbs', 3, SIZES.map((n) => option(`Top ${n}`, '', settings.size === n, set({ size: n })))) : null,
    only == null ? group('Which ones', 3, [['all', 'All verbs'], ['regular', 'Regular only'], ['irregular', 'Irregular only']]
      .map(([kind, label]) => option(label, '', settings.kind === kind, set({ kind })))) : null,
    h('label', { class: 'check' },
      h('input', { type: 'checkbox', checked: settings.vosotros, onchange: (e) => set({ vosotros: e.currentTarget.checked })() }),
      h('span', {}, 'Include ', es('vosotros'))),
    h('div', { class: 'bottom-bar' },
      h('p', { class: 'note' }, note),
      h('button', { type: 'button', class: 'primary', disabled: !settings.tenses.length, onclick: () => start() }, 'Start')),
  ], 'setup');
}

function allVerbs(e) {
  e.preventDefault();
  history.replaceState(null, '', location.pathname);
  only = null;
  setup();
}

// ---- a round ----

let round = null;

function start(items = newRound(db, settings, { only, missed })) {
  round = { queue: items.map((item) => ({ item, repeat: false })), i: 0, asked: items.length, right: 0, misses: [] };
  ask();
}

/** Record the answer. A miss comes back once at the end of the round, and in a later round. */
function record(right, yours, answer) {
  const { item, repeat } = round.queue[round.i];
  const key = itemKey(db, settings.mode, item);
  if (right) {
    if (!repeat) {
      round.right++;
      missed = missed.filter((k) => k !== key);
    }
  } else {
    missed = [...missed.filter((k) => k !== key), key].slice(-MAX_MISSED);
    if (!repeat) {
      round.misses.push({ item, yours, answer });
      round.queue.push({ item, repeat: true });
    }
  }
  save();
  return !right && !repeat;
}

function next() {
  round.i++;
  if (round.i < round.queue.length) ask();
  else summary();
}

const nextLabel = () => (round.i + 1 < round.queue.length ? 'Next' : 'Finish');

function progress() {
  const n = round.i + 1;
  const total = round.queue.length;
  return [
    h('button', { type: 'button', class: 'stop', 'aria-label': 'Stop practicing', onclick: setup }, '×'),
    h('div', { class: 'bar', 'aria-hidden': 'true' }, h('div', { style: `width: ${(100 * n) / total}%` })),
    h('span', { class: 'count', 'aria-label': `Question ${n} of ${total}` }, `${n} / ${total}`),
  ];
}

function ask() {
  if (settings.mode === 'produce') askProduce();
  else askRecognize();
}

function feedback(tone, title, lines) {
  return [h('p', { class: `verdict ${tone}` }, title), ...lines.filter(Boolean).map((l, i) => h('p', { class: i ? 'more' : 'answer' }, l))];
}

function askRecognize() {
  const { item, repeat } = round.queue[round.i];
  const q = recognizeQuestion(db, item, settings, { only });
  const verb = db.verbs[item.v];
  const pick = { v: null, t: null, s: null };
  const needed = q.verbs ? ['v', 't', 's'] : ['t', 's'];
  let done = false;

  const buttons = []; // { key, value, el }
  const opt = (key, value, label, sub, lang) => {
    const el = option(label, sub, false, () => {
      if (done) return;
      pick[key] = value;
      for (const b of buttons) if (b.key === key) b.el.setAttribute('aria-pressed', String(b.value === value));
      update();
    }, { lang });
    buttons.push({ key, value, el });
    return el;
  };
  const action = h('button', { type: 'button', class: 'primary', onclick: () => (done ? next() : check()) });
  const result = h('div', { role: 'status' });
  const panel = h('div', { class: 'bottom-bar' }, result, action);
  const update = () => {
    const ready = needed.every((k) => pick[k] != null);
    action.disabled = !ready;
    action.textContent = ready ? 'Check' : 'Pick one from each group';
  };

  function check() {
    done = true;
    const r = checkRecognize(db, q, pick);
    for (const { key, value, el } of buttons) {
      const good = key === 'v' ? value === r.good.v : r.good[key].has(value);
      const mark = good ? 'good' : pick[key] === value ? 'bad' : 'off';
      el.classList.add(mark);
      el.setAttribute('aria-disabled', 'true');
      if (mark !== 'off') el.append(h('span', { class: 'mark' }, h('span', { 'aria-hidden': 'true' }, good ? '✓' : '✕'), h('span', { class: 'visually-hidden' }, good ? ' right' : ' wrong')));
    }
    const yours = [q.verbs ? db.verbs[pick.v].lemma : null, describe(pick)].filter(Boolean).join(', ');
    const back = record(r.right, r.picked || yours, q.form);
    const also = r.also.slice(0, 2).map(describe).join('; ');
    result.replaceChildren(...feedback(r.right ? 'good' : 'bad', r.right ? 'Right' : `${r.hits} of ${r.total} right`, [
      [es(q.form), ': ', es(verb.lemma), gloss(verb) ? `, ${gloss(verb)}` : ''],
      r.right
        ? (also ? `It can also be ${also}. Both count.`.replace('Both', r.also.length > 1 ? 'All' : 'Both') : describe(r.reading))
        : [`${describe(r.reading)}. `, r.picked ? ['Your answer would be ', es(r.picked), '. '] : null, back ? 'This one comes back later.' : null],
    ]));
    panel.classList.add('answered');
    action.textContent = nextLabel();
    action.focus({ preventScroll: true });
  }

  const title = h('h1', { class: 'prompt', lang: 'es', tabindex: '-1' }, q.form);
  show(progress(), [
    repeat ? h('p', { class: 'again' }, 'Once more') : null,
    title,
    q.verbs ? group('Verb', 2, q.verbs.map((v) => opt('v', v, db.verbs[v].lemma, '', 'es'))) : null,
    group('Tense', 3, q.tenses.map((t) => opt('t', t, noBreak(tenseInfo(t).en), noBreak(SHORT_ES(t))))),
    group('Person', 3, q.persons.map((s) => opt('s', s, breakable(PERSONS[s]), '', 'es'))),
    panel,
  ], 'question');
  update();
  title.focus({ preventScroll: true });
}

const TONES = { right: ['good', 'Right'], accent: ['near', 'Almost: check the accent'], wrong: ['bad', 'Not quite'], empty: ['bad', 'The answer'] };

function askProduce() {
  const { item, repeat } = round.queue[round.i];
  const verb = db.verbs[item.v];
  const info = tenseInfo(item.t);
  let done = false;

  const input = h('input', {
    type: 'text', lang: 'es', 'aria-label': 'Your answer', placeholder: item.t === 'impneg' ? 'no …' : 'Type the form',
    autocapitalize: 'off', autocorrect: 'off', autocomplete: 'off', spellcheck: 'false', enterkeyhint: 'go',
    oninput: () => {
      if (done) input.value = typed; // answered: the box stays focused only to keep the keyboard open
      typed = input.value;
      update();
    },
  });
  let typed = '';
  const keep = (e) => e.preventDefault(); // a tap must not take the focus (and close the keyboard)
  const keys = h('div', { class: 'keys' }, ['á', 'é', 'í', 'ó', 'ú', 'ü', 'ñ'].map((c) => h('button', {
    type: 'button', lang: 'es', onpointerdown: keep, onmousedown: keep,
    onclick: () => {
      input.setRangeText(c, input.selectionStart, input.selectionEnd, 'end');
      typed = input.value;
      update();
      input.focus();
    },
  }, c)));
  const action = h('button', { type: 'submit', class: 'primary', onpointerdown: keep, onmousedown: keep });
  const result = h('div', { role: 'status' });
  const update = () => {
    if (done) return;
    action.textContent = typed.trim() ? 'Check' : 'Show the answer';
    action.classList.toggle('plain', !typed.trim());
  };

  const form = h('form', {
    class: 'produce',
    onsubmit: (e) => {
      e.preventDefault();
      if (done) {
        next();
        return;
      }
      done = true;
      const r = checkProduce(db, item, typed);
      const back = record(r.result === 'right', r.typed || '—', r.answer);
      const [tone, title] = TONES[r.result];
      result.replaceChildren(...feedback(tone, title, [
        es(r.answer),
        r.result === 'right' ? describe(item)
          : [r.is ? [es(r.typed), ` is ${describe(r.is)}. `] : null, back ? 'This one comes back later.' : null],
      ]));
      form.classList.add('answered', tone);
      keys.remove();
      action.classList.remove('plain');
      action.textContent = nextLabel();
    },
  }, input, keys, result, action);

  show(progress(), [
    repeat ? h('p', { class: 'again' }, 'Once more') : null,
    h('div', { class: 'verb-line' }, h('h1', { lang: 'es' }, verb.lemma), h('span', {}, gloss(verb))),
    h('div', { class: 'task' }, h('p', {}, info.en, h('small', { lang: 'es' }, info.es)),
      h('p', { class: 'who', lang: 'es' }, breakable(person(item.t, item.s)))),
    form,
  ], 'question');
  update();
  input.focus({ preventScroll: true }); // inside the tap on Start or Next, so the iPhone keyboard opens
}

// ---- summary ----

function summary() {
  const { misses, right, asked } = round;
  const tenses = new Set(misses.map((m) => m.item.t));
  let line = '';
  if (!misses.length) line = 'No mistakes.';
  else if (misses.length > 1 && tenses.size === 1) line = `${misses.length === 2 ? 'Both' : `All ${misses.length}`} misses: ${tenseInfo([...tenses][0]).en}.`;
  const title = h('h1', { tabindex: '-1' }, 'Round done');
  show([homeHeader.find((n) => n.nodeName === 'A'), title], [
    h('div', { class: 'score' }, h('strong', {}, `${right}/${asked}`), line ? h('p', {}, line) : null),
    misses.length ? h('section', { class: 'to-repeat' }, h('h2', {}, 'To repeat'), h('ul', {}, misses.map((m) => {
      const { lemma } = db.verbs[m.item.v];
      return h('li', {},
        h('div', {}, h('a', { lang: 'es', href: `./#${encodeURIComponent(m.answer).replace(/%20/g, '+')}/${encodeURIComponent(lemma)}` }, m.answer), h('span', {}, 'you: ', es(m.yours))),
        h('p', {}, es(lemma), `, ${describe(m.item)}`));
    }))) : null,
    h('div', { class: 'bottom-bar' },
      misses.length ? h('button', { type: 'button', class: 'primary', onclick: () => start(misses.map((m) => m.item)) }, misses.length > 1 ? `Repeat these ${misses.length}` : 'Repeat this one') : null,
      h('button', { type: 'button', class: misses.length ? 'primary plain' : 'primary', onclick: () => start() }, 'New round'),
      h('button', { type: 'button', class: 'link', onclick: setup }, 'Change settings')),
  ], 'summary');
  title.focus({ preventScroll: true });
}

// ---- start ----

function readHash() {
  let lemma = location.hash.slice(1);
  try {
    lemma = decodeURIComponent(lemma);
  } catch {
    // a malformed link: practice all verbs
  }
  only = db.byLemma.get(lemma) ?? null;
}

window.addEventListener('hashchange', () => {
  if (!db) return;
  readHash();
  setup();
});

fetch('data/verbs.json')
  .then((r) => {
    if (!r.ok) throw new Error(`HTTP ${r.status}`);
    return r.json();
  })
  .then((json) => {
    db = createQuizDB(decodeData(json));
    readHash();
    setup();
  })
  .catch((err) => {
    main.replaceChildren(h('p', {}, 'Could not load the verb data. Check the connection and reload.'));
    console.error(err);
  });

if ('serviceWorker' in navigator && (location.protocol === 'https:' || location.hostname === 'localhost')) {
  navigator.serviceWorker.register('sw.js').catch((err) => console.warn('Service worker:', err));
}
