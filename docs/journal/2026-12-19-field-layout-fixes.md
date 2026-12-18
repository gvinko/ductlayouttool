# 2026-12-19 — Gerad's field-layout fixes

## Baseline verified before editing

- Source: gvinko/ductlayouttool, remote branch claude/commercial-release at b453bc44f7abe2c5094005f199deb0c8a65d8cc0.
- Cloudflare Pages ductplanner-beta canonical deployment 45c92154-c008-4271-8478-40cd170f1cba: same commit, deploy success. Production auto-deploy disabled; preview deployments set to none.
- Separate clean Codex access-audit worktree at dc1b58f was not modified. Production plans-web was not touched.
- Worktree: /home/gerad/src/ductplanner-field-layout-fixes-20261219; branch codex/field-layout-fixes-20261219.

## Changes

1. Auto Layout always displays the suggested model and current design load even with an indoor unit on the plan. A modelled unit defaults to keeping it. An unmodelled unit can be assigned a suggested model, or the designer can choose a different model; a model change is applied only on accepting the preview. The placed unit retains its identity, position, rotation; dimensions are reset to the selected model and previous typed airflow is cleared rather than silently carrying an old model's airflow. Connected/paired equipment is protected: comparison remains available, but changing a connected model must happen via Selection; manually connected ductwork must be disconnected before generating a replacement layout. No user ductwork is silently removed.
2. Auto Layout dialog and preview state that the generated material is Flex. If manual-run selection differs, it is also labelled explicitly; this engine does not generate sheet, round spiral or board networks. This change does not pretend otherwise or add a new layout algorithm.
3. Clean round new flex runs whose size matches a BTO or DBTO port display their appropriate plan-scale diameter, retaining the existing smooth path, size colour, white casing and interaction. Other runs, CAD style, quantities, mismatched-connection warnings and routing stay as before. No data schema or save-format changes.

## Verification

Executed on Dell 3070 using Node 22.23.5 and Chromium, against a locally served build with synthetic projects only:

- npm test: 155/155 pass.
- npm run build: success (existing large-chunk warning).
- commercial-acceptance.mjs: 21/21 checks pass, including matching BTO/DBTO sizes and flipped ports, mismatch behavior, pre-drawn unmodelled unit, cancellation, material labeling, acceptance, existing unit default keep, repeated Auto Layout, save/reopen, DXF and ordering.
- drawing-usability-smoke.mjs: pass (exit 0).
- branch-insertion-smoke.mjs: pass (exit 0).

Evidence logs on Dell: /tmp/dp-field-unit.log, /tmp/dp-field-build.log, /tmp/dp-field-browser.log, /tmp/dp-field-drawing.log, /tmp/dp-field-insertion.log. Screenshots and exports in /tmp/dp-field-evidence-20261219 and /tmp/dp-field-smoke-20261219 (temporary).

## Remaining gates

Gerad to visually verify at common zoom levels on tablet/phone and actual plan; explicit connected-unit blocking and unscaled/legacy collar appearances have not been independently browser-tested in this run. Full mobile pinch/print/CAD/backup and Access acceptance remain open. Catalog backlog unchanged. Existing draw-your-own-plan saved/reopened feature retained. No merges, deployments, tester invitations, visibility changes or changes to the access-audit branch. Wait for Gerad before any deployment.

