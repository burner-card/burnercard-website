/* Burner · The Chat (BUR-135; reveal fail-safe and no-shift typing bubble BUR-146/152). No dependencies.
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

  /* ---- waitlist: same Google Sheet as the home page, tagged with the A/B version ---- */
  var WAITLIST_ENDPOINT = 'https://script.google.com/macros/s/AKfycbzRd7yCEK_nnq7UfNyHJfPdPGVLdu8LNbHpELpIhvZqun_BPtw_s6IwqJy1wCWu1qeeIw/exec';
  var COUNTRIES = [["AF", "Afghanistan"], ["AL", "Albania"], ["DZ", "Algeria"], ["AS", "American Samoa"], ["AD", "Andorra"], ["AO", "Angola"], ["AI", "Anguilla"], ["AQ", "Antarctica"], ["AG", "Antigua & Barbuda"], ["AR", "Argentina"], ["AM", "Armenia"], ["AW", "Aruba"], ["AC", "Ascension Island"], ["AU", "Australia"], ["AT", "Austria"], ["AZ", "Azerbaijan"], ["BS", "Bahamas"], ["BH", "Bahrain"], ["BD", "Bangladesh"], ["BB", "Barbados"], ["BY", "Belarus"], ["BE", "Belgium"], ["BZ", "Belize"], ["BJ", "Benin"], ["BM", "Bermuda"], ["BT", "Bhutan"], ["BO", "Bolivia"], ["BA", "Bosnia & Herzegovina"], ["BW", "Botswana"], ["BV", "Bouvet Island"], ["BR", "Brazil"], ["IO", "British Indian Ocean Territory"], ["VG", "British Virgin Islands"], ["BN", "Brunei"], ["BG", "Bulgaria"], ["BF", "Burkina Faso"], ["BI", "Burundi"], ["KH", "Cambodia"], ["CM", "Cameroon"], ["CA", "Canada"], ["IC", "Canary Islands"], ["CV", "Cape Verde"], ["BQ", "Caribbean Netherlands"], ["KY", "Cayman Islands"], ["CF", "Central African Republic"], ["EA", "Ceuta & Melilla"], ["TD", "Chad"], ["CL", "Chile"], ["CN", "China"], ["CX", "Christmas Island"], ["CP", "Clipperton Island"], ["CC", "Cocos (Keeling) Islands"], ["CO", "Colombia"], ["KM", "Comoros"], ["CG", "Congo - Brazzaville"], ["CD", "Congo - Kinshasa"], ["CK", "Cook Islands"], ["CR", "Costa Rica"], ["HR", "Croatia"], ["CU", "Cuba"], ["CW", "Cura\u00e7ao"], ["CY", "Cyprus"], ["CZ", "Czechia"], ["CI", "C\u00f4te d\u2019Ivoire"], ["DK", "Denmark"], ["DG", "Diego Garcia"], ["DJ", "Djibouti"], ["DM", "Dominica"], ["DO", "Dominican Republic"], ["EC", "Ecuador"], ["EG", "Egypt"], ["SV", "El Salvador"], ["GQ", "Equatorial Guinea"], ["ER", "Eritrea"], ["EE", "Estonia"], ["SZ", "Eswatini"], ["ET", "Ethiopia"], ["FK", "Falkland Islands"], ["FO", "Faroe Islands"], ["FJ", "Fiji"], ["FI", "Finland"], ["FR", "France"], ["GF", "French Guiana"], ["PF", "French Polynesia"], ["TF", "French Southern Territories"], ["GA", "Gabon"], ["GM", "Gambia"], ["GE", "Georgia"], ["DE", "Germany"], ["GH", "Ghana"], ["GI", "Gibraltar"], ["GR", "Greece"], ["GL", "Greenland"], ["GD", "Grenada"], ["GP", "Guadeloupe"], ["GU", "Guam"], ["GT", "Guatemala"], ["GG", "Guernsey"], ["GN", "Guinea"], ["GW", "Guinea-Bissau"], ["GY", "Guyana"], ["HT", "Haiti"], ["HM", "Heard & McDonald Islands"], ["HN", "Honduras"], ["HK", "Hong Kong SAR China"], ["HU", "Hungary"], ["IS", "Iceland"], ["IN", "India"], ["ID", "Indonesia"], ["IR", "Iran"], ["IQ", "Iraq"], ["IE", "Ireland"], ["IM", "Isle of Man"], ["IL", "Israel"], ["IT", "Italy"], ["JM", "Jamaica"], ["JP", "Japan"], ["JE", "Jersey"], ["JO", "Jordan"], ["KZ", "Kazakhstan"], ["KE", "Kenya"], ["KI", "Kiribati"], ["KW", "Kuwait"], ["KG", "Kyrgyzstan"], ["LA", "Laos"], ["LV", "Latvia"], ["LB", "Lebanon"], ["LS", "Lesotho"], ["LR", "Liberia"], ["LY", "Libya"], ["LI", "Liechtenstein"], ["LT", "Lithuania"], ["LU", "Luxembourg"], ["MO", "Macao SAR China"], ["MG", "Madagascar"], ["MW", "Malawi"], ["MY", "Malaysia"], ["MV", "Maldives"], ["ML", "Mali"], ["MT", "Malta"], ["MH", "Marshall Islands"], ["MQ", "Martinique"], ["MR", "Mauritania"], ["MU", "Mauritius"], ["YT", "Mayotte"], ["MX", "Mexico"], ["FM", "Micronesia"], ["MD", "Moldova"], ["MC", "Monaco"], ["MN", "Mongolia"], ["ME", "Montenegro"], ["MS", "Montserrat"], ["MA", "Morocco"], ["MZ", "Mozambique"], ["MM", "Myanmar (Burma)"], ["NA", "Namibia"], ["NR", "Nauru"], ["NP", "Nepal"], ["NL", "Netherlands"], ["NC", "New Caledonia"], ["NZ", "New Zealand"], ["NI", "Nicaragua"], ["NE", "Niger"], ["NG", "Nigeria"], ["NU", "Niue"], ["NF", "Norfolk Island"], ["KP", "North Korea"], ["MK", "North Macedonia"], ["MP", "Northern Mariana Islands"], ["NO", "Norway"], ["OM", "Oman"], ["PK", "Pakistan"], ["PW", "Palau"], ["PS", "Palestinian Territories"], ["PA", "Panama"], ["PG", "Papua New Guinea"], ["PY", "Paraguay"], ["PE", "Peru"], ["PH", "Philippines"], ["PN", "Pitcairn Islands"], ["PL", "Poland"], ["PT", "Portugal"], ["PR", "Puerto Rico"], ["QA", "Qatar"], ["RO", "Romania"], ["RU", "Russia"], ["RW", "Rwanda"], ["RE", "R\u00e9union"], ["WS", "Samoa"], ["SM", "San Marino"], ["CQ", "Sark"], ["SA", "Saudi Arabia"], ["SN", "Senegal"], ["RS", "Serbia"], ["SC", "Seychelles"], ["SL", "Sierra Leone"], ["SG", "Singapore"], ["SX", "Sint Maarten"], ["SK", "Slovakia"], ["SI", "Slovenia"], ["SB", "Solomon Islands"], ["SO", "Somalia"], ["ZA", "South Africa"], ["GS", "South Georgia & South Sandwich Islands"], ["KR", "South Korea"], ["SS", "South Sudan"], ["ES", "Spain"], ["LK", "Sri Lanka"], ["BL", "St. Barth\u00e9lemy"], ["SH", "St. Helena"], ["KN", "St. Kitts & Nevis"], ["LC", "St. Lucia"], ["MF", "St. Martin"], ["PM", "St. Pierre & Miquelon"], ["VC", "St. Vincent & Grenadines"], ["SD", "Sudan"], ["SR", "Suriname"], ["SJ", "Svalbard & Jan Mayen"], ["SE", "Sweden"], ["CH", "Switzerland"], ["SY", "Syria"], ["ST", "S\u00e3o Tom\u00e9 & Pr\u00edncipe"], ["TW", "Taiwan"], ["TJ", "Tajikistan"], ["TZ", "Tanzania"], ["TH", "Thailand"], ["TL", "Timor-Leste"], ["TG", "Togo"], ["TK", "Tokelau"], ["TO", "Tonga"], ["TT", "Trinidad & Tobago"], ["TA", "Tristan da Cunha"], ["TN", "Tunisia"], ["TM", "Turkmenistan"], ["TC", "Turks & Caicos Islands"], ["TV", "Tuvalu"], ["TR", "T\u00fcrkiye"], ["UM", "U.S. Outlying Islands"], ["VI", "U.S. Virgin Islands"], ["UG", "Uganda"], ["UA", "Ukraine"], ["AE", "United Arab Emirates"], ["GB", "United Kingdom"], ["US", "United States"], ["UY", "Uruguay"], ["UZ", "Uzbekistan"], ["VU", "Vanuatu"], ["VA", "Vatican City"], ["VE", "Venezuela"], ["VN", "Vietnam"], ["WF", "Wallis & Futuna"], ["EH", "Western Sahara"], ["YE", "Yemen"], ["ZM", "Zambia"], ["ZW", "Zimbabwe"], ["AX", "\u00c5land Islands"]];
  var form = document.querySelector('[data-form]');
  if (form) {
    var sel = form.querySelector('[data-country]');
    var opt = function (v, t) { var o = document.createElement('option'); o.value = v; o.textContent = t; return o; };
    sel.appendChild(opt('IN', 'India'));
    var sep = document.createElement('option'); sep.disabled = true; sep.textContent = '──────────'; sel.appendChild(sep);
    COUNTRIES.forEach(function (c) { if (c[0] !== 'IN') sel.appendChild(opt(c[0], c[1])); });
    sel.value = 'IN';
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
      if (form.querySelector('[name=company]').value) return;
      var ab = window.BC_AB || { tag: '' };
      var entry = {
        name: name, email: email,
        country: sel.options[sel.selectedIndex].textContent, countryCode: sel.value,
        agents: agents.filter(function (a) { return a !== 'Other'; }).concat(oth ? ['Other: ' + oth] : []).join(', '),
        submittedAt: new Date().toISOString(),
        page: (location.hostname || 'preview') + '/v2-chat-option' + (ab.tag || (ab.variant === 'direct' ? ' · direct link' : ''))
      };
      btn.disabled = true; btn.textContent = 'Joining…';
      fetch(WAITLIST_ENDPOINT, { method: 'POST', mode: 'no-cors', headers: { 'Content-Type': 'text/plain;charset=utf-8' }, body: JSON.stringify(entry) })
        .then(function () {
          if (window.bcTrack) window.bcTrack('ab_signup');
          btn.textContent = 'You’re on the list ✓';
          status.textContent = entry.countryCode === 'IN'
            ? 'We’ll email ' + email + ' when your invite is ready.'
            : 'We launch in India first. We’ll email ' + email + ' when Burner reaches ' + entry.country + '.';
          [].forEach.call(form.elements, function (el) { if (el !== btn) el.disabled = true; });
        })
        .catch(function () {
          btn.disabled = false; btn.innerHTML = 'Join the waitlist <span aria-hidden="true">↑</span>';
          status.textContent = 'We couldn’t add you just now. Check your connection and try again.'; status.classList.add('err');
        });
    });
  }
})();
