import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { runInNewContext } from 'node:vm';

test('navigation never substitutes an offline shell for an HTTP refusal or outage', async () => {
  let handler;
  const origin = 'https://ductplanner-beta.pages.dev';
  let status;
  const self = {location:{origin}, addEventListener(type, cb){if(type==='fetch') handler=cb;}};
  const code = readFileSync(new URL('../public/sw.js', import.meta.url),'utf8')
    .replace('/* BUILD_MANIFEST */ null','{build:"test",assets:[]}');
  runInNewContext(code, {self, URL, caches:{open:async()=>({match:()=> 'offline'})},
    fetch:async()=>{if(!status) throw Error('offline'); return {status};}});
  for (status of [200,401,403,429,500,503,0]) {
    let res;
    handler({request:{url:origin, mode:'navigate', method:'GET'},respondWith(p){res=p;}});
    assert.deepEqual(await res,status ? {status} : 'offline');
  }
});
