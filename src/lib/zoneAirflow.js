// Is each zone getting enough air? Needed = the zone's share of the unit's air, by heat load.
// Available = what its outlets pass at a quiet neck velocity, or the L/s typed on them.
export const ADEQUACY = { good: 1, close: 0.9 };

export function zoneAdequacy(rooms, outlets, unitLps) {
  const total = rooms.reduce((n, r) => n + (Number(r.kw) || 0), 0);
  const zones = new Map();
  rooms.forEach((r) => {
    const z = zones.get(r.zone) || { zone: r.zone, rooms: 0, kw: 0, lps: 0, outlets: 0, unserved: [] };
    const mine = outlets.filter((o) => o.x >= r.x1 && o.x <= r.x2 && o.y >= r.y1 && o.y <= r.y2);
    z.rooms += 1;
    z.kw += Number(r.kw) || 0;
    z.lps += mine.reduce((n, o) => n + (Number(o.lps) || 0), 0);
    z.outlets += mine.length;
    if (!mine.length && r.kw > 0 && r.type !== 'hall') z.unserved.push(r.name);
    zones.set(r.zone, z);
  });
  return [...zones.values()].map((z) => {
    const need = total > 0 && unitLps > 0 ? Math.round((unitLps * z.kw) / total) : null;
    const ratio = need ? z.lps / need : null;
    const status = ratio == null ? 'unknown' : z.unserved.length || ratio < ADEQUACY.close ? 'low' : ratio < ADEQUACY.good ? 'close' : 'good';
    return { ...z, need, lps: Math.round(z.lps), ratio, status };
  }).sort((a, b) => String(a.zone).localeCompare(String(b.zone), undefined, { numeric: true }));
}
