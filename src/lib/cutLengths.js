// How many stock lengths to order for a set of separate runs. Never total metres / stock length: runs are
// separate pieces, so that under-orders.
export function ductMetres(planMetres, dropM) {
  const extra = Number(dropM);
  return planMetres + (Number.isFinite(extra) && extra > 0 ? extra : 0);
}

const EPS = 1e-6;

// 6 m flex, drain and hard drawn copper, the owner's rule: every run counts on its own. Up to one length is 1,
// over one length is 2, and so on. Offcuts are not shared and nothing is added to the drawn length.
// Returns { order, metres, joined (runs longer than one length) }.
export function lengthsByRun(runs, stock) {
  const each = runs.map((r) => Math.max(0, Number(r) || 0));
  const need = each.map((m) => Math.max(1, Math.ceil(m / stock - EPS)));
  return { order: need.reduce((a, b) => a + b, 0), metres: each.reduce((a, b) => a + b, 0), joined: need.filter((q) => q > 1).length };
}

// 18 m pair coil: a roll does several runs. Each run is cut whole, largest first, from a roll it fits in.
export function rollsFor(runs, stock) {
  let order = 0;
  const left = [];
  runs.map((r) => Math.max(0, Number(r) || 0)).sort((a, b) => b - a).forEach((m) => {
    const full = Math.floor((m + EPS) / stock);
    const rest = m - full * stock;
    order += full;
    if (rest <= EPS) return;
    const i = left.findIndex((l) => l >= rest - EPS);
    if (i >= 0) left[i] -= rest;
    else { order += 1; left.push(stock - rest); }
  });
  return runs.length ? Math.max(1, order) : 0;
}
