// The theme button in every page's header: opens a small panel with all the color themes.
// The panel stays open after a tap, so the themes can be flipped through on the page being read.
import { h } from './lib/dom.js';
import { THEMES } from './lib/themes.js';

const theme = window.donverboTheme;

const choices = THEMES.map((t) => h('button', {
  type: 'button', 'data-theme': t.id, onclick: () => theme.set(t.id),
}, t.name));
const panel = h('div', { class: 'switch-panel', id: 'switch-panel', role: 'group', 'aria-label': 'Color theme', hidden: true }, choices);
const button = h('button', {
  type: 'button', class: 'switch-button', 'aria-label': 'Color theme', 'aria-expanded': 'false', 'aria-controls': 'switch-panel',
  onclick: () => open(panel.hidden),
}, h('span', { 'aria-hidden': 'true' }));
export const switcher = h('div', { class: 'switch' }, button, panel);

function open(yes) {
  panel.hidden = !yes;
  button.setAttribute('aria-expanded', yes);
}
function sync() {
  for (const b of choices) b.setAttribute('aria-pressed', b.dataset.theme === theme.get());
}

// pointerdown: iPhones send no click for a tap on plain text.
document.addEventListener('pointerdown', (e) => {
  if (!switcher.contains(e.target)) open(false);
});
document.addEventListener('keydown', (e) => {
  if (e.key !== 'Escape' || panel.hidden) return;
  open(false);
  button.focus();
});
window.addEventListener('themechange', sync);
sync();
document.querySelector('.top').append(switcher);
