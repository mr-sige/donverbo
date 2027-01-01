// Applies the saved color theme. A plain script in <head>, after the stylesheet, so that the page
// never shows in the wrong colors first. The colors themselves are in css/style.css.
(function () {
  const KEY = 'donverbo-theme';
  const root = document.documentElement;
  function apply() {
    let name = null;
    try {
      name = localStorage.getItem(KEY);
    } catch {
      // storage is blocked: the default theme
    }
    root.dataset.theme = /^[a-z]+$/.test(name || '') ? name : 'neon';
    const meta = document.querySelector('meta[name="theme-color"]');
    if (meta) meta.content = getComputedStyle(root).getPropertyValue('--bg').trim();
  }
  window.donverboTheme = {
    get: () => root.dataset.theme,
    set(name) {
      try {
        localStorage.setItem(KEY, name);
      } catch {
        root.dataset.theme = name; // at least on this page
        return;
      }
      apply();
    },
  };
  apply();
  // Back to a page kept in memory, or a change in another tab.
  window.addEventListener('pageshow', (e) => e.persisted && apply());
  window.addEventListener('storage', (e) => e.key === KEY && apply());
})();
