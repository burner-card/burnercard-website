# The Chat v2: motion iterations A, B, C (BUR-159, for BUR-158)

**Status: done in prototype. Not live.** This folder is on a local branch, `bur-159-motion-iterations`. It is not pushed and not merged. `/v2-chat-option/` and `main` are untouched. Every page is `noindex,nofollow`, `ab.js` isn't loaded, and **the waitlist sends nothing**: the live endpoint is removed and the form only shows "Preview: nothing was sent".

## Open it
Serve the repo root (`python3 -m http.server`) and open `/preview-bur159/`, or open `preview-bur159/index.html` straight from disk. No build step. The bar at the bottom of each page switches between v2, A, B and C. **Still** shows the reduced-motion version; **Replay** starts again from the top. URL options: `?still`, `?bare` (hides the bar, for recordings).

## Base
Each page is the **live** `/v2-chat-option/index.html` (commit 3e4fcb0), rebuilt by `_tools/make.py`. That script only changes asset paths, removes `ab.js`, swaps the scripts and adds the preview bar. Story text, copy and claims are byte-identical to v2. The one markup change is a `<span>` around the OTP the customer types, so it can be typed out (text unchanged). Shared files are in `assets/`: v2's `styles.css`, fonts and app crops (unchanged), plus:

| File | What it is |
|---|---|
| `motion.js` | One engine for all three (16.8 KB, 5.8 KB gzipped). No libraries, no network. |
| `motion.css` | Shared states: chat hidden until revealed, the typed OTP, the reaction pop, the ₹640 strike line, the send bubble, confetti. |
| `motion-a.css`, `motion-b.css`, `motion-c.css` | One file per variant (4–8 KB each). |
| `form-preview.js` | v2's waitlist code with the same validation and **no network call**. |
| `chat-v2.js` | v2's reveal script, used by the v2 reference page. |

## The three iterations

### A · Real time
**Idea:** the page plays like a real phone, not a slideshow. The Muse "typing…" dots last as long as the message would take to type, and the Muse header briefly reads "your AI agent · typing…". Bubbles grow from their tail corner, and reactions pop in just after their bubble. The OTP is typed digit by digit. In Messages, the SMS drops in with a small "buzz" and the code gets a green underline. In Burner, the push drops in, then the app screen rises out of it ("tap the notification and the payment is right there"). On the blocked payment, the rule bar fills to ₹3,200, the ₹640 pushes it over, and the card shakes once. The connectors draw out from the chat. Hero: lines rise, the lime highlight sweeps under "You", and the stickers are stuck on one by one. Below the chat, the card slides into tile 1, the rule stickers stick on, "You ✓" arrives first while Burner ✕ and Your agent ✕ shake "no", feed rows slide in, the ₹640 strike line draws, and the Control ✓s pop.
**Compared with v2:** the same reveal-on-scroll, made realistic and choreographed inside each app. **Trade-off:** almost none. It keeps v2's catch-up rules and adds one: if the reader scrolls ahead, typing and holds shorten, and anything already passed appears at once, so the chat never trails the scroll.

### B · Follow the payment
**Idea:** the reader's scroll is the clock. Bubbles and app panels are scrubbed in by scroll position and go back out when you scroll up. A progress rail fills down the dashed boundary between the agent and your apps; on mobile it runs down the left edge of the thread. A payment dot rides the rail. When it reaches an app, that connector lights up in the app's colour (Messages green, Burner blue, blocked red), a dot hops across, and the rail dot takes that colour. The rule bar fills as you scroll and turns red past ₹3,500, with one shake. Hero stickers drift at different speeds. **"Watch it happen ↓" now plays the story by scrolling for you** (about 120–150 px/s); any wheel, touch, key or click hands control back straight away.
**Compared with v2:** time-based reveals become position-based, plus the rail, the hops and the scrolling CTA. **Trade-off:** a scroll handler runs (one `requestAnimationFrame` per frame, positions cached, about 60 elements, transform/opacity only). It's smooth in Chrome but should be checked on a low-end Android. No typing dots: the pacing is yours.

### C · Big moments
**Idea:** fewer, bigger, more playful beats, closest to the Meta creatives' energy. Stickers fall and bounce, and on desktop they lean towards the pointer and wiggle on hover. "You" lands like a stamp. Bubbles spring with a little squash, and 🎉 on "lesgooo" throws a small confetti burst. App panels swing in like an app switch (from the side on desktop, from below on mobile), and a ring pings off each notification. **The blocked payment is the climax:** the "rule that said no" tag is stamped on, the bar goes over, the panel shakes, and the rule card pulses red. Below the chat everything is bouncier. Pressing Send throws confetti.
**Compared with v2:** more character and a clear peak at the block. **Trade-off:** the most motion. Confetti adds about 20 short-lived `<span>`s, twice. The red and lime pulses animate `box-shadow` once each (a small paint cost). This may be too much for some people; it is the one to tone down if Maya picks it.

## Unchanged in all three
- Story, copy, claims and the three-app colours (Muse purple, Messages green, Burner blue). Test data only (•••• 4242, Tripnest, Muse, ₹3,200 / ₹640, OTP 364125).
- **Reduced motion / `?still`:** the complete final page, nothing hidden or moving. The `.mo` class is set in `<head>` before first paint only when motion is allowed. If `motion.js` fails to load, content is shown after 3 s anyway.
- **Chat content stays in the HTML** (BUR-146). It is hidden only visually, only with motion on, and the v2 fail-safes remain: several items at once, or a jump link to a later section, reveal everything at once.
- **Keyboard:** focus anywhere in the chat (for example, tabbing to the quick replies) shows the whole chat at once. Chips reply in the thread, then move focus to the section heading, as in v2.
- **No layout shift:** motion uses `opacity` and the `translate` / `scale` / `rotate` properties only, so it adds to the page's own tilts. The typing bubble sits on top of the message instead of before it.

## Changes for Ram to approve (not copy or claims, but new behaviour)
1. **A:** the Muse header reads "your AI agent · typing…" while Muse types. This is a new, temporary UI string.
2. **B:** "Watch it happen ↓" scrolls through the story by itself instead of jumping to it. The label is unchanged.
3. **All:** the two headline lines are `inline-block`. At 390 px and up it looks the same as v2; below about 360 px a line can wrap slightly differently. **C:** "You" is `inline-block` too.

## Checks run (Google Chrome via Playwright 1.66, headless, macOS)
- 390 × 844 and 1440 × 900, motion on and reduced motion, for v2, A, B and C. **0 console errors, 0 failed requests, 0 requests outside the page's own files. No horizontal scroll at 390 px** (scrollWidth = 390 throughout a full scroll).
- **Everything visible at the end** of a full scroll in every variant and mode. Only false positive: the typed OTP reports `inset(0 0% 0 0)`, which is fully visible.
- **Layout shift (CLS) during a full scroll:** A/B 0.031 and C 0 at 390 px; 0 at 1440 px. That is the same as or lower than v2 (0.071 at 390 px), and the remaining shift is v2's own.
- **Reduced motion:** full-page stills at 390 and 1440 for A, B and C (`shots/*-reduced-motion-full.png`) match v2's final frame.
- **Keyboard:** Tab reaches the quick-reply chips in 6 presses in every variant. The focused chip is visible (opacity 1) with a focus ring, and Enter lands on "How it works" (heading focused, top at 76 px under the sticky nav). Before the fix, A left a focused chip invisible; that's fixed.
- **Waitlist:** filled in and sent in all four previews. Zero network requests; it shows "You're on the list ✓" and "Preview: nothing was sent".

## Not checked
Safari / iOS and Firefox (the `translate`/`scale`/`rotate` properties need Safari 14.1+ or Firefox 72+); real low-end Android performance (most important for B); screen readers (no story text changed and decorative layers are `aria-hidden`, but not tested with VoiceOver or TalkBack); Lighthouse; touch-and-drag behaviour during B's automatic scroll on a real phone.
