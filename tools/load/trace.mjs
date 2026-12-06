// Cold first visit, traced over DevTools: every request with its size on the wire and when it started and ended,
// the boot timeline, and when the game was ready.
//   tools/hifi/ft-lock.sh node tools/load/trace.mjs <https://site/ | packages/saltline/dist> <out.json> [--kbps N] [--latency MS] [--max S] [--query ?x=1]
// Then node tools/load/report.mjs <out.json> and node tools/load/timeline.mjs <out.json>. --kbps throttles the line in
// Chrome (2400 with --latency 30 is the slow line of docs/build-status.md). A local dist is served over HTTP/1.1, the
// site over HTTP/2.
import { spawn } from 'node:child_process';
import { mkdtempSync, readFileSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { createServer } from 'node:http';
import { tmpdir } from 'node:os';
import { extname, join, normalize } from 'node:path';
import { brotliCompressSync, constants } from 'node:zlib';

const args = process.argv.slice(2);
const flag = (name, d) => {
  const i = args.indexOf(`--${name}`);
  return i < 0 ? d : args.splice(i, 2)[1];
};
const kbps = Number(flag('kbps', 0)),
  latency = Number(flag('latency', 0)),
  maxS = Number(flag('max', 420)),
  query = flag('query', '');
const [where, out] = args;
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

let server = null,
  url = where;
if (!/^https?:/.test(where)) {
  const types = {
    '.html': 'text/html',
    '.js': 'text/javascript',
    '.css': 'text/css',
    '.json': 'application/json',
    '.svg': 'image/svg+xml',
    '.png': 'image/png',
    '.jpg': 'image/jpeg',
    '.webp': 'image/webp',
    '.wasm': 'application/wasm',
  };
  const squeeze = new Set(['.html', '.js', '.css', '.json', '.svg', '.txt', '.glsl']);
  const cache = new Map();
  server = createServer((req, res) => {
    const raw = normalize(decodeURIComponent(new URL(req.url, 'http://x').pathname)).replace(
      /^(\.\.[/\\])+/,
      '',
    );
    const p = raw === '/' ? '/index.html' : raw;
    try {
      const file = join(where, p);
      const head = { 'content-type': types[extname(p)] ?? 'application/octet-stream' };
      // as the host does: text is sent compressed, hashed build files are cacheable
      if (p.startsWith('/assets/')) head['cache-control'] = 'public, max-age=31536000, immutable';
      let body;
      if (squeeze.has(extname(p)) && /\bbr\b/.test(req.headers['accept-encoding'] ?? '')) {
        const key = file + statSync(file).mtimeMs;
        body =
          cache.get(key) ??
          brotliCompressSync(readFileSync(file), {
            params: { [constants.BROTLI_PARAM_QUALITY]: 5 },
          });
        cache.set(key, body);
        head['content-encoding'] = 'br';
      } else body = readFileSync(file);
      res.writeHead(200, head).end(body);
    } catch {
      res.writeHead(404).end();
    }
  }).listen(0, '127.0.0.1');
  await new Promise((r) => server.once('listening', r));
  url = `http://127.0.0.1:${server.address().port}/`;
}
url += query;

const prof = mkdtempSync(join(tmpdir(), 'ft-trace-'));
const port = 9300 + Math.floor(Math.random() * 600);
const chrome = spawn(
  '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
  [
    '--headless=new',
    '--use-angle=metal',
    '--enable-webgl',
    '--ignore-gpu-blocklist',
    '--hide-scrollbars',
    '--autoplay-policy=no-user-gesture-required',
    '--window-size=1440,900',
    `--remote-debugging-port=${port}`,
    `--user-data-dir=${prof}`,
    '--no-first-run',
    'about:blank',
  ],
  { stdio: 'ignore' },
);
try {
  let target;
  for (let i = 0; i < 60 && !target; i++) {
    await sleep(250);
    try {
      target = (await (await fetch(`http://127.0.0.1:${port}/json`)).json()).find(
        (x) => x.type === 'page',
      );
    } catch {}
  }
  if (!target) throw new Error('chrome did not start');
  const ws = new WebSocket(target.webSocketDebuggerUrl);
  await new Promise((r) => {
    ws.onopen = r;
  });
  let id = 0;
  const pend = {};
  const reqs = new Map();
  let t0 = null;
  const errors = [];
  ws.onmessage = (m) => {
    const d = JSON.parse(m.data);
    if (d.id) return pend[d.id]?.(d.result ?? d.error);
    const p = d.params;
    if (d.method === 'Network.requestWillBeSent') {
      if (t0 === null) t0 = p.timestamp;
      reqs.set(p.requestId, {
        url: p.request.url,
        type: p.type,
        prio: p.request.initialPriority,
        start: p.timestamp - t0,
        by: p.initiator?.type,
      });
    } else if (d.method === 'Network.responseReceived') {
      const r = reqs.get(p.requestId);
      if (r) {
        r.status = p.response.status;
        r.proto = p.response.protocol;
        r.cached = p.response.fromDiskCache;
        r.first = p.timestamp - t0;
        r.enc = p.response.headers['content-encoding'] ?? p.response.headers['Content-Encoding'];
        r.cc = p.response.headers['cache-control'] ?? p.response.headers['Cache-Control'];
        r.conn = p.response.connectionId;
      }
    } else if (d.method === 'Network.loadingFinished') {
      const r = reqs.get(p.requestId);
      if (r) {
        r.end = p.timestamp - t0;
        r.bytes = p.encodedDataLength;
      }
    } else if (d.method === 'Network.loadingFailed') {
      const r = reqs.get(p.requestId);
      if (r) {
        r.end = p.timestamp - t0;
        r.failed = p.errorText;
      }
    } else if (d.method === 'Runtime.exceptionThrown')
      errors.push(p.exceptionDetails.exception?.description);
    else if (d.method === 'Runtime.consoleAPICalled' && p.type === 'error')
      errors.push(p.args.map((a) => a.value ?? a.description).join(' '));
  };
  const send = (method, params) =>
    new Promise((r, rej) => {
      const c = ++id;
      const t = setTimeout(() => rej(new Error(`CDP ${method} timed out`)), 60_000);
      pend[c] = (x) => {
        clearTimeout(t);
        delete pend[c];
        r(x);
      };
      ws.send(JSON.stringify({ id: c, method, params }));
    });
  const ev = async (expression) =>
    (await send('Runtime.evaluate', { expression, returnByValue: true })).result?.value;
  await send('Runtime.enable');
  await send('Network.enable', { maxTotalBufferSize: 1e6, maxResourceBufferSize: 1e5 });
  await send('Page.enable');
  if (kbps || latency)
    await send('Network.emulateNetworkConditions', {
      offline: false,
      latency,
      downloadThroughput: kbps ? (kbps * 1000) / 8 : -1,
      uploadThroughput: -1,
    });
  const began = Date.now();
  await send('Page.navigate', { url });
  let readyAt = null,
    boot = null,
    hifi = null,
    lastActive = Date.now();
  for (;;) {
    await sleep(250);
    const s = (Date.now() - began) / 1000;
    if (readyAt === null) {
      let ready = false;
      try {
        ready = await ev('window.__ready === true');
      } catch {}
      if (ready) {
        readyAt = s;
        boot = await ev('JSON.stringify(window.__bootT || null)');
        try {
          hifi = await ev(
            'JSON.stringify(window.__hifi ? { ms: window.__hifi.ms, texHold: window.__hifi.texHold || null, ahead: window.__hifi.hot && window.__hifi.hot.ahead, failed: window.__hifi.hot && window.__hifi.hot.failed, built: window.__hifi.hot && window.__hifi.hot.names.length, aheadAt: window.__hifi.hot && window.__hifi.hot.aheadAt, span: window.__hifi.hot && window.__hifi.hot.span } : null)',
          );
        } catch {}
        console.log(`ready after ${s.toFixed(1)} s`);
      }
    }
    const open = [...reqs.values()].filter((r) => r.end === undefined).length;
    if (open) lastActive = Date.now();
    if (readyAt !== null && Date.now() - lastActive > 4000) break;
    if (s > maxS) {
      console.log(`stopped after ${maxS} s with ${open} requests open`);
      break;
    }
  }
  const total = (Date.now() - began) / 1000;
  writeFileSync(
    out,
    JSON.stringify(
      {
        url,
        kbps,
        latency,
        readyAt,
        total,
        boot: boot && JSON.parse(boot),
        hifi: hifi && JSON.parse(hifi),
        errors: errors.slice(0, 20),
        requests: [...reqs.values()],
      },
      null,
      1,
    ),
  );
  console.log(`${reqs.size} requests in ${total.toFixed(1)} s -> ${out}`);
} finally {
  chrome.kill();
  server?.close();
  await sleep(500);
  rmSync(prof, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 });
}
