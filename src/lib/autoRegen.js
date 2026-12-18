// What re-running Auto Layout replaces. It swaps out the parts it placed last time and leaves the rest.
// Work the designer did on top of an auto layout is never removed without asking:
//  - a duct drawn by hand that is joined to a part being replaced
//  - an auto duct whose route has locked points
//  - an auto fitting that was moved by hand (pinned), other than an outlet (those are kept and re-fed)
// Those are listed in `atRisk`; the caller must have the designer agree before replacing them.
const isOutlet = (i) => i.type === 'supply' || i.type === 'return';

export function regenPlan(items, connections) {
  const oldItems = new Set(items.filter((i) => i.auto && !(i.pinned && isOutlet(i))).map((i) => i.id));
  const touches = (c) => oldItems.has(c.from?.itemId) || oldItems.has(c.to?.itemId);
  const oldConns = new Set(connections.filter((c) => c.auto || touches(c)).map((c) => c.id));
  const atRisk = {
    ducts: connections.filter((c) => oldConns.has(c.id) && !c.auto).map((c) => c.id),
    locked: connections.filter((c) => oldConns.has(c.id) && c.auto && c.locks?.length > 0).map((c) => c.id),
    fittings: items.filter((i) => oldItems.has(i.id) && i.pinned).map((i) => i.id),
  };
  const riskCount = atRisk.ducts.length + atRisk.locked.length + atRisk.fittings.length;
  return { oldItems, oldConns, atRisk, riskCount };
}

export function riskText({ atRisk }) {
  const n = (k, one, many) => (atRisk[k].length ? `${atRisk[k].length} ${atRisk[k].length === 1 ? one : many}` : '');
  return [n('ducts', 'duct you drew', 'ducts you drew'), n('locked', 'duct with locked points', 'ducts with locked points'), n('fittings', 'fitting you moved', 'fittings you moved')].filter(Boolean).join(', ');
}
