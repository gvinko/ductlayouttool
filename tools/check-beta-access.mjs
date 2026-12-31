// Read-only, anonymous release check. Never follow the Access redirect or log its token.
import { pathToFileURL } from 'node:url';

export const DEFAULT_PATHS = ['/', '/index.html', '/version.json', '/sw.js',
  '/manifest.webmanifest', '/favicon.svg', '/third-party-licences.txt'];

const PASS = new Set(['access-redirect', 'middleware-refusal']);
const REDIRECT = new Set([301, 302, 303, 307, 308]);

function cleanOrigin(value, pattern) {
  const url = new URL(value);
  if (url.protocol !== 'https:' || url.username || url.password || url.port ||
      url.pathname !== '/' || url.search || url.hash || !pattern.test(url.hostname)) {
    throw new Error('Only HTTPS origins for the configured beta project and Access team are accepted');
  }
  return url.origin;
}

async function probe(team, origin, path, fetcher) {
  const result = { origin, path, status: null, outcome: 'inconclusive' };
  try {
    const response = await fetcher(origin + path, { redirect: 'manual', credentials: 'omit',
      cache: 'no-store', signal: AbortSignal.timeout(15000) });
    result.status = response.status;
    if (REDIRECT.has(response.status)) {
      const location = new URL(response.headers.get('location') || '', origin);
      result.outcome = location.origin === team &&
        location.pathname === '/cdn-cgi/access/login/' + new URL(origin).hostname
        ? 'access-redirect' : 'unexpected-redirect';
    } else if (response.status >= 200 && response.status < 300) {
      result.outcome = 'exposed';
    } else if (response.status === 403 && /\bno-store\b/i.test(response.headers.get('cache-control') || '')) {
      if ((await response.text()).includes('This beta is invitation only')) result.outcome = 'middleware-refusal';
    }
    // No response content (including errors or a potentially exposed app) enters the report.
    if (response.body && !response.bodyUsed) await response.body.cancel();
  } catch {
    // Timeouts, DNS failures, malformed responses and unreadable refusals are not proof.
  }
  return result;
}

export async function auditBetaAccess({ team, origins, assets = [], fetcher = fetch }) {
  const access = cleanOrigin(team, /^[a-z0-9-]+\.cloudflareaccess\.com$/);
  if (!Array.isArray(origins) || !origins.length) throw new Error('Supply at least one beta origin');
  const hosts = [...new Set(origins.map(value => cleanOrigin(value,
    /^(?:[a-z0-9-]+\.)?ductplanner-beta\.pages\.dev$/)))];
  if (!Array.isArray(assets) || assets.some(path => !/^\/assets\/[a-zA-Z0-9_.-]+$/.test(path) || path.endsWith('/..') || path.endsWith('/.'))) {
    throw new Error('Asset probes must be explicit file paths directly under /assets/');
  }
  const paths = [...new Set([...DEFAULT_PATHS, ...assets])];
  const jobs = hosts.flatMap(origin => paths.map(path => [origin, path]));
  const results = [];
  // Bound concurrency to avoid creating a burst of requests against the free beta.
  for (let i = 0; i < jobs.length; i += 4) {
    results.push(...await Promise.all(jobs.slice(i, i + 4).map(([origin, path]) => probe(access, origin, path, fetcher))));
  }
  return results;
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const [team, ...args] = process.argv.slice(2);
  const assets = args.filter(x => x.startsWith('--asset=')).map(x => x.slice(8));
  const origins = args.filter(x => !x.startsWith('--asset='));
  try {
    const results = await auditBetaAccess({ team, origins, assets });
    const summary = {};
    for (const r of results) summary[r.outcome] = (summary[r.outcome] || 0) + 1;
    console.log(JSON.stringify({ summary, results }, null, 2));
    if (results.some(r => !PASS.has(r.outcome))) process.exitCode = 1;
  } catch {
    console.error('Usage: node tools/check-beta-access.mjs https://TEAM.cloudflareaccess.com https://ductplanner-beta.pages.dev [other beta origins...] [--asset=/assets/FILE]');
    process.exitCode = 2;
  }
}
