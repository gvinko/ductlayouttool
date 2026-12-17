# Where the equipment figures come from

Checked 16 December 2026. The lists that were copied from a company costing sheet (ducted units, split systems and the pair-coil table) are gone. `src/data/equipment.js` replaces them. Each range names its source.

## Rule

A figure goes in only if the maker's page or manual states it for that exact model. Otherwise it is left out and the app asks.

## Confirmed

| Range | kW | Pipe | Limits | Source |
| --- | --- | --- | --- | --- |
| Fujitsu High Static, HP, 3 phase, Slimline, Bulkhead (27 units) | yes | yes | length and height | General Airstage Australia range pages |
| Daikin FDYA | yes | yes | length | Daikin Australia Ducted brochure PCDUAU1124 (read from a reseller's copy) |
| Daikin FDYAN | yes | **no** | length | same brochure: pipe sizes are given for the range, not per model |
| Daikin FBA, FDYBA | yes | **no** | **no** | same |
| Mitsubishi Electric PEAD-M, PEA-M GAA | yes | **no** | **no** | Mitsubishi Electric Australia page and 2026-08 brochure |
| ActronAir Advance B | yes | yes | length and height | ActronAir install guide 0525-137; kW from the Advance brochure (reseller's copy) |
| Fujitsu Lifestyle, Comfort | yes | 4 of 8 | no | General Airstage product pages |
| Daikin Alira X (Y / W) | yes | yes | yes | Daikin specification table (reseller and NZ copies) |
| Mitsubishi Electric MSZ-AP | yes | **no** | no | Mitsubishi Electric Australia page |

Physical sizes in `src/data/unitDims.js` were already read from makers' pages in October and December 2026. Entries marked `~` are taken from a sister model.

Branch take-off sizes (`src/data/fittingSizes.js`) come from two suppliers' public size lists.

## Errors found in the old pipe table

Of 37 old entries that could be compared, 18 agreed with the maker and 19 did not. The old table must not be brought back, or used to fill the gaps above.

Checked 18 December 2026 against ActronAir [refrigeration specifications, page 47](https://docs.actronair.com.au/wp-content/uploads/0525-137-ICG-OD-Advance-B-R-32.pdf#page=47) and [indoor connections](https://docs.actronair.com.au/wp-content/uploads/9590-0030-01-Advance-B-Catalogue-Ver-08.pdf#page=53). CRV19BT uses 3/8 and 7/8 inch field pipe. CRV22BT and CRV25BT use 1/2 and 7/8. These are field sizes only. No roll availability is assumed.

## Still open

- Part wording for grilles, boxes, dampers and similar is ordinary trade sizes, but the order and wording began in the same costing sheet. The names are stored in saved drawings. Nothing in it is a price or a customer detail.
- Fitting body lengths and branch angles: the two suppliers' pages give collar sizes only. The drawn bodies are schematic, and say so. Get a supplier's dimension drawing before using them for fabrication.
- Ranges taken out until someone reads the maker's page: Actron Aires, UltraSlim and Gen D, Braemar, Daikin underfloor and 18 kW+, Mitsubishi SEZ and PEA HAA / LAA, Fujitsu 18 kW+, and the other split ranges. A company can list any model itself through its company file.
