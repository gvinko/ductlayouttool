# Release handover, 18 December 2026 (evening update)

## Status verified 19 December 2026 (supersedes deployment status below)

Cloudflare Pages reports a successful canonical beta deployment of `b453bc44f7abe2c5094005f199deb0c8a65d8cc0`, which is the tip of both `claude/commercial-release` and `claude/release-final-20261218`. The separate public app serves `091086e6bc70`. No deployment or policy was changed during this review.

The new read-only anonymous audit (see `docs/beta-access.md`) covered all 28 numbered deployment URLs in the Pages inventory, the main beta address and four known aliases. All 297 sampled requests redirected to the configured Access sign-in; no anonymous success responses. This includes two representative JavaScript/CSS paths from the matching CI build, not the exact private Cloudflare manifest. Signed-in version and approved/unapproved identity, expiry and revocation, exact deployed bundle paths, and the physical-device/real-backup checklist still need acceptance. Do not invite external testers on the basis of this result alone.

## Where things stand

- **Release:** branch `claude/release-final-20261218`, commit `af4175b`. Two commits on top of `d3e788d`: Fujitsu Lifestyle and Mitsubishi MSZ-AP pipe sizes and limits from the makers' tables (every built-in split now has a maker's size), and a two-storey browser suite. Data and tests only: the access gate, `functions/`, headers and storage are unchanged.
- **Beta site:** `claude/commercial-release` is at `d3e788d`. Another session moved it there at 16:58 on 18 Dec, so the beta has most likely rebuilt from `d3e788d`. This could not be confirmed signed out. `af4175b` is **not deployed**. To deploy, with Gerad's go-ahead only: `git push origin claude/release-final-20261218:claude/commercial-release`.
- `main`, `plans-web` `main`, repository visibility and tester invitations: untouched.

## Tests on the CI build of af4175b (run 18 Dec, evening)

| Check | Result |
| --- | --- |
| Unit tests | 155 of 155 |
| commercial-acceptance (four-bedroom house) | 19 PASS lines, ALL PASSED |
| beta-acceptance (print scale measured with poppler) | 9, ALL PASSED |
| two-storey-acceptance (new) | 7, ALL PASSED |
| auto-layout-edge-cases | 4, ALL PASSED |
| drawing-usability-smoke | 5 |
| branch-insertion-smoke | 4 |
| reliability-smoke (offline, 12 levels, PDF) | 4 |
| backup-acceptance | 2 |
| repair-acceptance | 1 |
| DXF audit (ezdxf, `tools/check-dxf.py`) | both exports OK, units mm |
| `npm audit` | 0 vulnerabilities |
| Bundle search for Echo, Gerad, Smeaton, WorkBrain | none found |

Counts are PASS lines printed by each suite on this run; the earlier table below counted differently for some suites.

Signed out, in a separate cloud browser: `/`, `/index.html`, `/version.json`, `/sw.js`, `/manifest.webmanifest`, `/favicon.svg` and the `claude-commercial-release`, `claude-release-final-20261218` and `claude-release-candidate-20261218` preview addresses all go to the Cloudflare Access sign-in. Not checked: a hashed deployment address, and a sign-in with an approved email (needs Gerad).

## Fittings, rechecked

Simx's BTO sheet names spigots A, B and C and lists spigot sizes, with no body dimensions. Fantech's DBTO list has none either. Rinnai NZ gives one rough overall size for one BTO, which is not enough to draw from. Bodies stay schematic; nothing was estimated.

## Live app pipe sizes (separate approval)

`plans-web` branch `claude/pipe-size-correction`, now `c389703`: 125 of 233 checked, 51 corrected, 5 withheld, 107 unchecked. 80 of 80 unit tests pass. Browser suites on the CI build of `2ec9523`: reliability, drawing usability and branch insertion pass. The pipe-size suite used MSZ-AP71 as its "unchecked" example; that unit is now checked, so the example moved to MSZ-AP20 in `c389703` and the suite passes. Not merged.

## New documents

- `docs/tester-guide.md`: what testers do and how to report. Gerad fills in the feedback email before inviting anyone.
- `docs/beta-manual-checklist.md`: updated.

---

# Earlier handover, 18 December 2026 (afternoon)

## What goes to the beta

The private beta site already exists: `ductplanner-beta` on Cloudflare Pages, behind Cloudflare Access. Its production branch is `claude/commercial-release`, now at `729a6ff`.

The release is branch `claude/release-final-20261218`, commit `b50c355`. It is 8 commits ahead of `729a6ff` with none behind, so it moves forward cleanly:

- `410b081` is the release candidate ChatGPT checked. It is 7 commits ahead.
- `b50c355` adds one commit: Daikin and Mitsubishi ducted pipe sizes read from the makers' table pages. It changes data, a test and `docs/equipment-sources.md`. The access gate, `functions/` and headers are unchanged.

To deploy, with Gerad's go-ahead only:

```sh
git push origin claude/release-final-20261218:claude/commercial-release
```

Commits after the tested `b50c355` change documents only. Cloudflare then rebuilds the beta. Afterwards, check that `/version.json` shows the new commit while signed in, and that every address still refuses you when signed out.

Nothing here touches the live app, `plans-web`, either `main` branch or repository visibility.

## Tests on the CI build of b50c355 (build-check `651357c`)

| Check | Result |
| --- | --- |
| Unit tests | 154 of 154 pass |
| Browser: auto-layout-edge-cases | pass (5 checks) |
| Browser: backup-acceptance | pass (2) |
| Browser: beta-acceptance | pass (10) |
| Browser: branch-insertion-smoke | pass (4) |
| Browser: commercial-acceptance | pass (20) |
| Browser: drawing-usability-smoke | pass (5) |
| Browser: reliability-smoke | pass (4) |
| Browser: repair-acceptance | pass (1) |

Signed out, checked in a separate browser on 18 December: the main address, `/version.json`, `/sw.js`, and the `claude-release-candidate` and `claude-commercial-release` branch addresses all go to the Cloudflare Access sign-in. The sign-in passes through `echoair.cloudflareaccess.com`, so testers see Echo's name. Change the Access team name in Zero Trust settings if that is not wanted.

## Live app pipe sizes (separate approval)

`plans-web` branch `claude/pipe-size-correction`, commit `8a8035c`. Its CI build passed. All 79 unit tests and 4 browser suites pass on that build. It is not merged and needs Gerad's approval for production.

- 118 of 233 models are now checked against the maker's document, with the page. 47 sizes are corrected in total (19 on 17 Dec, 28 on 18 Dec).
- 5 models get no size filled in, because the maker's size is not one of the five pair coils, or only half of it is stated: ARTG65LHTA, PEA-M200YLAA, PEA-M250YLAA, CRV19BT, LRC100. The run panel says why.
- 114 models remain unchecked. They are flagged in the app and are exactly as on `main`.
- Sources, pages and limits: `docs/pipe-size-sources.md` on that branch.

## Fittings

Supplier sheets give collar sizes only. Airfoil's BTO and DBTO sheets (airfoil.com.au, 2024) list sizes in inches by order code, with no body length, height or spigot spacing. No drawn dimensions were found from Airfoil, Fantech or Ventair. So fitting bodies in the app stay illustrative; only collar sizes are verified. Supply plenum size depends on the indoor unit and comes from that unit's manual.

## Quantities

- Flex, drain pipe and hard drawn copper: 6 m lengths, counted run by run. Up to 6 m is 1, over 6 m is 2. Nothing is added, by Gerad's rule. This is why there is no waste allowance setting, although the brief asked for one.
- Flex drops typed on a run are added to that run before counting.
- Pipe rise typed on a run is added to the pipe length.
- Drain drops are not included. The parts list says so.
- Pair coil: 18 m rolls; one roll can serve several runs, each run cut whole.

## Manual checks that need Gerad

Everything in `docs/beta-manual-checklist.md` needs a person on site equipment, except one line partly done: five beta addresses were confirmed to refuse a signed-out visitor. Still to do there: `/index.html`, a numbered preview address, and removing and revoking a test address.

The bold lines that stop the beta: touch selection and pinch zoom on the tablet, a real builder's PDF with scale within 1%, Auto Layout on a real job, the suggested unit, parts list against the drawing, pipe size against your unit's manual, A3 1:100 print measured with a scale rule, DXF in your CAD program, save and reopen, restore of a real backup on two computers, and the signed-out check.

## Not done, and why

- Beta terms and privacy wording are updated to match the app, but the liability clause is left for a lawyer.
- No tester has been invited.
- Ranges still not checked: Daikin underfloor (not in the brochure), Mitsubishi SEZ-M (name does not match), Fujitsu ARTG72/90LATU (maker lists ARTC), Actron CRV210T and CRV240T, UltraSlim gas sizes, and the split ranges in the 114.
