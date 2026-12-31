# 31 December 2026: one beta candidate

Branch `claude/beta-candidate-20261231` = `claude/release-final-20261218` (`ff36866`) + `codex/field-acceptance-20261219` (`dc1b58f`) + `codex/field-layout-fixes-20261219` (`03b8f4d`). No conflicts. Not deployed.

- **Same size, same width.** In Clean view only ducts joined to a matching BTO drew at their real width; the rest drew at about a third. Every round flex now draws at its own duct size. Bend shape, quantities, routes and saved data are unchanged.
- **Tests.** "Design load" now appears twice in the Auto Layout dialog, so two suites match it exactly. New check: two 250 ducts draw the same width with or without a BTO.
- `codex/**` branches do not trigger the build workflow. Work there is only tested if someone runs it by hand.

## Found on a real single-storey house, not fixed

Six zones, nine rooms, unit left for Auto Layout to place. It put the unit over the kitchen: one 350 zone duct looped back on itself around the hall and the return ran 6.8 m, though the hall was 2 m away. The checks showed no warning for the loop.

40 other unit positions were tried on the same rooms. 9 gave no duct turning more than 150 degrees, with 39 to 56 m of flex (50 m where Auto Layout put it). So the routing copes; the single load-weighted position in `buildLayout` is the weak point. Suggested next step: try several positions and turns, keep the one with no loops and the least flex, and warn in Checks when a duct turns more than about 150 degrees.

Also seen: Auto Layout sized outlets for 148% of the unit's air, and its own Airflow check then warns about it.
