# burnercard.in

The static marketing site for Burner Card, served by GitHub Pages from `main` (root). `CNAME` sets the custom domain to burnercard.in.

The site is built from the hypercard.in pages, which belong to Hyperface: every "Hypercard" is renamed Burner Card, and the logo is a placeholder Burner Card wordmark. Waitlist sign-ups go to the existing Hypercard Google Sheet (Apps Script endpoint in `WAITLIST_ENDPOINT` in `index.html`); each row is tagged with page `burnercard.in`.

## DNS (burnercard.in)

| Type | Name | Value |
| --- | --- | --- |
| A | @ | 185.199.108.153, 185.199.109.153, 185.199.110.153, 185.199.111.153 |
| CNAME | www | burner-card.github.io |
