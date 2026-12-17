// DonVerbo app: loads the data, wires the search box to the URL hash, renders results.
import { decodeData } from './lib/data.js';
import { createDB, search, cleanQuery } from './search.js';
import { renderResults, hashFor } from './render.js';

const input = document.getElementById('q');
const clearBtn = document.querySelector('.search .clear');
const syncClear = () => (clearBtn.hidden = !input.value);
const out = document.getElementById('results');
const intro = document.getElementById('intro');
const status = document.getElementById('status');
let db = null;

// ---- URL hash ⇄ state: "#vinieras" or "#fue/ir" (query / selected verb) ----

function readHash() {
  let raw = location.hash.slice(1);
  try {
    raw = decodeURIComponent(raw);
  } catch {
    // a malformed link: use it as it is
  }
  const slash = raw.lastIndexOf('/');
  const lemma = slash > 0 && /^[a-záéíóúüñ]+$/.test(raw.slice(slash + 1)) ? raw.slice(slash + 1) : null;
  const typed = (lemma ? raw.slice(0, slash) : raw).replace(/\+/g, ' ');
  // Text shared from another app (Apple Books adds quotes and an "Excerpt From…" footer)
  const query = cleanQuery(typed);
  if (query !== typed.trim()) history.replaceState(null, '', query ? hashFor(query, lemma) : location.pathname);
  return { query, lemma };
}

// While typing, the current history entry is replaced. Once a query has been on screen for a
// moment it is "settled", and the next edit starts a new entry, so Back returns to it.
let settled = true;
let settleTimer = 0;
function setHash(hash, push) {
  if (hash === location.hash || (hash === '#' && !location.hash)) return;
  const url = hash === '#' ? location.pathname + location.search : hash;
  if (push) history.pushState(null, '', url);
  else history.replaceState(null, '', url);
}

function show({ query, lemma }) {
  intro.hidden = !!query;
  if (!db) return;
  const result = search(db, query);
  out.replaceChildren(renderResults(result, lemma, db));
  document.title = query ? `${query} · DonVerbo` : 'DonVerbo · Spanish verb lookup';
}

input.addEventListener('input', () => {
  syncClear();
  const query = input.value;
  setHash(query.trim() ? hashFor(query) : '#', settled);
  settled = false;
  clearTimeout(settleTimer);
  settleTimer = setTimeout(() => (settled = true), 1200);
  show({ query, lemma: null });
});

document.querySelector('form.search').addEventListener('submit', (e) => {
  e.preventDefault();
  settled = true;
  input.blur(); // close the phone keyboard to reveal the results
});

window.addEventListener('hashchange', () => {
  const state = readHash();
  if (input.value.trim() !== state.query) input.value = state.query;
  syncClear();
  settled = true;
  show(state);
  if (document.activeElement !== input) window.scrollTo({ top: 0 });
});

// The × button empties the box and keeps the keyboard open for the next word.
clearBtn.addEventListener('click', () => {
  input.value = '';
  settled = true; // the cleared state gets its own history entry, so Back returns to the word
  input.dispatchEvent(new Event('input'));
  input.focus();
});

// Keyboard: "/" focuses the search box, Escape clears it.
document.addEventListener('keydown', (e) => {
  if (e.key === '/' && document.activeElement !== input) {
    e.preventDefault();
    input.focus();
    input.select();
  } else if (e.key === 'Escape' && document.activeElement === input && input.value) {
    input.value = '';
    input.dispatchEvent(new Event('input'));
  }
});

// ---- start ----

input.value = readHash().query;
syncClear();
show(readHash());

const t0 = performance.now();
fetch('data/verbs.json')
  .then((r) => {
    if (!r.ok) throw new Error(`HTTP ${r.status}`);
    return r.json();
  })
  .then((json) => {
    db = createDB(decodeData(json));
    status.textContent = `${json.counts.verbs.toLocaleString('en')} verbs`;
    status.title = `Loaded in ${Math.round(performance.now() - t0)} ms · data built ${json.built}`;
    show(readHash());
  })
  .catch((err) => {
    status.textContent = 'Could not load the verb data. Check the connection and reload.';
    console.error(err);
  });

if ('serviceWorker' in navigator && (location.protocol === 'https:' || location.hostname === 'localhost')) {
  navigator.serviceWorker.register('sw.js').catch((err) => console.warn('Service worker:', err));
}
