// Browser checks for the BUR-139 form additions on both A (/) and B (/v2-chat-option/) (BUR-152).
// Uses the live ab.js unchanged and apps-script/Code.gs behind tools/dev-server.mjs.
//   node tools/dev-server.mjs &   PUPPETEER_DIR=/path/with/puppeteer-core node tools/e2e.mjs [--shots dir]
import { createRequire } from 'node:module';
import { mkdirSync } from 'node:fs';
import { join } from 'node:path';
import assert from 'node:assert/strict';

const arg = (k, d) => { const i = process.argv.indexOf(k); return i > -1 ? process.argv[i + 1] : d; };
const BASE = arg('--base', 'http://localhost:8787');
const API = BASE.replace(/:(\d+)$/, (_, p) => ':' + (+p + 1));
const SHOTS = arg('--shots', null);
const RUN = Date.now();
if (SHOTS) mkdirSync(SHOTS, { recursive: true });
const require = createRequire(join(process.env.PUPPETEER_DIR || process.cwd(), 'noop.js'));
const puppeteer = require('puppeteer-core');
const browser = await puppeteer.launch({ executablePath: process.env.CHROME || '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', headless: true });
// ab.js never redirects bots, and headless Chrome's UA counts as one, so use a phone UA.
const UA = 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Mobile/15E148 Safari/604.1';
const PHONE = { width: 390, height: 844, deviceScaleFactor: 3, isMobile: true, hasTouch: true };
const rows = async () => (await fetch(API + '/__rows')).json();
const mode = m => fetch(API + '/__mode?m=' + m, { method: 'POST' });
const results = [];
async function check(name, fn) {
  try { await fn(); results.push(['PASS', name]); console.log('PASS', name); }
  catch (e) { results.push(['FAIL', name, e.message]); console.log('FAIL', name, '\n   ', e.message); }
}
async function fresh() {
  const ctx = await browser.createBrowserContext(); const page = await ctx.newPage();
  await page.setViewport(PHONE); await page.setUserAgent(UA);
  const errors = []; page.on('pageerror', e => errors.push(e.message)); page.on('console', m => { if (m.type() === 'error') errors.push(m.text()); });
  return { ctx, page, errors };
}
const path = p => new URL(p.url()).pathname;
const pause = ms => new Promise(r => setTimeout(r, ms));

async function fillA(page, { email, age = true, country = 'IN' }) {
  await page.waitForFunction('window.BCWaitlist');
  await page.click('button.gcta[data-open]'); await page.waitForSelector('#modal:not([hidden])');
  await page.type('#name', 'QA Variant A'); await page.type('#email', email);
  assert.equal(await page.$eval('#country', s => s.value), '', 'A: country must start blank');
  if (country) await page.select('#country', country);
  await page.click('label[for=agent-3]');   // ChatGPT
  if (age) await page.click('#age');
  await pause(3100);   // a person takes >3 s; faster is flagged as a bot
}
async function fillB(page, { email, age = true, country = 'IN' }) {
  await page.waitForFunction('window.BCWaitlist');
  await page.$eval('#join', el => el.scrollIntoView());
  await page.type('[data-form] [name=name]', 'QA Variant B'); await page.type('[data-form] [name=email]', email);
  assert.equal(await page.$eval('[data-country]', s => s.value), '', 'B: country must start blank');
  if (country) await page.select('[data-country]', country);
  await page.click('[data-form] input[name=agent][value=Muse] + span');
  if (age) await page.click('[data-form] .age span');
  await pause(3100);
}
const doneB = page => page.waitForFunction(() => /on the list/.test(document.querySelector('[data-form] [type=submit]').textContent), { timeout: 10000 });

await check('A: 18+ and country are required; nothing is sent until both are set', async () => {
  const before = (await rows()).length;
  const { ctx, page } = await fresh();
  await page.goto(BASE + '/?v=a&test=1'); await fillA(page, { email: `qa.a.req.${RUN}@example.com`, age: false, country: null });
  await page.click('#submit');
  assert.match(await page.$eval('#f-age .err', e => e.textContent), /18/);
  assert.match(await page.$eval('#f-country .err', e => e.textContent), /country/i);
  await pause(500); assert.equal((await rows()).length, before);
  await ctx.close();
});

await check('A: saves variant A with the same page tag, UTMs, fbclid/fbc, event id, test=1; success after the server confirms', async () => {
  const { ctx, page, errors } = await fresh();
  await page.goto(BASE + '/?v=a&test=1&utm_source=meta&utm_medium=paid_social&utm_campaign=bc_leads_202701_01&ad_id=1202001&fbclid=IwAR_A');
  assert.equal(path(page), '/');
  await fillA(page, { email: `qa.a.${RUN}@example.com` });
  if (SHOTS) await page.screenshot({ path: join(SHOTS, 'A-phone-form.png') });
  await page.click('#submit'); await page.waitForSelector('#waitlist .done', { timeout: 10000 });
  if (SHOTS) await page.screenshot({ path: join(SHOTS, 'A-phone-success.png') });
  const r = (await rows()).at(-1);
  assert.equal(r.variant, 'A'); assert.equal(r.page, 'localhost (light) · AB test A');
  assert.equal(r.utm_source, 'meta'); assert.equal(r.utm_campaign, 'bc_leads_202701_01'); assert.equal(r.ad_id, '1202001');
  assert.equal(r.fbclid, 'IwAR_A'); assert.match(r.fbc, /^fb\.1\.\d+\.IwAR_A$/); assert.match(r.event_id, /^[0-9a-f-]{36}$/);
  assert.equal(r.age_18_confirmed, true); assert.equal(r.country_code, 'IN'); assert.equal(r.test, 1); assert.equal(r.bot_flag, '');
  assert.deepEqual(errors, []);
  await ctx.close();
});

await check('B (via the live ab.js redirect): 18+ and country required; saves variant B with its page tag and UTMs', async () => {
  const { ctx, page, errors } = await fresh();
  await page.goto(BASE + '/?v=b&test=1&utm_source=meta&utm_content=c02_feed_booked&adset_id=1202002&fbclid=IwAR_B');
  await page.waitForFunction('window.BCWaitlist'); assert.equal(path(page), '/v2-chat-option/');
  const before = (await rows()).length;
  await fillB(page, { email: `qa.b.${RUN}@example.com`, age: false, country: null });
  await page.click('[data-form] [type=submit]'); await pause(400);
  assert.match(await page.$eval('[data-form-status]', e => e.textContent), /country|18/i);
  assert.equal((await rows()).length, before);
  await page.select('[data-country]', 'IN'); await page.click('[data-form] .age span');
  if (SHOTS) await page.screenshot({ path: join(SHOTS, 'B-phone-form.png') });
  await page.click('[data-form] [type=submit]'); await doneB(page);
  if (SHOTS) await page.screenshot({ path: join(SHOTS, 'B-phone-success.png') });
  const r = (await rows()).at(-1);
  assert.equal(r.variant, 'B'); assert.equal(r.page, 'localhost/v2-chat-option · AB test B');
  assert.equal(r.utm_content, 'c02_feed_booked'); assert.equal(r.adset_id, '1202002'); assert.equal(r.fbclid, 'IwAR_B');
  assert.equal(r.agents, 'Muse'); assert.equal(r.age_18_confirmed, true); assert.equal(r.test, 1);
  assert.deepEqual(errors, []);
  await ctx.close();
});

await check('B: a failed save shows an error, never success; the retry saves exactly one row', async () => {
  const { ctx, page } = await fresh();
  const email = `qa.b.retry.${RUN}@example.com`;
  await page.goto(BASE + '/?v=b&test=1'); await fillB(page, { email });
  await mode('fail');
  await page.click('[data-form] [type=submit]');
  await page.waitForFunction(() => document.querySelector('[data-form-status]').classList.contains('err'), { timeout: 10000 });
  assert.doesNotMatch(await page.$eval('[data-form] [type=submit]', b => b.textContent), /on the list/);
  if (SHOTS) await page.screenshot({ path: join(SHOTS, 'B-phone-error.png') });
  await mode('ok');
  await page.click('[data-form] [type=submit]'); await doneB(page);
  assert.equal((await rows()).filter(r => r.email === email).length, 1);
  await ctx.close();
});

await check('A: a failed save shows an error, never success', async () => {
  const { ctx, page } = await fresh();
  await page.goto(BASE + '/?v=a&test=1'); await fillA(page, { email: `qa.a.fail.${RUN}@example.com` });
  await mode('fail'); await page.click('#submit');
  await page.waitForSelector('#formmsg:not([hidden])', { timeout: 10000 });
  assert.equal(await page.$('#waitlist .done'), null);
  await mode('ok'); await ctx.close();
});

await check('honeypot is enforced by the server on both A and B (row flagged, visitor sees success)', async () => {
  for (const v of ['a', 'b']) {
    const { ctx, page } = await fresh();
    await page.goto(`${BASE}/?v=${v}&test=1`);
    if (v === 'a') { await fillA(page, { email: `qa.bot.a.${RUN}@example.com` }); await page.$eval('#company', el => { el.value = 'Bot Inc'; }); await page.click('#submit'); await page.waitForSelector('#waitlist .done'); }
    else { await fillB(page, { email: `qa.bot.b.${RUN}@example.com` }); await page.$eval('[name=company]', el => { el.value = 'Bot Inc'; }); await page.click('[data-form] [type=submit]'); await doneB(page); }
    const r = (await rows()).at(-1);
    assert.equal(r.bot_flag, 'honeypot', v); assert.match(r.exclude_reason, /bot_honeypot/);
    await ctx.close();
  }
});

await check('B opened by direct link is recorded as variant "direct"', async () => {
  const { ctx, page } = await fresh();
  await page.goto(BASE + '/v2-chat-option/?test=1'); await fillB(page, { email: `qa.b.direct.${RUN}@example.com` });
  await page.click('[data-form] [type=submit]'); await doneB(page);
  const r = (await rows()).at(-1);
  assert.equal(r.variant, 'direct'); assert.equal(r.page, 'localhost/v2-chat-option · direct link');
  await ctx.close();
});

await check('the A/B split itself still works (ab.js unchanged): ?v=b → B, sticky; ?v=a → A, sticky', async () => {
  const { ctx, page } = await fresh();
  const go = async u => { await page.goto(BASE + u, { waitUntil: 'domcontentloaded' }); await page.waitForFunction('window.BC_AB'); return [path(page), await page.evaluate('BC_AB.variant')]; };
  assert.deepEqual(await go('/?v=b'), ['/v2-chat-option/', 'B']); assert.deepEqual(await go('/'), ['/v2-chat-option/', 'B']);
  assert.deepEqual(await go('/?v=a'), ['/', 'A']); assert.deepEqual(await go('/'), ['/', 'A']);
  await ctx.close();
});

await browser.close();
const failed = results.filter(r => r[0] === 'FAIL');
console.log(`\n${results.length - failed.length}/${results.length} passed`);
process.exit(failed.length ? 1 : 0);
