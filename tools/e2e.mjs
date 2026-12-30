// Browser end-to-end checks for the A/B test (BUR-152). Needs Chrome and puppeteer-core:
//   npm i --prefix /tmp/bc-tools puppeteer-core && node tools/dev-server.mjs &
//   PUPPETEER_DIR=/tmp/bc-tools node tools/e2e.mjs [--shots out/dir] [--base http://localhost:8787] [--n 200]
import { createRequire } from 'node:module';
import { mkdirSync } from 'node:fs';
import { join } from 'node:path';
import assert from 'node:assert/strict';

const arg = (k, d) => { const i = process.argv.indexOf(k); return i > -1 ? process.argv[i + 1] : d; };
const BASE = arg('--base', 'http://localhost:8787');
const API = BASE.replace(/:(\d+)$/, (_, p) => ':' + (+p + 1));
const SHOTS = arg('--shots', null);
const N = +arg('--n', 200);
const RUN = Date.now();
if (SHOTS) mkdirSync(SHOTS, { recursive: true });
const require = createRequire(join(process.env.PUPPETEER_DIR || process.cwd(), 'noop.js'));
const puppeteer = require('puppeteer-core');
const browser = await puppeteer.launch({
  executablePath: process.env.CHROME || '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
  headless: true, args: ['--no-first-run']
});
const PHONE = { width: 390, height: 844, deviceScaleFactor: 3, isMobile: true, hasTouch: true };
const UA = 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Mobile/15E148 Safari/604.1';
const rows = async () => (await fetch(API + '/__rows')).json();
const mode = m => fetch(API + '/__mode?m=' + m, { method: 'POST' });
const results = [];
async function check(name, fn) {
  try { await fn(); results.push(['PASS', name]); console.log('PASS', name); }
  catch (e) { results.push(['FAIL', name, e.message]); console.log('FAIL', name, '\n   ', e.message); }
}
// Records every paint (first-paint / first-contentful-paint) per URL path, across same-tab navigations.
const PAINT_SPY = `(() => { try { new PerformanceObserver(l => { const a = JSON.parse(sessionStorage.getItem('__paints') || '[]');
  l.getEntries().forEach(e => a.push(location.pathname + ' ' + e.name)); sessionStorage.setItem('__paints', JSON.stringify(a)); })
  .observe({ type: 'paint', buffered: true }); } catch (e) {} })();`;
async function freshPage(phone = true) {
  const ctx = await browser.createBrowserContext();
  const page = await ctx.newPage();
  if (phone) { await page.setViewport(PHONE); await page.setUserAgent(UA); }
  const errors = [];
  page.on('pageerror', e => errors.push(e.message));
  page.on('console', m => { if (m.type() === 'error') errors.push(m.text()); });
  await page.evaluateOnNewDocument(PAINT_SPY);
  return { ctx, page, errors };
}
const path = page => new URL(page.url()).pathname;

await check(`50/50 split over ${N} new visitors, each on the right page, wrong page never painted`, async () => {
  const count = { old: 0, chat: 0 };
  const ctx = await browser.createBrowserContext();
  for (let i = 0; i < N; i++) {
    const page = await ctx.newPage();
    await page.evaluateOnNewDocument(PAINT_SPY);
    await page.goto(BASE + '/?utm_source=split_test', { waitUntil: 'domcontentloaded' });
    await page.waitForFunction('window.BC_VARIANT', { timeout: 10000 });
    const v = await page.evaluate('window.BC_VARIANT');
    count[v]++;
    assert.equal(path(page), v === 'chat' ? '/chat/' : '/');
    if (v === 'chat') {
      await new Promise(r => setTimeout(r, 150));
      const paints = await page.evaluate("JSON.parse(sessionStorage.getItem('__paints')||'[]')");
      assert.ok(!paints.some(p => p.startsWith('/ ')), 'old page painted before redirect: ' + paints);
    }
    await page.deleteCookie(...(await page.cookies())); await page.evaluate('localStorage.clear(); sessionStorage.clear()');
    await page.close();
  }
  await ctx.close();
  const share = count.chat / N;
  console.log('    split', count, 'chat share', share.toFixed(3));
  // 99.9% interval for a fair coin: ±3.29·sqrt(.25/N)
  assert.ok(Math.abs(share - 0.5) <= 3.29 * Math.sqrt(0.25 / N), 'split outside 99.9% band: ' + JSON.stringify(count));
});

await check('variant is sticky across 5 reloads', async () => {
  const { ctx, page } = await freshPage();
  await page.goto(BASE + '/'); await page.waitForFunction('window.BC_VARIANT');
  const first = await page.evaluate('window.BC_VARIANT');
  for (let i = 0; i < 5; i++) {
    await page.goto(BASE + '/'); await page.waitForFunction('window.BC_VARIANT');
    assert.equal(await page.evaluate('window.BC_VARIANT'), first);
    assert.equal(await page.evaluate('window.BC_VARIANT_SOURCE'), 'sticky');
  }
  await ctx.close();
});

await check('overrides: ?v=chat and ?v=old work from either URL and stick', async () => {
  const { ctx, page } = await freshPage();
  await page.goto(BASE + '/?v=chat'); await page.waitForFunction('window.BC_VARIANT');
  assert.equal(path(page), '/chat/'); assert.equal(await page.evaluate('BC_VARIANT_SOURCE'), 'override');
  await page.goto(BASE + '/'); await page.waitForFunction('window.BC_VARIANT');
  assert.equal(path(page), '/chat/', 'override did not stick');
  assert.equal(await page.evaluate('BC_VARIANT_SOURCE'), 'sticky', 'a later plain visit should be sticky, not override');
  await page.goto(BASE + '/chat/?v=old'); await page.waitForFunction('window.BC_VARIANT');
  assert.equal(path(page), '/'); assert.equal(await page.evaluate('BC_VARIANT'), 'old');
  await page.goto(BASE + '/'); await page.waitForFunction('window.BC_VARIANT');
  assert.equal(path(page), '/');
  await page.goto(BASE + '/?v=old'); await page.waitForFunction('window.BC_VARIANT');
  assert.equal(path(page), '/');
  await ctx.close();
});

await check('old prototype URL /v2-chat-option/ lands on /chat/', async () => {
  const { ctx, page } = await freshPage();
  await page.goto(BASE + '/v2-chat-option/?x=1'); await page.waitForFunction('window.BC_VARIANT');
  assert.equal(path(page), '/chat/');
  await ctx.close();
});

async function fillOld(page, { age = true, country = 'IN', email = 'qa.old@example.com' } = {}) {
  await page.click('button.gcta[data-open]');
  await page.waitForSelector('#modal:not([hidden])');
  await page.type('#name', 'QA Old Variant'); await page.type('#email', email);
  assert.equal(await page.$eval('#country', s => s.value), '', 'country must start blank');
  if (country) await page.select('#country', country);
  await page.click('label[for=agent-3]');   // ChatGPT
  if (age) await page.click('#age');
  await new Promise(r => setTimeout(r, 3100));   // a person takes >3 s; faster is flagged as a bot
}
async function fillChat(page, { age = true, country = 'IN', email = 'qa.chat@example.com' } = {}) {
  await page.$eval('#join', el => el.scrollIntoView());
  await page.type('#wl-name', 'QA Chat Variant'); await page.type('#wl-email', email);
  assert.equal(await page.$eval('#wl-country', s => s.value), '', 'country must start blank');
  if (country) await page.select('#wl-country', country);
  await page.click('input[name=agent][value=Muse] + span');
  if (age) await page.click('#wl-age + span');
  await new Promise(r => setTimeout(r, 3100));
}

await check('old variant: 18+ and country are required; nothing is sent until they are', async () => {
  const before = (await rows()).length;
  const { ctx, page } = await freshPage();
  await page.goto(BASE + '/?v=old&test=1'); await page.waitForFunction('window.BCWaitlist');
  await fillOld(page, { age: false, country: null });
  await page.click('#submit');
  assert.match(await page.$eval('#f-age .err', e => e.textContent), /18/);
  assert.match(await page.$eval('#f-country .err', e => e.textContent), /country/i);
  await new Promise(r => setTimeout(r, 500));
  assert.equal((await rows()).length, before);
  await ctx.close();
});

await check('old variant: saves with variant=old, UTMs, fbc, test=1; success only after the server confirms', async () => {
  const { ctx, page, errors } = await freshPage();
  await page.goto(BASE + '/?v=old&test=1&utm_source=meta&utm_medium=paid_social&utm_campaign=bc_leads_202701_01&utm_content=c01_reel_rule&ad_id=120200001&fbclid=IwAR_OLD');
  await page.waitForFunction('window.BCWaitlist');
  await fillOld(page);
  if (SHOTS) await page.screenshot({ path: join(SHOTS, 'old-phone-form.png') });
  await page.click('#submit');
  await page.waitForSelector('#waitlist .done', { timeout: 10000 });
  if (SHOTS) await page.screenshot({ path: join(SHOTS, 'old-phone-success.png') });
  const r = (await rows()).at(-1);
  assert.equal(r.variant, 'old'); assert.equal(r.variant_source, 'override'); assert.equal(r.test, 1);
  assert.equal(r.utm_source, 'meta'); assert.equal(r.utm_campaign, 'bc_leads_202701_01'); assert.equal(r.ad_id, '120200001');
  assert.equal(r.fbclid, 'IwAR_OLD'); assert.match(r.fbc, /^fb\.1\.\d+\.IwAR_OLD$/);
  assert.equal(r.age_18_confirmed, true); assert.equal(r.country_code, 'IN'); assert.equal(r.agents, 'ChatGPT');
  assert.match(r.event_id, /^[0-9a-f-]{36}$/); assert.ok(r.form_open_ms >= 3000); assert.equal(r.bot_flag, '');
  assert.deepEqual(errors, []);
  await ctx.close();
});

await check('chat variant (assigned via root redirect): saves with variant=chat, keeps UTMs and the outside referrer', async () => {
  const { ctx, page, errors } = await freshPage();
  // arrive from another site (a click from 127.0.0.1 counts as cross-origin), through the root A/B redirect
  const other = BASE.replace('localhost', '127.0.0.1');
  await page.goto(other + '/privacy.html');
  await Promise.all([page.waitForNavigation(), page.evaluate(u => { location.href = u; }, BASE + '/?v=chat&test=1&utm_source=meta&utm_content=c02_feed_booked&adset_id=1202002&fbclid=IwAR_CHAT')]);
  await page.waitForFunction('window.BCWaitlist'); assert.equal(path(page), '/chat/');
  await fillChat(page);
  if (SHOTS) await page.screenshot({ path: join(SHOTS, 'chat-phone-form.png') });
  await page.click('#waitlist [type=submit]');
  await page.waitForSelector('#waitlist .done', { timeout: 10000 });
  if (SHOTS) await page.screenshot({ path: join(SHOTS, 'chat-phone-success.png') });
  const r = (await rows()).at(-1);
  assert.equal(r.variant, 'chat'); assert.equal(r.page, 'localhost/chat/');
  assert.equal(r.utm_content, 'c02_feed_booked'); assert.equal(r.adset_id, '1202002'); assert.equal(r.fbclid, 'IwAR_CHAT');
  assert.equal(r.referrer, other + '/'); assert.equal(r.agents, 'Muse'); assert.equal(r.test, 1);
  assert.deepEqual(errors, []);
  await ctx.close();
});

await check('a failed save shows an error, never success; the retry saves exactly one row', async () => {
  const { ctx, page } = await freshPage();
  await page.goto(BASE + '/chat/?test=1'); await page.waitForFunction('window.BCWaitlist');
  await fillChat(page, { email: 'qa.retry.' + RUN + '@example.com' });
  await mode('fail');
  await page.click('#waitlist [type=submit]');
  await page.waitForSelector('#wl-msg:not([hidden])', { timeout: 10000 });
  assert.equal(await page.$('#waitlist .done'), null);
  assert.equal(await page.$eval('#waitlist [type=submit]', b => b.disabled), false);
  if (SHOTS) await page.screenshot({ path: join(SHOTS, 'chat-phone-error.png') });
  await mode('ok');
  await page.click('#waitlist [type=submit]');
  await page.waitForSelector('#waitlist .done', { timeout: 10000 });
  assert.equal((await rows()).filter(r => r.email === 'qa.retry.' + RUN + '@example.com').length, 1);
  await ctx.close();
});

await check('honeypot is enforced by the server (row flagged, visitor still sees success)', async () => {
  const { ctx, page } = await freshPage();
  await page.goto(BASE + '/?v=old&test=1'); await page.waitForFunction('window.BCWaitlist');
  await fillOld(page, { email: 'qa.bot@example.com' });
  await page.$eval('#company', el => { el.value = 'Bot Inc'; });
  await page.click('#submit'); await page.waitForSelector('#waitlist .done');
  const r = (await rows()).at(-1);
  assert.equal(r.referrer, '', 'direct visit should have no referrer');
  assert.equal(r.bot_flag, 'honeypot'); assert.match(r.exclude_reason, /bot_honeypot/);
  await ctx.close();
});

await check('chat page: all story text is in the HTML (no JS needed)', async () => {
  const html = await (await fetch(BASE + '/chat/')).text();
  for (const t of ['364125</b> is your OTP', 'Travel budget ₹3,500 a month', 'Booked ✅ 3 nights in Goa']) assert.ok(html.includes(t), t);
  assert.ok(!/noindex/.test(html)); assert.ok(html.includes('<link rel="canonical" href="https://burnercard.in/">'));
});

await check('chat page: a tall renderer sees every chat item within 1.5 s (reveal fail-safe)', async () => {
  const { ctx, page } = await freshPage(false);
  await page.setViewport({ width: 412, height: 9000 });
  await page.goto(BASE + '/chat/', { waitUntil: 'load' });
  await new Promise(r => setTimeout(r, 1500));
  const hidden = await page.$$eval('.story .m, .story .o', els => els.filter(e => getComputedStyle(e).opacity !== '1').length);
  assert.equal(hidden, 0, hidden + ' items still hidden');
  await ctx.close();
});

await check('chat page: no layout shift above 0.05 through a full scroll; first view weight', async () => {
  const { ctx, page, errors } = await freshPage();
  const cdp = await page.createCDPSession(); await cdp.send('Network.enable');
  let bytes = 0, fonts = 0; const seen = [];
  cdp.on('Network.loadingFinished', e => { bytes += e.encodedDataLength; });
  cdp.on('Network.responseReceived', e => { seen.push(e.response.url); if (e.type === 'Font') fonts++; });
  await page.evaluateOnNewDocument(() => { window.__cls = 0; new PerformanceObserver(l => l.getEntries().forEach(e => { if (!e.hadRecentInput) window.__cls += e.value; })).observe({ type: 'layout-shift', buffered: true }); });
  await page.goto(BASE + '/chat/', { waitUntil: 'networkidle0' });
  const first = bytes;
  for (let y = 0; y < 12000; y += 300) { await page.evaluate(v => scrollTo(0, v), y); await new Promise(r => setTimeout(r, 120)); }
  await new Promise(r => setTimeout(r, 2500));
  const cls = await page.evaluate('window.__cls');
  console.log(`    first view ${(first / 1024).toFixed(0)} KB (uncompressed on localhost), ${fonts} font files; full scroll ${(bytes / 1024).toFixed(0)} KB; CLS ${cls.toFixed(4)}`);
  assert.ok(fonts <= 2, fonts + ' font files'); assert.ok(cls <= 0.05, 'CLS ' + cls);
  assert.ok(!seen.some(u => /txn-|home-frozen|freeze-sheet|home\.jpg|rules\.jpg/.test(u)), 'old screenshot files requested');
  assert.deepEqual(errors, []);
  await ctx.close();
});

if (SHOTS) await check('phone screenshots of both variants (top of page)', async () => {
  mkdirSync(SHOTS, { recursive: true });
  for (const v of ['old', 'chat']) {
    const { ctx, page } = await freshPage();
    await page.goto(`${BASE}/?v=${v}`, { waitUntil: 'networkidle0' });
    await new Promise(r => setTimeout(r, 800));
    await page.screenshot({ path: join(SHOTS, `${v}-phone-top.png`) });
    await ctx.close();
  }
});

await browser.close();
const failed = results.filter(r => r[0] === 'FAIL');
console.log(`\n${results.length - failed.length}/${results.length} passed`);
process.exit(failed.length ? 1 : 0);
