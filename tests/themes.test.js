// The color themes: each one is complete and readable (WCAG contrast).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { THEMES } from '../app/js/lib/themes.js';

const css = readFileSync(new URL('../app/css/style.css', import.meta.url), 'utf8');

function colors(id) {
  const block = css.match(new RegExp(`\\[data-theme='${id}'\\] \\{([^}]*)\\}`));
  assert.ok(block, `${id} has no colors in style.css`);
  return Object.fromEntries([...block[1].matchAll(/--([\w-]+): (#[0-9a-f]{6});/g)].map((m) => [m[1], m[2]]));
}

function luminance(hex) {
  const [r, g, b] = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255)
    .map((c) => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4));
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}
function contrast(a, b) {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (hi + 0.05) / (lo + 0.05);
}

for (const { id } of THEMES) {
  test(`theme ${id} is complete and readable`, () => {
    const c = colors(id);
    assert.deepEqual(Object.keys(c), Object.keys(colors('neon')));
    const check = (fg, bg, min) => {
      const ratio = contrast(c[fg], c[bg]);
      assert.ok(ratio >= min, `${id}: ${fg} on ${bg} is ${ratio.toFixed(2)}, needs ${min}`);
    };
    for (const bg of ['bg', 'panel', 'panel-2']) {
      check('fg', bg, 7);
      for (const fg of ['muted', 'pink', 'teal']) check(fg, bg, 4.5);
    }
    for (const bg of ['fg', 'pink', 'teal', 'yellow']) check('ink', bg, 4.5);
    for (const bg of ['bg', 'panel']) check('border', bg, 3);
  });
}
