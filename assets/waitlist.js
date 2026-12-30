/* Burner Card waitlist: shared by A (/) and B (/v2-chat-option/) of the live A/B test (ab.js).
   BUR-152, fields per BUR-139. ab.js is not changed: the variant comes from window.BC_AB.
   - Sends one JSON entry to the Burner waitlist Apps Script (apps-script/Code.gs).
   - Resolves only when the server confirms the row is saved ({ok:true, event_id}).
   - No card data, no secrets. The endpoint is public by design; the server checks everything again. */
(function () {
  'use strict';

  /* The existing waitlist web app (already public), with apps-script/BurnerWaitlist.gs added to it.
     It handles requests with schema "bc-waitlist-2" and replies {ok:true,...} once the row is saved.
     Empty = sign-ups are off and the form says so. */
  var ENDPOINT = 'https://script.google.com/macros/s/AKfycbzRd7yCEK_nnq7UfNyHJfPdPGVLdu8LNbHpELpIhvZqun_BPtw_s6IwqJy1wCWu1qeeIw/exec';
  var SCHEMA = 'bc-waitlist-2';
  var TIMEOUT_MS = 15000;
  var ATTR_KEYS = ['utm_source', 'utm_medium', 'utm_campaign', 'utm_content', 'utm_term',
    'campaign_id', 'adset_id', 'ad_id', 'placement', 'site_source', 'fbclid'];

  function ss(k, v) { try { if (v === undefined) return sessionStorage.getItem(k); sessionStorage.setItem(k, v); } catch (e) { return null; } }
  function cookie(name) {
    var m = document.cookie.match(new RegExp('(?:^|; )' + name.replace(/[.$?*|{}()[\]\\/+^]/g, '\\$&') + '=([^;]*)'));
    return m ? decodeURIComponent(m[1]) : '';
  }
  function uuid() {
    if (window.crypto && crypto.randomUUID) return crypto.randomUUID();
    var b = new Uint8Array(16); (window.crypto || window.msCrypto).getRandomValues(b);
    b[6] = (b[6] & 15) | 64; b[8] = (b[8] & 63) | 128;
    var h = Array.prototype.map.call(b, function (x) { return (x + 256).toString(16).slice(1); }).join('');
    return h.slice(0, 8) + '-' + h.slice(8, 12) + '-' + h.slice(12, 16) + '-' + h.slice(16, 20) + '-' + h.slice(20);
  }

  /* ---- attribution: first landing in this tab wins (survives the A/B redirect) ---- */
  var q = new URLSearchParams(location.search);
  var attr = {};
  try { attr = JSON.parse(ss('bc_attr') || '{}') || {}; } catch (e) { attr = {}; }
  var fresh = ATTR_KEYS.some(function (k) { return q.get(k); });
  if (fresh || !attr.landing_url) {
    attr = {};
    ATTR_KEYS.forEach(function (k) { var v = q.get(k); if (v) attr[k] = v.slice(0, 300); });
    attr.landing_url = (location.origin + location.pathname + location.search).slice(0, 500);
    var ref = ss('bc_ref') || document.referrer || '';
    if (ref.indexOf(location.origin) === 0) ref = '';   // ab.js's own redirect to B isn't a referrer
    attr.referrer = ref.slice(0, 300);
    attr.landed_at = Date.now();
    ss('bc_attr', JSON.stringify(attr));
  }
  if (q.get('test') === '1') ss('bc_test', '1');

  /* Meta click id: use the pixel's _fbc cookie when it exists, else build it from fbclid
     (Meta's documented format fb.1.<ms>.<fbclid>). _fbp only exists once the pixel is on. */
  function fbc() {
    var c = cookie('_fbc');
    if (c) return c;
    return attr.fbclid ? 'fb.1.' + (attr.landed_at || Date.now()) + '.' + attr.fbclid : '';
  }

  /* ---- variant: set by ab.js (A, B, direct = opened v2 by link, none = bot or after the test) ---- */
  function variant() { return (window.BC_AB && window.BC_AB.variant) || 'none'; }

  var openedAt = 0;
  var pendingEventId = null;   // reused on retry, so a retried submit can't make a second row

  function markOpen() { if (!openedAt) openedAt = Date.now(); }

  /* fields: {name, email, country_code, country, agents, age_18, hp, page} */
  function submit(fields) {
    if (!ENDPOINT) return Promise.reject(new Error('nostore'));
    if (!pendingEventId) pendingEventId = uuid();
    var entry = {
      schema: SCHEMA,
      event_id: pendingEventId,
      name: fields.name,
      email: fields.email,
      country_code: fields.country_code,
      country: fields.country,
      agents: fields.agents,
      age_18: fields.age_18 === true,
      hp: fields.hp || '',
      variant: variant(),
      page: fields.page,
      client_ts: new Date().toISOString(),
      form_open_ms: openedAt ? Date.now() - openedAt : -1,
      test: ss('bc_test') === '1' ? 1 : 0,
      fbc: fbc(),
      fbp: cookie('_fbp'),
      user_agent: navigator.userAgent.slice(0, 300)
    };
    ATTR_KEYS.concat(['landing_url', 'referrer']).forEach(function (k) { if (attr[k]) entry[k] = attr[k]; });

    var ac = 'AbortController' in window ? new AbortController() : null;
    var timer = setTimeout(function () { if (ac) ac.abort(); }, TIMEOUT_MS);
    // text/plain keeps this a "simple" CORS request (no preflight), which Apps Script needs.
    return fetch(ENDPOINT, {
      method: 'POST', redirect: 'follow', credentials: 'omit',
      headers: { 'Content-Type': 'text/plain;charset=utf-8' },
      body: JSON.stringify(entry), signal: ac ? ac.signal : undefined
    }).then(function (r) {
      if (!r.ok) throw new Error('http_' + r.status);
      return r.json();
    }).then(function (res) {
      clearTimeout(timer);
      if (!res || res.ok !== true || res.event_id !== entry.event_id) {
        var err = new Error((res && res.error) || 'not_saved'); err.fields = res && res.fields; throw err;
      }
      pendingEventId = null;
      var detail = { event_id: entry.event_id, variant: entry.variant };
      (window.dataLayer = window.dataLayer || []).push({ event: 'bc_waitlist_saved', bc_variant: entry.variant, event_id: entry.event_id });
      try { document.dispatchEvent(new CustomEvent('bc:waitlist-saved', { detail: detail })); } catch (e) {}
      return res;
    }, function (e) { clearTimeout(timer); throw e; });
  }

  var emailOk = function (v) { return /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(v); };
  var COUNTRIES = [["AF", "Afghanistan"], ["AL", "Albania"], ["DZ", "Algeria"], ["AS", "American Samoa"], ["AD", "Andorra"], ["AO", "Angola"], ["AI", "Anguilla"], ["AQ", "Antarctica"], ["AG", "Antigua & Barbuda"], ["AR", "Argentina"], ["AM", "Armenia"], ["AW", "Aruba"], ["AC", "Ascension Island"], ["AU", "Australia"], ["AT", "Austria"], ["AZ", "Azerbaijan"], ["BS", "Bahamas"], ["BH", "Bahrain"], ["BD", "Bangladesh"], ["BB", "Barbados"], ["BY", "Belarus"], ["BE", "Belgium"], ["BZ", "Belize"], ["BJ", "Benin"], ["BM", "Bermuda"], ["BT", "Bhutan"], ["BO", "Bolivia"], ["BA", "Bosnia & Herzegovina"], ["BW", "Botswana"], ["BV", "Bouvet Island"], ["BR", "Brazil"], ["IO", "British Indian Ocean Territory"], ["VG", "British Virgin Islands"], ["BN", "Brunei"], ["BG", "Bulgaria"], ["BF", "Burkina Faso"], ["BI", "Burundi"], ["KH", "Cambodia"], ["CM", "Cameroon"], ["CA", "Canada"], ["IC", "Canary Islands"], ["CV", "Cape Verde"], ["BQ", "Caribbean Netherlands"], ["KY", "Cayman Islands"], ["CF", "Central African Republic"], ["EA", "Ceuta & Melilla"], ["TD", "Chad"], ["CL", "Chile"], ["CN", "China"], ["CX", "Christmas Island"], ["CP", "Clipperton Island"], ["CC", "Cocos (Keeling) Islands"], ["CO", "Colombia"], ["KM", "Comoros"], ["CG", "Congo - Brazzaville"], ["CD", "Congo - Kinshasa"], ["CK", "Cook Islands"], ["CR", "Costa Rica"], ["HR", "Croatia"], ["CU", "Cuba"], ["CW", "Cura\u00e7ao"], ["CY", "Cyprus"], ["CZ", "Czechia"], ["CI", "C\u00f4te d\u2019Ivoire"], ["DK", "Denmark"], ["DG", "Diego Garcia"], ["DJ", "Djibouti"], ["DM", "Dominica"], ["DO", "Dominican Republic"], ["EC", "Ecuador"], ["EG", "Egypt"], ["SV", "El Salvador"], ["GQ", "Equatorial Guinea"], ["ER", "Eritrea"], ["EE", "Estonia"], ["SZ", "Eswatini"], ["ET", "Ethiopia"], ["FK", "Falkland Islands"], ["FO", "Faroe Islands"], ["FJ", "Fiji"], ["FI", "Finland"], ["FR", "France"], ["GF", "French Guiana"], ["PF", "French Polynesia"], ["TF", "French Southern Territories"], ["GA", "Gabon"], ["GM", "Gambia"], ["GE", "Georgia"], ["DE", "Germany"], ["GH", "Ghana"], ["GI", "Gibraltar"], ["GR", "Greece"], ["GL", "Greenland"], ["GD", "Grenada"], ["GP", "Guadeloupe"], ["GU", "Guam"], ["GT", "Guatemala"], ["GG", "Guernsey"], ["GN", "Guinea"], ["GW", "Guinea-Bissau"], ["GY", "Guyana"], ["HT", "Haiti"], ["HM", "Heard & McDonald Islands"], ["HN", "Honduras"], ["HK", "Hong Kong SAR China"], ["HU", "Hungary"], ["IS", "Iceland"], ["IN", "India"], ["ID", "Indonesia"], ["IR", "Iran"], ["IQ", "Iraq"], ["IE", "Ireland"], ["IM", "Isle of Man"], ["IL", "Israel"], ["IT", "Italy"], ["JM", "Jamaica"], ["JP", "Japan"], ["JE", "Jersey"], ["JO", "Jordan"], ["KZ", "Kazakhstan"], ["KE", "Kenya"], ["KI", "Kiribati"], ["KW", "Kuwait"], ["KG", "Kyrgyzstan"], ["LA", "Laos"], ["LV", "Latvia"], ["LB", "Lebanon"], ["LS", "Lesotho"], ["LR", "Liberia"], ["LY", "Libya"], ["LI", "Liechtenstein"], ["LT", "Lithuania"], ["LU", "Luxembourg"], ["MO", "Macao SAR China"], ["MG", "Madagascar"], ["MW", "Malawi"], ["MY", "Malaysia"], ["MV", "Maldives"], ["ML", "Mali"], ["MT", "Malta"], ["MH", "Marshall Islands"], ["MQ", "Martinique"], ["MR", "Mauritania"], ["MU", "Mauritius"], ["YT", "Mayotte"], ["MX", "Mexico"], ["FM", "Micronesia"], ["MD", "Moldova"], ["MC", "Monaco"], ["MN", "Mongolia"], ["ME", "Montenegro"], ["MS", "Montserrat"], ["MA", "Morocco"], ["MZ", "Mozambique"], ["MM", "Myanmar (Burma)"], ["NA", "Namibia"], ["NR", "Nauru"], ["NP", "Nepal"], ["NL", "Netherlands"], ["NC", "New Caledonia"], ["NZ", "New Zealand"], ["NI", "Nicaragua"], ["NE", "Niger"], ["NG", "Nigeria"], ["NU", "Niue"], ["NF", "Norfolk Island"], ["KP", "North Korea"], ["MK", "North Macedonia"], ["MP", "Northern Mariana Islands"], ["NO", "Norway"], ["OM", "Oman"], ["PK", "Pakistan"], ["PW", "Palau"], ["PS", "Palestinian Territories"], ["PA", "Panama"], ["PG", "Papua New Guinea"], ["PY", "Paraguay"], ["PE", "Peru"], ["PH", "Philippines"], ["PN", "Pitcairn Islands"], ["PL", "Poland"], ["PT", "Portugal"], ["PR", "Puerto Rico"], ["QA", "Qatar"], ["RO", "Romania"], ["RU", "Russia"], ["RW", "Rwanda"], ["RE", "R\u00e9union"], ["WS", "Samoa"], ["SM", "San Marino"], ["CQ", "Sark"], ["SA", "Saudi Arabia"], ["SN", "Senegal"], ["RS", "Serbia"], ["SC", "Seychelles"], ["SL", "Sierra Leone"], ["SG", "Singapore"], ["SX", "Sint Maarten"], ["SK", "Slovakia"], ["SI", "Slovenia"], ["SB", "Solomon Islands"], ["SO", "Somalia"], ["ZA", "South Africa"], ["GS", "South Georgia & South Sandwich Islands"], ["KR", "South Korea"], ["SS", "South Sudan"], ["ES", "Spain"], ["LK", "Sri Lanka"], ["BL", "St. Barth\u00e9lemy"], ["SH", "St. Helena"], ["KN", "St. Kitts & Nevis"], ["LC", "St. Lucia"], ["MF", "St. Martin"], ["PM", "St. Pierre & Miquelon"], ["VC", "St. Vincent & Grenadines"], ["SD", "Sudan"], ["SR", "Suriname"], ["SJ", "Svalbard & Jan Mayen"], ["SE", "Sweden"], ["CH", "Switzerland"], ["SY", "Syria"], ["ST", "S\u00e3o Tom\u00e9 & Pr\u00edncipe"], ["TW", "Taiwan"], ["TJ", "Tajikistan"], ["TZ", "Tanzania"], ["TH", "Thailand"], ["TL", "Timor-Leste"], ["TG", "Togo"], ["TK", "Tokelau"], ["TO", "Tonga"], ["TT", "Trinidad & Tobago"], ["TA", "Tristan da Cunha"], ["TN", "Tunisia"], ["TM", "Turkmenistan"], ["TC", "Turks & Caicos Islands"], ["TV", "Tuvalu"], ["TR", "T\u00fcrkiye"], ["UM", "U.S. Outlying Islands"], ["VI", "U.S. Virgin Islands"], ["UG", "Uganda"], ["UA", "Ukraine"], ["AE", "United Arab Emirates"], ["GB", "United Kingdom"], ["US", "United States"], ["UY", "Uruguay"], ["UZ", "Uzbekistan"], ["VU", "Vanuatu"], ["VA", "Vatican City"], ["VE", "Venezuela"], ["VN", "Vietnam"], ["WF", "Wallis & Futuna"], ["EH", "Western Sahara"], ["YE", "Yemen"], ["ZM", "Zambia"], ["ZW", "Zimbabwe"], ["AX", "\u00c5land Islands"]];
  var AGENTS = ['Instinct', 'Muse', 'Hermes', 'ChatGPT', 'Claude', 'Gemini', 'Perplexity', 'Other'];

  /* Country is an active choice (BUR-139 R4): a blank "Select your country" first, then India, then the rest. */
  function fillCountries(sel) {
    function opt(v, t, dis) { var o = document.createElement('option'); o.value = v; o.textContent = t; if (dis) o.disabled = true; return o; }
    sel.textContent = '';
    var ph = opt('', 'Select your country'); ph.selected = true; ph.disabled = true; sel.append(ph);
    sel.append(opt('IN', 'India'), opt('', '──────────', true));
    COUNTRIES.forEach(function (c) { if (c[0] !== 'IN') sel.append(opt(c[0], c[1])); });
    sel.selectedIndex = 0;
  }

  window.BCWaitlist = { submit: submit, markOpen: markOpen, emailOk: emailOk, AGENTS: AGENTS, COUNTRIES: COUNTRIES, fillCountries: fillCountries, enabled: function () { return !!ENDPOINT; } };
})();
