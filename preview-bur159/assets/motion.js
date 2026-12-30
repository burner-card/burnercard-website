/* Burner · The Chat · motion previews (BUR-159). No dependencies, no network.
   One engine, three variants, chosen by <html data-motion="a|b|c">:
     a  Real time          timed chat (typing that matches each message), app hand-offs in sequence
     b  Follow the payment scroll-scrubbed and reversible, progress rail + payment dot across the connectors
     c  Big moments        springier chat, stamped rules, confetti, app-switch swings, the blocked climax
   All story text is in the HTML; this only animates it. With reduced motion or ?still the <head>
   boot script sets .still and nothing here hides or moves anything (only the quick-reply chips and
   the waitlist keep working).
   Motion uses the individual translate / scale / rotate properties (and opacity), so it composes
   with the page's own transforms (tilted stickers, tilted screenshots) and never changes layout. */
(function () {
  'use strict';
  window.BC_MOTION = true;
  var root = document.documentElement;
  var V = root.getAttribute('data-motion') || 'a';
  var still = !root.classList.contains('mo');
  var desk = matchMedia('(min-width:1040px)');

  function $(s, c) { return (c || document).querySelector(s); }
  function $$(s, c) { return [].slice.call((c || document).querySelectorAll(s)); }
  function wait(ms) { return new Promise(function (r) { setTimeout(r, ms); }); }
  function clamp(v, a, b) { return v < a ? a : v > b ? b : v; }

  chips();
  sentHook();
  if (still) return;

  if (V === 'b') { scrubAll(); watchItHappen(); }
  else { queueChat(); revealBelow(); if (V === 'c') magnetStickers(); }

  /* ================= A + C: the chat plays in sequence as it scrolls in ================= */
  function queueChat() {
    var items = $$('.story .m, .story .o, .story [data-chips]');
    var queue = Promise.resolve();
    var status = $('.appbar__who small');
    var statusText = status ? status.textContent : '';
    function showAll() { items.forEach(function (el) { el.classList.add('on'); }); }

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
    // keyboard: when focus lands inside the chat (e.g. tabbing to the quick replies), show it all at once
    $('.story').addEventListener('focusin', function () {
      items.forEach(function (el) { el.classList.add('on', 'now'); });
      $$('.story .tp').forEach(function (t) { t.remove(); });
      io.disconnect();
    });

    // The queue keeps the full timing for someone reading at a normal pace, and catches up when the
    // reader scrolls ahead of it: with a backlog the typing and panel holds get short, and anything
    // already above the reading area appears at once. The chat never trails behind the scroll.
    var pending = 0;
    function rush() { return pending > 1; }
    function passed(el) { return el.getBoundingClientRect().top < innerHeight * 0.3; }
    function reveal(el) {
      pending++;
      queue = queue.then(function () {
        pending--;
        if (el.classList.contains('on') || !el.offsetParent) { el.classList.add('on'); return; }
        if (passed(el)) { el.classList.add('on', 'now'); return wait(40); }
        if (el.classList.contains('o')) { el.classList.add('on'); return panel(el); }
        if (!el.classList.contains('them')) {
          el.classList.add('on');
          if (V === 'c' && $('.react', el) && /party/.test($('.react', el).getAttribute('aria-label'))) {
            setTimeout(function () { burst($('.react', el), 18); }, 520);
          }
          return wait(rush() ? 120 : $('.otp-typed', el) ? 900 : 260);
        }
        return typing(el);
      });
    }

    // "typing…" sits on top of the still-invisible message, so nothing below moves.
    function typing(el) {
      var len = el.textContent.trim().length;
      var ms = V === 'a' ? clamp(len * 15, 520, 1300) : clamp(len * 9, 420, 820);
      if (rush()) ms = 260;
      var parent = el.parentNode;
      if (getComputedStyle(parent).position === 'static') parent.style.position = 'relative';
      var t = document.createElement('div');
      t.className = 'm them on tp';
      t.setAttribute('aria-hidden', 'true');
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
    function panel(el) {
      var blocked = !!$('.note--no', el), approved = !blocked && !!$('.scr', el);
      if (V === 'c') {
        if (approved) setTimeout(function () { el.classList.add('ping'); }, 650);
        if (blocked) setTimeout(function () { el.classList.add('deny'); }, 2600);
      }
      return wait(rush() ? 250 : blocked ? 1500 : approved ? 1000 : 850);
    }
  }

  /* ================= A + C: sections below the chat settle in as they arrive ================= */
  function revealBelow() {
    var groups = [
      ['.story__head h2'], ['.lg'], ['.how h2'], ['.tile'], ['.control h2'], ['.checks li'],
      ['.control__shots .scr'], ['.faq h2'], ['details'], ['.wl h2', '.wl__sub', '.form']
    ];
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

  /* ================= B: everything is tied to scroll position, and reverses ================= */
  function scrubAll() {
    var thread = $('.thread');
    // decorative progress rail + payment dot (aria-hidden; the story itself is untouched)
    var rail = document.createElement('div');
    rail.className = 'rail'; rail.setAttribute('aria-hidden', 'true');
    rail.innerHTML = '<i class="rail__fill"></i><b class="rail__dot"></b>';
    thread.appendChild(rail);
    var fill = $('.rail__fill', rail), dot = $('.rail__dot', rail);
    var panels = $$('.story .o').map(function (o) {
      var hop = document.createElement('span');
      hop.className = 'hop'; hop.setAttribute('aria-hidden', 'true');
      o.appendChild(hop);
      o.setAttribute('data-app', $('.note--no', o) ? 'no' : o.classList.contains('o--sms') ? 'sms' : 'burner');
      return { el: o, top: 0 };
    });

    var bubbles = $$('.story .m, .story [data-chips]');
    var parts = $$('.story .o__bar, .story .note, .story .scr, .story .rule, .story .o__cap');
    var below = $$('.story__head h2, .lg, .how h2, .tile, .who li, .feed li, .control h2, .checks li, .control__shots .scr, .faq h2, details, .wl h2, .wl__sub, .form');
    var stickers = $$('.hero .st');
    var rule = $('.story .rule'), bar = rule && $('.bar', rule);
    var lime = bar && $('i', bar), over = bar && $('s', bar);
    var strikes = $$('.feed__amt s');
    var all = bubbles.concat(parts, below);
    var tops = new Map(), threadTop = 0, threadH = 0, ruleTop = 0, vh = 0;

    function docTop(el) { var y = 0; while (el) { y += el.offsetTop; el = el.offsetParent; } return y; }
    function measure() {
      vh = innerHeight;
      all.forEach(function (el) { tops.set(el, docTop(el)); });
      threadTop = docTop(thread); threadH = thread.offsetHeight;
      panels.forEach(function (p) { p.top = docTop(p.el) + (desk.matches ? 28 : -8) - threadTop; });
      if (rule) ruleTop = docTop(rule);
      frame();
    }
    var ticking = false;
    function onScroll() { if (!ticking) { ticking = true; requestAnimationFrame(function () { ticking = false; frame(); }); } }

    function frame() {
      var y = scrollY;
      // bubbles, panel parts and lower sections: 0 → 1 over the bottom ~20% of the screen
      all.forEach(function (el) {
        var p = clamp((y + vh * 0.94 - tops.get(el)) / (vh * 0.2), 0, 1);
        if (el._p === p) return; el._p = p;
        var k = 1 - p;
        el.style.opacity = p;
        if (el.classList.contains('m')) {
          el.style.translate = (el.classList.contains('me') ? 14 : -14) * k + 'px ' + 18 * k + 'px';
        } else {
          el.style.translate = '0 ' + 26 * k + 'px';
        }
        el.style.scale = p === 1 ? '' : String(0.97 + 0.03 * p);
        // reactions pop and the OTP types out once a bubble has fully arrived; reset when it leaves
        if (p >= 0.98) el.classList.add('on'); else if (p <= 0.05) el.classList.remove('on');
      });
      // the rail fills to wherever the reading line (55% down the screen) is in the thread
      var rp = clamp((y + vh * 0.55 - threadTop) / threadH, 0, 1);
      fill.style.scale = '1 ' + rp;
      dot.style.translate = '0 ' + rp * threadH + 'px';
      var last = 'muse';
      panels.forEach(function (p) {
        var hit = rp * threadH >= p.top;
        p.el.classList.toggle('hit', hit);
        if (hit) last = p.el.getAttribute('data-app');
      });
      dot.setAttribute('data-app', rp > 0 && rp < 1 ? last : 'muse');
      rail.classList.toggle('done', rp >= 1);
      // the rule bar fills with scroll, then the ₹640 pushes it over ₹3,500
      if (rule) {
        var pr = clamp((y + vh * 0.8 - ruleTop) / (vh * 0.42), 0, 1);
        lime.style.scale = clamp(pr / 0.6, 0, 1) + ' 1';
        over.style.scale = clamp((pr - 0.66) / 0.22, 0, 1) + ' 1';
        rule.classList.toggle('over', pr >= 0.9);
      }
      strikes.forEach(function (s) {
        var li = s.closest('li');
        var ps = clamp((y + vh * 0.8 - tops.get(li)) / (vh * 0.15), 0, 1);
        s.style.setProperty('--strike', ps);
      });
      // hero stickers drift at different speeds (only while the hero is on screen)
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
    $$('.story details, details').forEach(function (d) { d.addEventListener('toggle', measure); });
  }

  // B: "Watch it happen ↓" scrolls gently through the story by itself. Any wheel, touch, key or
  // click hands control straight back.
  function watchItHappen() {
    var cta = $('.hero__ctas a[href="#chat"]'), stop = $('#how');
    if (!cta || !stop) return;
    var raf = 0, cancel = function () {
      cancelAnimationFrame(raf); raf = 0;
      ['wheel', 'touchstart', 'keydown', 'pointerdown'].forEach(function (t) { removeEventListener(t, cancel, true); });
    };
    cta.addEventListener('click', function (e) {
      e.preventDefault();
      cancel();
      var start = null, from = scrollY, to = $('#chat').getBoundingClientRect().top + scrollY - 62;
      var end = function () { return stop.getBoundingClientRect().top + scrollY - innerHeight * 0.4; };
      var speed = desk.matches ? 150 : 120; // px per second through the story
      function step(t) {
        if (start === null) start = t;
        var s = (t - start) / 1000, top;
        if (s < 0.9) { var k = s / 0.9; top = from + (to - from) * (1 - Math.pow(1 - k, 3)); }
        else top = to + (s - 0.9) * speed;
        var e2 = end();
        if (top >= e2) { scrollTo({ top: e2, behavior: 'instant' }); cancel(); return; }
        scrollTo({ top: top, behavior: 'instant' });
        raf = requestAnimationFrame(step);
      }
      setTimeout(function () {
        ['wheel', 'touchstart', 'keydown', 'pointerdown'].forEach(function (t) { addEventListener(t, cancel, { capture: true, passive: true }); });
      }, 50);
      raf = requestAnimationFrame(step);
      var h = $('#chat-h'); if (h) { h.setAttribute('tabindex', '-1'); h.focus({ preventScroll: true }); }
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
        sts.forEach(function (st, i) {
          var f = [18, -14, 12][i];
          st.style.translate = (mx * f).toFixed(1) + 'px ' + (my * f).toFixed(1) + 'px';
        });
      });
    });
    hero.addEventListener('pointerleave', function () { sts.forEach(function (st) { st.style.translate = ''; }); });
  }

  /* ================= confetti (C): a few spans flung out and removed ================= */
  function burst(at, n) {
    if (!at || still) return;
    var b = document.createElement('span');
    b.className = 'burst'; b.setAttribute('aria-hidden', 'true');
    var cols = ['#D4FF3A', '#FF5FA8', '#8E6BFF', '#3346FF', '#1FB64A'];
    for (var i = 0; i < n; i++) {
      var p = document.createElement('i');
      var a = (i / n) * Math.PI * 2 + Math.random() * 0.5, r = 34 + Math.random() * 30;
      p.style.cssText = '--x:' + (Math.cos(a) * r).toFixed(1) + 'px;--y:' + (Math.sin(a) * r - 14).toFixed(1) +
        'px;--r:' + Math.round(Math.random() * 360) + 'deg;background:' + cols[i % cols.length] + ';animation-delay:' + (Math.random() * 60 | 0) + 'ms';
      b.appendChild(p);
    }
    at.appendChild(b);
    setTimeout(function () { b.remove(); }, 1300);
  }

  /* ================= quick-reply chips (all, also in still): reply in the thread, then go ================= */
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
      var btn = $('[type=submit]', form);
      if (still) return;
      var f = document.createElement('span');
      f.className = 'fly'; f.setAttribute('aria-hidden', 'true'); f.textContent = '↑';
      f.style.left = (btn.offsetLeft + btn.offsetWidth / 2 - 22) + 'px';
      f.style.top = (btn.offsetTop + btn.offsetHeight / 2 - 22) + 'px';
      form.appendChild(f);
      setTimeout(function () { f.remove(); }, 1200);
      btn.classList.add('sent');
      if (V === 'c') { var hold = document.createElement('span'); hold.className = 'burst-at'; hold.style.left = f.style.left; hold.style.top = f.style.top; form.appendChild(hold); burst(hold, 22); setTimeout(function () { hold.remove(); }, 1400); }
    });
  }
})();
