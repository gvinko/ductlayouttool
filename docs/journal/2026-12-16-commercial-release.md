# Engineering journal: commercial release branch, 16 December 2026

Branch `claude/commercial-release` in `gvinko/ductlayouttool`. Not merged, not deployed. `main` in both repositories and the live app are untouched.

## Base and history

- `ductlayouttool` main starts from `plans-web` commit `61f37c1` (Codex repair branch, 8 Dec) plus the redesign. Same architecture: React, Vite, one `DrawingWorkspace.jsx`, Dexie storage, same saved-drawing format.
- Merged in: `plans-web` `release/ductplanner-work-dashboard-20261210` (PRs 24-27) and `plans-web` main at `091086e` (PRs 28, 29). The `plans-web` history is now an ancestor, so later Codex work merges with a normal `git merge`.
- Conflicts were in `DrawingWorkspace.jsx` only: parts-library pictures (kept this repo's larger set) and indoor unit symbols (kept both, by plan style).

## Decisions

| Decision | Why |
| --- | --- |
| New shapes and routes are opt-in fields (`fitGeom`, `flow`) | A drawing saved by the live app must open looking the same. Buttons upgrade it when asked. |
| Port ids never change on a flip or shape upgrade | Ducts, sizes and airflow are stored against them. |
| Routes are worked out from the ports every time, only locked points are stored | Nothing to go stale when a fitting moves, and undo stays simple. |
| Unit compared with room peaks x diversity, 85% to start, saved per drawing | Auto Layout used 85% and Checks used 90% of the undiversified total, so the app could reject its own pick. 85% is the app's starting value, not a standard: the designer sets it. |
| 25 m / 50 m pipe figures are prompts, never a pass | They are not manufacturer limits. The user enters length and height limits from the unit manual. |
| Own palette restored | The previous theme was matched to another product. |
| ApexCharts removed | Unused, and now under a paid licence for larger companies and for redistribution. |

## Deferred

- Two-storey droppers and a level-below overlay. Assessed: levels are separate records with their own scale and no shared origin, so both need an alignment step per level first. Airflow and the parts list would also have to cross levels.
- Sketch to Plan (`plans-web` PR 21): conflicts in `DrawingWorkspace.jsx` and `AGENTS.md`. Needs its own merge and browser run.
- ~~Auto Layout picks standard plenum and BTO sizes; where a duct differs the plan marks it with `!`.~~ Fixed below.

---

# Private beta preparation (same day)

Still on `claude/commercial-release`. Not merged, not deployed, no visibility change, nobody invited, nothing spent.

## Done

| Area | Change |
| --- | --- |
| Company | Built-in company, person, logo and pricing address removed. Company details dialog, PDF choices, company file in and out, carried in backups. |
| Equipment | Costing-sheet lists replaced with makers' figures: 84 ducted and 22 split models. Gaps left blank. |
| Auto Layout | Duct and fitting sizes always agree, using listed BTO sizes. 400 generated layouts checked while building; 80 stay in the test suite. |
| Bends | The matched sizes first left 271 of 800 supply ducts too tight, and one house had a looped duct. A settle step, and choosing the return grille's spot by its duct, bring tight bends and loops to 0 of 880 ducts. Routing is about 8 times faster, with the same curves (20,000 compared). |
| Backup | Read back after saving; warns if too big to restore or a picture is missing. Clashing pictures no longer stop a restore. |
| Offline | The saved start page was a redirected copy on Cloudflare, which browsers will not open. Reproduced in the test server and fixed. |
| Access | Gate on every address, refuses by default. Sign-in pages and refusals are no longer hidden by the saved copy. |

## Found along the way

- The old pair-coil table disagreed with the makers for 19 of 37 units compared. Old drawings opened here now show the corrected coil, or ask. The live app still has the old table.
- The old parts-list button sent customer names to one private pricing app. It is now off unless a company sets its own address.

## Codex

Checked 16 Dec. No new commits since 14 Dec; its two latest DuctPlanner branches are already merged in full. Taken now: restore re-keying and its tests (PR 19), and the redirected start page finding from PR 13. Not taken: PR 13's document panel (one record, and it would add a second units table) and PR 21 Sketch to Plan (deferred by the owner).

## Not finished

- The Cloudflare beta site does not exist yet. The connected Cloudflare account is empty, so it needs the owner (`docs/beta-access.md`). The gate has been tested with real signatures in Node and in a browser against the test server, not on Cloudflare itself.
- Fitting bodies have not been checked against a maker's dimension drawing. Two suppliers' pages give collar sizes only.
- Git history in both repositories still holds the removed company details and lists.
- The manual checklist has not been run by a person.

---

# Independent re-check, 17 December 2026

Started from `37671a8`. No new commits in either repository since 16 Dec; nothing on `plans-web` main or Codex's release branch is missing here.

| Check | Result |
| --- | --- |
| Existing tests on the CI build of `37671a8` | 131 unit tests and all 7 browser suites pass |
| Auto Layout on houses it had not been tried on (L, U, no hall, long and narrow, nine zones, one room, very mixed room sizes; unit at 0, 90, 37 degrees) | 56 of 56 layouts: every room has an outlet, every outlet is fed, no tight bends, no loops. 48 of them are now a permanent test |
| Flex order quantity | **Wrong, now fixed.** See below |

**Flex and pair coil were under-ordered.** The list added up all metres and divided by the stock length. Four 4 m runs came out as three 6 m lengths, though each length yields one run. Drops and collars were not allowed for either, and smooth routes measure shorter than the old square ones. Now each run is cut whole (`src/lib/cutLengths.js`), with an extra per flex run that the designer sets (0.5 m to start: a starting value, not a standard). Pair coil uses the same rule without an extra, and the note says when a height has not been entered.

The live app still has the old sum. Drawings opened here show the higher figure; a level that has not been opened and saved since keeps its old saved list in the whole-job total.

**Pop-up messages blocked the main buttons.** "Drawing saved" opened over Export PDF, DXF, Pick slip and Save. The pointer was already there from pressing Save, which holds a pop-up open, so the buttons stayed blocked (over 19 seconds in the test). It made `repair-acceptance` fail on and off, on the old build too. All pop-ups now open bottom right, and the test checks the buttons stay clear. The live app has the same setting on `plans-web`.

Also removed: a second, unused parts-list calculation that counted pipes and drains as flex.

**Drain pipe in 6 m lengths** (owner's request, 17 Dec). It was listed in loose metres; it is now "Condensate drain pipe x 6m", cut run by run like flex. The line has a new name on purpose, so a pricing app with a rate per metre cannot match it to a count of lengths. Flex was already in 6 m lengths. Pair coil stays in 18 m rolls, as its listed part says.

**Hard drawn copper** (owner, 17 Dec: 6 m lengths). A pipe run can be set to hard drawn. Each tube of the pair is its own line in 6 m lengths, height included. Pair coil is still the default, so saved drawings do not change. Insulation, elbows and couplings are not worked out, and the line says so.

**Final ordering rule** (owner, 17 Dec, replaces the extra per flex run and shared offcuts described above). Anything in 6 m lengths is counted run by run: up to 6 m is 1 length, over 6 m is 2. Nothing is added for drops or collars, and offcuts are not shared. The "Extra flex per run" setting is removed. Pair coil still fits several runs into an 18 m roll.

---

# WorkBrain removed, sources and curve length checked, 17 December 2026

Branch `claude/remove-workbrain`, from `ccd26ea`, with `1f49054` merged in. `37671a8` is in its history unchanged.

- **WorkBrain is out completely** (owner's instruction; he cancelled that app in November). Gone: `src/lib/wbTakeoff.js` and its tests, the "Price list" button, the pricing address in Company details, the `?wbJobId=` start link, the job number on the projects list and in its search, and the copy of each level's parts list that was saved only to be sent. The parts list, Copy and CSV are unchanged. Old jobs and backups open and restore; the old fields stay in their records, unused.
- One effect to know: a job edited here and then restored into the old live app could still carry an older saved parts list for that app's WorkBrain button. Open and save the level there first.
- **Pipe sizes**: document and page recorded for all 37 (`docs/equipment-sources.md`). The 19 corrected sizes are now a test here too.
- **Codex commit `7bda8b4` is not merged.** It is on Codex's machine only; GitHub has no such commit in either repository (checked 16 and 17 Dec). Its subject, the curved flex length, was checked on its own: 120 curves were added up in 20,000 steps each and compared with the app's figure. The app is never long and at most 0.44% short (44 mm on 10 m). A browser check compares the list with the curve on the plan. When the commit is pushed, compare its tests with these and take any case not covered. Do not assume they match.

---

# Release candidate, 18 December 2026

Branch `claude/release-candidate-20261218`, from `729a6ff` (Codex's reconciled candidate `a25bed2`, the last verified deployed baseline), with `claude/remove-workbrain` merged in. `37671a8` and `729a6ff` are both in its history unchanged. Codex's review branch `codex/release-review-20261218` is on the Dell only and not on GitHub, so it was not read; nothing in this branch overwrites `729a6ff`.

Each correction was checked against `729a6ff` itself, not applied from the older patch:

| Correction | State in `729a6ff` | Done here |
| --- | --- | --- |
| Duplicate zone airflow | Outlet on a shared wall counted in both rooms: both zones, and halved in the network split | One owner room per outlet (`ownerRoom`), used by zone check and network |
| Explicit zero airflow | Network kept a typed 0; zone check, airflow check and run sizing turned it into neck capacity or the auto figure | `explicitFlow` everywhere. A zone with no load needs no air and is not "unknown" |
| Auto Layout regeneration | Kept moved outlets only. Moved fittings, hand-drawn ducts on replaced parts and locked auto ducts were removed, with a one-line note at most | Listed in a warning; Select stays off until "Replace these too" is ticked |
| Pipe length and height | Separate checks, height required (already right). A typed limit replaced the manufacturer's even when higher; panel showed one breach only | Stricter figure used and the typed one reported; both breaches shown |
| Material quantities | 6 m and roll rules as set 17 Dec; drops on flex (Codex) | Pair-coil runs over 18 m flagged as needing joints; typed 0 m trunking kept. Roll count checked against 2,000 random jobs |
| Backup and restore | Repeat imports skipped, ids never matched by name (Codex) | A level whose job is not in the backup is left out and counted, instead of landing in whatever local job has that number |
| Beta access | Main and preview tags checked per address (Codex) | Gate unchanged. Setup guide corrected: a custom domain goes on the main application, not its own |
| Touch, PDF scale, DXF | Covered by browser suites | DXF also opened with ezdxf (`tools/check-dxf.py`): no audit errors or repairs, mm, 10 m room = 10,000 units |

**Tests on CI build `e46b42e`:** 153 of 153 unit tests; all 8 browser suites (commercial 19, beta 9, repair, reliability 4, drawing usability 5, branch insertion 4, backup 2, Auto Layout edge cases 4); production build by CI; no company or personal details in the built files.

**Still manual** (`docs/beta-manual-checklist.md`): touch on a real tablet with gloves and in sunlight, a printed 1:100 sheet measured with a scale rule, the DXF opened in the fabricator's CAD program, restore of a real backup, and the beta site's access checks. (Corrected 18 Dec: the beta project `ductplanner-beta` does exist, behind Cloudflare Access. See below.)

## Final release preparation, 18 December 2026

- The beta site exists at `ductplanner-beta.pages.dev`, production branch `claude/commercial-release` (`729a6ff`). Signed out, five addresses go to the Access sign-in, through `echoair.cloudflareaccess.com`.
- Branch `claude/release-final-20261218`, `b50c355`: the release candidate plus Daikin and Mitsubishi ducted pipe sizes read from the table pages. 154 unit tests and all 8 browser suites pass on CI build `651357c`.
- Deploying is one fast-forward push of `b50c355` to `claude/commercial-release`, waiting for Gerad. Steps, results and the open items: `docs/release-handover-20261218.md`.
- `plans-web` `claude/pipe-size-correction` (`8a8035c`): 118 of 233 pair-coil sizes checked, 47 corrected, 5 left blank where no coil matches. Not merged.
- Fitting bodies stay illustrative: supplier sheets give collar sizes only.
