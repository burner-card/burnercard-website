"""BUR-159: build the motion-preview pages from the live v2 page. Run from the repo root:
    python3 v2-chat-option-motion/_tools/make.py

Not needed to view anything: the generated pages are committed. This keeps the previews
identical to /v2-chat-option/index.html, so story, copy, markup and order cannot drift.

Outputs (Maya's preview paths, motion-directions rev 2):
  /v2-chat-option-motion-a/  /v2-chat-option-motion-b/  /v2-chat-option-motion-c/
  /v2-chat-option-motion/v2/   v2 as live, for comparison
  /v2-chat-option-motion/      the switcher page (hand-written index.html) and shared assets/

Per page it only:
  - points styles, fonts and app crops at the shared assets folder
  - removes /ab.js (previews are outside the A/B test) and swaps chat.js for preview scripts
    whose waitlist sends nothing
  - for a, b, c: adds data-motion, a tiny boot script in <head> and the variant's CSS/JS
  - adds the floating preview bar (hidden with ?bare)
Content markup is untouched: everything decorative is added by motion.js, in the motion version only.
"""
import re
from pathlib import Path

root = Path(__file__).resolve().parents[2]
src = (root / 'v2-chat-option/index.html').read_text()
HUB = 'v2-chat-option-motion'

NAMES = {'v2': 'v2 as live (reference)', 'a': 'A · Real time', 'b': 'B · Follow the payment', 'c': 'C · Big moments'}
DIRS = {'v2': f'{HUB}/v2', 'a': f'{HUB}-a', 'b': f'{HUB}-b', 'c': f'{HUB}-c'}

# Runs before first paint. Hides the animated parts only when motion is allowed, and gives up
# after 3 s if motion.js never loads, so content can never stay hidden (BUR-146).
BOOT = ("<script>(function(d){var s=/[?&]still/.test(location.search)||matchMedia('(prefers-reduced-motion: reduce)').matches;"
        "d.classList.add(s?'still':'mo');if(!s)setTimeout(function(){if(!window.BC_MOTION)d.classList.remove('mo')},3000)})"
        "(document.documentElement)</script>")


def rel(frm, to):
    up = '../' * len(Path(DIRS[frm]).parts)
    return up + to


def switcher(cur):
    links = ''.join(
        f'<a href="{rel(cur, DIRS[k])}/index.html"{" aria-current=page" if k == cur else ""}>{k.upper() if k != "v2" else "v2"}</a>'
        for k in NAMES)
    return ('<nav class="pv" aria-label="Motion previews" data-pv>'
            f'<a class="pv__home" href="{rel(cur, HUB)}/index.html">All</a>' + links +
            '<a href="?still" data-pv-still>Still</a><a href="?" data-pv-replay>Replay</a></nav>\n'
            f'<script src="{rel(cur, HUB)}/assets/switcher.js"></script>\n')


def build(key):
    A = rel(key, HUB) + '/assets/'
    s = src
    s = s.replace('<script src="/ab.js"></script>', '')
    s = s.replace('href="/favicon.svg"', f'href="{rel(key, "favicon.svg")}"')
    s = s.replace('href="fonts/', f'href="{A}fonts/').replace('href="styles.css"', f'href="{A}styles.css"')
    s = s.replace('src="app/', f'src="{A}app/')
    s = re.sub(r'<title>(.*?)</title>', lambda m: f'<title>{NAMES[key]} · motion preview · {m.group(1)}</title>', s)
    head_extra = f'<link rel="stylesheet" href="{A}switcher.css">\n'
    if key == 'v2':
        scripts = f'<script src="{A}chat-v2.js"></script>\n<script src="{A}form-preview.js"></script>\n'
    else:
        s = s.replace('<html lang="en-IN">', f'<html lang="en-IN" data-motion="{key}">')
        head_extra = (BOOT + f'\n<link rel="stylesheet" href="{A}motion.css">\n'
                      f'<link rel="stylesheet" href="{A}motion-{key}.css">\n' + head_extra)
        scripts = f'<script src="{A}form-preview.js"></script>\n<script src="{A}motion.js"></script>\n'
    s = s.replace('</head>', head_extra + '</head>', 1)
    assert s.count('<script src="chat.js"></script>') == 1
    s = s.replace('<script src="chat.js"></script>', scripts + switcher(key))
    assert 'ab.js' not in s and 'script.google' not in s
    d = root / DIRS[key]
    d.mkdir(parents=True, exist_ok=True)
    (d / 'index.html').write_text(s)
    print('wrote', DIRS[key] + '/index.html', len(s))


for k in NAMES:
    build(k)
