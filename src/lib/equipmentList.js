// Picks, names and pipe sizes for indoor units. The built-in list is src/data/equipment.js;
// a company can add its own units (Company settings), which stay on that computer.
import { DUCTED_RANGES, SPLIT_RANGES } from '../data/equipment.js';

// Pair coil lengths sold in 18 m rolls. Drawings store the index, so never reorder this list.
export const PAIR_COILS = ["1/4'' x 3/8''", "1/4'' x 1/2''", "1/4'' x 5/8''", "3/8'' x 5/8''", "3/8'' x 3/4''"].map((s) => `${s} - 18m - PAIR COIL BLACK`);
// These field sizes are not stocked as 18 m rolls in this catalogue.
export const PIPE_SIZES = [...PAIR_COILS, "3/8'' x 7/8''", "1/2'' x 7/8''"];
// The two tubes of a pair, small then large: hard drawn copper is bought as separate 6 m lengths of each.
export const pairTubes = (i) => PIPE_SIZES[i].split(' - ')[0].split(' x ');
const coilOf = (pipe) => { const i = pipe ? PIPE_SIZES.findIndex((c) => c.startsWith(`${pipe[0]}'' x ${pipe[1]}''`)) : -1; return i < 0 ? null : i; };

export const unitName = (range, u) => `${range.brand} ${u.indoor}${u.outdoor ? ` / ${u.outdoor}` : ''} ${u.kW}kW`;
const toGroups = (ranges) => ranges.map((r) => ({ group: `${r.brand} ${r.range}`, models: r.units.map((u) => unitName(r, u)) }));

const ALL = [...DUCTED_RANGES, ...SPLIT_RANGES].flatMap((r) => r.units.map((u) => ({ ...u, name: unitName(r, u), source: r.source })));

// ---- The company's own units: { ducted: [{group, models: [name]}], split: [...], coils: {name: index} }
const clip = (s) => String(s ?? '').trim().slice(0, 120);
export function cleanOwnUnits(raw) {
  const groups = (list) => (Array.isArray(list) ? list : []).slice(0, 100)
    .map((g) => ({ group: clip(g?.group) || 'My units', models: [...new Set((Array.isArray(g?.models) ? g.models : []).slice(0, 400).map(clip).filter(Boolean))] }))
    .filter((g) => g.models.length);
  const coils = Object.fromEntries(Object.entries(raw?.coils && typeof raw.coils === 'object' ? raw.coils : {}).slice(0, 2000)
    .filter(([, v]) => Number.isInteger(v) && v >= 0 && v < PAIR_COILS.length).map(([k, v]) => [clip(k), v]));
  return { ducted: groups(raw?.ducted), split: groups(raw?.split), coils };
}

export const unitGroups = (kind, own) => [...(own?.[kind] || []), ...toGroups(kind === 'split' ? SPLIT_RANGES : DUCTED_RANGES)];

const codesIn = (name) => String(name || '').toUpperCase().replace(/\(.*?\)/g, ' ').split(/[\s/,]+/).filter((t) => /^[A-Z]{2,}[A-Z0-9-]*\d[A-Z0-9-]*$/.test(t));

// The listed unit for a model name: exact name first, then the same model code, so drawings made
// with older wording ("ARTH24KHTA 7.1kW High static Single Phase R32") still find their unit.
export function findUnit(model) {
  const exact = ALL.find((u) => u.name === model);
  if (exact) return exact;
  const codes = codesIn(model);
  if (!codes.length) return null;
  const hits = ALL.filter((u) => codes.includes(u.indoor));
  if (hits.length < 2) return hits[0] || null;
  return hits.find((u) => codes.includes(u.outdoor)) || null; // several outdoors suit it: don't guess
}

// Pair coil index for a model, or null when no source states it (the app then asks).
export function unitCoil(model, own) {
  if (own?.coils && Object.hasOwn(own.coils, model)) return own.coils[model];
  return coilOf(findUnit(model)?.pipe);
}
