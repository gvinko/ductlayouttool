// Refrigerant pipe run: length drawn on the plan plus the vertical part the plan can't show.
// Length and height difference are separate manufacturer limits and are checked separately.
export const FALLBACK_MAX = { splitindoor: 25, other: 50 }; // prompts only, NOT manufacturer figures

const given = (v) => v != null && v !== '' && Number.isFinite(Number(v)) && Number(v) >= 0;

const limit = (v) => (given(v) && Number(v) > 0 ? Number(v) : null);

/**
 * `listed` = the manufacturer's published limits for the unit, when it is in the app's list. A figure typed on
 * the run can make a limit stricter, never looser: the lower of the two is checked, and a higher typed figure
 * is reported in `aboveListed`.
 */
export function pipeRun(conn, planMetres, unitType, listed = {}) {
  const rise = given(conn.riseM) ? Number(conn.riseM) : null;
  const total = planMetres == null ? null : planMetres + (rise || 0);
  const pick = (typed, maker) => (typed != null && maker != null ? Math.min(typed, maker) : typed ?? maker);
  const typedLen = limit(conn.maxLen);
  const typedRise = limit(conn.maxRise);
  const makerLen = limit(listed?.maxLen);
  const makerRise = limit(listed?.maxRise);
  const aboveListed = [
    ...(typedLen != null && makerLen != null && typedLen > makerLen ? [`length ${typedLen} m (manufacturer ${makerLen} m)`] : []),
    ...(typedRise != null && makerRise != null && typedRise > makerRise ? [`height ${typedRise} m (manufacturer ${makerRise} m)`] : []),
  ];
  const lenLimit = pick(typedLen, makerLen);
  const riseLimit = pick(typedRise, makerRise);
  const maxLenKnown = lenLimit != null;
  const maxRiseKnown = riseLimit != null;
  const max = maxLenKnown ? lenLimit : FALLBACK_MAX[unitType] || FALLBACK_MAX.other;
  const maxRise = riseLimit;
  const overLen = total != null && total > max;
  const overRise = rise != null && maxRise != null && rise > maxRise;
  const missing = [
    ...(rise == null ? ['height difference'] : []),
    ...(maxLenKnown ? [] : ['maximum pipe length from the unit manual']),
    ...(maxRiseKnown || rise === 0 ? [] : ['maximum height difference from the unit manual']),
  ];
  return { plan: planMetres, rise, total, max, maxRise, maxLenKnown, overLen, overRise, over: overLen || overRise, missing, aboveListed, verified: total != null && !missing.length };
}
