/* Burner · The Chat (BUR-135, launch build BUR-152). No dependencies besides ../assets/waitlist.js.
   URL option: ?still shows the final state with no motion. */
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

  /* ---- waitlist (shared module: ../assets/waitlist.js) ---- */
  var form = document.getElementById('waitlist');
  var W = window.BCWaitlist;
  if (!form || !W) return;
  var $ = function (id) { return document.getElementById(id); };
  var sel = $('wl-country');
  W.fillCountries(sel);
  form.addEventListener('focusin', W.markOpen);
  form.addEventListener('change', function () {
    $('wl-other-wrap').hidden = !form.querySelector('input[name=agent][value=Other]').checked;
  });

  function setErr(fid, text) {
    var f = $(fid), e = f.querySelector('.err');
    f.classList.toggle('bad', !!text);
    if (fid === 'f-age') f.querySelector('.age').classList.toggle('bad', !!text);
    e.textContent = text || '';
  }
  var btn = form.querySelector('[type=submit]'), btnHTML = btn.innerHTML;

  form.addEventListener('submit', function (ev) {
    ev.preventDefault();
    var msg = $('wl-msg'); msg.hidden = true;
    var name = $('wl-name').value.trim(), email = $('wl-email').value.trim(), other = $('wl-other').value.trim();
    var agents = [].map.call(form.querySelectorAll('input[name=agent]:checked'), function (i) { return i.value; });
    var first = null;
    function check(fid, bad, t) { setErr(fid, bad ? t : ''); if (bad && !first) first = fid; }
    check('f-name', name.length < 2, 'Enter your name.');
    check('f-email', !W.emailOk(email), 'Enter an email like you@example.com.');
    check('f-country', !sel.value, 'Choose your country.');
    check('f-agents', agents.length === 0, 'Pick at least one agent you use today.');
    if (!first && agents.indexOf('Other') > -1 && !other) check('f-agents', true, 'Tell us which other agent you use.');
    check('f-age', !$('wl-age').checked, 'Early access is for people 18 and over.');
    if (first) { var el = document.querySelector('#' + first + ' input, #' + first + ' select'); if (el) el.focus(); return; }

    var country = sel.options[sel.selectedIndex].textContent;
    btn.disabled = true; btn.textContent = 'Sending…';
    W.submit({
      name: name, email: email, country_code: sel.value, country: country,
      agents: agents.filter(function (a) { return a !== 'Other'; }).concat(other ? ['Other: ' + other] : []).join(', '),
      age_18: true, hp: $('wl-company').value
    }).then(function () {
      var d = document.createElement('div');
      d.className = 'done';
      d.innerHTML = '<span class="tk" aria-hidden="true">✓</span><h3 tabindex="-1">You’re on the list</h3><p></p>';
      d.querySelector('p').textContent = sel.value === 'IN'
        ? 'We’ll email ' + email + ' when your invite is ready.'
        : 'We launch in India first. We’ll email ' + email + ' when Burner reaches ' + country + '.';
      form.replaceChildren(d);
      d.querySelector('h3').focus();
    }, function (e) {
      if (window.console) console.warn('Waitlist:', e && e.message);
      msg.textContent = e && e.message === 'nostore'
        ? 'Sign-ups aren’t switched on yet. Check back soon.'
        : e && e.message === 'invalid'
          ? 'Something in the form doesn’t look right. Check the fields and try again.'
          : 'We couldn’t add you just now. Check your connection and try again.';
      msg.hidden = false; btn.disabled = false; btn.innerHTML = btnHTML;
    });
  });
})();
