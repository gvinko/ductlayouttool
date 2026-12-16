// The company whose name goes on drawings. Nothing is built in: a new install prints a plain title block
// until someone fills in Company details. Kept in this browser, in backups, and as a small file that can be
// moved to another computer. It holds contact details, so never commit a filled-in profile to the repo.
import { cleanOwnUnits } from './equipmentList.js';

export const COMPANY_KEY = 'dp-company';
export const PROFILE_FORMAT = 'ductplanner-company-profile';
export const LOGO_MAX_CHARS = 400_000; // about 300 kB of image

export const EMPTY_COMPANY = Object.freeze({
  name: '', abn: '', address: '', phone: '', email: '', logo: '',
  designer: Object.freeze({ name: '', role: '', phone: '', email: '' }),
  pdf: Object.freeze({ showLogo: true, showAbn: true, showContact: true, showDesigner: true, accent: '#000000', footer: '' }),
  takeoffUrl: '',
  units: Object.freeze({ ducted: [], split: [], coils: {} }),
});

const text = (v, max) => String(typeof v === 'string' || typeof v === 'number' ? v : '').replace(/[\u0000-\u001f\u007f]+/g, ' ').trim().slice(0, max);
const flag = (v, dflt) => (typeof v === 'boolean' ? v : dflt);
// Only a picture the app can draw: no SVG (it can carry script) and no web address (it would call out when printed).
const picture = (v) => (typeof v === 'string' && v.length <= LOGO_MAX_CHARS && /^data:image\/(png|jpeg|webp);base64,[A-Za-z0-9+/=]+$/.test(v) ? v : '');
const httpsUrl = (v) => {
  try { const u = new URL(text(v, 300)); return u.protocol === 'https:' && !u.username && !u.password ? u.href : ''; } catch { return ''; }
};

/** Anything in (a file, a backup, old storage) to a profile that is safe to keep and print. */
export function cleanCompany(raw) {
  const r = raw && typeof raw === 'object' ? raw : {};
  const d = r.designer && typeof r.designer === 'object' ? r.designer : {};
  const p = r.pdf && typeof r.pdf === 'object' ? r.pdf : {};
  return {
    name: text(r.name, 120), abn: text(r.abn, 20), address: text(r.address, 200), phone: text(r.phone, 40), email: text(r.email, 120), logo: picture(r.logo),
    designer: { name: text(d.name, 80), role: text(d.role, 80), phone: text(d.phone, 40), email: text(d.email, 120) },
    pdf: {
      showLogo: flag(p.showLogo, true), showAbn: flag(p.showAbn, true), showContact: flag(p.showContact, true), showDesigner: flag(p.showDesigner, true),
      accent: /^#[0-9a-f]{6}$/i.test(p.accent) ? p.accent : EMPTY_COMPANY.pdf.accent, footer: text(p.footer, 240),
    },
    takeoffUrl: httpsUrl(r.takeoffUrl),
    units: cleanOwnUnits(r.units),
  };
}

export const companyIsSet = (c) => !!(c?.name || c?.logo);

// An Australian Business Number: 11 digits with a check sum (ATO / ABR published method).
export function abnValid(v) {
  const n = String(v || '').replace(/\s/g, '');
  if (!/^\d{11}$/.test(n)) return false;
  const weights = [10, 1, 3, 5, 7, 9, 11, 13, 15, 17, 19];
  return [...n].reduce((sum, ch, i) => sum + (Number(ch) - (i === 0 ? 1 : 0)) * weights[i], 0) % 89 === 0;
}
export const abnText = (v) => { const n = String(v || '').replace(/\s/g, ''); return /^\d{11}$/.test(n) ? n.replace(/(\d{2})(\d{3})(\d{3})(\d{3})/, '$1 $2 $3 $4') : String(v || ''); };

/** What the title block prints, with the company's choices applied. Blank parts are left out, never invented. */
export function titleBlock(company) {
  const c = cleanCompany(company);
  return {
    logo: c.pdf.showLogo ? c.logo : '',
    name: c.name,
    lines: [
      ...(c.pdf.showContact ? [[c.address, c.phone, c.email].filter(Boolean).join(' · ')] : []),
      ...(c.pdf.showAbn && c.abn ? [`ABN ${abnText(c.abn)}`] : []),
    ].filter(Boolean),
    drawn: c.pdf.showDesigner && c.designer.name ? { name: c.designer.name, lines: [c.designer.role, c.designer.phone && `m ${c.designer.phone}`, c.designer.email].filter(Boolean) } : null,
    accent: c.pdf.accent,
    footer: c.pdf.footer,
  };
}

// ---- Saved copy, shared by every screen ----
const store = () => { try { return globalThis.localStorage || null; } catch { return null; } };
let current = null;
const listeners = new Set();

export function getCompany() {
  if (!current) {
    try { current = cleanCompany(JSON.parse(store()?.getItem(COMPANY_KEY) || 'null')); } catch { current = cleanCompany(null); }
  }
  return current;
}

/** Returns false when the browser would not keep it (storage full or blocked); nothing changes then. */
export function saveCompany(next) {
  const clean = cleanCompany(next);
  try { store().setItem(COMPANY_KEY, JSON.stringify(clean)); } catch { return false; }
  current = clean;
  listeners.forEach((f) => f());
  return true;
}
export const onCompanyChange = (f) => { listeners.add(f); return () => listeners.delete(f); };

export const profileFile = (company) => JSON.stringify({ format: PROFILE_FORMAT, version: 1, company: cleanCompany(company) }, null, 2);
export function readProfileFile(raw) {
  let v;
  try { v = JSON.parse(raw); } catch { v = null; }
  if (v?.format !== PROFILE_FORMAT || v.version !== 1 || !v.company) throw new Error('This is not a Ductplanner company file.');
  return cleanCompany(v.company);
}
