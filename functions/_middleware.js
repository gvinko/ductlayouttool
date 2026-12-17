// Beta gate. Runs before every file on every address this project has: the main pages.dev address, each
// preview address, branch aliases and any custom domain. Cloudflare Access does the sign-in; this checks that
// Access really did, so an address someone forgot to put behind Access shows nothing.
//
// Set in the Pages project (Settings > Variables), for Production and Preview:
//   ACCESS_TEAM_DOMAIN  e.g. https://your-team.cloudflareaccess.com
//   ACCESS_AUD          main audience tag, then preview audience tag, comma separated
// With either missing, nobody gets in. Only a public release should set BETA_ACCESS=public.
// Cloudflare may not apply public/_headers to pages that pass through a function, so the safety headers are
// set here too. test/betaGate.test.mjs fails if the two ever differ.
export const SAFETY_HEADERS = {
  'content-security-policy': "default-src 'self'; script-src 'self' blob:; style-src 'self' 'unsafe-inline' https://fonts.googleapis.com; font-src 'self' https://fonts.gstatic.com; img-src 'self' data: blob:; connect-src 'self'; worker-src 'self' blob:; object-src 'none'; frame-ancestors 'none'; base-uri 'self'; form-action 'self'",
  'x-content-type-options': 'nosniff',
  'referrer-policy': 'strict-origin-when-cross-origin',
};
const CERT_LIFE_MS = 10 * 60 * 1000;
let certs = { team: '', at: 0, keys: [] };

const bytes = (b64url) => Uint8Array.from(atob(b64url.replace(/-/g, '+').replace(/_/g, '/')), (c) => c.charCodeAt(0));
const json = (part) => JSON.parse(new TextDecoder().decode(bytes(part)));

async function keyFor(team, kid, now, fetcher) {
  const fresh = certs.team === team && now - certs.at < CERT_LIFE_MS;
  let jwk = fresh ? certs.keys.find((k) => k.kid === kid) : null;
  // An unknown key may be a new one, so look again, but not more than once every 30 seconds.
  if (!jwk && !(fresh && now - certs.at < 30_000)) {
    const res = await fetcher(`${team}/cdn-cgi/access/certs`);
    if (!res.ok) return null;
    certs = { team, at: now, keys: (await res.json()).keys || [] };
    jwk = certs.keys.find((k) => k.kid === kid);
  }
  return jwk ? crypto.subtle.importKey('jwk', { kty: jwk.kty, n: jwk.n, e: jwk.e, alg: 'RS256', ext: true }, { name: 'RSASSA-PKCS1-v1_5', hash: 'SHA-256' }, false, ['verify']) : null;
}

/** The signed-in person's email, or null. Anything odd at all is null. */
export async function verifyAccess(request, env, now = Date.now(), fetcher = (u) => fetch(u)) {
  try {
    const team = String(env.ACCESS_TEAM_DOMAIN || '').replace(/\/+$/, '');
    const audiences = String(env.ACCESS_AUD || '').split(',').map((s) => s.trim());
    if (!/^https:\/\/[a-z0-9-]+\.cloudflareaccess\.com$/.test(team) || !audiences.length) return null;
    const token = request.headers.get('cf-access-jwt-assertion');
    const parts = token ? token.split('.') : [];
    if (parts.length !== 3) return null;
    const head = json(parts[0]);
    const claims = json(parts[1]);
    if (head.alg !== 'RS256' || typeof head.kid !== 'string') return null;
    // The existing beta configuration lists main first and previews second.
    const preview = new URL(request.url).hostname.endsWith('.ductplanner-beta.pages.dev');
    const expected = audiences[preview ? 1 : 0];
    if (!expected || claims.iss !== team || ![claims.aud].flat().includes(expected)) return null;
    const secs = now / 1000;
    if (!(claims.exp > secs) || (claims.nbf && claims.nbf > secs + 60)) return null;
    if (typeof claims.email !== 'string' || !claims.email.includes('@')) return null; // people only, no service tokens
    const key = await keyFor(team, head.kid, now, fetcher);
    if (!key || !(await crypto.subtle.verify('RSASSA-PKCS1-v1_5', key, bytes(parts[2]), new TextEncoder().encode(`${parts[0]}.${parts[1]}`)))) return null;
    return claims.email;
  } catch {
    return null;
  }
}

const refusal = () => new Response(
  '<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width"><title>Invitation only</title>'
  + '<body style="font:16px/1.5 system-ui;max-width:32rem;margin:18vh auto;padding:0 1.5rem;color:#171b2e"><h1 style="font-size:1.4rem">This beta is invitation only</h1>'
  + '<p>Sign in with the email address your invitation was sent to. If your access has ended, drawings saved on this device have not been deleted.</p></body></html>',
  { status: 403, headers: { 'content-type': 'text/html; charset=utf-8', 'cache-control': 'no-store', 'x-robots-tag': 'noindex', 'x-content-type-options': 'nosniff' } },
);

export async function onRequest({ request, env, next }) {
  if (env.BETA_ACCESS === 'public') return next();
  if (!(await verifyAccess(request, env))) return refusal();
  const page = await next();
  const out = new Response(page.body, page);
  // Files are for this signed-in person only: shared caches must not keep them.
  out.headers.set('cache-control', /no-store|no-cache/.test(out.headers.get('cache-control') || '') ? 'private, no-store' : 'private, no-cache');
  out.headers.set('x-robots-tag', 'noindex');
  Object.entries(SAFETY_HEADERS).forEach(([k, v]) => out.headers.set(k, v));
  return out;
}
