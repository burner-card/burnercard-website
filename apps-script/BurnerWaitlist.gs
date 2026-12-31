/**
 * Burner waitlist add-on for the existing waitlist web app (BUR-152).
 * GENERATED from Code.gs by tools/build-hook.mjs. Don't edit by hand.
 *
 * Install (in the project behind the current waitlist /exec URL):
 *   1. Add a script file named BurnerWaitlist and paste this file into it.
 *   2. Make this the first line inside the project's existing doPost(e):
 *        var burner = burnerWaitlistRoute(e); if (burner) return burner;
 *   3. If the project isn't bound to the waitlist sheet, add the Script property BURNER_SHEET_ID.
 *   4. Deploy > Manage deployments > Edit > Version: New version > Deploy (same URL).
 * Only requests with schema "bc-waitlist-2" (the burnercard.in forms) are handled here.
 * Everything else falls through to the existing code, unchanged.
 */
var BurnerWaitlist_ = (function () {
  var SCHEMA = 'bc-waitlist-2';
  var COLUMNS = [
    'row_id', 'server_ts', 'server_ts_ist', 'client_ts', 'name', 'email', 'email_norm', 'country_code', 'country',
    'age_18_confirmed', 'agents', 'variant', 'page', 'utm_source', 'utm_medium', 'utm_campaign',
    'utm_content', 'utm_term', 'campaign_id', 'adset_id', 'ad_id', 'placement', 'site_source', 'fbclid', 'fbc', 'fbp',
    'event_id', 'form_open_ms', 'honeypot', 'user_agent', 'referrer', 'landing_url', 'test', 'bot_flag', 'dup_of',
    'legit_l1', 'exclude_reason', 'verify_sent_at', 'verified_at', 'capi_status', 'schema'
  ];
  var LIMITS = { name: 100, email: 254, country: 80, agents: 300, other: 300 };
  var INTERNAL_DOMAINS = ['hyperface.co', 'burnercard.in', 'example.com', 'example.org', 'test.com', 'mailinator.com'];

  var SHEET_PROP = 'BURNER_SHEET_ID';   // BurnerWaitlist.gs uses BURNER_SHEET_ID
  var ALLOW_ACTIVE = true;      // BurnerWaitlist.gs may fall back to the sheet the script is bound to


  function handle_(e) {
    var d;
    try {
      d = JSON.parse((e && e.postData && e.postData.contents) || '');
      if (!d || typeof d !== 'object' || Array.isArray(d)) throw new Error('not an object');
    } catch (err) {
      return json_({ ok: false, error: 'bad_request' });
    }

    var bad = validate_(d);
    if (bad.length) return json_({ ok: false, error: 'invalid', fields: bad });

    var lock = LockService.getScriptLock();
    if (!lock.tryLock(10000)) return json_({ ok: false, error: 'busy' });
    try {
      var sh = sheet_();
      var col = colIndex_(sh);

      // Idempotent: a retried submit (same event_id) never makes a second row.
      var existing = findRow_(sh, col.event_id, d.event_id);
      if (existing) {
        return json_({ ok: true, duplicate: true, event_id: d.event_id, row_id: sh.getRange(existing, col.row_id).getValue() });
      }

      var now = new Date();
      var emailNorm = normEmail_(d.email);
      var dupRow = findRow_(sh, col.email_norm, emailNorm);
      var flags = botFlags_(d);
      var test = String(d.test) === '1' || isInternal_(emailNorm);
      var reasons = [];
      if (test) reasons.push('test');
      if (flags.length) reasons.push('bot_' + flags[0]);
      if (dupRow) reasons.push('dup');

      var rowId = Utilities.getUuid();
      var rec = {
        row_id: rowId,
        server_ts: now.toISOString(),
        server_ts_ist: Utilities.formatDate(now, 'Asia/Kolkata', 'yyyy-MM-dd HH:mm:ss'),
        client_ts: str_(d.client_ts, 40),
        name: str_(d.name, LIMITS.name),
        email: str_(d.email, LIMITS.email).trim(),
        email_norm: emailNorm,
        country_code: str_(d.country_code, 2).toUpperCase(),
        country: str_(d.country, LIMITS.country),
        age_18_confirmed: d.age_18 === true,
        agents: str_(d.agents, LIMITS.agents),
        variant: str_(d.variant, 10),
        page: str_(d.page, 200),
        utm_source: str_(d.utm_source, 300), utm_medium: str_(d.utm_medium, 300), utm_campaign: str_(d.utm_campaign, 300),
        utm_content: str_(d.utm_content, 300), utm_term: str_(d.utm_term, 300),
        campaign_id: str_(d.campaign_id, 64), adset_id: str_(d.adset_id, 64), ad_id: str_(d.ad_id, 64),
        placement: str_(d.placement, 100), site_source: str_(d.site_source, 100),
        fbclid: str_(d.fbclid, 300), fbc: str_(d.fbc, 400), fbp: str_(d.fbp, 100),
        event_id: str_(d.event_id, 64),
        form_open_ms: typeof d.form_open_ms === 'number' ? Math.round(d.form_open_ms) : '',
        honeypot: str_(d.hp, 200),
        user_agent: str_(d.user_agent, 300),
        referrer: str_(d.referrer, 300),
        landing_url: str_(d.landing_url, 500),
        test: test ? 1 : 0,
        bot_flag: flags.join(','),
        dup_of: dupRow ? sh.getRange(dupRow, col.row_id).getValue() : '',
        legit_l1: '',            // filled by the daily check (MX, disposable domains: BUR-139 R1/R3)
        exclude_reason: reasons.join(','),
        verify_sent_at: '', verified_at: '',
        capi_status: 'off',
        schema: str_(d.schema, 20)
      };

      if (prop_('CAPI_ENABLED') === '1' && !reasons.length) rec.capi_status = sendCapiLead_(rec);

      sh.appendRow(COLUMNS.map(function (c) { return safeCell_(rec[c]); }));
      return json_({ ok: true, event_id: rec.event_id, row_id: rowId });
    } catch (err) {
      console.error('waitlist error: ' + (err && err.message));   // no personal data in logs
      return json_({ ok: false, error: 'server' });
    } finally {
      lock.releaseLock();
    }
  }

  /* ---------- checks ---------- */

  function validate_(d) {
    var bad = [];
    var name = typeof d.name === 'string' ? d.name.trim() : '';
    var email = typeof d.email === 'string' ? d.email.trim() : '';
    if (name.length < 2 || name.length > LIMITS.name) bad.push('name');
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email) || email.length > LIMITS.email) bad.push('email');
    if (!/^[A-Za-z]{2}$/.test(String(d.country_code || ''))) bad.push('country');
    if (typeof d.agents !== 'string' || !d.agents.trim()) bad.push('agents');
    if (d.age_18 !== true) bad.push('age_18');
    if (!/^[0-9a-f-]{16,64}$/i.test(String(d.event_id || ''))) bad.push('event_id');
    if (['A', 'B', 'direct', 'none'].indexOf(d.variant) < 0) bad.push('variant');
    return bad;
  }

  // BUR-139 R6, the parts that can be checked at submit time. Flagged rows are still saved, so raw
  // counts stay honest; they just don't count as legitimate.
  function botFlags_(d) {
    var f = [];
    if (d.hp) f.push('honeypot');
    if (typeof d.form_open_ms === 'number' && d.form_open_ms >= 0 && d.form_open_ms < 3000) f.push('fast');
    var n = String(d.name || '');
    if (/https?:|www\.|@/i.test(n) || /^[\d\s]+$/.test(n)) f.push('name');
    return f;
  }

  function normEmail_(email) {
    var e = String(email || '').trim().toLowerCase();
    var at = e.lastIndexOf('@');
    if (at < 1) return e;
    var local = e.slice(0, at), domain = e.slice(at + 1);
    if (domain === 'googlemail.com') domain = 'gmail.com';
    local = local.split('+')[0];
    if (domain === 'gmail.com') local = local.replace(/\./g, '');
    return local + '@' + domain;
  }

  function isInternal_(emailNorm) {
    var domain = emailNorm.split('@')[1] || '';
    return INTERNAL_DOMAINS.indexOf(domain) > -1;
  }

  /* ---------- sheet ---------- */

  function sheet_() {
    var id = prop_(SHEET_PROP);
    var ss = id ? SpreadsheetApp.openById(id) : (ALLOW_ACTIVE ? SpreadsheetApp.getActiveSpreadsheet() : null);
    if (!ss) throw new Error(SHEET_PROP + ' not set');
    var name = prop_('TAB_NAME') || 'Burner';
    var sh = ss.getSheetByName(name);
    if (!sh) {
      sh = ss.insertSheet(name);
      sh.getRange(1, 1, 1, COLUMNS.length).setValues([COLUMNS]).setFontWeight('bold');
      sh.setFrozenRows(1);
    }
    return sh;
  }

  function colIndex_(sh) {
    var head = sh.getRange(1, 1, 1, sh.getLastColumn()).getValues()[0];
    var idx = {};
    COLUMNS.forEach(function (c) {
      var i = head.indexOf(c);
      if (i < 0) throw new Error('missing column ' + c);
      idx[c] = i + 1;
    });
    return idx;
  }

  function findRow_(sh, column, value) {
    if (!value || sh.getLastRow() < 2) return 0;
    var hit = sh.getRange(2, column, sh.getLastRow() - 1, 1).createTextFinder(String(value)).matchEntireCell(true).findNext();
    return hit ? hit.getRow() : 0;
  }

  /* ---------- helpers ---------- */

  function str_(v, max) {
    if (v === undefined || v === null) return '';
    return String(v).replace(/[\u0000-\u001f\u007f]/g, ' ').slice(0, max);
  }

  // Stop formula injection: a cell that starts with = + - @ is stored as text.
  function safeCell_(v) {
    if (typeof v === 'string' && /^[=+\-@\t\r]/.test(v)) return "'" + v;
    return v === undefined ? '' : v;
  }

  function prop_(k) {
    return PropertiesService.getScriptProperties().getProperty(k);
  }

  function json_(o) {
    return ContentService.createTextOutput(JSON.stringify(o)).setMimeType(ContentService.MimeType.JSON);
  }

  /* ---------- Meta Conversions API (off until CAPI_ENABLED=1; not yet tested against Meta) ---------- */

  function sendCapiLead_(rec) {
    var pixel = prop_('META_PIXEL_ID'), token = prop_('META_CAPI_TOKEN');
    if (!pixel || !token) return 'no_config';
    var sha = function (s) {
      return Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256, s, Utilities.Charset.UTF_8)
        .map(function (b) { return ('0' + (b & 255).toString(16)).slice(-2); }).join('');
    };
    var user = { em: [sha(rec.email.toLowerCase())], country: [sha(rec.country_code.toLowerCase())], client_user_agent: rec.user_agent };
    if (rec.fbc) user.fbc = rec.fbc;
    if (rec.fbp) user.fbp = rec.fbp;
    var body = {
      data: [{
        event_name: 'Lead', event_time: Math.floor(Date.now() / 1000), event_id: rec.event_id,
        action_source: 'website', event_source_url: rec.landing_url || 'https://burnercard.in/',
        user_data: user, custom_data: { variant: rec.variant }
      }]
    };
    try {
      var r = UrlFetchApp.fetch('https://graph.facebook.com/v21.0/' + encodeURIComponent(pixel) + '/events?access_token=' + encodeURIComponent(token), {
        method: 'post', contentType: 'application/json', payload: JSON.stringify(body), muteHttpExceptions: true
      });
      return r.getResponseCode() === 200 ? 'sent' : 'error_' + r.getResponseCode();
    } catch (err) {
      return 'error';
    }
  }

  /* ---------- maintenance: run from the editor ---------- */

  /** Deletes every row flagged test=1 in the Burner tab (used after end-to-end testing). */
  function purgeTestRows() {
    var sh = sheet_(), col = colIndex_(sh), last = sh.getLastRow();
    if (last < 2) return 0;
    var vals = sh.getRange(2, col.test, last - 1, 1).getValues();
    var n = 0;
    for (var i = vals.length - 1; i >= 0; i--) {
      if (String(vals[i][0]) === '1') { sh.deleteRow(i + 2); n++; }
    }
    console.log('deleted ' + n + ' test rows');
    return n;
  }

  function route(e) {
    var d;
    try { d = JSON.parse((e && e.postData && e.postData.contents) || ''); } catch (err) { return null; }
    return d && d.schema === SCHEMA ? handle_(e) : null;
  }
  return { route: route, purge: purgeTestRows };
})();

/** Returns the Burner reply for burnercard.in sign-ups, or null for anything else. */
function burnerWaitlistRoute(e) { return BurnerWaitlist_.route(e); }

/** Run from the editor after testing: deletes every test=1 row in the Burner tab. */
function purgeBurnerTestRows() { return BurnerWaitlist_.purge(); }
