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

## Shared blocks and teams

`assets/js/teams/`, `assets/css/pbe-builders.css` and `assets/vendor/yjs-bundle.min.js` are **vendored
copies** from `pbefocus.com/shared/` -- do not edit them here; change them there and run
`node scripts/sync-teams.mjs`. They keep one team and block list on the device for every PBEfocus.com
site. Coach still works from its own copy in `pbeCoach.v1`; `assets/js/coach-shared.js` (pure, tested in
`tests/shared.test.js`) keeps the season's blocks and teams in step both ways, using the pairs saved in
`state.sharedLink`. Rules: nothing is deleted on either side (a block or team removed in Coach stays in the
shared list and isn't brought back), a block emptied elsewhere keeps Coach's verses, a member keeps a
name the shared slot lacks, and the first link saves `pbeCoach.v1.before-shared`. Kid links and `kid.html`
never touch the shared list. The older `pbe-coach-teams:v1` copy is left as it is.
