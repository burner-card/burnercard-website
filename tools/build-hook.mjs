// Builds apps-script/BurnerWaitlist.gs from apps-script/Code.gs (BUR-152).
// BurnerWaitlist.gs is an add-on file for the EXISTING waitlist web app, which is already public:
// every Burner name sits inside one wrapper, so nothing clashes with that project's own code.
// Usage: node tools/build-hook.mjs [--check]
import { readFileSync, writeFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const dir = join(dirname(fileURLToPath(import.meta.url)), '../apps-script');
let core = readFileSync(join(dir, 'Code.gs'), 'utf8');
core = core.replace(/^\/\*\*[\s\S]*?\*\/\s*/, '');                                   // header comment
core = core.replace(/\/\/ ---- standalone entry points[\s\S]*?\/\/ ---- end standalone ----\n/, '');
core = core.replace("var SHEET_PROP = 'SHEET_ID';", "var SHEET_PROP = 'BURNER_SHEET_ID';")
           .replace('var ALLOW_ACTIVE = false;', 'var ALLOW_ACTIVE = true;');
if (/function do(Get|Post)\b/.test(core)) throw new Error('standalone entry points leaked into the add-on');
const indented = core.trim().split('\n').map(l => (l ? '  ' + l : l)).join('\n');
const out = `/**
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
${indented}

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
`;
const p = join(dir, 'BurnerWaitlist.gs');
let cur = ''; try { cur = readFileSync(p, 'utf8'); } catch {}
if (process.argv.includes('--check')) { if (cur !== out) { console.log('BurnerWaitlist.gs is stale'); process.exit(1); } }
else if (cur !== out) { writeFileSync(p, out); console.log('updated apps-script/BurnerWaitlist.gs'); }
