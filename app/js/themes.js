// The color themes page (themes.html): every theme shown in its own colors, tap to use it.
import { h } from './lib/dom.js';
import { THEMES } from './lib/themes.js';

const theme = window.donverboTheme;

const sample = () => h('span', { class: 'show' },
  h('span', { class: 'verb-name', lang: 'es' }, 'tener'),
  h('span', { lang: 'es' }, 'Ayer ', h('span', { class: 'form hit' }, 'tuvieron'), ' suerte.'),
  h('span', { class: 'tr' }, 'They were lucky yesterday.'),
  h('span', { lang: 'es' }, 'tenemos · ', h('span', { class: 'form irr2' }, 'tengo'), ' · ', h('span', { class: 'form irr1' }, 'busqué')));

const buttons = THEMES.map((t) => h('button', {
  type: 'button', class: 'theme', 'data-theme': t.id, onclick: () => { theme.set(t.id); sync(); },
},
h('span', { class: 'name' }, t.name, h('span', { class: 'state' })),
h('span', { class: 'about' }, t.about),
sample()));

function sync() {
  for (const b of buttons) {
    const on = b.dataset.theme === theme.get();
    b.setAttribute('aria-pressed', on);
    b.querySelector('.state').textContent = on ? 'In use' : 'Use';
  }
}

document.getElementById('themes').append(...buttons);
sync();
window.addEventListener('pageshow', sync);
window.addEventListener('storage', sync);
