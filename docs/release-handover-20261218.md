# Release handover, 18 December 2026

## What goes to the beta

The private beta site already exists: `ductplanner-beta` on Cloudflare Pages, behind Cloudflare Access. Its production branch is `claude/commercial-release`, now at `729a6ff`.

The release is branch `claude/release-final-20261218`, commit `b50c355`. It is 8 commits ahead of `729a6ff` with none behind, so it moves forward cleanly:

- `410b081` is the release candidate ChatGPT checked. It is 7 commits ahead.
- `b50c355` adds one commit: Daikin and Mitsubishi ducted pipe sizes read from the makers' table pages. It changes data, a test and `docs/equipment-sources.md`. The access gate, `functions/` and headers are unchanged.

To deploy, with Gerad's go-ahead only:

```sh
git push origin claude/release-final-20261218:claude/commercial-release
```

The branch tip is `6dd9f4d`, which differs from the tested `b50c355` only in documents. Cloudflare then rebuilds the beta. Afterwards, check that `/version.json` shows the new commit while signed in, and that every address still refuses you when signed out.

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
