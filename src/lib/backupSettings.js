// The small things kept outside the drawings database that a backup should still carry:
// company details, saved "My parts" and the spec watch words.
import { companyIsSet, getCompany, saveCompany } from './companyProfile.js';

const PARTS = 'dp-my-parts';
const WORDS = 'dp-watch-words';
const read = (key) => { try { return JSON.parse(localStorage.getItem(key) || 'null'); } catch { return null; } };
const write = (key, v) => { try { localStorage.setItem(key, JSON.stringify(v)); return true; } catch { return false; } };
const partList = (v) => (Array.isArray(v) ? v : []).filter((p) => p && typeof p === 'object' && typeof p.name === 'string' && p.name.trim()).slice(0, 2000);

export function settingsForBackup() {
  const company = getCompany();
  return { ...(companyIsSet(company) || company.units.ducted.length || company.units.split.length ? { company } : {}), myParts: partList(read(PARTS)), watchWords: read(WORDS) };
}

/** Adds what is missing here and never replaces what is already set. Returns what it did, in plain words. */
export function restoreSettings(s) {
  const done = [];
  if (!s || typeof s !== 'object') return done;
  if (s.company && !companyIsSet(getCompany()) && saveCompany(s.company)) done.push('company details');
  const here = partList(read(PARTS));
  const names = new Set(here.map((p) => p.name.trim().toLowerCase()));
  const extra = partList(s.myParts).filter((p) => !names.has(p.name.trim().toLowerCase()));
  if (extra.length && write(PARTS, [...here, ...extra])) done.push(`${extra.length} saved part${extra.length === 1 ? '' : 's'}`);
  if (read(WORDS) == null && (Array.isArray(s.watchWords) || typeof s.watchWords === 'string') && write(WORDS, s.watchWords)) done.push('spec watch words');
  return done;
}
