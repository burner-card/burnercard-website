# burnercard.in

The static marketing site for Burner Card, served by GitHub Pages from `main` (root). `CNAME` sets the custom domain to burnercard.in.

## A/B test (BUR-152)

Two landing pages share one waitlist:

| Variant | URL | Page |
| --- | --- | --- |
| `old` | `/` | The original waitlist page, built from the hypercard.in pages, which belong to Hyperface. |
| `chat` | `/chat/` | "The Chat" page (BUR-135). |

- **Split:** a small inline script at the top of `<head>` on both pages (source: `assets/split.js`; after editing it, run `node tools/inline-split.mjs`). A first-time visitor to `/` gets one variant at random, 50/50. The choice is sticky for a year (cookie `bc_v` plus localStorage). `chat` visitors are sent on to `/chat/` before anything paints.
- **Overrides:** `?v=old` or `?v=chat` on either URL forces that variant and makes it sticky. Use these for ads and QA. All other query parameters (UTMs, `fbclid`) are kept.
- **Waitlist:** `assets/waitlist.js` is shared by both pages. It sends name, email, country (no default), agents, 18+, variant, UTMs/ad IDs, `fbclid`/`fbc`/`fbp`, an event id and timing to the Apps Script in `apps-script/`, and shows "You're on the list" only after the server confirms the save. Add `?test=1` to flag a sign-up as test data.
- **SEO:** `/chat/` has `rel=canonical` pointing to `https://burnercard.in/`, as Google advises for A/B test variants. `/v2-chat-option/` (the old prototype link) redirects to `/chat/`.

## Local preview and tests

```
node tools/dev-server.mjs                       # site :8787, waitlist endpoint :8788 (Code.gs + in-memory sheet)
node --test tools/test-apps-script.mjs                             # Apps Script unit tests
PUPPETEER_DIR=/path/with/puppeteer-core node tools/e2e.mjs --shots shots/   # browser checks + phone screenshots
node tools/inline-split.mjs --check              # fails if a page's inline split is out of date
```

## DNS (burnercard.in)

| Type | Name | Value |
| --- | --- | --- |
| A | @ | 185.199.108.153, 185.199.109.153, 185.199.110.153, 185.199.111.153 |
| CNAME | www | burner-card.github.io |
