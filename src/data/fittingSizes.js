// Branch take-off sizes that Australian suppliers list, so a drawing picks fittings that can be bought.
// Read 16 Dec 2026 from two public size lists:
//   QAE metal BTO: https://qualityairequipment.com.au/product/metal-branch-take-off-fitting-bto/
//   Daikin Trade sheet-metal fittings: https://daikintrade.com.au/product-range/sheet-metal-fittings/bto
// Inches: inlet / straight-through / branch(es). Biggest inlet first.
export const BTO_STOCK = [
  [16, 16, 16], [16, 16, 14], [16, 16, 12], [16, 16, 10], [16, 16, 8], [16, 14, 14], [16, 14, 12], [16, 14, 10], [16, 14, 8], [16, 12, 12], [16, 12, 10], [16, 12, 8], [16, 10, 10], [16, 10, 8],
  [14, 14, 14], [14, 14, 12], [14, 14, 10], [14, 14, 8], [14, 12, 12], [14, 12, 10], [14, 12, 8], [14, 12, 6], [14, 10, 10], [14, 10, 8], [14, 10, 6], [14, 8, 8],
  [12, 12, 12], [12, 12, 10], [12, 12, 8], [12, 12, 6], [12, 10, 10], [12, 10, 8], [12, 10, 6], [12, 8, 8], [12, 8, 6],
  [10, 10, 10], [10, 10, 8], [10, 10, 6], [10, 8, 8], [10, 8, 6], [10, 6, 6],
  [8, 8, 8], [8, 8, 6], [8, 6, 6], [6, 6, 6],
].map((s) => s.map((n) => String(n).padStart(2, '0')).join(' / '));

export const DBTO_STOCK = [[16, 14, 14, 14], [16, 12, 10, 10], [14, 12, 10, 10], [14, 10, 10, 10], [12, 10, 10, 10], [12, 10, 8, 8]]
  .map((s) => s.map((n) => String(n).padStart(2, '0')).join(' / '));
