# Burner waitlist endpoint (Apps Script)

`Code.gs` receives sign-ups from both A/B variants (`/` = A and `/v2/` = B; B was at `/v2-chat-option/` until 31 Dec 2026 and that address redirects) and appends them to a **Burner** tab in the existing waitlist spreadsheet. It's a separate Apps Script project, so the Hypercard script, its endpoint and its tabs are left alone.

## Two ways to install

Hyperface's Google Workspace only lets employees share web apps inside Hyperface. A new web app set to "Anyone" may not be allowed, and a web app limited to Hyperface accounts would reject every public sign-up. So there are two ways in:

**Option 1 (recommended): add `BurnerWaitlist.gs` to the existing waitlist project.** The current `/exec` endpoint is already public (anonymous GET returns `{"ok":true,"service":"hypercard-waitlist"}`), so no new public web app is needed.
1. Open the Apps Script project behind the current waitlist URL (from the sheet: Extensions → Apps Script, or script.google.com).
2. Add a file (＋ → Script) named `BurnerWaitlist` and paste in `BurnerWaitlist.gs`, which is generated from `Code.gs`.
3. Make this the first line inside the existing `doPost(e)`: `var burner = burnerWaitlistRoute(e); if (burner) return burner;`. Only burnercard.in sign-ups (schema `bc-waitlist-2`) are handled; everything else runs the existing code exactly as before.
4. If the project isn't bound to the waitlist sheet, add the Script property `BURNER_SHEET_ID`.
5. Go to Deploy → Manage deployments → Edit (pencil) → Version: **New version** → Deploy. The URL stays the same.
6. Check from a private/incognito window that the `/exec` URL still shows `{"ok":true,...}`. If it now asks you to sign in, the org policy has narrowed access. Pick the previous version under Manage deployments to roll back, and talk to the Workspace admin.
7. Clean up after testing: run `purgeBurnerTestRows`.

**Option 2: a standalone project (`Code.gs`).** Use this only if a Workspace admin allows this one web app to be shared with "Anyone", or if it's deployed from an account outside Hyperface writing to a Burner-owned sheet. Steps below.

## Option 2: deploy as a standalone web app

1. Go to script.google.com and create a **New project** named "Burner waitlist". Use the Google account that owns the waitlist sheet.
2. Replace the contents of `Code.gs` with this folder's `Code.gs` and save.
3. Open **Project settings → Script properties** and add:
   - `SHEET_ID`: the long ID in the sheet's URL (`/spreadsheets/d/<SHEET_ID>/edit`).
   - Optional: `TAB_NAME`, if not `Burner`. The tab is created with its header row on the first sign-up.
   - Leave `CAPI_ENABLED` unset. Meta events stay off until the pixel exists and the privacy wording is approved.
4. Select **Deploy → New deployment → Web app**. Set Execute as **Me** and Who has access **Anyone**, then click Deploy and approve the Sheets permission.
5. Copy the web app URL (`https://script.google.com/macros/s/…/exec`) and send it to the site owner. It goes into `ENDPOINT` in `assets/waitlist.js`. The URL is public by design: the script checks every field again on the server and keeps no secrets in code.
6. Check: opening the URL in a browser shows `{"ok":true,"service":"burner-waitlist",…}`.

To change the script later, use **Deploy → Manage deployments → Edit → New version**. That keeps the same URL.

## What it does

- Checks the fields again on the server: name, email, country, at least one agent, 18+ ticked, event id and variant (`A`, `B`, `direct` or `none`, from `ab.js`). Invalid payloads are rejected and nothing is written.
- Stamps each row with the server's time in UTC and IST.
- **Idempotent:** a retried submit with the same `event_id` returns the existing row and doesn't add a new one.
- **Flags but keeps** suspicious rows, so raw counts stay honest (BUR-139): `bot_flag` = `honeypot` (hidden field filled), `fast` (under 3 s from opening the form) or `name` (URL/@/digits); `dup_of` = the earlier row with the same normalised email; `test` = 1 for `?test=1` sign-ups and team/example domains. `exclude_reason` collects these.
- Stores cells that start with `= + - @` as text, so formula injection can't run.
- Doesn't log personal data.
- `legit_l1`, `verify_sent_at`, `verified_at`: left blank for the daily legitimacy check and email verification (BUR-139 R1/R3, L2).

## Removing test rows

After testing, run `purgeTestRows` from the editor's function menu. It deletes every row with `test = 1`.

## Columns

`row_id, server_ts, server_ts_ist, client_ts, name, email, email_norm, country_code, country, age_18_confirmed, agents, variant, page, utm_source, utm_medium, utm_campaign, utm_content, utm_term, campaign_id, adset_id, ad_id, placement, site_source, fbclid, fbc, fbp, event_id, form_open_ms, honeypot, user_agent, referrer, landing_url, test, bot_flag, dup_of, legit_l1, exclude_reason, verify_sent_at, verified_at, capi_status, schema`

`variant` comes from `ab.js`: `A`, `B`, `direct` (opened `/v2/` by link, outside the test) or `none` (after the test ends). `page` keeps the same tag as before (`… · AB test A`), so rows here line up with rows saved in the Hypercard tab before the switch.

## Tests

`node --test tools/test-apps-script.mjs` runs `Code.gs` against an in-memory sheet (`tools/gas-sim.mjs`). `node tools/dev-server.mjs` serves the site with this script behind a local endpoint, and `tools/e2e.mjs` drives both variants in Chrome.
