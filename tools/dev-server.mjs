// Local preview of the site with a working waitlist, for QA (BUR-152). No dependencies.
//   node tools/dev-server.mjs            site on http://localhost:8787, endpoint on :8788
// The endpoint runs the real apps-script/Code.gs against an in-memory sheet (tools/gas-sim.mjs).
// Like Apps Script, it lives on another origin and answers POST with a 302 to the JSON result.
//   GET  :8788/__rows        rows saved so far (JSON)
//   POST :8788/__mode?m=fail  make the next saves fail (m=ok to restore), to test error handling
import http from 'node:http';
import { readFileSync, existsSync, statSync } from 'node:fs';
import { join, extname, dirname, normalize } from 'node:path';
import { fileURLToPath } from 'node:url';
import { randomUUID } from 'node:crypto';
import { loadGas } from './gas-sim.mjs';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const SITE = +(process.env.PORT || 8787), API = SITE + 1;
const gas = loadGas({ codePath: join(root, 'apps-script/Code.gs') });
const results = new Map();
let mode = 'ok';
const types = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.css': 'text/css', '.svg': 'image/svg+xml', '.jpg': 'image/jpeg', '.png': 'image/png', '.woff2': 'font/woff2', '.txt': 'text/plain', '.json': 'application/json' };

http.createServer((req, res) => {
  const url = new URL(req.url, `http://localhost:${SITE}`);
  let p = normalize(decodeURIComponent(url.pathname)).replace(/^(\.\.[/\\])+/, '');
  let f = join(root, p);
  if (existsSync(f) && statSync(f).isDirectory()) {
    if (!p.endsWith('/')) { res.writeHead(301, { Location: p + '/' + url.search }); return res.end(); }
    f = join(f, 'index.html');
  }
  if (!f.startsWith(root) || !existsSync(f)) { res.writeHead(404); return res.end('not found'); }
  let body = readFileSync(f);
  if (p === '/assets/waitlist.js') body = body.toString().replace(/var ENDPOINT = '[^']*';/, `var ENDPOINT = 'http://localhost:${API}/exec';`);
  res.writeHead(200, { 'Content-Type': types[extname(f)] || 'application/octet-stream', 'Cache-Control': 'no-store' });
  res.end(body);
}).listen(SITE, () => console.log(`site     http://localhost:${SITE}/`));

http.createServer((req, res) => {
  const url = new URL(req.url, `http://localhost:${API}`);
  const cors = { 'Access-Control-Allow-Origin': '*' };
  const send = (code, obj, extra = {}) => { res.writeHead(code, { ...cors, 'Content-Type': 'application/json', ...extra }); res.end(obj === undefined ? '' : JSON.stringify(obj)); };
  if (req.method === 'POST' && url.pathname === '/exec') {
    let raw = ''; req.on('data', c => { raw += c; }); req.on('end', () => {
      if (mode === 'fail') return send(500, { ok: false, error: 'server' });
      const out = gas.post(raw); const k = randomUUID(); results.set(k, out);
      send(302, undefined, { Location: `http://localhost:${API}/echo?k=${k}` });
    });
    return;
  }
  if (req.method === 'GET' && url.pathname === '/echo') { const r = results.get(url.searchParams.get('k')); return send(r ? 200 : 404, r || { ok: false }); }
  if (req.method === 'GET' && url.pathname === '/exec') return send(200, JSON.parse(gas.ctx.doGet().content));
  if (url.pathname === '/__rows') return send(200, gas.sheet() ? gas.sheet().records() : []);
  if (url.pathname === '/__mode') { mode = url.searchParams.get('m') === 'fail' ? 'fail' : 'ok'; return send(200, { mode }); }
  // Apps Script doesn't answer CORS preflights, so neither do we: a preflighted request fails here too.
  if (req.method === 'OPTIONS') { res.writeHead(405); return res.end(); }
  send(404, { ok: false });
}).listen(API, () => console.log(`endpoint http://localhost:${API}/exec (Code.gs + in-memory sheet)`));
