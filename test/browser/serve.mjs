// Serves a built copy for the browser tests: node test/browser/serve.mjs <dist folder> [port]
// Behaves like Cloudflare Pages: same security headers, /index.html redirects to /, and unknown paths get the app.
// DP_GATE=1 puts the real beta gate (functions/_middleware.js) in front with nothing set up, as a forgotten
// address would be: every request must be refused. GET /__gate/on and /__gate/off switch it while running.
import { createServer } from 'node:http';
import { readFileSync, existsSync, statSync } from 'node:fs';
import path from 'node:path';
import { onRequest } from '../../functions/_middleware.js';

const root = path.resolve(process.argv[2] || 'dist');
const port = Number(process.argv[3]) || 18749;
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css', '.svg': 'image/svg+xml', '.png': 'image/png', '.json': 'application/json', '.woff2': 'font/woff2', '.txt': 'text/plain' };
const csp = existsSync(path.join(root, '_headers')) ? readFileSync(path.join(root, '_headers'), 'utf8').match(/Content-Security-Policy: (.*)/)?.[1] : null;
let gate = process.env.DP_GATE === '1';
createServer(async (req, res) => {
  const url = decodeURIComponent(new URL(req.url, 'http://x').pathname);
  if (url.startsWith('/__gate/')) { gate = url.endsWith('on'); res.writeHead(204).end(); return; }
  if (gate) {
    const r = await onRequest({ request: new Request(`http://x${req.url}`, { headers: req.headers }), env: {}, next: async () => new Response('LEAKED') });
    res.writeHead(r.status, Object.fromEntries(r.headers)).end(await r.text());
    return;
  }
  if (url === '/index.html') { res.writeHead(308, { Location: '/' }).end(); return; }
  let file = path.join(root, url);
  if (!file.startsWith(root) || !existsSync(file) || statSync(file).isDirectory()) file = path.join(root, 'index.html');
  res.writeHead(200, { 'Content-Type': TYPES[path.extname(file)] || 'application/octet-stream', 'Cache-Control': 'no-cache', ...(csp ? { 'Content-Security-Policy': csp } : {}) });
  res.end(readFileSync(file));
}).listen(port, '127.0.0.1', () => console.log(`Serving ${root} on http://127.0.0.1:${port}`));
