# The Chat v2: motion iterations A, B, C (BUR-159, for BUR-158 · Maya's motion-directions rev 2)

**Status: preview pages, noindex, not linked from the site.** Accepted by Maya (BUR-158) and Ava (BUR-160) for Ram's comparison; Ram hasn't picked a version, so `/v2-chat-option/` and the home page are unchanged. Built on main 7b04d0e (shared `/assets/waitlist.js`, no default country). Pages are `noindex,nofollow`, `ab.js` isn't loaded, and **the waitlist sends nothing** (no network call; it shows "Preview: nothing was sent").

## Open it
Preview paths (Maya's): `/v2-chat-option-motion-a/`, `-b/`, `-c/`, with the switcher at `/v2-chat-option-motion/` and v2 as live at `/v2-chat-option-motion/v2/`. Serve the repo root (`python3 -m http.server`) or open `v2-chat-option-motion/index.html` from disk. No build step. The bar at the bottom of each page switches versions; **Still** shows the reduced-motion version; **Replay** starts again from the top. URL options: `?still`, `?bare` (hides the bar). B only: `?autoplay` (see "Ideas" below).

## Base, and one thing to confirm
The pages are rebuilt from the **live** `/v2-chat-option/index.html` (commit 3e4fcb0) by `_tools/make.py`. Content markup, copy and order are identical to it. Everything decorative is added by `motion.js`, in the motion version only, so the still and no-JS HTML is byte-for-byte v2.

**Base: live v2 (agreed by Maya).** The rev 2 doc names `.bur135/site` (the BUR-135 workspace copy). The live page has since had the BUR-146/152 claim fixes:
- "Checked against your 5 rules: all good ✓" is now "Passed your rules ✓".
- "Retry-loop guard" and "Prepaid" were removed from Control.
- The FAQ no longer names Muse and Instinct as the demo agents.

Building on `.bur135/site` would bring those unconfirmed claims back, so I used live. **Maya agreed (18:53).** B's check dots therefore sit next to "Passed your rules ✓", and there are **three, not five**, so they don't bring back the "5 rules" count that live v2 removed (Maya's call).

## Files (`v2-chat-option-motion/assets/`)
| File | What it is |
|---|---|
| `motion.js` | One engine for A/B/C (6.9 KB gzipped). IntersectionObserver plus one rAF-throttled scroll handler (B only). No libraries, no network. |
| `motion.css` + `motion-a/b/c.css` | Shared states, plus one file per variant. |
| `form-preview.js` | v2's waitlist with the same validation and no network call. |
| `chat-v2.js`, `styles.css`, `fonts/`, `app/` | v2's own files, unchanged. |

## A · Real time (calm, lowest risk)
- **Typing:** the dots last 400–1100 ms depending on message length. While Muse types, the Muse header reads "your AI agent · typing…" (my idea).
- **Bubbles and reactions:** bubbles grow from their tail corner, and reactions pop about 350 ms after their bubble.
- **OTP, in order:** the SMS drops in and buzzes (±2 px, 2 cycles), and its code gets a green underline (my idea). **Then** "364125" is typed digit by digit.
- **Approved:** the Burner push drops, its payment screen slides up beneath it, and ✓ Paid pops last.
- **Blocked:** the red title, then a strike is drawn across ₹640, then "Blocked by your rule" appears. Then the rule card's bar fills and the red segment overshoots past a ₹3,500 marker before settling.
- **Hero:** the headline rises line by line, a purple underline sweeps under *You*, and the stickers drop in one after another. The underline stays, and appears in the still version too, so the last frame matches the still page. On desktop, the dashed divider grows downward (scaleY).

## B · Follow the payment ("product diagram")
- **Guardrail held:** every bubble and panel fades up **once** and never hides again. I checked this: scroll to the blocked part, scroll back up, and all 15 revealed items stay visible. Only decoration follows the scroll: the rail, the payment dot, the hops, the check dots and the rule bar.
- **Desktop:** a rail fills down the divider. The payment dot rides it, hops across each connector (that connector lights up green for Messages, blue for Burner, red for blocked) and takes that app's colour.
- **390 px (no divider):** a dot hops across each dashed gap into Messages and Burner in that app's colour, and a purple dot hops back into Muse at each "Muse · back in your chat" break. It reads, but as a small cue (a 10 px dot over a 14 px gap); see `shots/b-390-hop.png`. If it needs to read louder I'd make the dot bigger, not add a rail.
- **Check dots:** three blue dots beside "Passed your rules ✓" fill one by one as the payment arrives. Decoration only, `aria-hidden`.
- **Blocked:** the bar fills with scroll, crosses ₹3,500, the red hatch flashes with a 2-cycle shake, and the rail dot bounces back red (on mobile, the hop into the blocked panel bounces back). Scrolling up reverses the decoration.
- **Performance:** the scroll handler reads only `scrollY` and positions cached on resize, so there are no layout reads per frame.

## C · Big moments (most energy)
- **Hero and chat:** stickers slap on (and lean towards the pointer on desktop), *You* lands like a stamp, bubbles spring with a little squash, and apps swing in like an app switch with a ring ping in their colour.
- **Confetti:** only on "lesgooo", 12 pieces at most, kept within about 30 px of the reaction, played once.
- **Blocked climax, to your spec:**
  1. The bar fills to ₹3,200.
  2. The ₹640 segment overshoots past the ₹3,500 marker.
  3. The red hatch flashes with a 2-cycle shake (±3 px, 240 ms) and a red ring.
  4. ₹640 is struck through.
  5. "THE RULE THAT SAID NO" slaps on last (scale 1.3 → 1, slight rotate).

  Total about 3.5 s, and the chat waits for it, so nothing upstages it.
- **OTP row:** You ✓ pops with a lime ring; Burner ✕ and Your agent ✕ shake once.

## Feed and Freeze (C): what I did, and why it isn't the full BUR-133 scenes
I didn't drop either scene in verbatim, because both bring copy and markup v2 doesn't have. The feed scene has the "Allow this payment" and "Block future payments" actions and the "Pause {agent}" placeholder. The Freeze scene has a ₹9,550 balance and "Freeze stops every agent". So I applied their **choreography to v2's own elements**:
- **Feed:** rows arrive from the top like new transactions with a brief highlight; on the blocked row the ✕ badge pops, the ₹640 strike is drawn and "Blocked" pops.
- **Freeze:** the sheet slides up, "Freeze now" is tapped (ripple), and the frozen home screen drops in and settles. It plays once and a **Replay** button replays it; this button is the one new visible UI string. It is keyboard operable (checked).

If you want the full scenes, the copy goes to Ram first.

## Shared rules: how they're met
- **Motion and layout:** opacity and translate/scale/rotate only (no box-shadow, filter or clip-path animation). The OTP digits are per-digit opacity. **The motion adds zero layout shift.** The only shift on these pages is v2's own web-font swap about 75 ms after load (0.07 at 390 px, the same on plain v2), before any motion starts. Worth fixing on v2 itself (font metric overrides or a matched fallback), separately from this task.
- **Reduced motion / `?still`:** the complete still page; the overlays, rail, dots, confetti and Replay don't exist there. If motion.js fails to load, content shows after 3 s anyway.
- **Content and keyboard:** chat text stays in the HTML (BUR-146). In A and C, the v2 fail-safes remain (several items at once, jump links), plus focus or Find inside the chat shows it all at once. In B nothing ever hides again. The quick replies work as in v2.
- **Readers who scroll ahead (A/C):** the timed chat catches up, so it never trails the scroll.

## Changes for Ram to approve (behaviour only, not copy or claims)
1. **A:** the Muse header reads "your AI agent · typing…" while Muse types.
2. **A:** a permanent purple underline under *You* in the hero (Maya's direction; it's in the still version too).
3. **C:** a "Replay" button under the Freeze screenshots.
4. **All:** the hero headline lines are `inline-block`; below about 360 px they can wrap slightly differently from v2. In C, *You* is `inline-block` too.

## Ideas of my own
- A's "typing…" status in the Muse header and the green underline on the OTP code.
- B's `?autoplay`: "Watch it happen ↓" scrolls through the story for you, and any wheel, touch, key or click hands control back. It's **off by default** because the shared rules say no scroll-jacking. Try `/v2-chat-option-motion-b/?autoplay`.
- C's stickers lean towards the pointer on desktop.

## Checks run (Google Chrome via Playwright 1.66, headless, macOS)
- **v2, A, B, C at 390 × 844, 834 × 1112 and 1440 × 900, motion on and reduced (24 runs):**
  - 0 console errors, 0 failed requests, 0 requests outside the page's own files.
  - No horizontal scroll (scrollWidth equals the viewport throughout a full scroll).
  - Everything visible at the end of the scroll.
  - Layout shift: the motion versions are ≤ v2 in every case; the remaining shift is v2's font swap, as above.
- **Keyboard:** Tab reaches the quick replies in 6 presses in every variant and mode. The focused chip is visible with a focus ring, and Enter lands on "How it works" (heading focused, top at 76 px). C: the Replay button works with Enter and keeps a visible focus ring.
- **B guardrail:** after reading to the blocked part and scrolling 2,500 px back up, 0 of 15 revealed items are hidden; only the decorative bar reversed.
- **Waitlist:** filled in and sent on all four pages; 0 network requests.
- **4× CPU throttle** (wheel scroll through the chat, rAF frame times). Headless Chrome renders in software, so absolute numbers are pessimistic for every page, v2 included; compare relatively:

  | Mean frame time | v2 | A | B | C |
  |---|---|---|---|---|
  | 390 px | 63 ms | 62 ms | 75 ms | 78 ms |
  | 1440 px | 75 ms | 62 ms | 84 ms | 77 ms |

  So A costs nothing, and B and C add about 10–15 ms per frame under this load. B's scroll handler doesn't read layout, so most of that is likely compositing; a real mid-range Android check is still needed.

## Not checked
Safari/iOS and Firefox (the individual translate/scale/rotate properties need Safari 14.1+ or Firefox 72+); a real Android phone; screen readers (no story text changed and the decoration is `aria-hidden`, but not tested with VoiceOver or TalkBack); Lighthouse.
