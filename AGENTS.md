# PBE Coach — Agent Instructions

Coach app for coach.pbefocus.com, in testing behind a password page. See `README.md`.
Run `node --test tests/*.test.js` after changing `assets/js/coach-core.js`.

## Go-live checklist: shared header/footer site nav

`index.html`'s header/footer nav (`[data-pbe-site-nav]` / `[data-pbe-site-footer-nav]`) is populated
at runtime by `https://pbefocus.com/site-nav.js`, shared across the family. This app's `coach` entry
there currently has `live: false`, so it only shows up in *this* site's own nav (forced in via the
current-site override) and stays hidden from the other sites' navs. **When Coach actually goes live**,
flip `coach`'s `live` to `true` in `pbefocus.com/site-nav.js` and redeploy that repo, and remove the testing
password page as described in `README.md`.

## Branding (per-site accent)

`assets/css/brand.css` is a **vendored copy** of `pbefocus.com/brand.css` -- do not edit it here. Change it
in the `pbefocus.com` repo and run `node scripts/sync-brand.mjs` there. `index.html` sets
`<html data-site="coach">` (gold accent). The header lockup mark, favicons and PWA icons are in
`assets/` (`site-mark*.svg`, `favicon.svg`, `icon-*.png`, `apple-touch-icon.png`, root `favicon.ico`).
