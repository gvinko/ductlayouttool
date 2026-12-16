// Picks fitting sizes that agree with each other along a chain of branch take-offs, using only sizes a
// supplier lists. Ducts start at the size their airflow needs and may only go UP to meet a fitting, never down.
//
//   trunk ─▶ BTO ─▶ BTO ─▶ last leaf
//             └ leaf  └ leaf

const mm = (inch) => inch * 25;
export const parseBto = (s) => String(s).split('/').map((n) => mm(Number(n.trim())));

/**
 * leaves: in order along the chain, each a list of { mm, cost, ...anything } choices.
 * needs:  smallest duct (mm) for the air at each point: needs[0] is the trunk, needs[k] the duct into BTO k.
 * stock:  ['16 / 14 / 14', ...] inlet / through / branch.
 * Returns one entry per possible trunk size: [{ mm, cost, btos: [{ size, through, branch }], picks: [leaf choice] }].
 */
export function chainOptions(leaves, needs, stock) {
  const sizes = stock.map((s) => ({ s, d: parseBto(s) }));
  let tail = leaves[leaves.length - 1].map((c) => ({ mm: c.mm, cost: c.cost || 0, btos: [], picks: [c] }));
  for (let k = leaves.length - 2; k >= 0; k -= 1) {
    const best = new Map();
    tail.forEach((t) => leaves[k].forEach((leaf) => sizes.forEach(({ s, d: [inlet, through, branch] }) => {
      if (inlet < needs[k] || through !== t.mm || branch !== leaf.mm) return;
      const cost = t.cost + (leaf.cost || 0) + (inlet - needs[k]) / 50;
      if (!best.has(inlet) || cost < best.get(inlet).cost) best.set(inlet, { mm: inlet, cost, btos: [{ size: s, through, branch }, ...t.btos], picks: [leaf, ...t.picks] });
    })));
    tail = [...best.values()];
  }
  return tail;
}

export const cheapest = (list) => list.reduce((a, b) => (!a || b.cost < a.cost - 1e-9 ? b : a), null);

/** No listed sizes fit (say, an outlet the user placed has an odd neck): keep every duct at its own size and
 *  have the branch fittings made to suit. The sizes are written on each fitting and in the parts list. */
export function madeToSize(leaves, needs, stock) {
  const picks = leaves.map((l) => cheapest(l.map((c) => ({ ...c, cost: c.cost || 0 }))));
  const btos = [];
  let through = picks[picks.length - 1].mm;
  for (let k = leaves.length - 2; k >= 0; k -= 1) {
    const want = [Math.max(needs[k], through, picks[k].mm), through, picks[k].mm];
    const off = (s) => parseBto(s).reduce((n, v, i) => n + Math.abs(v - want[i]), 0);
    const size = stock.reduce((a, b) => (off(b) < off(a) ? b : a));
    btos.unshift({ size, through: want[1], branch: want[2], ...(off(size) ? { fit: { w: want[0], e: want[1], s: want[2] } } : {}) });
    through = want[0];
  }
  return { mm: through, cost: 100, btos, picks, custom: btos.some((b) => b.fit) };
}

// A supply plenum with one spigot per duct. Uses a listed plenum when every spigot is the same listed size,
// otherwise the nearest one with its spigots made to suit.
const PLENUMS = { 1: [350, 400], 2: [350, 400, 450], 3: [300, 350, 400, 450] };
export function plenumFor(spigots) {
  const big = Math.max(...spigots);
  const list = PLENUMS[spigots.length];
  const base = list.find((s) => s >= big) || list[list.length - 1];
  const fit = Object.fromEntries(spigots.map((s, i) => [`sa${i + 1}`, s]).filter(([, s]) => s !== base));
  return { size: `${spigots.length} x ${base / 25}" (${base}mm)`, ...(Object.keys(fit).length ? { fit } : {}) };
}
