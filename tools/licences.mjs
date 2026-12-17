// Lists the licence of every package that ships in the app and stops the build on one that isn't
// free for commercial use. Writes <dist>/third-party-licences.txt. Usage: node tools/licences.mjs dist
import { existsSync, readFileSync, readdirSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

export const ALLOWED = new Set(['MIT', 'ISC', 'Apache-2.0', 'BSD-2-Clause', 'BSD-3-Clause', '0BSD', 'CC0-1.0', 'Unlicense', 'BlueOak-1.0.0', 'Zlib', 'Python-2.0']);

// "A OR B": one allowed choice is enough. "A AND B": all must be allowed.
export function permitted(licence) {
  const text = String(licence || '').replace(/[()]/g, '').trim();
  if (!text) return false;
  return text.split(/\s+OR\s+/i).some((alt) => alt.split(/\s+AND\s+/i).every((l) => ALLOWED.has(l.trim())));
}

export function shipped(root) {
  const read = (dir) => JSON.parse(readFileSync(path.join(dir, 'package.json'), 'utf8'));
  const find = (name, from) => {
    for (let dir = from; ; dir = path.dirname(dir)) {
      const at = path.join(dir, 'node_modules', name);
      if (existsSync(path.join(at, 'package.json'))) return at;
      if (dir === path.dirname(dir) || dir === root) return null;
    }
  };
  const seen = new Map();
  const walk = (dir) => Object.keys({ ...(read(dir).dependencies || {}) }).forEach((name) => {
    const at = find(name, dir);
    if (!at || seen.has(at)) return;
    const pkg = read(at);
    const file = readdirSync(at).find((f) => /^(licen[cs]e|copying)/i.test(f));
    seen.set(at, { name: pkg.name, version: pkg.version, licence: typeof pkg.license === 'string' ? pkg.license : pkg.license?.type || pkg.licenses?.map((l) => l.type).join(' OR ') || '', text: file ? readFileSync(path.join(at, file), 'utf8').trim() : '' });
    walk(at);
  });
  walk(root);
  return [...seen.values()].sort((a, b) => a.name.localeCompare(b.name));
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const list = shipped(process.cwd());
  const bad = list.filter((p) => !permitted(p.licence));
  const out = process.argv[2];
  if (out) writeFileSync(path.join(out, 'third-party-licences.txt'), list.map((p) => `${p.name} ${p.version} — ${p.licence || 'licence not stated'}\n\n${p.text || '(no licence file in the package)'}\n`).join(`\n${'-'.repeat(72)}\n\n`));
  const tally = list.reduce((m, p) => ({ ...m, [p.licence]: (m[p.licence] || 0) + 1 }), {});
  console.log(`Licences: ${list.length} shipped packages`, tally);
  if (bad.length) { console.error('Not cleared for commercial use:', bad.map((p) => `${p.name} ${p.version} (${p.licence || 'not stated'})`).join(', ')); process.exit(1); }
}
