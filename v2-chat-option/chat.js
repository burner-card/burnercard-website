/* Burner · The Chat (BUR-135). No dependencies.
   URL option: ?still shows the final state with no motion. */
(function () {
  var root = document.documentElement;
  var q = new URLSearchParams(location.search);
  var reduce = matchMedia('(prefers-reduced-motion: reduce)').matches || q.has('still');

  /* ---- reveal bubbles and phone notifications as they scroll in ---- */
  var items = document.querySelectorAll('.story .m, .story .o');
  if (!reduce && 'IntersectionObserver' in window) {
    root.classList.add('js');
    var io = new IntersectionObserver(function (es) {
      es.forEach(function (e) {
        if (!e.isIntersecting) return;
        io.unobserve(e.target);
        reveal(e.target);
      });
    }, { threshold: 0.2, rootMargin: '0px 0px -8% 0px' });
    items.forEach(function (el) { io.observe(el); });
  }

  // a Muse bubble shows "typing…" briefly first; everything else just slides in
  var queue = Promise.resolve();
  function reveal(el) {
    queue = queue.then(function () {
      if (el.classList.contains('on') || !el.offsetParent) { el.classList.add('on'); return; }
      if (!el.classList.contains('them')) { el.classList.add('on'); return wait(160); }
      var t = document.createElement('div');
      t.className = 'm them on';
      t.setAttribute('aria-hidden', 'true');
      t.innerHTML = '<div class="b typing"><i></i><i></i><i></i></div>';
      el.parentNode.insertBefore(t, el);
      el.style.display = 'none';
      return wait(650).then(function () {
        t.remove(); el.style.display = '';
        requestAnimationFrame(function () { el.classList.add('on'); });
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

  /* ---- waitlist: visual only ---- */
  var form = document.querySelector('[data-form]');
  if (form) form.addEventListener('submit', function (ev) {
    ev.preventDefault();
    form.querySelector('[type=submit]').textContent = 'You’re on the list ✓';
    form.querySelector('[data-form-status]').textContent = 'Prototype: nothing was sent.';
  });
})();
