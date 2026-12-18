# Where the equipment figures come from

Checked 16 December 2026. The lists that were copied from a company costing sheet (ducted units, split systems and the pair-coil table) are gone. `src/data/equipment.js` replaces them. Each range names its source.

## Rule

A figure goes in only if the maker's page or manual states it for that exact model. Otherwise it is left out and the app asks.

## Confirmed

| Range | kW | Pipe | Limits | Source |
| --- | --- | --- | --- | --- |
| Fujitsu High Static, HP, 3 phase, Slimline, Bulkhead (27 units) | yes | yes | length and height | General Airstage Australia range pages |
| Daikin FDYA | yes | yes | length | Daikin Australia Ducted Systems brochure PCDUAU0126 (2024-2025), p.24 (reseller's copy, read 18 Dec 2026) |
| Daikin FDYAN | yes | yes | length | same brochure, p.26 (single phase) and p.27 (three phase) |
| Daikin FBA | yes | yes | **no** | same brochure, p.28-29 |
| Daikin FDYBA | yes | yes | length | same brochure, p.30 |
| Mitsubishi Electric PEAD-M | yes | yes | length and height, by outdoor unit | Mitsubishi Electric Australia Ducted brochure DUCTED_BRO_AUG_2026, p.26-27 |
| Mitsubishi Electric PEA-M GAA | yes | yes | **no** (differs by outdoor unit) | same brochure, p.28 |
| ActronAir Advance B | yes | yes | length and height | ActronAir install guide 0525-137; kW from the Advance brochure (reseller's copy) |
| Fujitsu Lifestyle, Comfort | yes | yes | Lifestyle: length and height | General Airstage product pages; Lifestyle Range brochure FGAKMTD10/23 p.10-11 |
| Daikin Alira X (Y / W) | yes | yes | yes | Daikin specification table (reseller and NZ copies) |
| Mitsubishi Electric MSZ-AP | yes | yes | length and height | Mitsubishi Electric Australia product page, Specifications table, Piping rows |

Physical sizes in `src/data/unitDims.js` were already read from makers' pages in October and December 2026. Entries marked `~` are taken from a sister model.

Branch take-off sizes (`src/data/fittingSizes.js`) come from two suppliers' public size lists.

## Pipe sizes read on 18 December 2026

Daikin's table pages were read as page images, because the text copy of the brochure merges cells across model columns. Sizes, liquid x gas:

- FDYA71-160: 3/8 x 5/8 (p.24).
- FDYAN single phase: 50 and 60 are 1/4 x 1/2; 71-160 are 3/8 x 5/8 (p.26). Three phase 71-160: 3/8 x 5/8 (p.27).
- FBA: 50 and 60 are 1/4 x 1/2; the rest are 3/8 x 5/8 (p.28-29).
- FDYBA: 25 and 35 are 1/4 x 3/8; 50, 60 and 71 are 1/4 x 1/2 (p.30).
- PEAD-M: 50 is 1/4 x 1/2, 60 is 1/4 x 5/8, 71-140 are 3/8 x 5/8 (p.26-27). PEA-M GAA 100-140: 3/8 x 5/8 (p.28).

Limitations recorded with each unit: PEAD-M maximum length and height depend on the outdoor unit (SUZ 30 m / 30 m; PUZ-M 55 / 30; PUZ-ZM71 50 / 30; other PUZ-ZM 75 / 30). PEA-M200 and 250 need a 25.4 mm gas line at 50 m or more; they are not in this list.

Still unverified and left blank: Daikin underfloor (FDYUA, FDYUAN, not in the brochure), Mitsubishi SEZ-M (the app's name DA3 does not match the brochure's DA(L)), and the ranges listed as taken out below.

## Errors found in the old pipe table

Of 37 old entries that could be compared, 18 agreed with the maker and 19 did not. The old table must not be brought back, or used to fill the gaps above.

Checked 18 December 2026 against ActronAir [refrigeration specifications, page 47](https://docs.actronair.com.au/wp-content/uploads/0525-137-ICG-OD-Advance-B-R-32.pdf#page=47) and [indoor connections](https://docs.actronair.com.au/wp-content/uploads/9590-0030-01-Advance-B-Catalogue-Ver-08.pdf#page=53). CRV19BT uses 3/8 and 7/8 inch field pipe. CRV22BT and CRV25BT use 1/2 and 7/8. These are field sizes only. No roll availability is assumed.

## Pipe sizes: document and page

Read again from the page itself on 17 December 2026. All 37, and CRV19BT, match this app's list.

| Units | Liquid / gas mm | Document | Page |
| --- | --- | --- | --- |
| ARTH09, 12 KSLAP / ARTH18KSLAP | 6.35 / 9.52; 6.35 / 12.7 | Fujitsu Ducted Range FGADUCTED09/23 | 20 |
| ARTH09, 12 KLLAP / ARTH18KLLAP | 6.35 / 9.52; 6.35 / 12.7 | same | 21 |
| ARTH18, 24 KMTAP / ARTH30 to 54 KMTAP | 6.35 / 12.7; 9.52 / 15.88 | same | 22 |
| ARTH24KHTA / ARTH30 to 60 KHTA | 6.35 / 12.7; 9.52 / 15.88 | same | 24 |
| ARTH30 to 54 KHTA-HP, ARTH60KHTB | 9.52 / 15.88 | same | 25 |
| ARTH36 to 60 KHTA-3PH | 9.52 / 15.88 | same | 26 |
| ASTG09, 12 KMTC / ASTH18KMTD | 6.35 / 9.52; 6.35 / 12.7 | Fujitsu Lifestyle Range FGAKMTD10/23 | 10 |
| ASTH09KNCA | 6.35 / 9.52 | Fujitsu Comfort Range web page | none |
| CRV13, 15, 17 BS and BT | 9.52 / 19.05 | ActronAir guide 0525-137 Ver. 8 | 51 (also 14) |
| CRV19BT | 9.52 / 22.22 | same | 51 (PDF page 47) |

**ARTH30KHTA-HP and ARTH36KHTA-HP have two allowed sizes.** The brochure gives 3/8 x 5/8. Fujitsu's installation quick reference (assist.generalairstage.com.au, article 6000282809, section 5.2) lists 1/4 x 1/2 as standard and 3/8 x 5/8 as optional for AOTH30KCTA and AOTH36KCTA, with 20 or 40 g/m extra gas past 30 m. So the old 1/4 x 1/2 for ARTH30KHTA-HP was a choice, not a plain error.

The live app's correction is on `plans-web`, branch `claude/pipe-size-correction`.

## Still open

- Part wording for grilles, boxes, dampers and similar is ordinary trade sizes, but the order and wording began in the same costing sheet. The names are stored in saved drawings. Nothing in it is a price or a customer detail.
- Fitting body lengths and branch angles: the two suppliers' pages give collar sizes only. The drawn bodies are schematic, and say so. Get a supplier's dimension drawing before using them for fabrication.
  - Rechecked 18 Dec 2026 (evening). Simx's BTO catalogue sheet (2024 Cat 02, Branch Take Off) has a sketch naming the spigots A (inlet), B (straight through) and C (branch) and a table of spigot sizes from 125-125-125 to 350-350-200 mm, but no body length, height or branch angle. Fantech lists DBTO-200-3X150, -250-3X200 and -300-3X200 with no body dimensions. Rinnai NZ's accessories catalogue gives one rough overall size for a single BTO body; one approximate figure for one size is not enough to draw from, so it is not used.
  - Result: spigot sizes are checked against suppliers; bodies, branch angles and plenum box sizes stay schematic. No dimension was estimated or invented.
- Ranges taken out until someone reads the maker's page: Actron Aires, UltraSlim and Gen D, Braemar, Daikin underfloor and 18 kW+, Mitsubishi SEZ and PEA HAA / LAA, Fujitsu 18 kW+, and the other split ranges. A company can list any model itself through its company file.

## Split pipe sizes read on 18 December 2026 (evening)

- Fujitsu Lifestyle, brochure FGAKMTD10/23 (J003519). Page 10: ASTG09 and 12 KMTC 6.35/9.52, 20 m / 15 m; ASTH18KMTD 6.35/12.70, 30 / 25. Page 11: ASTH22 and 24 KMTD 6.35/12.70, 30 / 25; ASTH30 and 34 KMTD 9.52/15.88, 50 / 30.
- Mitsubishi Electric MSZ-AP VGKD2 with MUZ-AP VGD2, mitsubishielectric.com.au product page, Specifications tab, "Piping" rows: 25, 35, 42 are 6.35/9.52 and 50 are 6.35/12.70 at 20 m / 12 m; 60, 71, 80 are 6.35/12.70 at 30 m / 15 m.

Every unit in the beta's built-in list now has a pipe size from the maker.
