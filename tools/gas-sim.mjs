// Minimal Google Apps Script stand-in so apps-script/Code.gs runs unchanged in Node (tests only).
// Covers just what Code.gs uses: SpreadsheetApp, LockService, ContentService, Utilities,
// PropertiesService. Cells starting with ' are shown without the apostrophe, as in Sheets.
import vm from 'node:vm';
import { readFileSync } from 'node:fs';
import { createHash, randomUUID } from 'node:crypto';

const display = v => (typeof v === 'string' && v.startsWith("'") ? v.slice(1) : String(v ?? ''));

class Sheet {
  constructor(name) { this.name = name; this.rows = []; }
  getLastRow() { return this.rows.length; }
  getLastColumn() { return Math.max(0, ...this.rows.map(r => r.length)); }
  appendRow(vals) { this.rows.push(vals.slice()); }
  deleteRow(r) { this.rows.splice(r - 1, 1); }
  setFrozenRows() {}
  getRange(r, c, nr = 1, nc = 1) {
    const sh = this;
    return {
      getValues: () => Array.from({ length: nr }, (_, i) => Array.from({ length: nc }, (_, j) => (sh.rows[r - 1 + i] || [])[c - 1 + j] ?? '')),
      getValue: () => (sh.rows[r - 1] || [])[c - 1] ?? '',
      setValues(v) { v.forEach((row, i) => { sh.rows[r - 1 + i] = sh.rows[r - 1 + i] || []; row.forEach((x, j) => { sh.rows[r - 1 + i][c - 1 + j] = x; }); }); return this; },
      setFontWeight() { return this; },
      createTextFinder(text) {
        let whole = false;
        return {
          matchEntireCell(b) { whole = b; return this; },
          findNext() {
            for (let i = 0; i < nr; i++) for (let j = 0; j < nc; j++) {
              const v = display((sh.rows[r - 1 + i] || [])[c - 1 + j]);
              if (whole ? v === text : v.includes(text)) return { getRow: () => r + i };
            }
            return null;
          }
        };
      }
    };
  }
  // test helper: rows as objects keyed by the header row
  records() { const [h, ...rest] = this.rows; return h ? rest.map(r => Object.fromEntries(h.map((k, i) => [k, r[i]]))) : []; }
}

export function loadGas({ props = { SHEET_ID: 'test-sheet' }, codePath, extraCode = '' } = {}) {
  const sheets = new Map();
  const ss = {
    getSheetByName: n => sheets.get(n) || null,
    insertSheet: n => { const s = new Sheet(n); sheets.set(n, s); return s; }
  };
  const logs = [];
  const ctx = {
    SpreadsheetApp: { openById: id => { if (id !== props.SHEET_ID && id !== props.BURNER_SHEET_ID) throw new Error('no sheet'); return ss; }, getActiveSpreadsheet: () => (props.BOUND ? ss : null) },
    LockService: { getScriptLock: () => ({ tryLock: () => true, waitLock() {}, releaseLock() {} }) },
    ContentService: { MimeType: { JSON: 'application/json' }, createTextOutput: s => ({ content: s, setMimeType() { return this; } }) },
    PropertiesService: { getScriptProperties: () => ({ getProperty: k => props[k] ?? null }) },
    Utilities: {
      getUuid: () => randomUUID(),
      formatDate: (d, tz) => new Intl.DateTimeFormat('sv-SE', { timeZone: tz, year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', second: '2-digit', hour12: false }).format(d),
      DigestAlgorithm: { SHA_256: 'sha256' }, Charset: { UTF_8: 'utf8' },
      computeDigest: (alg, s) => [...createHash(alg).update(s, 'utf8').digest()].map(b => (b > 127 ? b - 256 : b))
    },
    UrlFetchApp: { fetch: () => { throw new Error('UrlFetchApp is not simulated'); } },
    console: { log: m => logs.push(String(m)), error: m => logs.push(String(m)) }
  };
  vm.createContext(ctx);
  vm.runInContext(readFileSync(codePath, 'utf8'), ctx, { filename: codePath.split('/').pop() });
  if (extraCode) vm.runInContext(extraCode, ctx, { filename: 'existing.gs' });
  const post = body => JSON.parse(ctx.doPost({ postData: { contents: typeof body === 'string' ? body : JSON.stringify(body) } }).content);
  return { ctx, post, sheet: name => sheets.get(name || props.TAB_NAME || 'Burner'), logs };
}
