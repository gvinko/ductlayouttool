# Manual acceptance checklist

Do it on the beta address, on the tablet or phone you use on site and on a computer. Use a copy of a real job. Write pass or fail and the device beside each line. Any fail in **bold** stops the beta.

## Touchscreen
- [ ] **Pinch zooms, one finger on empty plan pans, nothing jumps**
- [ ] **Tap a diffuser, BTO and zone motor: the right one selects**
- [ ] Drag each one; its ducts follow. Drag a duct's white handle; the bend stays put
- [ ] Turn the tablet: nothing is cut off, and no button sits under another
- [ ] Use it with your normal work gloves or stylus, and in sunlight

## Real floor plan
- [ ] **Import a builder's PDF. All pages can be opened and the plan is sharp**
- [ ] **Set the scale from one known dimension, then measure a different one: within 1%**
- [ ] Import a photo or scan of a plan; line it up with a wall

## Duct design
- [ ] **Draw rooms, run Auto Layout: no `!` on any duct, no tight bends, outlets where you would accept them**
- [ ] **The suggested unit is one you would quote. Compare with your own load figure**
- [ ] Move two outlets, run it again: they stay
- [ ] **Lock a point on an auto duct, or draw a duct to an auto fitting, then run Auto Layout again: it warns, and nothing goes until you tick "Replace these too"**
- [ ] Put an outlet on the wall between two rooms in different zones: Checks counts it in one zone only
- [ ] Type 0 L/s on an outlet: Checks treats it as closed, not as a full outlet
- [ ] Change a duct size by hand: airflow figures do not change
- [ ] Flip and rotate a BTO: the ducts stay joined
- [ ] **Read the parts list against the drawing. Compare the 6 m lengths with what you would order for that job**
- [ ] **Pick your usual unit and check the pipe size against its manual. Where it says "size unknown", pick it on the run**
- [ ] Type a max pipe length above the manual's on a listed unit: Checks warns and uses the manual's figure
- [ ] Switch Clean and CAD: same parts, same sizes

## Scaled printing
- [ ] **Print 1:100 on A3 from the app. In the print window choose A3, Actual size / 100%, margins Default. Measure a known wall with a scale rule: within 1 mm**
- [ ] Repeat at 1:50, and at 1:100 on A4
- [ ] Company name, logo, ABN and contact are right. Customer plan shows no parts list

## DXF
- [ ] **Open the DXF in the CAD program you or your fabricator uses. Units mm. Measure a known wall: matches**
- [ ] Layers can be switched on and off; fittings, ducts and text are readable

## Saving
- [ ] **Draw, save, close the browser fully, reopen: all there**
- [ ] Turn on flight mode, close the app, open it again: it starts, and saves
- [ ] Two levels in one job on a real double-storey plan: each keeps its own drawing (a synthetic two-storey house passes automatically)

## Backup and restore
- [ ] **Back up in the app you use now. Restore that zip into the beta. Open five old jobs and compare: same layout, sizes and photos**
- [ ] Restore the same zip again: nothing doubles up
- [ ] **On another computer: restore, and check jobs, plans, photos, company details and My parts**

## Access
- [ ] **Sign in with an approved email. `/version.json` shows the commit you approved**
- [ ] **Sign in with an email that is not on the list: refused**
- [ ] **Every address in `docs/beta-access.md` refuses you when signed out** (19 Dec read-only audit: all 28 numbered deployments, main address and four aliases passed 297 sampled checks; exact signed-in deployed bundle paths still to confirm)
- [ ] Remove a test address and revoke it: refused on the next visit

## Before inviting testers
- [ ] Feedback email filled in `docs/tester-guide.md`
- [ ] Liability clause in the beta terms reviewed by a lawyer
- [ ] Decide whether testers may see `echoair` in the sign-in address (Access team name)

Signed off by: ____________  Date: ________  Version (from `/version.json`): ________
