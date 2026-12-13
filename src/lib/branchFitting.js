// Nominal connector diameters, not fabrication dimensions. The body is a
// schematic envelope; catalogue port IDs stay stable for existing drawings.
const MM = { 6: 150, 8: 200, 10: 250, 12: 300, 14: 350, 16: 400, 18: 450 };
export function branchDiameters(type, size) {
  const fallback = type === 'dbto' ? [350, 250, 250, 250] : [400, 350, 350];
  const values = String(size || '').split('/').map(v => MM[Number(v.trim())]);
  return fallback.map((v, i) => values[i] || v);
}
export function branchEnvelope(type, size) {
  const [inlet, outlet, branch, upper = 0] = branchDiameters(type, size);
  return { w: Math.max(branch, upper) + 240, d: Math.max(inlet, outlet) + 240 };
}
// A cut-in must match BOTH existing halves. Never silently reduce a trunk.
export function branchCutInSize(type, current, diameter, options) {
  const wanted = branchDiameters(type, current);
  return options.filter(value => {
    const ds = branchDiameters(type, value);
    return ds[0] === diameter && ds[1] === diameter;
  }).sort((a, b) => {
    const score = value => branchDiameters(type, value).slice(2)
      .reduce((sum, d, i) => sum + Math.abs(d - wanted[i + 2]), 0);
    return score(a) - score(b);
  })[0] || null;
}
