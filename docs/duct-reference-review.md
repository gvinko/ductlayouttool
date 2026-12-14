# Duct and equipment reference review

Reference checked 14 December 2026. Base: GitHub main 3118fc2d3a0345d59d12fb3d2fd5a38d7a68c065, verified through the GitHub connector against the local checkout.

The supplied plamdroid.com address could not be loaded. The matching HVAC application is https://plandroid.com/.

## Observations and implementation

- Plandroid's [design screenshot](https://plandroid.com/files/images/DesignTab_thmb.png) uses curved, colour-coded flexible duct and compact metallic fittings. Its [connector illustration](https://plandroid.com/files/images/Scr26.png) shows ribbed duct and distinct connection faces. The new SVG artwork is original; no vendor assets are shipped.
- [Snap-to documentation](https://plandroid.com/documentation/how-do-i/how-do-i-use-snap-to-when-making-a-design) describes compatible connectors and catalogue-based resizing. [Release notes](https://plandroid.com/news/version-6-1-0-released) describe inserting a fitting into a duct by dragging it. This change extends the existing zone-motor insertion path to BTOs, retains both trunk sizes and leaves branch ports free. It rejects unavailable matching sizes, sheet metal, services, occupied fittings and insufficient straight length. DBTO insertion is only allowed if a matching through-size exists; the current DBTO catalogue has no equal-through entries, so these remain manually connected.
- New BTO/DBTO outlines use diameter-proportional collars and a metallic body; ribbing follows flexible duct curves. Body length is schematic, not fabrication-certified. Existing saved fittings keep their footprint and symbol until their size is explicitly changed, avoiding displaced joined parts.
- Indoor units now show a plan-view casing, seams and distinct return/supply faces instead of invented visible fan counts. Model selection updates W, D and H together. Dimensions remain editable; saved manual sizes are preserved on load.

## Manufacturer evidence

The [Daikin manufacturer table](https://www.daikin.co.nz/pages/inverter-fdyan-commercial) confirms FDYAN50/60/71/85/100AV1: 300 H × 1210 W × 900 D mm. The table is a NZ manufacturer source for the same indoor codes used in the AU catalogue. Only those matching codes receive the new verified source link.

The same table conflicts on FDYAN125/140/160 height between single- and three-phase systems (300 versus 360 mm). The [Daikin BIM entry headed FDYAN125AV1](https://www.daikin-bim-library.daikin.com/DKG-BIMDOWNLOAD/en/item/detail?id=15870000&itemNumber=FDYAN100AV1&type=item) gives 360 mm but reverses width/depth relative to the product table. Existing AU catalogue values for these models remain unchanged; this change does not label them newly verified. AU PDF downloads were unavailable in this session.

The [Fujitsu/General Airstage Australian technical reference](https://assist.generalairstage.com.au/support/solutions/articles/6000286594-arth-khta-ducted-systems-return-air-airflow-and-plenum-sizing) confirms:

| Indoor model | H × W × D mm | Supply face W × H mm | Return face W × H mm |
| --- | --- | --- | --- |
| ARTH36KHTA | 400 × 1050 × 500 | 851 × 295 | 862 × 324 |
| ARTH45/54/60KHTA | 425 × 1250 × 490 | 921 × 304 | 1062 × 351 |

Face widths inform the casing symbol. Their drawn centre positions remain schematic; the source does not establish exact offsets. These are unit connections, not required return-grille sizes. Unknown models retain the existing catalogue or explicit approximate fallback.

## Verification

Local Node tests: 72 passed. Production build passed using Vite's native config loader (the default loader attempted to write into the read-only shared dependency directory). Existing bundle-size warning remains. Source checkout and customer drawings were not modified.

Local Chromium launch was blocked by Windows EPERM; the in-app browser host was unavailable. The PR includes a browser workflow covering actual zone/BTO dragging, saved connections, reload and PDF output. Its CI result must be checked before merging. No production deployment is implied by this review.
