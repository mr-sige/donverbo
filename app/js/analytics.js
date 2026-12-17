// Vercel Web Analytics: anonymous page-view counts, no cookies.
// Only on the Vercel site; GitHub Pages and localhost load nothing.
// The URL is sent without its #hash, so the words people look up never leave the browser.
(function () {
  var host = location.hostname;
  if (host === 'localhost' || host === '127.0.0.1' || /\.github\.io$/.test(host)) return;
  window.va = window.va || function () { (window.vaq = window.vaq || []).push(arguments); };
  window.va('beforeSend', function (event) {
    event.url = event.url.split('#')[0];
    return event;
  });
  var s = document.createElement('script');
  s.defer = true;
  s.src = '/_vercel/insights/script.js';
  document.head.appendChild(s);
})();
