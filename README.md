# PBE Coach (Static Site)

Coach is the part of the [PBEfocus.com](https://pbefocus.com) family for Pathfinder Bible Experience
coaches and team leaders. Served at https://coach.pbefocus.com via GitHub Pages (`CNAME`).

**Status: testing.** Every page sits behind the shared tester password (`assets/js/gate.js`), and the
site is marked `noindex`. The password is a curtain, not security: this repository is public.

## What it does

- **Home:** this week's verses for each block, team progress, next testing date.
- **Season:** books and NKJV verse counts, blocks ("Split for me" or by hand), class dates, and a
  printable "What to Study & When".
- **Lessons:** the Team Dynamics lessons as step-by-step plans; coaches can reorder, edit, hide or add.
- **Practice:** check-ins drawn from the validated questions on quiz.pbefocus.com, limited to the verses
  due by a date; scanning or typing a player's check-in code.
- **Team:** 1 to 6 members plus 0 to 2 alternates, blocks per member, roles with duty scores, kid links.
- **Test Day, Resources, Settings:** checklists, links, and every setting (pace or finish-by date, study
  days, lighter day, steps per team type, check-in length, timer, question order, roles, backups).

`kid.html` is a Pathfinder's Study Quest page. Its link carries the plan after `#` (never sent to the
server) with a slot number and no name. Checkmarks stay on the device; the player shows a check-in code
that the coach scans in person, so nothing is sent over the internet.

Data is saved in the browser (`localStorage`, key `pbeCoach.v1`) with backup download and load in
Settings. Cloud sync and the shared team and block list arrive with the family-wide shared settings work.

## Files

- `assets/js/coach-core.js` pure logic (blocks, pace, codes), tested by `node --test tests/*.test.js`
- `assets/js/coach-content.js` built-in lessons, roles, test day guide and links
- `assets/js/coach-app.js` the coach app; `assets/js/coach-kid.js` the Study Quest page
- `assets/js/gate.js` testing password page, using `assets/js/tester-gate.js`

## Testing password

Coach uses the shared PBEfocus.com tester pass. `assets/js/tester-gate.js` is an unchanged copy of
`pbefocus.com/tester-gate.js` (change it there, then copy it here); `assets/js/gate.js` shows the
password form and opens the app. The right password on any testing site is remembered on every
pbefocus.com site, and the menu then lists every testing site. **To open the site for everyone,**
remove the `gate.js` script tag from `index.html` and `kid.html`, drop the `noindex` meta tags, and
flip `coach` to `live: true` in `pbefocus.com/site-nav.js`.

Static HTML/CSS/JS, no build step, no backend. To preview locally: `python3 -m http.server`.
