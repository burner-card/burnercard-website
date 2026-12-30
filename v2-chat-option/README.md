# v2-chat-option: Burner website direction I "The Chat" (BUR-135)

Version B of the burnercard.in A/B test (`ab.js` at the site root). It carries `noindex,nofollow`. Its waitlist form posts to the same sheet as the home page, tagged with the A/B version.

- Story: Muse (purple, the agent's chat), Messages (green, SMS inbox, where the OTP arrives) and Burner (blue, card app). The customer types the OTP into Muse.
- `?still` shows the final state with no animation (also automatic with "reduce motion").
- App screens are real Burner app crops with test data. The image files are cropped (BUR-146/152), so they contain only what the page shows. Don't replace them with the full screenshots.
- Fonts: one subset variable file per family (`fonts/Inter.woff2`, `fonts/InterTight.woff2`).
