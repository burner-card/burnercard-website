/* BUR-159 preview switcher. ?bare hides it (for recordings). */
(function () {
  var q = new URLSearchParams(location.search), nav = document.querySelector('[data-pv]');
  if (!nav) return;
  if (q.has('bare')) { document.documentElement.classList.add('pv-bare'); return; }
  var still = nav.querySelector('[data-pv-still]');
  if (q.has('still')) { still.setAttribute('aria-current', 'true'); still.textContent = 'Still ✓'; still.href = '?'; }
  nav.querySelector('[data-pv-replay]').addEventListener('click', function (e) {
    e.preventDefault();
    if ('scrollRestoration' in history) history.scrollRestoration = 'manual';
    window.scrollTo(0, 0);
    if (location.search || location.hash) location.href = location.pathname; else location.reload();
  });
})();
