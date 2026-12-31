# v2: Burner website direction I "The Chat" (BUR-135)

At `/v2/` since 31 Dec 2026 (BUR-162; was `/v2-chat-option/`, which now redirects here keeping the query string and #hash). Waitlist sign-ups keep the `page` label `…/v2-chat-option · AB test B`.

Version B of the burnercard.in A/B test (`ab.js` at the site root). It carries `noindex,nofollow`. Its waitlist form posts to the same sheet as the home page, tagged with the A/B version.

- Story: Muse (purple, the agent's chat), Messages (green, SMS inbox, where the OTP arrives) and Burner (blue, card app). The customer types the OTP into Muse.
- Motion: version A, "Real time" (Ram chose it on 31 Dec 2026; BUR-162), ported from the BUR-159 preview `/v2-chat-option-motion-a/`. `motion.js` + `motion.css` run the chat reveal, the app hand-offs, the hero and the quick replies; `chat.js` runs the waitlist (and falls back to its old reveal if `motion.js` doesn't load). A boot script in `<head>` sets `.mo` (motion) or `.still`, and shows everything after 3 s if `motion.js` never loads.
- `?still` shows the final state with no animation (also automatic with "reduce motion").
- App screens are real Burner app crops with test data. The image files are cropped (BUR-146/152), so they contain only what the page shows. Don't replace them with the full screenshots.
- Fonts: one subset variable file per family (`fonts/Inter.woff2`, `fonts/InterTight.woff2`).
