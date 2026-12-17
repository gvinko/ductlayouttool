import test from 'node:test';
import assert from 'node:assert/strict';
import { generateKeyPairSync, createSign } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { SAFETY_HEADERS, onRequest, verifyAccess } from '../functions/_middleware.js';

const TEAM = 'https://ductplanner-test.cloudflareaccess.com';
const env = { ACCESS_TEAM_DOMAIN: TEAM, ACCESS_AUD: 'aud-main, aud-previews' };
const NOW = 1_800_000_000_000;
const pair = () => generateKeyPairSync('rsa', { modulusLength: 2048 });
const good = pair();
const other = pair();
const b64 = (v) => Buffer.from(typeof v === 'string' ? v : JSON.stringify(v)).toString('base64url');
const claims = { iss: TEAM, aud: ['aud-main'], email: 'tester@example.com', iat: NOW / 1000 - 10, exp: NOW / 1000 + 600 };
function token(change = {}, { head = {}, key = good } = {}) {
  const body = `${b64({ alg: 'RS256', kid: 'k1', ...head })}.${b64({ ...claims, ...change })}`;
  return `${body}.${createSign('RSA-SHA256').update(body).sign(key.privateKey).toString('base64url')}`;
}
let calls = 0;
const certs = async () => { calls += 1; return new Response(JSON.stringify({ keys: [{ ...good.publicKey.export({ format: 'jwk' }), kid: 'k1' }] })); };
const req = (jwt, url = 'https://x.pages.dev/', name = 'cf-access-jwt-assertion') => new Request(url, { headers: jwt ? { [name]: jwt } : {} });
const who = (jwt, e = env) => verifyAccess(req(jwt), e, NOW, certs);

test('a genuine Access sign-in is let in, on the main or the preview application', async () => {
  assert.equal(await who(token()), 'tester@example.com');
  const preview = 'https://test.ductplanner-beta.pages.dev/';
  assert.equal(await who(token({ aud: ['aud-previews'] })), null);
  assert.equal(await verifyAccess(req(token(), preview), env, NOW, certs), null);
  assert.equal(await verifyAccess(req(token({ aud: ['aud-previews'] }), preview), env, NOW, certs), 'tester@example.com');
});

test('everything else is refused', async () => {
  const bad = {
    'no token': '', 'not a token': 'abc', 'expired': token({ exp: NOW / 1000 - 1 }), 'no expiry': token({ exp: undefined }), 'not yet valid': token({ nbf: NOW / 1000 + 600 }),
    'another application': token({ aud: ['someone-else'] }), 'another team': token({ iss: 'https://evil.cloudflareaccess.com' }), 'a service token': token({ email: undefined }),
    'signed by someone else': token({}, { key: other }), 'unknown key': token({}, { head: { kid: 'k9' } }), 'unsigned': `${b64({ alg: 'none', kid: 'k1' })}.${b64(claims)}.`,
    'HS256 trick': token({}, { head: { alg: 'HS256' } }), 'edited after signing': (() => { const t = token().split('.'); t[1] = b64({ ...claims, email: 'me@evil.com' }); return t.join('.'); })(),
  };
  for (const [name, jwt] of Object.entries(bad)) assert.equal(await who(jwt), null, name);
});

test('missing or mistyped settings let nobody in', async () => {
  for (const e of [{}, { ACCESS_AUD: 'aud-main' }, { ACCESS_TEAM_DOMAIN: TEAM }, { ...env, ACCESS_AUD: ' , ' }, { ...env, ACCESS_TEAM_DOMAIN: 'https://evil.com' }, { ...env, ACCESS_TEAM_DOMAIN: 'http://ductplanner-test.cloudflareaccess.com' }]) assert.equal(await who(token(), e), null);
});

test('certificate lookups are cached, and a failed lookup refuses', async () => {
  calls = 0;
  await who(token()); await who(token());
  assert.equal(calls, 0, 'already held from the earlier tests');
  assert.equal(await verifyAccess(req(token({ iss: 'https://down.cloudflareaccess.com' })), { ...env, ACCESS_TEAM_DOMAIN: 'https://down.cloudflareaccess.com' }, NOW, async () => new Response('', { status: 500 })), null);
});

test('no address or file slips past, and nothing is fetched for a stranger', async () => {
  let served = 0;
  const next = async () => { served += 1; return new Response('app'); };
  for (const url of ['https://ductplanner-beta.pages.dev/', 'https://ductplanner-beta.pages.dev/index.html', 'https://abc123.ductplanner-beta.pages.dev/assets/app.js', 'https://claude-commercial-release.ductplanner-beta.pages.dev/sw.js', 'https://beta.example.com/version.json', 'https://ductplanner-beta.pages.dev/third-party-licences.txt']) {
    for (const extra of [{}, { 'cf-access-authenticated-user-email': 'tester@example.com' }, { cookie: 'CF_Authorization=x.y.z' }]) {
      const res = await onRequest({ request: new Request(url, { headers: extra }), env, next });
      assert.equal(res.status, 403);
      assert.equal(res.headers.get('cache-control'), 'no-store');
    }
  }
  assert.equal(served, 0);
  assert.equal((await onRequest({ request: new Request('https://x/'), env: { BETA_ACCESS: 'public' }, next })).status, 200);
});

test('safety headers match public/_headers', () => {
  const file = readFileSync('public/_headers', 'utf8').split(/\n\n/)[0].toLowerCase();
  Object.entries(SAFETY_HEADERS).forEach(([k, v]) => assert.ok(file.includes(`${k}: ${v.toLowerCase()}`), k));
});

test('a signed-in person gets the app, marked private and with the safety headers', async () => {
  const live = { ...claims, exp: Date.now() / 1000 + 600 };
  const real = globalThis.fetch;
  globalThis.fetch = certs;
  const res = await onRequest({ request: req(token(live)), env, next: async () => new Response('app', { headers: { 'cache-control': 'public, max-age=3600' } }) });
  globalThis.fetch = real;
  assert.equal(await res.text(), 'app');
  assert.equal(res.headers.get('cache-control'), 'private, no-cache');
  assert.ok(res.headers.get('content-security-policy'));
});
