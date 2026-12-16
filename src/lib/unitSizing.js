// One sizing basis for Auto Layout and the Checks tab.
//
// Room loads are each room's own peak. Rooms facing different ways do not peak together, so the unit
// is sized to a coincident ("design") load = sum of room peaks x diversity. The diversity is the
// designer's call and is saved with the drawing; 0.85 is this app's starting value, not a standard.
// The unit is then compared with that same design load, so the app can never warn about its own pick.
export const DEFAULT_DIVERSITY = 0.85;
export const DIVERSITY_RANGE = [0.6, 1];
export const UNDER = 1; // nominal capacity below the design load
export const OVER = 1.6; // same trigger the app always used (1.35 x sum of room peaks, at 0.85)

export function cleanDiversity(v) {
  const n = Number(v);
  return Number.isFinite(n) && n > 0 ? Math.max(DIVERSITY_RANGE[0], Math.min(DIVERSITY_RANGE[1], n)) : DEFAULT_DIVERSITY;
}
export const designLoad = (sumKw, diversity) => (Number(sumKw) || 0) * cleanDiversity(diversity);

export function assessCapacity(capKw, sumKw, diversity) {
  const design = designLoad(sumKw, diversity);
  if (!(capKw > 0) || !(design > 0)) return { status: 'unknown', design, ratio: null };
  const ratio = capKw / design;
  const status = ratio < UNDER - 1e-6 ? 'under' : ratio > OVER ? 'over' : 'ok';
  return { status, design, ratio };
}
