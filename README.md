# burnercard.in

The static marketing site for Burner Card, served by GitHub Pages from `main` (root). `CNAME` sets the custom domain to burnercard.in.

The site is built from the hypercard.in pages, which belong to Hyperface: every "Hypercard" is renamed Burner Card, and the logo is a placeholder Burner Card wordmark. Waitlist sign-ups from both pages go through `assets/waitlist.js` to the existing waitlist web app (`ENDPOINT`). `apps-script/BurnerWaitlist.gs` has been added to that project: it handles burnercard.in sign-ups (schema `bc-waitlist-2`), writes them to a "Burner" tab in the same sheet, and replies with the result. Everything else goes to the original Hypercard code. Rows saved before the switch are in the Hypercard tab, with the same `page` tags. `BurnerWaitlist.gs` is generated from `apps-script/Code.gs` (`node tools/build-hook.mjs`).

## DNS (burnercard.in)

| Type | Name | Value |
| --- | --- | --- |
| A | @ | 185.199.108.153, 185.199.109.153, 185.199.110.153, 185.199.111.153 |
| CNAME | www | burner-card.github.io |

## A/B test: home page (A) vs /v2/ (B)

`ab.js` is loaded first on both pages. New visitors to `/` are split 50/50 and remembered in localStorage; B visitors are sent to `/v2/`. (B was at `/v2-chat-option/` until 31 Dec 2026; that address now redirects to `/v2/` and keeps the query string and #hash, BUR-162. Sign-ups from B keep the `page` label `…/v2-chat-option · AB test B` so counts stay comparable.) Crawlers are never redirected. `?v=a` / `?v=b` force a version.

- **Dates:** started 30 Dec 2026; ends 13 Jan 2027, 21:00 IST (`AB_END` in `ab.js`). After it, everyone sees A.
- **Sign-ups:** both forms use `assets/waitlist.js` and post to the same sheet. Each sign-up records name, email, country (chosen, with no default), agents, 18+ ticked, the variant (`A`/`B`/`direct`), UTMs and ad IDs, `fbclid`/`fbc`/`fbp`, an event id and how long the form was open. "You're on the list" shows only after the script confirms the row is saved, and the script checks the honeypot. Add `?test=1` to flag a QA sign-up. The `page` column ends in `· AB test A` or `· AB test B` (`· direct link` = opened v2 by link, outside the test).
- **Visits:** not counted yet (Ram, 30 Dec 2026: go live without a counter). To add one, set `ANALYTICS` in `ab.js` (`plausible` or `ga4`). It sends `ab_view` and `ab_signup` events with a `variant` property. Until it's set, nothing is sent.

## Local QA

```
node tools/dev-server.mjs                     # site :8787; Code.gs on an in-memory sheet at :8788
node --test tools/test-apps-script.mjs        # Apps Script unit tests
PUPPETEER_DIR=/path/with/puppeteer-core node tools/e2e.mjs --shots shots/
```
