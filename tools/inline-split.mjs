// Inlines assets/split.js at the top of <head> in both A/B pages (BUR-152).
// Usage: node tools/inline-split.mjs [--check]   (--check exits 1 if a page is out of date)
import { readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const src = readFileSync(join(root, 'assets/split.js'), 'utf8')
  .replace(/^\/\*[\s\S]*?\*\/\s*/, '')              // header comment
  .split('\n').map(l => l.replace(/\s+\/\/ .*$/, '').trim()).filter(Boolean).join('\n');
const pages = { 'index.html': 'old', 'chat/index.html': 'chat' };
const START = '<!-- bc-split:start -->', END = '<!-- bc-split:end -->';
let stale = false;
for (const [file, page] of Object.entries(pages)) {
  const p = join(root, file);
  const html = readFileSync(p, 'utf8');
  const block = `${START}<script>${src}('${page}');</script>${END}`;
  let out;
  if (html.includes(START)) out = html.replace(new RegExp(`${START}[\\s\\S]*?${END}`), () => block);
  else out = html.replace(/<meta charset="utf-8">\s*/i, m => `${m}${block}\n`);
  if (out !== html) {
    stale = true;
    if (!process.argv.includes('--check')) { writeFileSync(p, out); console.log('updated', file); }
    else console.log('stale', file);
  }
}
if (process.argv.includes('--check') && stale) process.exit(1);
