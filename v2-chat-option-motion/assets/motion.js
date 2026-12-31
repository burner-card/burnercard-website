/* Burner · The Chat · motion iterations (BUR-158 / BUR-159, Maya's motion-directions rev 2).
   One engine, chosen by <html data-motion="a|b|c">:
     a  Real time          chat realism: typing that scales with the message, app hand-offs in order
     b  Follow the payment the decoration follows the scroll (rail, payment dot, hops, check run, bar);
                           every bubble and panel reveals once and then stays readable
     c  Big moments        bold and playful, with the blocked payment as a staged climax
   All story text is in the HTML and is never changed. With reduced motion or ?still the <head>
   boot script sets .still and this file only wires the quick replies and the waitlist.
   Decorative pieces added here (typing dots, overlays on the app crops, the rail, hops, check
   dots, confetti, the Freeze replay button) exist only in the motion version and are aria-hidden,
   except the replay button, which is a real button. Motion is opacity and the translate / scale /
   rotate properties only, so nothing changes layout. */
(function () {
  'use strict';
  window.BC_MOTION = true;
  var root = document.documentElement;
  var V = root.getAttribute('data-motion') || 'a';
  var still = !root.classList.contains('mo');
  var desk = matchMedia('(min-width:1040px)');
  var q = new URLSearchParams(location.search);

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
  if (V === 'b') { revealChatOnce(); revealBelow(); scrubDecor(); if (q.has('autoplay')) watchItHappen(); }
  else { queueChat(); revealBelow(); }
  if (V === 'a') growConnector();
  if (V === 'c') { magnetStickers(); freezeScene(); }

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

  /* ================= A + C: the chat plays in sequence as it scrolls in ================= */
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
          var r = $('.react', el);
          if (V === 'c' && r && /party/.test(r.getAttribute('aria-label')) && !r.dataset.burst) {
            r.dataset.burst = '1'; setTimeout(function () { burst(r, 12); }, 420);
          }
          return wait(rush() ? 120 : $('.otp-typed', el) ? 950 : 280);
        }
        return typing(el);
      });
    }

    // "typing…" sits on top of the still-invisible message, so nothing below moves.
    function typing(el) {
      var len = el.textContent.trim().length;
      var ms = V === 'a' ? clamp(len * 13, 400, 1100) : clamp(len * 9, 400, 800);
      if (rush()) ms = 260;
      var parent = el.parentNode;
      if (getComputedStyle(parent).position === 'static') parent.style.position = 'relative';
      var t = deco('div', 'm them on tp');
      t.style.cssText = 'position:absolute;left:' + el.offsetLeft + 'px;top:' + el.offsetTop + 'px;margin:0;pointer-events:none';
      t.innerHTML = '<div class="b typing"><i></i><i></i><i></i></div>';
      parent.appendChild(t);
      if (V === 'a' && status) status.textContent = 'your AI agent · typing…';
      return wait(ms).then(function () {
        t.remove();
        if (V === 'a' && status) status.textContent = statusText;
        el.classList.add('on');
        return wait(rush() ? 100 : V === 'a' ? 300 : 200);
      });
    }
    // other-app panels choreograph their insides in CSS; the queue waits so the chat doesn't run ahead
    function holdFor(el) {
      if ($('.note--no', el)) return V === 'c' ? 3000 : 2500;
      if ($('.scr', el)) return 1200;
      return 1050; // the SMS: its buzz finishes before "364125" is typed
    }
  }

  /* ================= B: the chat reveals once (never hidden again by scroll position) ================= */
  function revealChatOnce() {
    var items = $$('.story .m, .story .o, .story [data-chips]');
    function show(el, i) { el.style.transitionDelay = (i * 90) + 'ms'; el.classList.add('on'); }
    if (!('IntersectionObserver' in window)) { items.forEach(function (el) { el.classList.add('on'); }); return; }
    var io = new IntersectionObserver(function (es) {
      var hits = es.filter(function (e) { return e.isIntersecting; });
      hits.forEach(function (e, i) { io.unobserve(e.target); show(e.target, hits.length > 3 ? 0 : i); });
    }, { threshold: 0.15, rootMargin: '0px 0px -6% 0px' });
    items.forEach(function (el) { io.observe(el); });
    $('.story').addEventListener('focusin', function () { items.forEach(function (el) { el.classList.add('on'); }); io.disconnect(); });
  }

  /* ================= all: sections below the chat settle in as they arrive ================= */
  function revealBelow() {
    var groups = [['.story__head h2'], ['.lg'], ['.how h2'], ['.tile'], ['.control h2'], ['.checks li'],
      ['.faq h2'], ['details'], ['.wl h2', '.wl__sub', '.form']];
    if (V !== 'c') groups.push(['.control__shots .scr']);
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

  /* ================= A: the desktop divider grows down as the chat arrives ================= */
  function growConnector() {
    var t = $('.thread');
    if (!t || !('IntersectionObserver' in window)) { if (t) t.classList.add('grow'); return; }
    var io = new IntersectionObserver(function (es) { if (es[0].isIntersecting) { t.classList.add('grow'); io.disconnect(); } }, { threshold: 0.05 });
    io.observe(t);
  }

  /* ================= B: decoration tied to scroll (rail, dot, hops, check run, rule bar) ================= */
  function scrubDecor() {
    var thread = $('.thread');
    var rail = deco('div', 'rail', thread);
    rail.innerHTML = '<i class="rail__fill"></i><b class="rail__dot"><i></i></b>';
    var fill = $('.rail__fill', rail), dot = $('.rail__dot', rail);
    var stops = [];
    $$('.story .o').forEach(function (o) {
      o.setAttribute('data-app', $('.note--no', o) ? 'no' : o.classList.contains('o--sms') ? 'sms' : 'burner');
      stops.push({ el: o, hop: deco('span', 'hop', o), y: 0 });
    });
    // mobile: the payment also hops back into Muse at each "back in your chat" break
    $$('.story .c:not(.c--first)').forEach(function (c) { stops.push({ el: c, hop: deco('span', 'hop hop--back', c), y: 0, back: true }); });
    // the check run beside "Passed your rules ✓" (approved push): three dots, decoration only.
    // Three, not five: live v2 removed the "5 rules" count, so the dots must not bring it back (Maya).
    var RUN_DOTS = 3;
    var okNote = $('.story .o--burner .note:not(.note--no)'), run = null, runDots = [];
    if (okNote) {
      run = deco('span', 'checkrun', okNote);
      for (var i = 0; i < RUN_DOTS; i++) runDots.push(deco('i', '', run));
    }
    var rule = $('.story .rule'), bar = rule && $('.bar', rule);
    var lime = bar && $('i', bar), over = bar && $('s', bar);
    var stickers = $$('.hero .st');
    var threadTop = 0, threadH = 0, ruleTop = 0, runY = 0, vh = 0, mobile = !desk.matches;

    function docTop(el) { var y = 0; while (el) { y += el.offsetTop; el = el.offsetParent; } return y; }
    function measure() {
      vh = innerHeight; mobile = !desk.matches;
      threadTop = docTop(thread); threadH = thread.offsetHeight;
      stops.forEach(function (s) { s.y = docTop(s.el) - threadTop + (mobile ? -8 : 28); });
      if (rule) ruleTop = docTop(rule);
      if (okNote) runY = docTop(okNote) - threadTop + 40;
      stops.sort(function (a, b) { return a.y - b.y; });
      frame();
    }
    var ticking = false;
    function onScroll() { if (!ticking) { ticking = true; requestAnimationFrame(function () { ticking = false; frame(); }); } }

    // No layout reads in here: only scrollY and the positions cached by measure().
    function frame() {
      var y = scrollY;
      var reach = clamp(y + vh * 0.55 - threadTop, 0, threadH); // the reading line, inside the thread
      fill.style.scale = '1 ' + (reach / threadH);
      dot.style.translate = '0 ' + reach + 'px';
      var app = 'muse';
      stops.forEach(function (s) {
        if (s.back && !mobile) return; // desktop: no breaks in the Muse window
        var hit = reach >= s.y;
        if (hit !== s.hit) { s.hit = hit; s.el.classList.toggle('hit', hit); }
        if (hit && !s.back) app = s.el.getAttribute('data-app');
        if (hit && s.back) app = 'muse';
      });
      if (dot.getAttribute('data-app') !== app) {
        dot.setAttribute('data-app', app);
        if (app === 'no') { dot.classList.remove('bounce'); void dot.offsetWidth; dot.classList.add('bounce'); }
      }
      rail.classList.toggle('done', reach >= threadH);
      if (run) {
        var n = clamp(Math.floor((reach - runY) / 36) + 1, 0, RUN_DOTS);
        if (n !== run._n) { run._n = n; runDots.forEach(function (d, i) { d.classList.toggle('on', i < n); }); }
      }
      // the rule bar fills with scroll, then the ₹640 pushes it over ₹3,500 and the dot bounces back red
      if (rule) {
        var pr = clamp((y + vh * 0.8 - ruleTop) / (vh * 0.4), 0, 1);
        lime.style.scale = clamp(pr / 0.6, 0, 1) + ' 1';
        over.style.scale = clamp((pr - 0.66) / 0.22, 0, 1) + ' 1';
        var isOver = pr >= 0.9;
        if (isOver !== rule._over) { rule._over = isOver; rule.classList.toggle('over', isOver); }
      }
      if (y < vh * 1.4) {
        stickers.forEach(function (st, i) {
          st.style.translate = '0 ' + (-y * [0.16, 0.3, 0.22][i]).toFixed(1) + 'px';
          st.style.rotate = (y * [0.012, -0.018, 0.015][i]).toFixed(2) + 'deg';
        });
      }
    }
    measure();
    addEventListener('scroll', onScroll, { passive: true });
    addEventListener('resize', measure);
    if (document.fonts && document.fonts.ready) document.fonts.ready.then(measure);
    addEventListener('load', measure);
    $$('details').forEach(function (d) { d.addEventListener('toggle', measure); });
    // panels grow slightly while revealing; re-measure once they've settled
    setTimeout(measure, 1500);
  }

  // B, opt-in only (?autoplay): "Watch it happen ↓" scrolls through the story by itself; any wheel,
  // touch, key or click hands control back. Off by default (shared rule: no scroll-jacking).
  function watchItHappen() {
    var cta = $('.hero__ctas a[href="#chat"]'), stop = $('#how');
    if (!cta || !stop) return;
    var raf = 0, evs = ['wheel', 'touchstart', 'keydown', 'pointerdown'];
    var cancel = function () { cancelAnimationFrame(raf); raf = 0; evs.forEach(function (t) { removeEventListener(t, cancel, true); }); };
    cta.addEventListener('click', function (e) {
      e.preventDefault(); cancel();
      var start = null, from = scrollY, to = $('#chat').getBoundingClientRect().top + scrollY - 62;
      var end = function () { return stop.getBoundingClientRect().top + scrollY - innerHeight * 0.4; };
      var speed = desk.matches ? 150 : 120;
      function step(t) {
        if (start === null) start = t;
        var s = (t - start) / 1000, top;
        if (s < 0.9) { var k = s / 0.9; top = from + (to - from) * (1 - Math.pow(1 - k, 3)); } else top = to + (s - 0.9) * speed;
        var e2 = end();
        if (top >= e2) { scrollTo({ top: e2, behavior: 'instant' }); cancel(); return; }
        scrollTo({ top: top, behavior: 'instant' }); raf = requestAnimationFrame(step);
      }
      setTimeout(function () { evs.forEach(function (t) { addEventListener(t, cancel, { capture: true, passive: true }); }); }, 50);
      raf = requestAnimationFrame(step);
    });
  }

  /* ================= C: hero stickers lean towards the pointer (desktop, fine pointer only) ================= */
  function magnetStickers() {
    if (!matchMedia('(hover:hover) and (pointer:fine)').matches) return;
    var hero = $('.hero'), sts = $$('.hero .st'), raf = 0, mx = 0, my = 0;
    hero.addEventListener('pointermove', function (e) {
      mx = e.clientX / innerWidth - 0.5; my = e.clientY / innerHeight - 0.5;
      if (!raf) raf = requestAnimationFrame(function () {
        raf = 0;
        sts.forEach(function (st, i) { var f = [18, -14, 12][i]; st.style.translate = (mx * f).toFixed(1) + 'px ' + (my * f).toFixed(1) + 'px'; });
      });
    });
    hero.addEventListener('pointerleave', function () { sts.forEach(function (st) { st.style.translate = ''; }); });
  }

  /* ================= C: Freeze in Control (the BUR-133 Freeze choreography on v2's own crops) =================
     The sheet slides up, "Freeze now" is tapped (ripple), the frozen home screen drops in and settles.
     Plays once when it comes into view; the Replay button plays it again (keyboard operable). */
  function freezeScene() {
    var box = $('.control__shots');
    if (!box) return;
    box.classList.add('fz');
    var sheet = $('.scr--tilt-l', box);
    if (sheet) deco('span', 'ov ov--tap', sheet);
    var btn = document.createElement('button');
    btn.type = 'button'; btn.className = 'replay';
    btn.innerHTML = '<span aria-hidden="true">↻</span> Replay';
    btn.setAttribute('aria-label', 'Replay the Freeze animation');
    box.appendChild(btn);
    function play() { box.classList.remove('play'); void box.offsetWidth; box.classList.add('play'); }
    btn.addEventListener('click', play);
    if (!('IntersectionObserver' in window)) { play(); return; }
    var io = new IntersectionObserver(function (es) { if (es[0].isIntersecting) { play(); io.disconnect(); } }, { threshold: 0.35 });
    io.observe(box);
  }

  /* ================= C: confetti (only on "lesgooo", ≤ 12 pieces, once, kept close to the bubble) ================= */
  function burst(at, n) {
    var b = deco('span', 'burst', at);
    var cols = ['#D4FF3A', '#FF5FA8', '#8E6BFF', '#3346FF'];
    for (var i = 0; i < n; i++) {
      var p = document.createElement('i');
      var a = (i / n) * Math.PI * 2 + Math.random() * 0.4, r = 18 + Math.random() * 14;
      p.style.cssText = '--x:' + (Math.cos(a) * r).toFixed(1) + 'px;--y:' + (Math.sin(a) * r - 8).toFixed(1) +
        'px;--r:' + Math.round(Math.random() * 300) + 'deg;background:' + cols[i % cols.length];
      b.appendChild(p);
    }
    setTimeout(function () { b.remove(); }, 1000);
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
