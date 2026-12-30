"""BUR-159: build the motion-preview pages from the live v2 page. Run from the repo root:
    python3 preview-bur159/_tools/make.py

Not needed to view anything: the generated pages are committed. This only keeps the previews
identical to /v2-chat-option/index.html apart from the changes listed below, so the story,
copy and claims cannot drift.

Per page it:
  - points styles, fonts and app screens at ../assets/ (shared by all previews)
  - removes /ab.js (previews are outside the A/B test) and swaps chat.js for preview scripts
    whose waitlist sends nothing
  - for the motion variants (a, b, c): adds data-motion, a tiny boot script in <head> and the
    variant's CSS/JS; wraps the OTP the customer types in a <span> so it can be typed out
    (text unchanged)
  - adds the floating preview switcher (hidden with ?bare)
"""
import re
from pathlib import Path

root = Path(__file__).resolve().parents[2]
src = (root / 'v2-chat-option/index.html').read_text()
out_dir = root / 'preview-bur159'

NAMES = {
    'v2': 'v2 as live (reference)',
    'a': 'A · Real time',
    'b': 'B · Follow the payment',
    'c': 'C · Big moments',
}

# Runs before first paint. Hides the animated parts only when motion is allowed, and gives up
# after 3 s if motion.js never loads, so content can never stay hidden (BUR-146).
BOOT = ("<script>(function(d){var s=/[?&]still/.test(location.search)||matchMedia('(prefers-reduced-motion: reduce)').matches;"
        "d.classList.add(s?'still':'mo');if(!s)setTimeout(function(){if(!window.BC_MOTION)d.classList.remove('mo')},3000)})"
        "(document.documentElement)</script>")


def switcher(cur):
    links = ''.join(
        f'<a href="../{k}/index.html"{" aria-current=page" if k == cur else ""}>{k.upper() if k != "v2" else "v2"}</a>'
        for k in NAMES)
    return ('<nav class="pv" aria-label="Motion previews" data-pv>'
            '<a class="pv__home" href="../index.html">BUR-159</a>' + links +
            '<a href="?still" data-pv-still>Still</a><a href="?" data-pv-replay>Replay</a></nav>\n'
            '<script src="../assets/switcher.js"></script>\n')


def build(key):
    s = src
    s = s.replace('<script src="/ab.js"></script>', '')
    s = s.replace('href="/favicon.svg"', 'href="../../favicon.svg"')
    s = s.replace('href="fonts/', 'href="../assets/fonts/').replace('href="styles.css"', 'href="../assets/styles.css"')
    s = s.replace('src="app/', 'src="../assets/app/')
    s = re.sub(r'<title>(.*?)</title>', lambda m: f'<title>{NAMES[key]} · motion preview · {m.group(1)}</title>', s)
    head_extra = '<link rel="stylesheet" href="../assets/switcher.css">\n'
    if key == 'v2':
        scripts = '<script src="../assets/chat-v2.js"></script>\n<script src="../assets/form-preview.js"></script>\n'
    else:
        s = s.replace('<html lang="en-IN">', f'<html lang="en-IN" data-motion="{key}">')
        head_extra = (BOOT + '\n<link rel="stylesheet" href="../assets/motion.css">\n'
                      f'<link rel="stylesheet" href="../assets/motion-{key}.css">\n' + head_extra)
        n = s.count('<div class="b">364125')
        assert n == 1, n
        s = s.replace('<div class="b">364125', '<div class="b"><span class="otp-typed">364125</span>')
        scripts = ('<script src="../assets/form-preview.js"></script>\n'
                   '<script src="../assets/motion.js"></script>\n')
    s = s.replace('</head>', head_extra + '</head>', 1)
    assert s.count('<script src="chat.js"></script>') == 1
    s = s.replace('<script src="chat.js"></script>', scripts + switcher(key))
    assert 'ab.js' not in s and 'script.google' not in s
    d = out_dir / key
    d.mkdir(exist_ok=True)
    (d / 'index.html').write_text(s)
    print('wrote', d / 'index.html', len(s))


for k in NAMES:
    build(k)
