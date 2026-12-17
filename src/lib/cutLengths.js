// How many stock lengths to order for a set of separate runs.
//
// Adding every metre together and dividing by the stock length assumes offcuts can be joined end to end.
// On site a run is cut whole, so each run takes full lengths plus one cut, and a cut only comes out of an
// offcut it fits in (largest cut first). The result is never less than the plain total.
//
// The plan is flat and fittings are drawn to their face, so a flexible duct also needs some extra for the
// drop to the outlet and the length pulled over each collar. 0.5 m a run is this app's starting value, not
// a standard: the designer sets it, and it is saved with the drawing.
export const DEFAULT_FLEX_EXTRA = 0.5;
export const MAX_FLEX_EXTRA = 5;

export function cleanFlexExtra(v) {
  const n = v === '' || v == null ? NaN : Number(v);
  return Number.isFinite(n) ? Math.max(0, Math.min(MAX_FLEX_EXTRA, n)) : DEFAULT_FLEX_EXTRA;
}

const EPS = 1e-6;

// runs: metres of each run. Returns { order, metres (with the extra), joined (runs longer than one length) }.
export function cutLengths(runs, stock, extra = 0) {
  let order = 0;
  let metres = 0;
  let joined = 0;
  const cuts = [];
  runs.forEach((run) => {
    const m = Math.max(0, Number(run) || 0) + extra;
    metres += m;
    const full = Math.floor((m + EPS) / stock);
    const rest = m - full * stock;
    order += full;
    if (rest > EPS) cuts.push(rest);
    if (m > stock + EPS) joined += 1;
  });
  const offcuts = [];
  cuts.sort((a, b) => b - a).forEach((cut) => {
    const i = offcuts.findIndex((left) => left >= cut - EPS);
    if (i >= 0) offcuts[i] -= cut;
    else { order += 1; offcuts.push(stock - cut); }
  });
  return { order: runs.length ? Math.max(1, order) : 0, metres, joined };
}
