// Exact indoor model families only. Do not infer a port position from a photo.
// Sizes below are H x W x D in mm; faces are W x H, not grille selections.
const FUJITSU = 'https://assist.generalairstage.com.au/support/solutions/articles/6000286594-arth-khta-ducted-systems-return-air-airflow-and-plenum-sizing';
const DAIKIN = 'https://www.daikin.co.nz/pages/inverter-fdyan-commercial';
export function indoorReference(model) {
  const name = String(model || '').toUpperCase();
  if (/\bARTH36KHTA(?=\b|-)/.test(name)) return { brand: 'Fujitsu', source: FUJITSU, h: 400, w: 1050, d: 500, supply: [851, 295], return: [862, 324] };
  if (/\bARTH(45|54|60)KHTA(?=\b|-)/.test(name)) return { brand: 'Fujitsu', source: FUJITSU, h: 425, w: 1250, d: 490, supply: [921, 304], return: [1062, 351] };
  if (/\bFDYAN(50|60|71|85|100)A(?=V1\b|-|\b)/.test(name)) return { brand: 'Daikin', source: DAIKIN, h: 300, w: 1210, d: 900 };
  // The NZ table disagrees with itself on 125/140/160 height (300 vs 360).
  // Retain the existing AU catalogue dimensions; do not claim re-verification.
  return null;
}
