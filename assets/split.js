/* A/B split, BUR-152. Source of the snippet inlined at the top of <head> in /index.html (page "old")
   and /chat/index.html (page "chat"). Edit here, then run: node tools/inline-split.mjs
   - 50/50 at random on first visit, sticky per browser (cookie + localStorage, 1 year).
   - ?v=old / ?v=chat forces a variant and makes it sticky (ads and QA).
   - The variant recorded is always the page the visitor actually sees.
   - Runs before any CSS or body, so the wrong page is never painted. */
(function (P) {
  var K = 'bc_v', d = document, l = location, v, src, q = null;
  try { q = new URLSearchParams(l.search); } catch (e) {}
  var o = q && q.get('v');
  function get() {
    var m = d.cookie.match(/(?:^|; )bc_v=(old|chat)(?:;|$)/); if (m) return m[1];
    try { var s = localStorage.getItem(K); if (s === 'old' || s === 'chat') return s; } catch (e) {}
    return null;
  }
  function set(x) {
    try { localStorage.setItem(K, x); } catch (e) {}
    d.cookie = 'bc_v=' + x + ';path=/;max-age=31536000;SameSite=Lax' + (l.protocol === 'https:' ? ';Secure' : '');
  }
  function ss(k, x) { try { if (x === undefined) { var r = sessionStorage.getItem(k); sessionStorage.removeItem(k); return r; } sessionStorage.setItem(k, x); } catch (e) { return null; } }
  if (o === 'old' || o === 'chat') { v = o; src = 'override'; set(v); ss('bc_vsrc'); }
  else {
    v = get(); src = ss('bc_vsrc') || 'sticky';
    if (!v) {
      if (P === 'chat') { v = 'chat'; src = 'direct'; }
      else { v = Math.random() < 0.5 ? 'old' : 'chat'; src = 'assigned'; }
      set(v);
    } else if (v !== P && src === 'sticky' && P === 'chat') {
      v = 'chat'; src = 'direct';          // someone opened /chat/ directly; keep their sticky variant
    }
  }
  if (v !== P) {
    try { if (d.referrer && d.referrer.indexOf(l.origin) !== 0) sessionStorage.setItem('bc_ref', d.referrer); } catch (e) {}
    ss('bc_vsrc', src);
    d.documentElement.style.visibility = 'hidden';
    setTimeout(function () { d.documentElement.style.visibility = ''; }, 4000);
    l.replace((P === 'old' ? 'chat/' : '../') + l.search + l.hash);
    return;
  }
  window.BC_VARIANT = P; window.BC_VARIANT_SOURCE = src;
})
