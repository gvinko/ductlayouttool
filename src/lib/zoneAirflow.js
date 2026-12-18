// Is each zone getting enough air? Needed = the zone's share of the unit's air, by heat load.
// Available = what its outlets pass at a quiet neck velocity, or the L/s typed on them (0 counts as 0).
export const ADEQUACY = { good: 1, close: 0.9 };

const inside = (p, r) => p.x >= r.x1 && p.x <= r.x2 && p.y >= r.y1 && p.y <= r.y2;
const strictly = (p, r) => p.x > r.x1 && p.x < r.x2 && p.y > r.y1 && p.y < r.y2;
const area = (r) => (r.x2 - r.x1) * (r.y2 - r.y1);

/** The one room a point belongs to. On a shared wall or where rooms overlap: the room it is strictly
 *  inside, then the smaller room, then the first drawn. So no outlet is counted in two rooms. */
export function ownerRoom(p, rooms) {
  let best = null;
  rooms.forEach((r, i) => {
    if (!inside(p, r)) return;
    const key = [strictly(p, r) ? 0 : 1, area(r), i];
    if (!best || key[0] < best.key[0] || (key[0] === best.key[0] && (key[1] < best.key[1] || (key[1] === best.key[1] && key[2] < best.key[2])))) best = { r, key };
  });
  return best ? best.r : null;
}

export function zoneAdequacy(rooms, outlets, unitLps) {
  const total = rooms.reduce((n, r) => n + (Number(r.kw) || 0), 0);
  const zones = new Map();
  const owned = new Map(rooms.map((r) => [r, []]));
  outlets.forEach((o) => { const r = ownerRoom(o, rooms); if (r) owned.get(r).push(o); });
  rooms.forEach((r) => {
    const z = zones.get(r.zone) || { zone: r.zone, rooms: 0, kw: 0, lps: 0, outlets: 0, unserved: [] };
    const mine = owned.get(r);
    z.rooms += 1;
    z.kw += Number(r.kw) || 0;
    z.lps += mine.reduce((n, o) => n + (Number(o.lps) || 0), 0);
    z.outlets += mine.length;
    if (!mine.length && r.kw > 0 && r.type !== 'hall') z.unserved.push(r.name);
    zones.set(r.zone, z);
  });
  return [...zones.values()].map((z) => {
    const need = total > 0 && unitLps > 0 ? Math.round((unitLps * z.kw) / total) : null;
    // A zone with no load needs no air: it is fine unless a room in it still has no outlet.
    const ratio = need ? z.lps / need : null;
    const status = need == null ? 'unknown' : z.unserved.length ? 'low' : need === 0 ? 'good' : ratio < ADEQUACY.close ? 'low' : ratio < ADEQUACY.good ? 'close' : 'good';
    return { ...z, need, lps: Math.round(z.lps), ratio, status };
  }).sort((a, b) => String(a.zone).localeCompare(String(b.zone), undefined, { numeric: true }));
}
