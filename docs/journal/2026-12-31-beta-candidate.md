# 31 December 2026: one beta candidate

Branch `claude/beta-candidate-20261231` = `claude/release-final-20261218` (`ff36866`) + `codex/field-acceptance-20261219` (`dc1b58f`) + `codex/field-layout-fixes-20261219` (`03b8f4d`). No conflicts. Not deployed.

- **Same size, same width.** In Clean view only ducts joined to a matching BTO drew at their real width; the rest drew at about a third. Every round flex now draws at its own duct size. Bend shape, quantities, routes and saved data are unchanged.
- **Tests.** "Design load" now appears twice in the Auto Layout dialog, so two suites match it exactly. New check: two 250 ducts draw the same width with or without a BTO.
- `codex/**` branches do not trigger the build workflow. Work there is only tested if someone runs it by hand.

## Found on a real single-storey house, not fixed

Six zones, nine rooms, unit left for Auto Layout to place. It put the unit over the kitchen: one 350 zone duct looped back on itself around the hall and the return ran 6.8 m, though the hall was 2 m away. The checks showed no warning for the loop.

40 other unit positions were tried on the same rooms. In 9 no single duct turned more than 150 degrees. **Correction, same evening:** that measured each duct alone, so it missed loops made of two ducts either side of a zone motor, which were then seen by eye. So two things are weak, not one: where `buildLayout` puts the unit (one load-weighted position), and where it puts the zone motors. Any fix or check must follow the whole path from plenum to outlet.

Suggested next step: try several unit positions and turns, score whole plenum-to-outlet paths, keep the shortest with no loops, and warn in Checks when a path doubles back.

## Marked against the owner's known system

Same house, with only rooms, windows and zones given (study added to the living zone, robe to the master zone): it chose 15.5 kW and 11 outlets. The real system has ten 10 inch outlets in the same six zones, and the owner sizes it at 15 kW. Differences: 4 outlets in family, dining and kitchen where the house has 3; 8 inch in kitchen and study and 6 inch in the robe where the house has 10 inch.

Outlets adding up to more than the unit's air is normal in a zoned house: ten 10 inch outlets on 740 L/s is 166% on the app's own figures. The "more outlet than the unit can fill" warning ignores zoning, so it is the warning that needs review, not the outlet sizing.

## Auto Layout fixed against that house (31 December, evening)

- **Tries several layouts.** `buildLayout` now runs `layoutOnce` from up to 16 unit spots (or, with a unit already drawn, 8 motor and spigot arrangements), finishes the best few, and keeps the one with no tight or doubled-back ducts and the least cost. Every zone motor and branch is nudged, not only those on a tight duct.
- **Loops are judged on the whole path** from plenum to outlet (`supplyPaths`, `headingSwing`), so two gentle ducts either side of a motor count.
- **Every return placed by the designer is ducted**, through an R/A plenum on the unit. Before, only the first was connected and Checks then called it undersized.
- **Checks:** warns when a duct goes the long way round; no longer calls outlets oversized when the system has two or more zones.
- 40 random houses, 358 outlet runs, old against new: loops 110 to 6, long way round 56 to 24, flex 2093 to 1775 m, return duct 189 to 98 m. One house uses more flex than before.
- **Cost:** 3 to 6 s for each of the two options on a desktop, was under half a second. The button shows "Trying layouts…". Not timed on a tablet.
- **Still weak:** with nothing placed, it feeds a zone's outlets along one chain, so on this house the kitchen and study are reached by way of the family room. Checks flags both.

## Beta deployment

31 December, 23:11: the beta site still served `b453bc4` after `claude/commercial-release` moved to `8da4ece`, because automatic production deployments were off in Cloudflare. The owner turned them on at 23:19. This commit starts the first automatic build. The owner's main device for testing is a touchscreen Windows laptop, not a tablet.
