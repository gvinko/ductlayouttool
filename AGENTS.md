# Notes for any AI working on this repo (Claude, ChatGPT/Codex, etc.)

Owner: Gerad. He's an HVAC sales and design engineer, not a programmer. Keep replies short and plain.

## Ground rules

1. **GitHub `main` is the single source of truth.** Before changing anything, pull the latest. Never work from an old zip or from memory of the code. Two AIs take turns on this repo.
2. **Never lose drawings.** Don't change the IndexedDB database name (`ductplanner`), table names, or the saved field names (`drawingJson_c`, `planFile_c`, `sitePhotos_c`, `projectId_c`) without a Dexie version upgrade that migrates old data. Don't change the backup zip format (`backup.json` with `app: 'Ductplanner'`, `files/<key>`) in a way old backups can't restore.
3. Free tools only: no paid services, and no backend unless Gerad asks.
4. Make the smallest change that does the job. Don't rewrite whole files or swap libraries (no Fabric.js / TypeScript migration).
5. After each change, run `npm run build`, then tell Gerad what changed in one or two lines and give him the live link.

## How the app is built

- React 19 + Vite + Tailwind 4 + shadcn/ui (in `src/components/ui`).
- The drawing is plain SVG in `src/components/DrawingWorkspace.jsx`, in world units. `ppm` = world units per metre (set by "Set scale").
- Parts catalogue is the `CATALOG` array near the top of DrawingWorkspace.jsx:
  - Each part has `type`, `label`, `tag`, `role` and `specs`.
  - Footprint size in mm comes from `footprintMm()`.
  - Duct connection points come from `portDefs()`.
  - Symbols are in `renderSymbol()` and `HvacSymbol.jsx`.
- Roles: `unit`, `supplyTerm`, `supplyFit`, `returnTerm`, `returnFit`, `exhaustTerm`, `anyTerm`, `fit`, `none`. `resolveDuct()` uses them to stop wrong joins.
- Duct types: `DUCT_TYPES` covers supply, return, flex, exhaust and outside air. Sheet metal material is `conn.material === 'sheet'` with `w`/`h`.
- Freehand sketch elements are in `sketch[]`: wall, room, text, dim, pin, `smduct` (sheet metal run with `pts`) and `callout`.
- The bill of materials is the `equipment` useMemo, grouped by catalogue group.
- Storage is `src/services/localDb.js`. Backup is `src/lib/backup.js`.

## Sheet metal network (built 14 Oct 2026)

- Runs are sketch items `{ kind: 'smduct', pts, w, h, air, sheetLen, a?, b? }`.
- `a` / `b` tie the start and end to one of:
  - a part connection: `{kind:'port', itemId, portId}`
  - another run's end: `{kind:'run', id, end}`
  - the side of a run, as a branch: `{kind:'side', id, seg, t}`
- Always read live points through `smPts(s, ctx)`, never `s.pts` directly, because tied ends follow what they're tied to.
- Fittings are worked out on the fly by `smEndFittings()`: transition, branch take-off (shoe), square-to-round, and bend at angled joins. Nothing stores them.
- Same-size runs that meet end to end are merged into one run by `smMerge()`.
- `smNetworks()` groups runs and parts into systems.
- Dampers and fans (`SM_INLINE`) drop into a run, and spigots (`SM_SIDE`) onto its side, via `smSeat()`. The part stores `item.onRun` and moves with the run.
- Ctrl + drag a run, or use the panel button, to disconnect it (`smBake` / `smDetachOthers`).
- PDF: Export PDF lets you pick A3 or A4 and 1:20 to 1:200 (`PAPER`, `PRINT_SCALES`, `exportPdf`). The fan schedule prints beside the plan.

## Shop-drawing detail (added 15 Oct 2026)

- Run fields (all optional, old drawings unaffected): `bend` ('square' default | 'radius'), `bendR` (1 | 1.5 × W), `vanes` (0/2/3), `trKind` ('con' | 'flatL' | 'flatR') and `taper` (4 | 7) for a transition at a tied end, `ls` and `elev` (label text only).
- `smLayout()` gives the centre-line path (radius bends as arcs) and the straight part of each segment. `smPieces()` cuts those into stock sheet lengths (`sheetLen`) — shown in the run panel and the BOM note.
- Eccentric reducers: `smEccShift()` moves the tied end sideways so one edge runs straight. `smPts()` applies it.
- "Add reducer" in the run panel calls `smSplit()`: the run splits at a distance from its start and the far part takes the new size. Ties and parts on the far part move with it.
- Sheet length defaults to 2400 (`SM_DEFAULT_SHEET`); each straight is 2400s plus one balance piece.
- Duct sizing: `smAirflow(L/s, w, h)` gives velocity and friction (Altshul–Tsal on equivalent diameter). `smSuggest()` gives the smallest width per depth for the run's `sizeBy` rule (`SM_SIZING`: standard 1.0 Pa/m max 6 m/s, quiet 0.8 Pa/m max 4 m/s). Shown in the run panel and the Checks tab ("Duct sizing").
- New parts: `flexconn` (flexible canvas connection, drops into a run like a damper) and `rafilterbox` (R/A filter box: face size, filter grade, spigots or a rect neck `rfbNeck`).

## Added 15 Oct 2026

- The toolbar is one compact row. `compact` state (H key) hides the parts library, and hides the right panel when nothing is selected.
- Run materials: `s.mat` is 'sheet' | 'spiral' | 'board' (`SM_MATS`, `smMat`, `smDims`, `smRunName`).
- End caps: `s.capA` / `s.capB` (E key, `toggleCaps`).
- Snap-in transitions: a `transition` part dropped near an open run end is placed by `smSeatTransition` / `fitTransition` (X key), and the run end is tied to its 'w' port. New runs started on its 'e' port take the outlet size.
- Inline exhaust fans fitted in a run draw a flexible canvas connection each side (`item.canvas`, C key), and these are counted in the BOM.
- DXF export: `src/lib/dxf.js` plus `exportDxf()` (Ctrl+Shift+E). Output is R12, in mm, with layers per kind.

## Testing builds

- The CI workflow also pushes each built `dist` to the `build-preview` branch.
- Serve it locally to click-test with a headless browser before telling Gerad it works.

## Wish list (do one at a time, only when asked)

1. ~~Airflow, stage 2~~ — done 22 Oct 2026, see below.
2. Duct board (PolyPlan) and spiral duct as run materials.
3. Manufacturer equipment catalogue with real port positions (Daikin / Fujitsu / Mitsubishi / Rinnai / Fantech).
4. Vector PDF (the current PDF comes from the browser's print view, which is already sharp but not a CAD file), plus DXF export.
5. Commercial rates for the bill of materials.

## Drawing tools and selection (16 Oct 2026)

- With a drawing tool on (e.g. SM duct), pressing a part's free duct connection starts a run from it; pressing the part body moves it. A tap (no drag) with SM duct on selects the run or part under it. Don't go back to "any press on a part starts drawing" — it stopped parts moving.
- The toolbar and the hint line under it keep the same height whatever is selected (controls go `invisible`, not removed), so the drawing doesn't jump under the pointer.
- The Rotate button and connection dots on a selected part sit clear of it, so small parts (transitions) can still be grabbed.
- To test a branch before it goes live: push it as `claude/...` (or run the "Build Ductplanner" workflow on it). The build goes to the `build-check` branch.

## Tap-by-tap sheet metal runs (19 Oct 2026)

- `smChain` holds where the next segment of the run being drawn starts (`end` of a run, a `port`, or a `free` point). Each tap adds a bend to the same run (no joining separate runs); `smChainAt()` gives its live point and `smDraftEnd()` the 0/45/90° snap. Clicking back on the run (last point or anywhere along it), a double-click, Esc / Enter, or ending on a connection finishes it and returns to Select (D to draw the next run) — don't make it keep drawing after a finish.
- With Material set to sheet metal, spiral or duct board, dragging or tapping a part's duct connection draws one of these free runs (not a squared-off part-to-part duct). Old squared-off sheet ducts have "Make free run (45° bends)" in their panel (`convertConnToRun`).

## Unit sizes (19 Oct 2026)

- `src/data/unitDims.js` holds spec-sheet H x W x D (mm) for ducted units, indoor and outdoor, from makers' pages, matched by regex on the model name (first match wins). `indoorPreset()` and `pairOutdoor()` use it, and fall back to the series outline when a model isn't listed (ActronAir Aires 10/20/23, Braemar, old R410a Fujitsu big units).
- Unit lists live in `src/data/equipment.js` (see the private beta section). Model names in saved drawings are never rewritten.

## Drawing style (19 Oct 2026 review) — keep it like a CAD mechanical plan

- Annotation is sized in paper mm at the print scale: `ann(paperMm, fallbackPx)` (print scale picked in Export PDF, else 1:50). Tags 2.5 mm, duct sizes 2 mm. Don't go back to fixed screen-pixel text that balloons or shrinks with zoom.
- Design view (default) shows a run as tinted fill + edge with one size tag `300×200` (RA/EA/OA prefix), centred in the duct in the longest stretch clear of parts (`clearSeg`). No length, piece count, piece numbers, shading, centre line or TDF ticks there.
- TEXT control: `textStyle` {size multiplier (default 0.7), color ('' = default)} saved with the drawing; `ann()` applies the size, labels and duct tags use the colour.
- SHOP toggle (`showFab`, saved with the drawing) turns on sheet pieces, numbers, TDF joints, centre line, lengths and transition sizes.
- Parts draw as plain white outlines once the plan is to scale (no app-tile shadow / rounding).
- Parts can sit at any angle (see Plans not square on the sheet). Transitions dropped on a sloped run still need a straight run end.

## Parts, layout and tools (19 Oct 2026 evening)

- Dampers / fans / flex connections fit into sheet metal runs at any angle (`smSeat`, rot in degrees) and also when first dropped on a run (`addItem` → `seated()`). `itemBox` rounds rot to 90° steps; angled parts rotate as a whole box and `portInfo` follows the true angle (its `dir` is the nearest of n/e/s/w). VCD casing is 150 mm along the run.
- Canvas connections: `canvasJoints` (either side of a fan fitted in a run, and where a run ends on a fan's port), on by default, counted in the BOM.
- Every part panel: W × D × H (`dims`, `heightMm`), `airflow`, `model`, `supplier`, `notes`, and `hideLabel`. Runs: `hideTag` hides the size tag. Per-tag colour: part `labelColor`, run `tagColor` ('' / undefined = follow TEXT colour), picked with `TagColourPicker` in the part / run panel. TEXT menu has "Tap tags to hide them" (`tagErase`, not saved) and "Show N hidden tags".
- Page layout in Export PDF (`layout`: orient, side beside/below/none, title, page2), plan window from `planBox()`. Pick slip editor (`pickEdit`: rows, deliver, needed, po, notes; Reset from drawing). Both saved with the drawing.
- Title bar is sticky under the app bar; toolbar + hint line are sticky below it (one row, scrolls sideways when narrow).
- PDF legend: top of `.dp-side-list`, only the part types and duct services used.
- Title block: `DESIGNER` details, `DRAWING_KINDS` issue stamp + note (`layout.kind`), `layout.dwgNo`, `layout.refs` ("Read with"). Logo is `src/assets/echo-logo.png` via `ECHO_LOGO` (the old inline base64 was corrupt); also shown in the app bar.
- Eraser tool (Q, `eraseAt`). Select all (Ctrl+A, `allSel`) + `rotateAll` (R / Shift+R) turns everything 90° about the drawing centre; the plan image stays put.

## Airflow stage 2 (22 Oct 2026)

- `src/lib/airflow.js` `networkAirflow()` treats each sheet metal system as a tree rooted at its unit (role `unit`/`section`) or, with no unit, an inline exhaust fan. A run's L/s = the sum of the terminals downstream of it (side branches count upstream). Past the last grille to a louvre / roof cowl (`anyTerm`), a run carries the whole system. No unit or fan → no auto figure.
- Terminal L/s: typed `item.airflow` first, else (supply outlets only) the room's load × `LPS_PER_KW` split between the supply outlets inside that room / zone area.
- `runLs(s)` in DrawingWorkspace: typed `s.ls` wins, else the auto figure. Sizing in the run panel and the Checks tab use it. Plan annotation still shows typed L/s only.
- Flex (domestic) ducts are not covered — the auto layout already sizes those.
- Tests: `node --test test/airflow.test.mjs`.
## Heat load: windows, glazing, walls (22 Oct 2026)

- `hl.windows` [{orient, glass, shading}] per room. Rooms saved before this keep one window in `hl.orient` / `hl.glass` / `hl.shading` and calculate exactly as before; the first edit in the Windows list saves `hl.windows`.
- `hl.glazing` ('single' default, 'double') and `hl.wallType` (`WALLS`, 'standard' default = the old U 0.6) in `src/lib/heatLoad.js`. Defaults reproduce the old numbers.
- Tests: `node --test test/heatload.test.mjs`.

## Takeoff: measure and count over a plan (26 Oct 2026)

- Tools `tlen` (U) and `tcount` (I). Sketch items `{ kind: 'tmeasure', pts, label }` (polyline, tap each corner, double-tap / tap last corner / Enter finishes, Shift = 45°) and `{ kind: 'tcount', x1, y1, label }`.
- `label` is whatever the user typed (presets `TO_LEN_PRESETS` / `TO_COUNT_PRESETS`); colour from `toColor(label)`; counts numbered per label (`takeoff2.countNo`).
- `takeoff2` memo totals them; the BOM gets a `Takeoff` group first (metres rounded up, or run count with no scale).
- Not printed on the Customer plan. Not in the DXF.

## Multi-page PDF → one level per page (26 Oct 2026)

- Loading a PDF with more than one page puts page 1 on the current level as before, then offers "Add N levels" (`pdfSplit` dialog, names editable, default "Page 2"…).
- Pages render with `pdfPageToJpeg(pdf, n)`; `Phase1.addLevelsWithPlans([{name, file}])` uploads each and creates a `plan_pages_c` row with `planFile_c` set. Each new level needs its own scale.

## Scale from the title block (26 Oct 2026)

- Scale button / K opens `scaleDlg`: type 1:N and the sheet size the scale is for (A0–A4). "Measure a known dimension" still runs the old two-point `startScale()`.
- `sheet` {w,h} mm is the PDF page's printed size (from `pdfPageToJpeg`), saved with the drawing; photos/scans have none. New levels from a split PDF get theirs in `drawingJson_c`.
- `applyRatioScale()`: shown plan width (`bgAspect`, object-contain in WORLD_W × WORLD_H) ÷ (sheet width × N) → `pxPerM`. Scale object `{ pxPerM, ratio, paper }`; point-measured ones stay `{ pxPerM, a, b, mm }`.

## Custom parts (26 Oct 2026)

- Catalogue group "Custom parts", type `custom` (role `none`, no ports). Fields on the item: `customName`, `customTag` (numbered per tag: BOP1, BOP2…), `customSize` (free text; "600x300" also sets the plan footprint), `qty` (parts-list quantity, default 1). Symbol: box with an X.
- Picking "New custom part…" opens `customDlg`. "My parts" presets `{name, tag, size}` live in localStorage `dp-my-parts` (this browser only — not in backups) and show in the Custom parts group; drag or click to place.
- BOM line: `customLine(item)` = "Name — size", in the Custom parts group.

## Load speed (26 Oct 2026)

- Don't `@import` web fonts in CSS: it blocks the whole app from drawing until the font server answers (15 s+ on poor signal). The Inter font (`#dp-font`) is a non-blocking `<link media="print">` in `index.html`, switched on in `src/main.jsx`; the CSS font stack falls back to system fonts.

## Specs & plan check (26 Oct 2026)

- Top-bar **Specs** button → `SpecsDialog.jsx`. Spec PDFs are per project: `projects_c.specDocs_c` = [{ id, key (file in `files`), name, size, addedOn, pages: string[], scanned }]. No schema change; backups already carry project fields and all files.
- Plan text per level: `plan_pages_c.planText_c` (page 1 text when a plan PDF is loaded; split pages get their own). Images/scans store ''. Plans loaded before 26 Oct have none until reloaded.
- `src/lib/specs.js`: `searchSources`, `scanWatch` (`WATCH` rules + "My words" in localStorage `dp-watch-words`), `crossCheck` against the level's BOM (incl. Takeoff + Custom parts). Keyword matching only — no AI, no network. Tests: `test/specs.test.mjs`.
- Scanned PDFs (no text) are flagged, not OCR'd.

## Audit fixes (3 Nov 2026)

- Restore: `src/lib/restorePlan.js` `planRestore()` decides row by row. Ids are per-device counters, so the same Id is not the same job (same job = same `CreatedOn`, else same name). Different job → new Id. Same job, backup newer → update. Same job, changed here → `(restored …)` copy. Never go back to `bulkPut` of the raw backup. Tests: `test/restore.test.mjs`.
- Checks tab walks sheet metal systems too (`smGroups` from `smNetworks`). Return air counts role `returnTerm` and `rafilterbox`.
- Airflow: blank return grilles share the unit airflow (`unitLps` option; source 'unit'). A unit's louvre / cowl run = supply − return, no figure when balanced. Room shares are scaled to what the units on the level move (`unitScale`).
- CSV and copy are the open level only.
- `npm test` runs all tests, and CI runs it before the build.

## Plans not square on the sheet (4 Nov 2026)

- `item.rot` can be any angle. `src/lib/angle.js` holds the maths; tests in `test/angle.test.mjs`.
- `planAngle` (-45 to 45, saved with the drawing, default 0) is the building's angle. Line up with wall (`startWallAlign`) sets it from two tapped points and squares the selected part. New parts start at it, and sheet metal draft snap (`snapToPlan`) is 0/45/90° to it.
- `setPartAngle` / `turnGroups` turn a part and anything joined to it. Parts with `onRun` and zone areas are skipped. Rotate handle: tap = 90°, drag = any angle. `[` `]` = 1°, Shift = 5°.
- Flex routes are still square to the sheet.

## Advantage Air Exact Air (16 Nov 2026)

- Parts `earbig` (Big, 1 in / up to 6 out), `earmini` (Mini, 1 in / 2 out) in Fittings and `earclip` (Clip-in zone, 1 in / 1 out) in Zoning & controls. Used with MyPlace.
- All rules live in `src/lib/exactAir.js` (sizes, outlet limits, ports, parts-list lines); tests in `test/exactair.test.mjs`. Symbol: `ExactAirSymbol.jsx`.
- Spec keys: `inlet`, `outs` ("3 outlets"), `o1`–`o6` size, `d1`–`d6` damper (Zone 1–8 / Manual damper / No damper), `cable`. Clip-in: `inlet`, `outlet`, `zone`, `cable`. Port ids `in`, `o1`–`o6` (clip-in `w` / `e`, so it cuts into a flex run like a zone motor).
- Big body = three faces; a face takes one large outlet (14"/16") or a pair up to 12". `earOptions` only offers sizes that still fit and `earNormalize` shrinks extras to 12" when the count changes. The face layout is read from the E-BEAR 1 data sheet — check against the price book before changing.
- Catalogue fields can now carry `def` (default value), `show(spec)` (hide in the panel) and `ear` (options from `earOptions`).

## Look (own identity since 16 Dec 2026)

- DuctPlanner has its own look. Never match another product's colours, layout, icons or wording. Competitor research is for workflows and missing features only.

- App frame `src/layouts/OwnerLayout.jsx`: white left sidebar (Create project, Projects, Backup, company details, theme) + 44px white title bar. Pages set the title through the outlet context `setScreen({ title, subtitle, drawing })`. While a drawing is open the sidebar folds to icons and shows nothing that leaves the drawing (unsaved work only closes through the drawing's own Projects button). Phones: no sidebar, Backup sits in the title bar.
- Projects home: stat cards (`StatCard`), New project form, Jobs table. Sidebar "Create project" fires the `dp:new-project` window event; Phase1 focuses the form.
- Colours in `src/theme.css` only: indigo `--primary` (DuctPlanner's original hue), light grey page, white cards; `--brand-navy` and `--brand-cyan` are only used in the logo mark. Font Inter.
- Parts library pictures: `src/assets/editor-fittings/*.svg` (104×72, galvanised style), picked by `PART_PREVIEW` in DrawingWorkspace.jsx. Most were drawn by `tools/make_icons.py` (python3 tools/make_icons.py src/assets/editor-fittings); the drawing itself keeps the CAD plan symbols.
- Browser tests find the new-project form by placeholder ("Customer name", "Suburb") and the "New project" button: keep those words, and keep them out of other placeholders and button names on the page (placeholder matching is by part of the text, so "…suburb" in the search box broke the tests; the sidebar button is "Create project" for the same reason).

## Clean plan style (10 Dec 2026)

- `planStyle` ('clean' default | 'cad') is kept per computer in localStorage `dp-plan-style`, not in the drawing. CLEAN/CAD button sits above SHOP on the right-hand tool column.
- Clean: new flex / round runs draw as one smooth line in the size colour (`thin` branch in the runs map); BTO, DBTO, reducer, plenums, duct plate, cushion box, zone damper, ceiling diffuser and R/A grille use `CleanSymbol.jsx` (`CLEAN_TYPES`) with no white tile; rooms are tinted by zone. Sheet metal, existing/remove runs and every other part are unchanged.
- CAD is the old look. Exports print whichever style is on screen.
- Indoor units in Clean style: `CleanIndoor` (CleanSymbol.jsx) — the same look for every brand (grey body, return face on top, supply face on the bottom, pipe dot on the left, kW label), drawn at the real W x D from `unitDims`. Fan / coil sections of two-piece units use it too. CAD style keeps `IndoorUnitPlan`.
- `unitDims.js` (12 Dec 2026): added ActronAir EVA10AS / EVA20AS / EVA23AS / EVV240S, Fujitsu ARTG72/90LATU and Braemar KDHV / KDHA / SDHS20 sizes. Still no size (fall back to the series outline): Fujitsu ARTG45LHTAC compact, Braemar cassettes, Braemar add-on cooling (no indoor fan unit).

## Commercial release branch (16 Dec 2026)

- Branch `claude/commercial-release` merges `plans-web` main (PRs 28, 29) and Codex's `release/ductplanner-work-dashboard-20261210` (PRs 24-27) into this repo with their real history, so later `plans-web` commits merge with a normal `git merge`.
- **Fitting shapes** (`src/lib/fittingGeometry.js`): new BTO, DBTO and 1-3 way supply plenums carry `fitGeom: 2`. Outline and connection points come from the same millimetre numbers. Custom sizes / angles sit in `item.fit` (`w e s n`, `sa1-3`, `angS angN angP`, `len`, `flange`, `auto`). Port ids never change. Parts without `fitGeom` keep their saved shape until "Use the accurate shape" is pressed.
- `portDefs` entries may carry `ang` (degrees, part frame); `portInfo` turns it into `ux, uy`. Use those, not `dir`, for anything that needs the real direction.
- **Flip**: `flipX` / `flipY` on the item, set through `flipOnSheet` (a true mirror at any angle). Mirroring happens in `portDefs` and on the symbol span.
- **Flexible routes** (`src/lib/flexRoute.js`): connections with `flow: true` are natural curves worked out from the ports each time, never stored. `locks: [{x,y}]` are points the user fixed. Old connections without `flow` keep their square route until smoothed. Use `run.flat` (few long straights) for labels and cut-ins, `run.pts` for drawing and length.
- **Unit sizing** (`src/lib/unitSizing.js`): Auto Layout and Checks share one design load = room peaks x `diversity` (saved with the drawing). Never compare a unit with the undiversified total again.
- **Pipe runs** (`src/lib/pipeRun.js`): total = plan + `riseM`. `maxLen` and `maxRise` are typed from the unit manual; 25 / 50 m are only prompts and never show as a pass.
- **Auto Layout again**: placed parts carry `auto: true`; outlets moved by hand get `pinned: true` and are kept.
- **Air by zone** (`src/lib/zoneAirflow.js`) shows in the Checks tab.
- Tests: `npm test`; browser: `test/browser/commercial-acceptance.mjs`.

## Private beta preparation (16 Dec 2026, later the same day)

- **No company in the code.** `src/lib/companyProfile.js` holds name, logo, ABN, contacts, "drawn by", PDF choices and own unit models, in `dp-company` (localStorage). `titleBlock()` decides what prints. `test/companyProfile.test.mjs` fails if a company, person or private address appears in `src`, `public` or `functions`. Never commit a company file.
- **Equipment** (`src/data/equipment.js`, `src/lib/equipmentList.js`): makers' figures only, source on each range, blanks where unclear. Read `docs/equipment-sources.md` first. The old pair-coil table was wrong for 19 of 37 units that could be checked: never restore it. Never reorder `PAIR_COILS`; drawings store the position.
- BTO / DBTO defaults are fixed with `def:` because old drawings fall back to them. Don't rely on list order.
- **Auto Layout sizes** (`src/lib/matchSizes.js`): positions first, then one pass picks listed sizes that agree along each chain. Ducts only go up from what the air needs. Then `settle()` shifts fittings so no duct bends tighter than its diameter.
- **Backups** now carry `settings` (company, My parts, watch words) and are read back after being made. Restore fills gaps only, and gives a clashing picture a new key (from `plans-web` PR 19).
- **Beta gate**: `functions/_middleware.js`, fails closed. `docs/beta-access.md`. If you change `public/_headers`, change `SAFETY_HEADERS` too (a test checks).
- `public/sw.js`: passes sign-in redirects, 401 and 403 through, and stores a plain copy of `/index.html` because Cloudflare redirects it and a redirected copy will not open offline.
- Browser test: `test/browser/beta-acceptance.mjs` measures the printed page with poppler. `serve.mjs` now copies Cloudflare's `/index.html` redirect and can switch the gate on.

## Ordering flex and pipe (17 Dec 2026)

- `src/lib/cutLengths.js`. Gerad's rule for everything in 6 m lengths (flex, drain pipe, hard drawn copper with `conn.hardDrawn`, each tube on its own line): `lengthsByRun` counts every run on its own. Up to 6 m is 1, over 6 m is 2. No shared offcuts, no extra added. 18 m pair coil uses `rollsFor`, where one roll can do several runs. Never go back to total metres / stock length: it under-orders.
- Pop-up messages sit bottom right (`App.jsx`). Never top right: they cover Export PDF, DXF, Pick slip and Save, and stay there while the pointer is on them.

## No pricing app (17 Dec 2026)

- The WorkBrain link is gone, not switched off: no button, address setting, launch link, job number or saved parts list. Don't add it back. A company file or old job that still carries `takeoffUrl`, `wbJobId_c`, `wbJobRef_c` or `bom_c` opens as normal: the first is dropped, the others are ignored and left in the record. `test/companyProfile.test.mjs` fails if any of it returns to the code.
- Flex length is measured along the curve (`run.pts`), within half a percent of the true curve (`test/flexRoute.test.mjs`). Never measure `run.flat` or the straight line.

## Release candidate corrections (18 Dec 2026)

- One room per outlet: `ownerRoom` in `src/lib/zoneAirflow.js` (strictly inside, then smaller room, then first drawn). Use it wherever an outlet is matched to a room. Never `rooms.find` or `filter` on an inclusive box: an outlet on a shared wall was counted in two zones.
- A typed L/s of 0 is a real figure (a closed outlet, a run carrying nothing). Read typed figures with `explicitFlow` from `src/lib/airflow.js`; never `Number(x) > 0` as a test for "typed".
- Auto Layout regeneration: `src/lib/autoRegen.js` lists hand-drawn ducts, locked auto ducts and moved fittings it would remove. The preview will not accept until the designer ticks "Replace these too". Keep it that way.
- Pipe limits typed on a run can only make the manufacturer's limit stricter (`pipeRun(conn, metres, type, listed)`).
- Restore never brings in a level whose job is not in the backup (`summary.orphans`).
- `tools/check-dxf.py file.dxf` opens exported DXF with ezdxf and fails on audit errors, repairs or bad numbers. The beta and commercial browser suites save their DXF to the evidence folder.
- `test/browser/two-storey-acceptance.mjs`: a synthetic two-level house — adds a level, Auto Layout on each, checks levels stay separate, Checks and List follow the level, and a backup restored in a clean browser brings back both levels (restoring twice adds nothing).

## Beta release (18 Dec 2026)

- The beta site `ductplanner-beta` exists and deploys `claude/commercial-release`. Moving that branch deploys the beta: only with Gerad's go-ahead. Handover: `docs/release-handover-20261218.md`.
- Ducted pipe sizes for Daikin FDYA/FDYAN/FBA/FDYBA and Mitsubishi PEAD-M/PEA-M GAA come from the brochure table pages named in `src/data/equipment.js`. Daikin's text copy merges cells: read its table pages as images.

## Parts that would not move (19 Dec 2026)

- Auto Layout moves any outlet that lands on the indoor unit or plenum to the nearest clear spot in its room (`clearOfUnit` in `src/lib/autoLayout.js`). A diffuser on the unit hid it and took every tap.
- On touchscreens (`pointer-coarse`) a part's label only takes a touch once its part is selected; otherwise the finger goes to the part under it. The unit's label sits on its plenum by default. Both are checked in `test/browser/auto-layout-edge-cases.mjs`.
