/* A/B test: burnercard.in home page (A) vs /v2/ (B). BUR-135. B moved from /v2-chat-option/ to /v2/ on 31 Dec 2026 (BUR-162).
 *
 * - New visitors to the home page are split 50/50 and remembered in localStorage,
 *   so each person sees the same version on every visit.
 * - ?v=a or ?v=b forces a version (for checking); the choice is remembered.
 * - Search-engine bots and other crawlers are never redirected.
 * - After AB_END, nobody is redirected and everyone sees A.
 * - Sign-ups are tagged with the version in the sheet's "page" column.
 * - Visits are counted through ANALYTICS below. Until it's set, nothing is sent.
 */
(function () {
  var AB_END = '2027-01-13T21:00:00+05:30'; // started 30 Dec 2026 ~20:35 IST; runs 14 days
  var ANALYTICS = { provider: null, id: null }; // e.g. { provider: 'plausible', id: 'burnercard.in' } or { provider: 'ga4', id: 'G-XXXXXXX' }

  var KEY = 'bc_ab';
  var running = Date.now() < Date.parse(AB_END);
  var bot = /bot|crawl|spider|slurp|facebookexternalhit|preview|lighthouse|headless/i.test(navigator.userAgent || '');
  var onB = /^\/v2(-chat-option)?(\/|$)/.test(location.pathname); // /v2-chat-option/ is now a redirect to /v2/

  function get() { try { return localStorage.getItem(KEY); } catch (e) { return null; } }
  function set(v) { try { localStorage.setItem(KEY, v); } catch (e) {} }

  var v = get();
  var forced = /[?&]v=(a|b)(&|$)/i.exec(location.search);
  if (forced) { v = forced[1].toUpperCase(); set(v); }
  if (v !== 'A' && v !== 'B') v = null;

  if (!onB && !v && running && !bot) { v = Math.random() < 0.5 ? 'A' : 'B'; set(v); }

  // Which version this page view counts as. "direct" = someone opened v2 by link, outside the test.
  var counted = !running || bot ? 'none' : onB ? (v === 'B' ? 'B' : 'direct') : (v === 'A' ? 'A' : 'none');
  window.BC_AB = { variant: counted, tag: counted === 'A' || counted === 'B' ? ' · AB test ' + counted : '' };

  if (!onB && v === 'B' && running && !bot) {
    var q = location.search.replace(/([?&])v=(a|b)(&|$)/i, '$1').replace(/[?&]$/, '');
    location.replace('/v2/' + q + location.hash);
    return;
  }

  // ---- visit + sign-up counting (no-op until ANALYTICS is set) ----
  var queue = [];
  window.bcTrack = function (name) { queue.push(name); flush(); };
  var ready = false;
  function flush() {
    if (!ready) return;
    while (queue.length) send(queue.shift());
  }
  function send(name) {
    var props = { variant: window.BC_AB.variant };
    if (ANALYTICS.provider === 'plausible' && window.plausible) window.plausible(name, { props: props });
    if (ANALYTICS.provider === 'ga4' && window.gtag) window.gtag('event', name, props);
  }
  if (ANALYTICS.provider && ANALYTICS.id && counted !== 'none') {
    var s = document.createElement('script');
    s.async = true;
    if (ANALYTICS.provider === 'plausible') {
      window.plausible = window.plausible || function () { (window.plausible.q = window.plausible.q || []).push(arguments); };
      s.setAttribute('data-domain', ANALYTICS.id);
      s.src = 'https://plausible.io/js/script.manual.js';
    } else if (ANALYTICS.provider === 'ga4') {
      window.dataLayer = window.dataLayer || [];
      window.gtag = function () { window.dataLayer.push(arguments); };
      window.gtag('js', new Date());
      window.gtag('config', ANALYTICS.id, { send_page_view: false });
      s.src = 'https://www.googletagmanager.com/gtag/js?id=' + encodeURIComponent(ANALYTICS.id);
    }
    document.head.appendChild(s);
    ready = true;
  }
  if (counted === 'A' || counted === 'B') window.bcTrack('ab_view');
})();
