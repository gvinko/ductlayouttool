// Refrigerant pipe run: length drawn on the plan plus the vertical part the plan can't show.
// Length and height difference are separate manufacturer limits and are checked separately.
export const FALLBACK_MAX = { splitindoor: 25, other: 50 }; // prompts only, NOT manufacturer figures

const given = (v) => v != null && v !== '' && Number.isFinite(Number(v)) && Number(v) >= 0;

export function pipeRun(conn, planMetres, unitType) {
  const rise = given(conn.riseM) ? Number(conn.riseM) : null;
  const total = planMetres == null ? null : planMetres + (rise || 0);
  const maxLenKnown = given(conn.maxLen) && Number(conn.maxLen) > 0;
  const maxRiseKnown = given(conn.maxRise) && Number(conn.maxRise) > 0;
  const max = maxLenKnown ? Number(conn.maxLen) : FALLBACK_MAX[unitType] || FALLBACK_MAX.other;
  const maxRise = maxRiseKnown ? Number(conn.maxRise) : null;
  const overLen = total != null && total > max;
  const overRise = rise != null && maxRise != null && rise > maxRise;
  const missing = [
    ...(rise == null ? ['height difference'] : []),
    ...(maxLenKnown ? [] : ['maximum pipe length from the unit manual']),
    ...(maxRiseKnown || rise === 0 ? [] : ['maximum height difference from the unit manual']),
  ];
  return { plan: planMetres, rise, total, max, maxRise, maxLenKnown, overLen, overRise, over: overLen || overRise, missing, verified: total != null && !missing.length };
}
