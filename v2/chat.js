/* Burner · The Chat (BUR-135; reveal fail-safe and no-shift typing bubble BUR-146/152). No dependencies.
   URL option: ?still shows the final state with no motion.
   BUR-162: motion.js (version A, loaded first) runs the chat reveal and the quick replies. The two
   sections below run only if motion.js didn't load, as a fallback. The waitlist always runs here. */
(function () {
  var root = document.documentElement;
  var q = new URLSearchParams(location.search);
  var reduce = matchMedia('(prefers-reduced-motion: reduce)').matches || q.has('still');

  /* ---- reveal bubbles and phone notifications as they scroll in ----
     All story text is in the HTML; this only animates it. Fail-safe (BUR-146 §D): when several
     items come into view at once (tall screens, jump links, crawler renderers) they appear together
     with no "typing…" delay, and jumping to a later section reveals everything at once. */
  var motion = !!window.BC_MOTION;
  var items = [].slice.call(document.querySelectorAll('.story .m, .story .o'));
  var queue = Promise.resolve();
  function showAll() { items.forEach(function (el) { el.classList.add('on'); }); }
  if (!motion && !reduce && 'IntersectionObserver' in window) {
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
  if (chips && !motion) chips.addEventListener('click', function (ev) {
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

  /* ---- waitlist: shared with the home page (/assets/waitlist.js), tagged with the A/B version ---- */
  var W = window.BCWaitlist;
  var form = document.querySelector('[data-form]');
  if (form && W) {
    var sel = form.querySelector('[data-country]');
    W.fillCountries(sel);   // country is an active choice: no default (BUR-139)
    form.addEventListener('focusin', W.markOpen);
    var other = form.querySelector('[data-other]');
    form.querySelector('[data-other-toggle]').addEventListener('change', function (e) { other.hidden = !e.target.checked; if (e.target.checked) other.focus(); });
    var status = form.querySelector('[data-form-status]');
    var btn = form.querySelector('[type=submit]');
    var emailOk = function (v) { return /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(v); };
    var mark = function (el, bad) { var f = el.closest('.f, .age'); if (f) f.classList.toggle('bad', bad); };

    form.addEventListener('submit', function (ev) {
      ev.preventDefault();
      var nameEl = form.querySelector('[name=name]'), emailEl = form.querySelector('[name=email]'), ageEl = form.querySelector('[name=age]');
      var name = nameEl.value.trim(), email = emailEl.value.trim(), oth = other.value.trim();
      var agents = [].slice.call(form.querySelectorAll('input[name=agent]:checked')).map(function (i) { return i.value; });
      var problems = [];
      var check = function (el, bad, text) { mark(el, bad); if (bad) problems.push([el, text]); };
      check(nameEl, name.length < 2, 'Enter your name.');
      check(emailEl, !emailOk(email), 'Enter an email like you@example.com.');
      check(sel, !sel.value, 'Choose your country.');
      check(form.querySelector('input[name=agent]'), agents.length === 0 || (agents.indexOf('Other') > -1 && !oth), agents.length ? 'Tell us which other agent you use.' : 'Pick at least one agent you use today.');
      check(ageEl, !ageEl.checked, 'Early access is for people 18 and over.');
      if (problems.length) {
        status.textContent = problems[0][1]; status.classList.add('err');
        problems[0][0].focus();
        return;
      }
      status.classList.remove('err');
      var ab = window.BC_AB || { tag: '' };
      var entry = {
        name: name, email: email,
        country: sel.options[sel.selectedIndex].textContent, countryCode: sel.value,
        agents: agents.filter(function (a) { return a !== 'Other'; }).concat(oth ? ['Other: ' + oth] : []).join(', '),
        submittedAt: new Date().toISOString(),
        // BUR-162: the page moved to /v2/, but the label stays '/v2-chat-option' so the sheet's per-page counts and the A/B comparison don't break
        page: (location.hostname || 'preview') + '/v2-chat-option' + (ab.tag || (ab.variant === 'direct' ? ' · direct link' : ''))
      };
      btn.disabled = true; btn.textContent = 'Joining…';
      // success is shown only after the server confirms the row is saved (BUR-139)
      W.submit({ name: name, email: email, country_code: entry.countryCode, country: entry.country, agents: entry.agents,
        age_18: true, hp: form.querySelector('[name=company]').value, page: entry.page })
        .then(function () {
          if (window.bcTrack) window.bcTrack('ab_signup');
          form.dispatchEvent(new CustomEvent('bc:sent', { bubbles: true })); // motion.js: the send animation
          btn.textContent = 'You’re on the list ✓';
          status.textContent = entry.countryCode === 'IN'
            ? 'We’ll email ' + email + ' when your invite is ready.'
            : 'We launch in India first. We’ll email ' + email + ' when Burner reaches ' + entry.country + '.';
          [].forEach.call(form.elements, function (el) { if (el !== btn) el.disabled = true; });
        })
        .catch(function (e) {
          btn.disabled = false; btn.innerHTML = 'Join the waitlist <span aria-hidden="true">↑</span>';
          status.textContent = e && e.message === 'nostore' ? 'Sign-ups aren’t switched on yet. Check back soon.'
            : e && e.message === 'invalid' ? 'Something in the form doesn’t look right. Check the fields and try again.'
            : 'We couldn’t add you just now. Check your connection and try again.';
          status.classList.add('err');
        });
    });
  }
})();
