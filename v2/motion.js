/* Burner · The Chat · motion, version A "Real time" (BUR-162; chosen by Ram on 31 Dec 2026).
   Ported from the BUR-159 preview engine (/v2-chat-option-motion/assets/motion.js), A only:
   typing that scales with the message, bubbles that grow from their tail, the apps' hand-offs in order.
   All story text is in the HTML and is never changed. With reduced motion or ?still the <head> boot
   script sets .still and this file only wires the quick replies. Decorative pieces added here (typing
   dots, overlays on the app crops) exist only in the motion version and are aria-hidden. Motion is
   opacity and the translate / scale / rotate properties only, so nothing changes layout.
   chat.js runs the waitlist; it leaves the reveal and the quick replies to this file when it's loaded. */
(function () {
  'use strict';
  window.BC_MOTION = true;
  var root = document.documentElement;
  var still = !root.classList.contains('mo');

  function $(s, c) { return (c || document).querySelector(s); }
  function $$(s, c) { return [].slice.call((c || document).querySelectorAll(s)); }
  function wait(ms) { return new Promise(function (r) { setTimeout(r, ms); }); }
  function clamp(v, a, b) { return v < a ? a : v > b ? b : v; }
  function deco(tag, cls, parent, before) {
    var el = document.createElement(tag);
    el.className = cls; el.setAttribute('aria-hidden', 'true');
    if (parent) parent.insertBefore(el, before || null);
    return el;
  }

  chips();
  sentHook();
  if (still) return;

  splitOtp();
  overlays();
  queueChat();
  revealBelow();
  growConnector();

  /* ---- the OTP the customer types: one span per digit (motion only; the HTML stays "364125") ---- */
  function splitOtp() {
    $$('.story .me .b').forEach(function (b) {
      var t = b.firstChild;
      if (!t || t.nodeType !== 3 || !/^\s*\d{6}\s*$/.test(t.nodeValue)) return;
      var wrap = document.createElement('span');
      wrap.className = 'otp-typed';
      wrap.setAttribute('aria-label', t.nodeValue.trim());
      t.nodeValue.trim().split('').forEach(function (d, i) {
        var s = document.createElement('span'); s.textContent = d; s.style.setProperty('--d', i);
        s.setAttribute('aria-hidden', 'true'); wrap.appendChild(s);
      });
      b.replaceChild(wrap, t);
    });
  }

  /* ---- overlays on the two payment crops, so parts drawn in the image can animate ----
     approved: a cover over "✓ Paid" that fades away + a ring (Paid pops last)
     blocked:  a strike line drawn across ₹640, a cover over "Blocked by your rule" + a red ring
     Positions are percentages of the crop (620×410 / 620×416), which keeps its aspect ratio. */
  function overlays() {
    var ok = $('.story .scr img[src*="txn-approved"]'), no = $('.story .scr img[src*="txn-blocked"]');
    if (ok) { var f = ok.parentNode; deco('span', 'ov ov--cover ov--paid', f); deco('span', 'ov ov--ring ov--paid-ring', f); }
    if (no) { var g = no.parentNode; deco('span', 'ov ov--strike', g); deco('span', 'ov ov--cover ov--pill', g); deco('span', 'ov ov--ring ov--pill-ring', g); }
  }

  /* ================= the chat plays in sequence as it scrolls in ================= */
  function queueChat() {
    var items = $$('.story .m, .story .o, .story [data-chips]');
    var queue = Promise.resolve();
    var status = $('.appbar__who small');
    var statusText = status ? status.textContent : '';
    function showAll() { items.forEach(function (el) { el.classList.add('on', 'now'); }); }

    if (!('IntersectionObserver' in window)) { showAll(); return; }
    var io = new IntersectionObserver(function (es) {
      var hits = es.filter(function (e) { return e.isIntersecting; });
      hits.forEach(function (e) { io.unobserve(e.target); });
      // fail-safe (BUR-146 §D): many items at once (tall screen, jump link, renderer) appear together
      if (hits.length > 3) { hits.forEach(function (e) { e.target.classList.add('on', 'now'); }); return; }
      hits.forEach(function (e) { reveal(e.target); });
    }, { threshold: 0.2, rootMargin: '0px 0px -8% 0px' });
    items.forEach(function (el) { io.observe(el); });
    var jump = function () { if (/^#(how|control|faq|join)$/.test(location.hash)) { showAll(); io.disconnect(); } };
    addEventListener('hashchange', jump); jump();
    // keyboard or Find: when focus lands inside the chat, show it all at once
    $('.story').addEventListener('focusin', function () {
      showAll(); $$('.story .tp').forEach(function (t) { t.remove(); }); io.disconnect();
    });

    // Full timing for someone reading at a normal pace; catches up when the reader scrolls ahead
    // (short holds with a backlog, instant for anything already above the reading area).
    var pending = 0;
    function rush() { return pending > 1; }
    function passed(el) { return el.getBoundingClientRect().top < innerHeight * 0.3; }
    function reveal(el) {
      pending++;
      queue = queue.then(function () {
        pending--;
        if (el.classList.contains('on') || !el.offsetParent) { el.classList.add('on'); return; }
        if (passed(el)) { el.classList.add('on', 'now'); return wait(40); }
        if (el.classList.contains('o')) { el.classList.add('on'); return wait(rush() ? 250 : holdFor(el)); }
        if (!el.classList.contains('them')) {
          el.classList.add('on');
          return wait(rush() ? 120 : $('.otp-typed', el) ? 950 : 280);
        }
        return typing(el);
      });
    }

    // "typing…" sits on top of the still-invisible message, so nothing below moves.
    function typing(el) {
      var len = el.textContent.trim().length;
      var ms = clamp(len * 13, 400, 1100);
      if (rush()) ms = 260;
      var parent = el.parentNode;
      if (getComputedStyle(parent).position === 'static') parent.style.position = 'relative';
      var t = deco('div', 'm them on tp');
      t.style.cssText = 'position:absolute;left:' + el.offsetLeft + 'px;top:' + el.offsetTop + 'px;margin:0;pointer-events:none';
      t.innerHTML = '<div class="b typing"><i></i><i></i><i></i></div>';
      parent.appendChild(t);
      if (status) status.textContent = 'your AI agent · typing…';
      return wait(ms).then(function () {
        t.remove();
        if (status) status.textContent = statusText;
        el.classList.add('on');
        return wait(rush() ? 100 : 300);
      });
    }
    // other-app panels choreograph their insides in CSS; the queue waits so the chat doesn't run ahead
    function holdFor(el) {
      if ($('.note--no', el)) return 2500;
      if ($('.scr', el)) return 1200;
      return 1050; // the SMS: its buzz finishes before "364125" is typed
    }
  }

  /* ================= all: sections below the chat settle in as they arrive ================= */
  function revealBelow() {
    var groups = [['.story__head h2'], ['.lg'], ['.how h2'], ['.tile'], ['.control h2'], ['.checks li'],
      ['.faq h2'], ['details'], ['.wl h2', '.wl__sub', '.form'], ['.control__shots .scr']];
    var els = [];
    groups.forEach(function (g) {
      $$(g.join(',')).forEach(function (el, i) { el.setAttribute('data-in', ''); el.style.setProperty('--i', i); els.push(el); });
    });
    if (!('IntersectionObserver' in window)) { els.forEach(function (el) { el.classList.add('in'); }); return; }
    var io = new IntersectionObserver(function (es) {
      es.forEach(function (e) { if (e.isIntersecting) { io.unobserve(e.target); e.target.classList.add('in'); } });
    }, { threshold: 0.15, rootMargin: '0px 0px -6% 0px' });
    els.forEach(function (el) { io.observe(el); });
  }

  /* ================= the desktop divider grows down as the chat arrives ================= */
  function growConnector() {
    var t = $('.thread');
    if (!t || !('IntersectionObserver' in window)) { if (t) t.classList.add('grow'); return; }
    var io = new IntersectionObserver(function (es) { if (es[0].isIntersecting) { t.classList.add('grow'); io.disconnect(); } }, { threshold: 0.05 });
    io.observe(t);
  }

  /* ================= quick replies (all, also in still): reply in the thread, then go ================= */
  function chips() {
    var box = $('[data-chips]');
    if (!box) return;
    box.addEventListener('click', function (ev) {
      var btn = ev.target.closest('button[data-go]');
      if (!btn) return;
      var target = document.getElementById(btn.getAttribute('data-go'));
      var me = document.createElement('div');
      me.className = 'm me on sent-chip';
      me.innerHTML = '<div class="b"></div>';
      me.firstChild.textContent = btn.textContent;
      box.parentNode.insertBefore(me, box);
      var heading = target.querySelector('h2') || target;
      setTimeout(function () {
        target.scrollIntoView({ behavior: still ? 'auto' : 'smooth', block: 'start' });
        heading.focus({ preventScroll: true });
      }, still ? 0 : 420);
    });
  }

  /* ================= waitlist send (all): a bubble flies off the button ================= */
  function sentHook() {
    var form = $('[data-form]');
    if (!form) return;
    form.addEventListener('bc:sent', function () {
      if (still) return;
      var btn = $('[type=submit]', form);
      var f = deco('span', 'fly', form);
      f.textContent = '↑';
      f.style.left = (btn.offsetLeft + btn.offsetWidth / 2 - 22) + 'px';
      f.style.top = (btn.offsetTop + btn.offsetHeight / 2 - 22) + 'px';
      setTimeout(function () { f.remove(); }, 1200);
      btn.classList.add('sent');
    });
  }
})();
