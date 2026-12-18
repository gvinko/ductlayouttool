import test from 'node:test';
import assert from 'node:assert/strict';
import { auditBetaAccess, DEFAULT_PATHS } from '../tools/check-beta-access.mjs';

const team = 'https://example.cloudflareaccess.com';
const origin = 'https://ductplanner-beta.pages.dev';
const hashed = 'https://abcd1234.ductplanner-beta.pages.dev';
const login = host => new Response(null, { status: 302, headers: {
  location: team + '/cdn-cgi/access/login/' + new URL(host).hostname + '?token=secret',
} });

test('anonymous audit checks every origin and path without following redirects or sending cookies', async () => {
  const calls = [];
  const results = await auditBetaAccess({ team, origins: [origin, hashed],
    assets: ['/assets/app-abc.js'], fetcher: async (url, options) => {
      calls.push([url, options]);
      return login(url);
    } });
  assert.equal(results.length, 2 * (DEFAULT_PATHS.length + 1));
  assert.ok(results.every(r => r.outcome === 'access-redirect'));
  assert.ok(calls.every(([, o]) => o.redirect === 'manual' && o.credentials === 'omit'));
  assert.ok(!JSON.stringify(results).includes('secret'));
  assert.ok(calls.some(([u]) => u === hashed + '/assets/app-abc.js'));
});

test('only the configured Access login or an explicit fail-closed refusal is a pass', async () => {
  const responses = [
    new Response(null, { status: 302, headers: { location: 'https://other.cloudflareaccess.com/cdn-cgi/access/login/' + new URL(origin).hostname }}),
    new Response(null, { status: 302, headers: { location: team + '/cdn-cgi/access/login/unrelated.pages.dev' }}),
    new Response('example app data', { status: 200 }),
    new Response('not found', { status: 404 }),
    new Response('This beta is invitation only', { status: 403, headers: { 'cache-control': 'no-store' }}),
    new Response('generic forbidden', { status: 403 }),
    new Response(null, { status: 503 }),
  ];
  const result = await auditBetaAccess({ team, origins: [origin], fetcher: async () => responses.shift() });
  assert.deepEqual(result.map(x => x.outcome), [
    'unexpected-redirect', 'unexpected-redirect', 'exposed', 'inconclusive',
    'middleware-refusal', 'inconclusive', 'inconclusive',
  ]);
  assert.ok(!JSON.stringify(result).includes('example app data'));
});

test('network failures are inconclusive, not a pass', async () => {
  const result = await auditBetaAccess({ team, origins: [origin], fetcher: async () => { throw Error('credentials or network details'); } });
  assert.ok(result.every(r => r.outcome === 'inconclusive' && r.status === null));
  assert.ok(!JSON.stringify(result).includes('credentials'));
});

test('rejects arbitrary origins, teams, and asset paths before making any request', async () => {
  let calls = 0;
  const fetcher = async () => { calls++; return login(origin); };
  for (const options of [
    { origins: ['https://ductplanner-beta.pages.dev.evil.test'] },
    { origins: ['https://user@ductplanner-beta.pages.dev'] },
    { origins: ['https://ductplanner-beta.pages.dev/admin'] },
    { team: 'https://example.cloudflareaccess.com.evil.test' },
    { assets: ['/assets/../version.json'] },
    { origins: [] },
  ]) await assert.rejects(auditBetaAccess({ team, origins: [origin], fetcher, ...options }));
  assert.equal(calls, 0);
});
