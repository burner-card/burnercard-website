// Unit tests for apps-script/Code.gs, run in the Apps Script stand-in.  node --test tools/test-apps-script.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { randomUUID } from 'node:crypto';
import { loadGas } from './gas-sim.mjs';

const codePath = join(dirname(fileURLToPath(import.meta.url)), '../apps-script/Code.gs');
const entry = (over = {}) => ({
  schema: 'bc-waitlist-2', event_id: randomUUID(), name: 'Asha Test', email: 'asha.test+bc@gmail.com',
  country_code: 'IN', country: 'India', agents: 'ChatGPT, Muse', age_18: true, hp: '', variant: 'B',
  page: 'burnercard.in/v2-chat-option · AB test B', client_ts: new Date().toISOString(), form_open_ms: 9000,
  test: 1, utm_source: 'meta', ad_id: '120200000001', fbclid: 'IwAR-test', fbc: 'fb.1.1.IwAR-test', fbp: '', ...over
});

test('saves a valid entry to the Burner tab with a server timestamp and variant', () => {
  const g = loadGas({ codePath });
  const e = entry();
  const r = g.post(e);
  assert.equal(r.ok, true); assert.equal(r.event_id, e.event_id); assert.ok(r.row_id);
  const [row] = g.sheet('Burner').records();
  assert.equal(row.variant, 'B'); assert.equal(row.page, 'burnercard.in/v2-chat-option · AB test B'); assert.equal(row.email_norm, 'ashatest@gmail.com');
  assert.equal(row.age_18_confirmed, true); assert.equal(row.ad_id, '120200000001'); assert.equal(row.test, 1);
  assert.match(row.server_ts, /^\d{4}-\d\d-\d\dT/); assert.match(row.server_ts_ist, /^\d{4}-\d\d-\d\d \d\d:\d\d:\d\d$/);
  assert.equal(row.exclude_reason, 'test'); assert.equal(row.capi_status, 'off');
});

test('the same event_id twice makes one row (safe retries)', () => {
  const g = loadGas({ codePath });
  const e = entry();
  const a = g.post(e), b = g.post(e);
  assert.equal(b.ok, true); assert.equal(b.duplicate, true); assert.equal(b.row_id, a.row_id);
  assert.equal(g.sheet().records().length, 1);
});

test('honeypot, too-fast and junk names are saved but flagged (server-side)', () => {
  const g = loadGas({ codePath });
  assert.equal(g.post(entry({ hp: 'Acme', test: 0, email: 'a@corp.in' })).ok, true);
  assert.equal(g.post(entry({ form_open_ms: 800, test: 0, email: 'b@corp.in' })).ok, true);
  assert.equal(g.post(entry({ name: 'http://spam', test: 0, email: 'c@corp.in' })).ok, true);
  const rows = g.sheet().records();
  assert.deepEqual(rows.map(r => r.bot_flag), ['honeypot', 'fast', 'name']);
  assert.deepEqual(rows.map(r => r.exclude_reason), ['bot_honeypot', 'bot_fast', 'bot_name']);
});

test('a second sign-up with the same normalised email is flagged dup', () => {
  const g = loadGas({ codePath });
  const a = g.post(entry({ email: 'Priya.K@gmail.com', test: 0 }));
  g.post(entry({ email: 'priyak+x@googlemail.com', test: 0 }));
  const rows = g.sheet().records();
  assert.equal(rows[1].dup_of, a.row_id); assert.equal(rows[1].exclude_reason, 'dup'); assert.equal(rows[0].exclude_reason, '');
});

test('rejects bad payloads without writing', () => {
  const g = loadGas({ codePath });
  assert.deepEqual(g.post('not json'), { ok: false, error: 'bad_request' });
  for (const [over, field] of [[{ age_18: false }, 'age_18'], [{ age_18: 'true' }, 'age_18'], [{ country_code: '' }, 'country'],
    [{ email: 'nope' }, 'email'], [{ name: 'A' }, 'name'], [{ agents: '' }, 'agents'], [{ variant: 'x' }, 'variant'], [{ event_id: '' }, 'event_id']]) {
    const r = g.post(entry(over));
    assert.equal(r.ok, false); assert.equal(r.error, 'invalid'); assert.ok(r.fields.includes(field), field);
  }
  assert.equal(g.sheet(), undefined);
});

test('formula injection is neutralised', () => {
  const g = loadGas({ codePath });
  g.post(entry({ name: '=HYPERLINK("http://x")', agents: '+cmd', test: 0, email: 'd@corp.in' }));
  const raw = g.sheet().rows[1];
  assert.ok(raw.includes('\'=HYPERLINK("http://x")')); assert.ok(raw.includes("'+cmd"));
});

test('internal and example domains are marked test even without test=1', () => {
  const g = loadGas({ codePath });
  g.post(entry({ test: 0, email: 'qa@example.com' }));
  assert.equal(g.sheet().records()[0].test, 1);
});

test('purgeTestRows removes only test rows', () => {
  const g = loadGas({ codePath });
  g.post(entry()); g.post(entry({ test: 0, email: 'real@corp.in' })); g.post(entry());
  assert.equal(g.ctx.purgeTestRows(), 2);
  assert.deepEqual(g.sheet().records().map(r => r.email), ['real@corp.in']);
});

test('uses TAB_NAME and refuses to run without SHEET_ID', () => {
  const g = loadGas({ codePath, props: { SHEET_ID: 's', TAB_NAME: 'Burner waitlist' } });
  g.post(entry());
  assert.equal(g.sheet('Burner waitlist').records().length, 1);
  const h = loadGas({ codePath, props: {} });
  assert.deepEqual(h.post(entry()), { ok: false, error: 'server' });
});
