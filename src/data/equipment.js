// Equipment list. Every figure here was read from the source named on its range, not from any
// company's price list. Rules for adding to it:
//   - rated (nett) cooling kW, pipe sizes and limits come from the manufacturer's own page or manual
//   - leave a value out when the source doesn't state it for that exact model; the app then asks
//   - record where and when it was read (docs/equipment-sources.md)
// pipe: [liquid, gas] outside diameter in inches. maxLen / maxRise: metres, total pipe and height.

const FG = 'https://www.generalairstage.com.au/residential-products/whole-home-solutions/';
const READ = '2026-12-16';
const S = ['1/4', '3/8'];
const M = ['1/4', '1/2'];
const L = ['3/8', '5/8'];
const XL = ['3/8', '3/4'];
const XXL = ['1/2', '7/8'];
const u = (indoor, kW, extra = {}) => ({ indoor, kW, ...extra });
const READ2 = '2026-12-18';
// Daikin: the table pages were read as pictures, because the text copy merges cells across columns.
const DK = 'Daikin Australia Ducted Systems brochure PCDUAU0126 (2024-2025)';
const ME = 'Mitsubishi Electric Australia Ducted brochure DUCTED_BRO_AUG_2026';

export const DUCTED_RANGES = [
  {
    brand: 'Fujitsu', range: 'High Static (1 phase, R32)', source: `${FG}medium-large-homes---up-to-6br/high-static-single-phase-r32`, read: READ,
    units: [
      u('ARTH24KHTA', 7.1, { pipe: M, maxLen: 30, maxRise: 25 }),
      ...[['ARTH30KHTA', 8.5], ['ARTH36KHTA', 10], ['ARTH45KHTA', 12.5], ['ARTH54KHTA', 14], ['ARTH60KHTA', 15.5]].map(([m, k]) => u(m, k, { pipe: L, maxLen: 50, maxRise: 30 })),
    ],
  },
  {
    brand: 'Fujitsu', range: 'High Static HP (1 phase, R32)', source: `${FG}medium-large-homes---up-to-6br/high-static-single-phase-r32-hp`, read: READ,
    units: [['ARTH30KHTA-HP', 8.5], ['ARTH36KHTA-HP', 10], ['ARTH45KHTA-HP', 12.5], ['ARTH54KHTA-HP', 14], ['ARTH60KHTB', 16]].map(([m, k]) => u(m, k, { pipe: L, maxLen: 75, maxRise: 30 })),
  },
  {
    brand: 'Fujitsu', range: 'High Static (3 phase, R32)', source: `${FG}medium-large-homes---up-to-6br/high-static-three-phase-r32`, read: READ,
    units: [['ARTH36KHTA-3PH', 10], ['ARTH45KHTA-3PH', 12.5], ['ARTH54KHTA-3PH', 14], ['ARTH60KHTA-3PH', 15.5]].map(([m, k]) => u(m, k, { pipe: L, maxLen: 50, maxRise: 30 })),
  },
  {
    brand: 'Fujitsu', range: 'Mid Static Slimline (R32)', source: `${FG}apartments-smaller-homes---up-to-4br/mid-static-slimline-r32`, read: READ,
    units: [
      u('ARTH18KMTAP', 5, { pipe: M, maxLen: 30, maxRise: 20 }),
      u('ARTH24KMTAP', 7.1, { pipe: M, maxLen: 30, maxRise: 25 }),
      ...[['ARTH30KMTAP', 8.5], ['ARTH36KMTAP', 10], ['ARTH45KMTAP', 12.5], ['ARTH54KMTAP', 13]].map(([m, k]) => u(m, k, { pipe: L, maxLen: 50, maxRise: 30 })),
    ],
  },
  {
    brand: 'Fujitsu', range: 'Bulkhead (R32)', source: 'https://www.generalairstage.com.au/residential-products/single-room-solutions/ducted/bulkhead', read: READ,
    units: [
      ...[['ARTH09KSLAP', 2.5], ['ARTH12KSLAP', 3.5], ['ARTH09KLLAP', 2.5], ['ARTH12KLLAP', 3.5]].map(([m, k]) => u(m, k, { pipe: S, maxLen: 20, maxRise: 15 })),
      ...[['ARTH18KSLAP', 5], ['ARTH18KLLAP', 5]].map(([m, k]) => u(m, k, { pipe: M, maxLen: 30, maxRise: 20 })),
    ],
  },
  {
    brand: 'Daikin', range: 'Inverter FDYAN (1 phase, R32)', source: `${DK}, printed page 26`, read: READ2,
    units: [['50', 5], ['60', 6], ['71', 7.1], ['85', 8.5], ['100', 10], ['125', 12.5], ['140', 14], ['160', 15.5]].map(([m, k]) => u(`FDYAN${m}AV1`, k, { outdoor: `RZA${m}C2V1`, pipe: Number(m) <= 60 ? M : L, maxLen: 50 })),
  },
  {
    brand: 'Daikin', range: 'Inverter FDYAN (3 phase, R32)', source: `${DK}, printed page 27`, read: READ2,
    units: [['71', 7.1], ['85', 8.5], ['100', 10], ['125', 12.5], ['140', 14], ['160', 15.5]].map(([m, k]) => u(`FDYAN${m}AV1`, k, { outdoor: `RZA${m}C2Y1`, pipe: L, maxLen: 50 })),
  },
  {
    brand: 'Daikin', range: 'Premium Inverter FDYA (R32)', source: `${DK}, printed page 24`, read: READ2,
    units: [['71', 7.1], ['85', 8.5], ['100', 10], ['125', 12.5], ['140', 14], ['160', 16]].map(([m, k]) => u(`FDYA${m}AV19`, k, { outdoor: `RZAS${m}C2V1`, pipe: L, maxLen: 75 })),
  },
  {
    brand: 'Daikin', range: 'Premium Slim-Line FBA (1 phase, R32)', source: `${DK}, printed page 28`, read: READ2,
    units: [['50BA', 5, 'RZAV50C2V1'], ['60BA', 6, 'RZAV60C2V1'], ['71B', 7.1, 'RZAV71C2V1'], ['85B', 8.5, 'RZAV85C2V1'], ['100B', 10, 'RZAV100F2V1'], ['125B', 12.5, 'RZAV125F2V1'], ['140B', 14, 'RZAV140F2V1']].map(([m, k, o]) => u(`FBA${m}VMA`, k, { outdoor: o, pipe: k <= 6 ? M : L })),
  },
  {
    brand: 'Daikin', range: 'Bulkhead FDYBA (R32)', source: `${DK}, printed page 30`, read: READ2,
    units: [['25', 2.5, 20], ['35', 3.5, 20], ['50', 5, 30], ['60', 6, 30], ['71', 7.1, 30]].map(([m, k, len]) => u(`FDYBA${m}AV1`, k, { outdoor: `RZAC${m}G2V1`, pipe: k < 5 ? S : M, maxLen: len })),
  },
  {
    brand: 'Mitsubishi Electric', range: 'PEAD-M Low Profile (R32)', source: `${ME}, printed pages 26-27`, read: READ2,
    units: [['50', 5, 'SUZ-M50VAD-A'], ['60', 6, 'SUZ-M60VAD-A'], ['71', 7.1, 'SUZ-M71VAD-A'], ['71', 7.1, 'PUZ-ZM71VHA-A'], ['100', 10, 'PUZ-M100VKA'], ['125', 12, 'PUZ-M125VKA'], ['140', 14, 'PUZ-M140VKA'], ['100', 10, 'PUZ-ZM100VKA-A'], ['125', 12.5, 'PUZ-ZM125VKA-A'], ['140', 14, 'PUZ-ZM140VKA-A'], ['100', 10, 'PUZ-ZM100YKA-A'], ['125', 12.5, 'PUZ-ZM125YKA-A'], ['140', 14, 'PUZ-ZM140YKA-A']].map(([m, k, o]) => u(`PEAD-M${m}JAAD`, k, {
      outdoor: o,
      pipe: m === '50' ? M : m === '60' ? ['1/4', '5/8'] : L,
      ...(o.startsWith('SUZ') ? { maxLen: 30, maxRise: 30 } : o.startsWith('PUZ-M') ? { maxLen: 55, maxRise: 30 } : o.startsWith('PUZ-ZM71') ? { maxLen: 50, maxRise: 30 } : { maxLen: 75, maxRise: 30 }),
    })),
  },
  {
    // Every outdoor unit on the page takes the same pipe, so the size holds whichever is paired. Limits differ by outdoor unit, so they are left out.
    brand: 'Mitsubishi Electric', range: 'PEA-M GAA Ceiling Concealed (R32)', source: `${ME}, printed page 28`, read: READ2,
    units: [['100', 10], ['125', 12.5], ['140', 14]].map(([m, k]) => u(`PEA-M${m}GAA`, k, { pipe: L })),
  },
  {
    brand: 'ActronAir', range: 'Advance B (1 phase, R32)', source: 'https://docs.actronair.com.au/wp-content/uploads/0525-137-ICG-OD-Advance-B-R-32.pdf', read: READ,
    units: [['13', 13], ['15', 14.8], ['17', 17]].map(([m, k]) => u(`EVV${m}BS`, k, { outdoor: `CRV${m}BS`, pipe: XL, maxLen: 60, maxRise: 20 })),
  },
  {
    brand: 'ActronAir', range: 'Advance B (3 phase, R32)', source: 'https://docs.actronair.com.au/wp-content/uploads/0525-137-ICG-OD-Advance-B-R-32.pdf', read: READ,
    units: [
      ...[['13', 13], ['15', 14.8], ['17', 17]].map(([m, k]) => u(`EVV${m}BS`, k, { outdoor: `CRV${m}BT`, pipe: XL, maxLen: 60, maxRise: 20 })),
      u('EVV19BS', 19, { outdoor: 'CRV19BT', pipe: ['3/8', '7/8'], maxLen: 50, maxRise: 20 }),
      ...[['22', 22], ['25', 25]].map(([m, k]) => u(`EVV${m}BS`, k, { outdoor: `CRV${m}BT`, pipe: XXL, maxLen: 60, maxRise: 20 })),
    ],
  },
];

export const SPLIT_RANGES = [
  {
    // Pipe sizes and limits: Fujitsu Lifestyle Range brochure FGAKMTD10/23 (J003519), p.10-11, read 18 Dec 2026.
    brand: 'Fujitsu', range: 'Lifestyle (R32)', source: 'https://www.generalairstage.com.au/residential-products/single-room-solutions/wall-mounted/lifestyle-next-range', read: READ,
    units: [
      u('ASTG09KMTC', 2.5, { pipe: S, maxLen: 20, maxRise: 15 }), u('ASTG12KMTC', 3.5, { pipe: S, maxLen: 20, maxRise: 15 }), u('ASTH18KMTD', 5, { pipe: M, maxLen: 30, maxRise: 25 }),
      u('ASTH22KMTD', 6, { pipe: M, maxLen: 30, maxRise: 25 }), u('ASTH24KMTD', 7.1, { pipe: M, maxLen: 30, maxRise: 25 }),
      u('ASTH30KMTD', 8.5, { pipe: L, maxLen: 50, maxRise: 30 }), u('ASTH34KMTD', 9.5, { pipe: L, maxLen: 50, maxRise: 30 }),
    ],
  },
  {
    brand: 'Fujitsu', range: 'Comfort (R32)', source: 'https://www.generalairstage.com.au/product/set-asth09knca', read: READ,
    units: [u('ASTH09KNCA', 2.5, { pipe: S })],
  },
  {
    brand: 'Daikin', range: 'Alira X (R32)', source: 'Daikin Alira X specification table (FTXM-Y / FTXM-W)', read: READ,
    units: [
      ...[['FTXM20Y', 2.2], ['FTXM25Y', 2.5], ['FTXM35Y', 3.5]].map(([m, k]) => u(m, k, { pipe: S, maxLen: 20, maxRise: 15 })),
      ...[['FTXM46W', 4.6], ['FTXM50W', 5], ['FTXM60W', 6]].map(([m, k]) => u(m, k, { pipe: M, maxLen: 30, maxRise: 20 })),
      u('FTXM71W', 7.1, { pipe: ['1/4', '5/8'], maxLen: 30, maxRise: 20 }),
    ],
  },
  {
    brand: 'Mitsubishi Electric', range: 'MSZ-AP (R32)', source: 'https://www.mitsubishielectric.com.au/product/msz-ap25-80vgd-split-system-air-conditioner/', read: READ,
    // Pipe sizes and limits from the page's Specifications table (Piping rows), read 18 Dec 2026.
    units: [['25', 2.5, S, 20, 12], ['35', 3.5, S, 20, 12], ['42', 4.2, S, 20, 12], ['50', 5, M, 20, 12], ['60', 6, M, 30, 15], ['71', 7.1, M, 30, 15], ['80', 7.8, M, 30, 15]]
      .map(([m, k, pipe, maxLen, maxRise]) => u(`MSZ-AP${m}VGKD2`, k, { outdoor: `MUZ-AP${m}VGD2`, pipe, maxLen, maxRise })),
  },
];
