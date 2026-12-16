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
- Auto Layout picks standard plenum and BTO sizes; where a duct differs the plan marks it with `!`.
