# burnercard.in

The static marketing site for Burner Card, served by GitHub Pages from `main` (root). `CNAME` sets the custom domain to burnercard.in.

The site is built from the hypercard.in pages, which belong to Hyperface: every "Hypercard" is renamed Burner Card, and the logo is a placeholder Burner Card wordmark. Waitlist sign-ups go to the existing Hypercard Google Sheet (Apps Script endpoint in `WAITLIST_ENDPOINT` in `index.html`); each row is tagged with page `burnercard.in`.

## DNS (burnercard.in)

| Type | Name | Value |
| --- | --- | --- |
| A | @ | 185.199.108.153, 185.199.109.153, 185.199.110.153, 185.199.111.153 |
| CNAME | www | burner-card.github.io |

## A/B test: home page (A) vs /v2-chat-option/ (B)

`ab.js` is loaded first on both pages. New visitors to `/` are split 50/50 and remembered in localStorage; B visitors are sent to `/v2-chat-option/`. Crawlers are never redirected. `?v=a` / `?v=b` force a version.

- **Dates:** started 30 Dec 2026; ends 13 Jan 2027, 21:00 IST (`AB_END` in `ab.js`). After it, everyone sees A.
- **Sign-ups:** both forms post to the same sheet. The `page` column ends in `· AB test A` or `· AB test B` (`· direct link` = opened v2 by link, outside the test).
- **Visits:** not counted yet (Ram, 30 Dec 2026: go live without a counter). To add one, set `ANALYTICS` in `ab.js` (`plausible` or `ga4`). It sends `ab_view` and `ab_signup` events with a `variant` property. Until it's set, nothing is sent.
