/* BUR-159 preview copy of v2-chat-option/chat.js, reveal + chips only (unchanged). The waitlist is in form-preview.js. */
(function () {
  var root = document.documentElement;
  var q = new URLSearchParams(location.search);
  var reduce = matchMedia('(prefers-reduced-motion: reduce)').matches || q.has('still');

  /* ---- reveal bubbles and phone notifications as they scroll in ----
     All story text is in the HTML; this only animates it. Fail-safe (BUR-146 §D): when several
     items come into view at once (tall screens, jump links, crawler renderers) they appear together
     with no "typing…" delay, and jumping to a later section reveals everything at once. */
  var items = [].slice.call(document.querySelectorAll('.story .m, .story .o'));
  var queue = Promise.resolve();
  function showAll() { items.forEach(function (el) { el.classList.add('on'); }); }
  if (!reduce && 'IntersectionObserver' in window) {
    root.classList.add('js');
    var io = new IntersectionObserver(function (es) {
      var hits = es.filter(function (e) { return e.isIntersecting; });
      hits.forEach(function (e) { io.unobserve(e.target); });
      if (hits.length > 3) { hits.forEach(function (e) { e.target.classList.add('on'); }); return; }
      hits.forEach(function (e) { reveal(e.target); });
    }, { threshold: 0.2, rootMargin: '0px 0px -8% 0px' });
    items.forEach(function (el) { io.observe(el); });
    var jump = function () { if (/^#(how|control|faq|join)$/.test(location.hash)) { showAll(); io.disconnect(); } };
    addEventListener('hashchange', jump); jump();
  }

  // a Muse bubble shows "typing…" briefly first; everything else just slides in.
  // The typing bubble sits on top of the (still invisible) message, so nothing below moves.
  function reveal(el) {
    queue = queue.then(function () {
      if (el.classList.contains('on') || !el.offsetParent) { el.classList.add('on'); return; }
      if (!el.classList.contains('them')) { el.classList.add('on'); return wait(160); }
      var parent = el.parentNode;
      if (getComputedStyle(parent).position === 'static') parent.style.position = 'relative';
      var t = document.createElement('div');
      t.className = 'm them on';
      t.setAttribute('aria-hidden', 'true');
      t.style.cssText = 'position:absolute;left:' + el.offsetLeft + 'px;top:' + el.offsetTop + 'px;margin:0;pointer-events:none';
      t.innerHTML = '<div class="b typing"><i></i><i></i><i></i></div>';
      parent.appendChild(t);
      return wait(650).then(function () {
        t.remove();
        el.classList.add('on');
        return wait(200);
      });
    });
  }
  function wait(ms) { return new Promise(function (r) { setTimeout(r, ms); }); }

  /* ---- quick-reply chips: reply in the thread, then go to the section ---- */
  var chips = document.querySelector('[data-chips]');
  if (chips) chips.addEventListener('click', function (ev) {
    var btn = ev.target.closest('button[data-go]');
    if (!btn) return;
    var target = document.getElementById(btn.getAttribute('data-go'));
    var me = document.createElement('div');
    me.className = 'm me on';
    me.innerHTML = '<div class="b"></div>';
    me.firstChild.textContent = btn.textContent;
    chips.parentNode.insertBefore(me, chips);
    var heading = target.querySelector('h2') || target;
    setTimeout(function () {
      target.scrollIntoView({ behavior: reduce ? 'auto' : 'smooth', block: 'start' });
      heading.focus({ preventScroll: true });
    }, reduce ? 0 : 250);
  });

})();
