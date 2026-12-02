// A stand-in for a DanBot Hosting server, for tools/net/deploy-danbot.test.ts.
//
// One local HTTP server on port 0 plays three parts:
//   - the Pterodactyl client API the deploy uses: server details, startup, startup/variable,
//     settings/docker-image, files/upload, files/write, command, power, resources and account;
//   - Wings' signed upload URL, which takes the multipart POST;
//   - Cloudflare's /client/v4/ips list, so tests never reach the internet.
// The server's files live in a temporary folder that stands for /home/container. Power signals and
// console commands run the uploaded bundle as a real child process, the way each egg would (AIO:
// STARTUP_CMD; Node.js: `npm i && node /home/container/{{BOT_JS_FILE}}`), so /healthz answers from
// whatever was deployed. `stubServerSource()` writes a small bundle that behaves like
// packages/server: .env beside the bundle, /healthz, and `drain` on the console.

import { spawn } from 'node:child_process';
import { randomBytes, randomUUID } from 'node:crypto';
import {
  existsSync,
  mkdirSync,
  mkdtempSync,
  readdirSync,
  readFileSync,
  rmSync,
  statSync,
  writeFileSync,
} from 'node:fs';
import http from 'node:http';
import net from 'node:net';
import { tmpdir } from 'node:os';
import { dirname, join, posix } from 'node:path';

export const FAKE_API_KEY = 'ptlc_FakeKeyForTests0123456789abcdefghijklmnopq';
export const FAKE_SERVER_ID = '1a2b3c4d';
export const FAKE_CLOUDFLARE_RANGES = {
  ipv4: ['173.245.48.0/20', '103.21.244.0/22'],
  ipv6: ['2400:cb00::/32'],
};

const VARIABLES = {
  aio: {
    name: 'Startup Command',
    description: 'The command the server runs.',
    env_variable: 'STARTUP_CMD',
    default_value: 'bash',
    rules: 'required',
  },
  nodejs: {
    name: 'Bot JS file',
    description: 'The file the server runs.',
    env_variable: 'BOT_JS_FILE',
    default_value: 'index.js',
    rules: 'required|string|max:64',
  },
};
const RAW_STARTUP = {
  aio: '{{STARTUP_CMD}}',
  nodejs: 'npm i && node /home/container/{{BOT_JS_FILE}}',
};
const IMAGES = {
  aio: { 'danbothosting/aio': 'danbothosting/aio' },
  nodejs: {
    'Node.js 20': 'ghcr.io/parkervcp/yolks:nodejs_20',
    'Node.js 22': 'ghcr.io/parkervcp/yolks:nodejs_22',
    'Node.js 24': 'ghcr.io/parkervcp/yolks:nodejs_24',
  },
};

/** A free TCP port on 127.0.0.1, for the server's allocation. */
async function freePort() {
  const probe = net.createServer();
  await new Promise((done) => probe.listen(0, '127.0.0.1', done));
  const { port } = /** @type {import('node:net').AddressInfo} */ (probe.address());
  await new Promise((done) => probe.close(done));
  return port;
}

function readBody(req) {
  return new Promise((done, fail) => {
    const chunks = [];
    req.on('data', (chunk) => chunks.push(chunk));
    req.on('end', () => done(Buffer.concat(chunks)));
    req.on('error', fail);
  });
}

function sendJson(res, status, body, headers = {}) {
  res.writeHead(status, { 'Content-Type': 'application/json', ...headers });
  res.end(body === undefined ? '' : JSON.stringify(body));
}

function sendError(res, status, code, detail, headers = {}) {
  sendJson(res, status, { errors: [{ code, status: String(status), detail }] }, headers);
}

function noContent(res) {
  res.writeHead(204);
  res.end();
}

/** `/a/../b` style paths stay inside the server folder; returns the path without its leading /. */
function insideRoot(...parts) {
  const path = posix.normalize(posix.join('/', ...parts));
  return path === '/' ? null : path.slice(1);
}

/**
 * Starts the fake. Close it with `close()`, which also stops the server process.
 *
 * @param {{
 *   type?: 'aio' | 'nodejs',
 *   value?: string,
 *   locked?: boolean,
 *   hidden?: boolean,
 *   image?: string,
 *   imagePinned?: boolean,
 *   autoRestart?: boolean,
 *   failures?: { method?: string, path: string, status: number, times?: number,
 *     retryAfter?: string }[],
 *   apiKey?: string,
 *   serverId?: string,
 * }} [opts]
 *   `value` is the startup variable's value (default: the egg's default, `bash` or `index.js`);
 *   `locked` makes it read-only and `hidden` hides it from /startup. `imagePinned` means staff set
 *   an image outside the egg's list, so the image can't be changed. `autoRestart` makes the fake
 *   restart a server whose process exits by itself, as Wings' crash detection does. `failures`
 *   answers matching requests (path suffix) with an error status `times` times.
 */
export async function startFakePanel(opts = {}) {
  const type = opts.type ?? 'aio';
  const apiKey = opts.apiKey ?? FAKE_API_KEY;
  const serverId = opts.serverId ?? FAKE_SERVER_ID;
  const uuid = `${serverId}-${randomUUID().slice(9)}`;
  const root = mkdtempSync(join(tmpdir(), 'ft-fake-panel-'));
  const gamePort = await freePort();
  const images = { ...IMAGES[type] };
  let image = opts.image ?? Object.values(images)[0];
  const variable = {
    ...VARIABLES[type],
    server_value: opts.value ?? VARIABLES[type].default_value,
    is_editable: opts.locked !== true,
  };
  const failures = (opts.failures ?? []).map((f) => ({ times: 1, ...f }));
  const tokens = new Set();
  const requests = [];
  const uploads = [];
  const consoleLines = [];
  const say = (line) => consoleLines.push(line);

  // ── The server process ──────────────────────────────────────────────────────────────────────

  let state = 'offline';
  let startedAt = 0;
  /** @type {import('node:child_process').ChildProcess | null} */
  let child = null;
  let shell = false;
  let restartPending = false;
  let lastAutoRestart = 0;
  // The real panel caches /resources for 20 s; `cacheResources(ms)` turns that on here.
  let statsCacheMs = 0;
  /** @type {{ at: number, json: object } | null} */
  let statsCache = null;

  const fileText = (rel) => {
    const file = join(root, rel);
    return existsSync(file) ? readFileSync(file, 'utf8') : null;
  };
  const fileJson = (rel) => {
    try {
      return JSON.parse(fileText(rel) ?? 'null');
    } catch {
      return null;
    }
  };

  /** The nearest package.json's "type", the way Node 20 decides how to load a .js file. */
  function moduleType(rel) {
    let dir = posix.dirname(rel);
    for (;;) {
      const pkg = fileJson(dir === '.' ? 'package.json' : `${dir}/package.json`);
      if (pkg) return pkg.type ?? 'commonjs';
      if (dir === '.') return 'commonjs';
      dir = posix.dirname(dir);
    }
  }

  function lineReader(stream) {
    let buffer = '';
    stream.setEncoding('utf8');
    stream.on('data', (chunk) => {
      buffer += chunk;
      const lines = buffer.split('\n');
      buffer = lines.pop() ?? '';
      for (const line of lines) say(line);
    });
  }

  function goOffline() {
    state = 'offline';
    shell = false;
    startedAt = 0;
  }

  function onExit(proc, code, signal) {
    say(`[process exited with ${signal ?? `code ${code}`}]`);
    if (child !== proc) return;
    child = null;
    if (shell && state === 'running') return; // back at the shell prompt
    const stopping = state === 'stopping';
    goOffline();
    if (stopping && restartPending) {
      restartPending = false;
      launch();
    } else if (!stopping && opts.autoRestart && Date.now() - lastAutoRestart > 60_000) {
      lastAutoRestart = Date.now();
      say('[Pterodactyl Daemon]: the server exited; restarting it (crash detection)');
      launch();
    }
  }

  function spawnNode(rel) {
    const file = insideRoot(rel);
    if (!file || !existsSync(join(root, file))) {
      say(`Error: Cannot find module '/home/container/${rel}'`);
      return false;
    }
    if (file.endsWith('.js') && moduleType(file) !== 'module') {
      say('SyntaxError: Cannot use import statement outside a module');
      return false;
    }
    const proc = spawn(process.execPath, [join(root, file)], {
      cwd: root,
      env: {
        PATH: process.env.PATH ?? '',
        HOME: root,
        TZ: 'UTC',
        SERVER_IP: '127.0.0.1',
        SERVER_PORT: String(gamePort),
        P_SERVER_UUID: uuid,
      },
      stdio: ['pipe', 'pipe', 'pipe'],
    });
    child = proc;
    lineReader(proc.stdout);
    lineReader(proc.stderr);
    proc.stdin.on('error', () => {});
    proc.on('error', (e) => say(`[spawn failed: ${e.message}]`));
    proc.on('exit', (code, signal) => onExit(proc, code, signal));
    return true;
  }

  /** What the startup command runs: `{ file }`, `{ shell: true }` or `{ error }`. */
  function startupTarget() {
    const value = String(variable.server_value ?? '').trim();
    if (type === 'nodejs') {
      if (!fileText('package.json')) {
        return { error: 'npm ERR! enoent Could not read package.json' };
      }
      return { file: value.replace(/^\/home\/container\//, '') };
    }
    if (/^(?:\/(?:usr\/)?bin\/)?(?:ba)?sh$/.test(value)) return { shell: true };
    let m = /^node\s+(\S+)$/.exec(value);
    if (m && (m[1] === '.' || m[1] === './')) {
      const pkg = fileJson('package.json');
      return pkg
        ? { file: pkg.main ?? 'index.js' }
        : { error: "Cannot find module '/home/container'" };
    }
    if (m) return { file: m[1] };
    if (/^npm\s+(?:run\s+|run-script\s+)?start$/.test(value)) {
      m = /^node\s+(\S+)$/.exec(fileJson('package.json')?.scripts?.start ?? '');
      return m ? { file: m[1] } : { error: 'npm ERR! Missing script: "start"' };
    }
    m = /^(?:ba)?sh\s+(\S+\.sh)$/.exec(value);
    if (m) {
      const script = fileText(m[1]) ?? '';
      const n = /^\s*(?:exec\s+)?node\s+(\S+)\s*$/m.exec(script);
      return n ? { file: n[1] } : { error: `bash: ${m[1]}: No such file or directory` };
    }
    return { error: `${value.split(/\s+/)[0]}: command not found` };
  }

  function launch() {
    state = 'starting';
    startedAt = Date.now();
    say('[Pterodactyl Daemon]: starting the server');
    const target = startupTarget();
    if (target.error) {
      say(target.error);
      goOffline();
      return;
    }
    if (target.shell) {
      shell = true;
      state = 'running';
      say('container@pterodactyl~ Server marked as running...');
      return;
    }
    if (spawnNode(target.file)) state = 'running';
    else goOffline();
  }

  function stopServer() {
    state = 'stopping';
    if (child) {
      child.kill('SIGINT'); // both eggs stop with ^C
      return;
    }
    goOffline();
    if (restartPending) {
      restartPending = false;
      launch();
    }
  }

  function power(signal) {
    say(`[Pterodactyl Daemon]: power ${signal}`);
    if (signal === 'start') {
      if (state === 'offline') launch();
    } else if (signal === 'stop') {
      if (state === 'running' || state === 'starting') stopServer();
    } else if (signal === 'restart') {
      if (state === 'offline') launch();
      else if (state !== 'stopping') {
        restartPending = true;
        stopServer();
      } else restartPending = true;
    } else if (signal === 'kill') {
      restartPending = false;
      const proc = child;
      child = null;
      proc?.kill('SIGKILL');
      goOffline();
    }
  }

  function command(text) {
    say(`> ${text}`);
    if (child) {
      child.stdin?.write(`${text}\n`);
    } else if (shell) {
      const m = /^node\s+(\S+)$/.exec(text.trim());
      if (m) spawnNode(m[1]);
      else say(`bash: ${text.trim().split(/\s+/)[0]}: command not found`);
    }
  }

  // ── API answers ─────────────────────────────────────────────────────────────────────────────

  function diskBytes(dir = root) {
    let total = 0;
    for (const name of readdirSync(dir)) {
      const path = join(dir, name);
      const info = statSync(path);
      total += info.isDirectory() ? diskBytes(path) : info.size;
    }
    return total;
  }

  const serverAttributes = () => ({
    server_owner: true,
    identifier: serverId,
    internal_id: 4242,
    uuid,
    name: `fake ${type} server`,
    node: 'fake-node-1',
    is_node_under_maintenance: false,
    sftp_details: { ip: '127.0.0.1', port: 2022 },
    description: '',
    limits: { memory: 2048, swap: 0, disk: 10240, io: 500, cpu: 200, threads: null },
    invocation: RAW_STARTUP[type].replace(/\{\{\w+\}\}/, variable.server_value),
    docker_image: image,
    egg_features: [],
    feature_limits: { databases: 0, allocations: 0, backups: 1 },
    status: null,
    is_suspended: false,
    is_installing: false,
    is_transferring: false,
    relationships: {
      allocations: {
        object: 'list',
        data: [
          {
            object: 'allocation',
            attributes: {
              id: 1,
              ip: '127.0.0.1',
              ip_alias: null,
              port: gamePort,
              notes: null,
              is_default: true,
            },
          },
        ],
      },
    },
  });

  function startupAnswer() {
    const rendered = RAW_STARTUP[type].replace(/\{\{\w+\}\}/, variable.server_value);
    const { server_value, is_editable, ...rest } = variable;
    return {
      object: 'list',
      data: opts.hidden
        ? []
        : [{ object: 'egg_variable', attributes: { ...rest, server_value, is_editable } }],
      meta: {
        startup_command: rendered,
        docker_images: images,
        raw_startup_command: RAW_STARTUP[type],
      },
    };
  }

  function takeFailure(method, path) {
    const f = failures.find(
      (x) => x.times > 0 && path.endsWith(x.path) && (!x.method || x.method === method),
    );
    if (f) f.times--;
    return f;
  }

  async function handle(req, res) {
    const url = new URL(req.url ?? '/', `http://${req.headers.host}`);
    const body = await readBody(req);
    const method = req.method ?? 'GET';
    requests.push({
      method,
      path: url.pathname,
      query: url.search,
      userAgent: req.headers['user-agent'] ?? '',
      accept: req.headers.accept ?? '',
      contentType: req.headers['content-type'] ?? '',
      authorization: req.headers.authorization ?? '',
      bytes: body.length,
    });
    const failure = takeFailure(method, url.pathname);
    if (failure) {
      const headers = failure.retryAfter ? { 'Retry-After': failure.retryAfter } : {};
      sendError(res, failure.status, 'InjectedFailure', `injected ${failure.status}`, headers);
      return;
    }
    if (url.pathname === '/client/v4/ips') {
      sendJson(res, 200, {
        success: true,
        result: {
          ipv4_cidrs: FAKE_CLOUDFLARE_RANGES.ipv4,
          ipv6_cidrs: FAKE_CLOUDFLARE_RANGES.ipv6,
        },
      });
      return;
    }
    if (url.pathname === '/upload/file' && method === 'POST') {
      await wingsUpload(req, res, url, body);
      return;
    }
    if (!url.pathname.startsWith('/api/client')) {
      sendError(res, 404, 'NotFoundHttpException', 'Not found.');
      return;
    }
    if (req.headers.authorization !== `Bearer ${apiKey}`) {
      sendError(res, 401, 'AuthenticationException', 'Unauthenticated.');
      return;
    }
    if (url.pathname === '/api/client/account' && method === 'GET') {
      sendJson(res, 200, {
        object: 'user',
        attributes: { id: 7, admin: false, username: 'owner', email: 'owner@example.test' },
      });
      return;
    }
    const m = /^\/api\/client\/servers\/([^/]+)(\/.*)?$/.exec(url.pathname);
    if (!m || (m[1] !== serverId && m[1] !== uuid)) {
      sendError(
        res,
        404,
        'NotFoundHttpException',
        'The requested resource could not be found on the server.',
      );
      return;
    }
    await serverRoute(res, method, m[2] ?? '', url, body);
  }

  async function serverRoute(res, method, sub, url, body) {
    const route = `${method} ${sub}`;
    if (route === 'GET ') {
      sendJson(res, 200, { object: 'server', attributes: serverAttributes() });
    } else if (route === 'GET /startup') {
      sendJson(res, 200, startupAnswer());
    } else if (route === 'PUT /startup/variable') {
      setVariable(res, JSON.parse(body.toString('utf8') || '{}'));
    } else if (route === 'PUT /settings/docker-image') {
      setImage(res, JSON.parse(body.toString('utf8') || '{}'));
    } else if (route === 'GET /files/upload') {
      const token = randomBytes(16).toString('hex');
      tokens.add(token);
      const host = `127.0.0.1:${server.address().port}`;
      sendJson(res, 200, {
        object: 'signed_url',
        attributes: { url: `http://${host}/upload/file?token=${token}` },
      });
    } else if (route === 'POST /files/write') {
      const rel = insideRoot(url.searchParams.get('file') ?? '');
      if (!rel) {
        sendError(res, 422, 'ValidationException', 'The file field is required.');
        return;
      }
      mkdirSync(dirname(join(root, rel)), { recursive: true });
      writeFileSync(join(root, rel), body);
      noContent(res);
    } else if (route === 'POST /command') {
      if (state !== 'running' && state !== 'starting') {
        sendError(res, 502, 'HttpException', 'Server must be online in order to send commands.');
        return;
      }
      command(String(JSON.parse(body.toString('utf8') || '{}').command ?? ''));
      noContent(res);
    } else if (route === 'POST /power') {
      const signal = JSON.parse(body.toString('utf8') || '{}').signal;
      if (!['start', 'stop', 'restart', 'kill'].includes(signal)) {
        sendError(res, 422, 'ValidationException', 'The selected signal is invalid.');
        return;
      }
      power(signal);
      noContent(res);
    } else if (route === 'GET /resources') {
      if (!statsCache || Date.now() - statsCache.at >= statsCacheMs) {
        statsCache = { at: Date.now(), json: stats() };
      }
      sendJson(res, 200, statsCache.json);
    } else {
      sendError(res, 404, 'NotFoundHttpException', `No route for ${route}.`);
    }
  }

  function stats() {
    return {
      object: 'stats',
      attributes: {
        current_state: state,
        is_suspended: false,
        resources: {
          memory_bytes: child ? 50_000_000 : 0,
          cpu_absolute: child ? 3.5 : 0,
          disk_bytes: diskBytes(),
          network_rx_bytes: 0,
          network_tx_bytes: 0,
          uptime: state === 'offline' ? 0 : Date.now() - startedAt,
        },
      },
    };
  }

  function setVariable(res, { key, value }) {
    if (key !== variable.env_variable || opts.hidden) {
      sendError(
        res,
        400,
        'BadRequestHttpException',
        'The environment variable you are trying to edit does not exist.',
      );
      return;
    }
    if (!variable.is_editable) {
      sendError(
        res,
        400,
        'BadRequestHttpException',
        'The environment variable you are trying to edit is read-only.',
      );
      return;
    }
    if (typeof value !== 'string' || value === '') {
      sendError(res, 422, 'ValidationException', `The ${variable.name} field is required.`);
      return;
    }
    variable.server_value = value;
    const { server_value, is_editable, ...rest } = variable;
    sendJson(res, 200, {
      object: 'egg_variable',
      attributes: { ...rest, server_value, is_editable },
    });
  }

  function setImage(res, { docker_image: wanted }) {
    if (opts.imagePinned) {
      sendError(
        res,
        400,
        'BadRequestHttpException',
        "This server's Docker image has been manually set by an administrator and cannot be " +
          'updated.',
      );
      return;
    }
    if (!Object.values(images).includes(wanted)) {
      sendError(res, 422, 'ValidationException', 'The selected docker image is invalid.');
      return;
    }
    image = wanted;
    noContent(res);
  }

  async function wingsUpload(req, res, url, body) {
    const token = url.searchParams.get('token') ?? '';
    if (!tokens.delete(token)) {
      sendError(res, 403, 'Forbidden', 'The signed upload URL is invalid or was already used.');
      return;
    }
    const dir = url.searchParams.get('directory') ?? '/';
    const form = await new Request(url, { method: 'POST', headers: req.headers, body }).formData();
    for (const entry of form.getAll('files')) {
      if (typeof entry === 'string') continue;
      const rel = insideRoot(dir, entry.name);
      if (!rel) {
        sendError(res, 400, 'BadRequest', `Bad file name ${entry.name}.`);
        return;
      }
      mkdirSync(dirname(join(root, rel)), { recursive: true });
      writeFileSync(join(root, rel), Buffer.from(await entry.arrayBuffer()));
      uploads.push({ dir, name: entry.name, path: rel, bytes: entry.size });
    }
    res.writeHead(200);
    res.end();
  }

  const server = http.createServer((req, res) => {
    handle(req, res).catch((e) => {
      if (!res.headersSent) sendError(res, 500, 'FakePanelError', String(e?.message ?? e));
      else res.end();
    });
  });
  await new Promise((done) => server.listen(0, '127.0.0.1', done));
  const url = `http://127.0.0.1:${server.address().port}`;

  return {
    url,
    apiKey,
    serverId,
    gamePort,
    root,
    cloudflareIpsUrl: `${url}/client/v4/ips`,
    /** Every request, in order: method, path, query, headers of note and body size. */
    requests,
    /** Files the Wings upload wrote: `{ dir, name, path, bytes }`. */
    uploads,
    /** Console output: typed commands (`> …`), process output and daemon notes. */
    consoleLines,
    get state() {
      return state;
    },
    get variableValue() {
      return variable.server_value;
    },
    get image() {
      return image;
    },
    /** A file's text, by its path in the server folder (`/.env`), or null. */
    readFile(path) {
      const rel = insideRoot(path);
      return rel ? fileText(rel) : null;
    },
    /** Every file in the server folder, as sorted `/path` strings. */
    listFiles() {
      const out = [];
      const walk = (dir, prefix) => {
        for (const name of readdirSync(dir)) {
          const path = join(dir, name);
          if (statSync(path).isDirectory()) walk(path, `${prefix}${name}/`);
          else out.push(`/${prefix}${name}`);
        }
      };
      walk(root, '');
      return out.sort();
    },
    /** Sends a power signal as the panel's buttons would. */
    power,
    /**
     * Answers /resources from a cache kept `ms` long, as the real panel does (20 s), so the state
     * the deploy sees can be stale. 0 turns it off.
     */
    cacheResources(ms) {
      statsCacheMs = ms;
      statsCache = null;
    },
    /** Waits until the panel state is `wanted`; throws after `timeoutMs`. */
    async waitForState(wanted, timeoutMs = 10_000) {
      const started = Date.now();
      while (state !== wanted) {
        if (Date.now() - started > timeoutMs) {
          throw new Error(`fake panel: still ${state} after ${timeoutMs} ms, wanted ${wanted}`);
        }
        await new Promise((done) => setTimeout(done, 25));
      }
    },
    async close() {
      restartPending = false;
      const proc = child;
      child = null;
      if (proc && proc.exitCode === null && proc.signalCode === null) {
        const exited = new Promise((done) => proc.once('exit', done));
        proc.kill('SIGKILL');
        await exited;
      }
      goOffline();
      server.closeAllConnections();
      await new Promise((done) => server.close(done));
      rmSync(root, { recursive: true, force: true });
    },
  };
}

/**
 * Source for a stub game-server bundle that behaves like packages/server where the deploy can
 * see it: it reads `.env` beside itself (real environment variables win), needs the collision
 * files, listens on SERVER_PORT (TLS when TLS_CERT_FILE and TLS_KEY_FILE are set), answers
 * /healthz with `{ ok, version, node, startedAt, … }`, accepts WebSocket upgrades from origins in
 * ALLOWED_ORIGINS (403 otherwise) and closes them on the first frame, and drains on `drain`,
 * `stop`, SIGINT or SIGTERM (503, then exit 0).
 *
 * @param {{ version: string, ignoreDrain?: boolean, crash?: boolean, reportNode?: string }} opts
 *   `ignoreDrain` keeps it running until killed; `crash` exits 1 at startup; `reportNode`
 *   replaces the Node version /healthz reports.
 */
export function stubServerSource(opts) {
  const settings = JSON.stringify({
    ignoreDrain: opts.ignoreDrain === true,
    crash: opts.crash === true,
    reportNode: opts.reportNode ?? null,
  });
  return `// Stub game server for tools/net/deploy-danbot.test.ts.
import { createHash } from 'node:crypto';
import { existsSync, readFileSync } from 'node:fs';
import http from 'node:http';
import https from 'node:https';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const VERSION = ${JSON.stringify(opts.version)};
const OPTS = ${settings};
const here = dirname(fileURLToPath(import.meta.url));
const fileEnv = {};
const envPath = join(here, '.env');
if (existsSync(envPath)) {
  for (const line of readFileSync(envPath, 'utf8').split('\\n')) {
    const m = /^([A-Za-z_][A-Za-z0-9_]*)=(.*)$/.exec(line);
    if (!m) continue;
    const v = m[2];
    fileEnv[m[1]] = /^'.*'$|^".*"$/.test(v) ? v.slice(1, -1) : v;
  }
}
const setting = (key) => process.env[key] || fileEnv[key];
if (OPTS.crash) {
  console.error('simulated startup failure');
  process.exit(1);
}
const collisionDir = setting('COLLISION_DIR') ? resolve(here, setting('COLLISION_DIR')) : here;
for (const name of ['collision.bin.gz', 'collision.json']) {
  if (!existsSync(join(collisionDir, name))) {
    console.error('missing ' + name + ' in ' + collisionDir);
    process.exit(1);
  }
}
const port = Number(setting('SERVER_PORT') || setting('PORT') || 8787);
const startedAt = Date.now();
let draining = false;
const handler = (req, res) => {
  if (!req.url.startsWith('/healthz')) {
    res.writeHead(404);
    res.end();
    return;
  }
  res.writeHead(draining ? 503 : 200, { 'Content-Type': 'application/json' });
  res.end(JSON.stringify({
    ok: !draining,
    version: VERSION,
    node: OPTS.reportNode ?? process.version,
    startedAt,
    uptimeS: Math.round((Date.now() - startedAt) / 1000),
    rooms: 0,
    players: 0,
    connections: 0,
    envKeys: Object.keys(fileEnv),
    tls: Boolean(setting('TLS_CERT_FILE')),
  }));
};
const cert = setting('TLS_CERT_FILE');
const key = setting('TLS_KEY_FILE');
const server = cert
  ? https.createServer(
      { cert: readFileSync(resolve(here, cert)), key: readFileSync(resolve(here, key)) },
      handler,
    )
  : http.createServer(handler);
server.listen(port, '127.0.0.1', () => console.log('stub ' + VERSION + ' listening on ' + port));
// WebSocket handshakes, checked against ALLOWED_ORIGINS the way packages/server does (* is one
// label); the socket closes on the first frame, which is all ws-check needs.
const allowedOrigins = (setting('ALLOWED_ORIGINS') || '').split(',').filter(Boolean);
const escapeRe = (s) => s.replace(/[.?+^$()[\\]{}|\\\\/]/g, '\\\\$&');
const originAllowed = (origin) =>
  origin === undefined ||
  allowedOrigins.length === 0 ||
  allowedOrigins.some((p) =>
    new RegExp('^' + p.split('*').map(escapeRe).join('[a-z0-9-]*') + '$').test(origin));
server.on('upgrade', (req, socket) => {
  socket.on('error', () => {});
  if (draining || !originAllowed(req.headers.origin)) {
    const status = draining ? '503 Service Unavailable' : '403 Forbidden';
    socket.end('HTTP/1.1 ' + status + '\\r\\nConnection: close\\r\\nContent-Length: 0\\r\\n\\r\\n');
    return;
  }
  const accept = createHash('sha1')
    .update(req.headers['sec-websocket-key'] + '258EAFA5-E914-47DA-95CA-C5AB0DC85B11')
    .digest('base64');
  socket.write(
    'HTTP/1.1 101 Switching Protocols\\r\\nUpgrade: websocket\\r\\nConnection: Upgrade\\r\\n' +
      'Sec-WebSocket-Accept: ' + accept + '\\r\\n\\r\\n',
  );
  socket.on('data', () => socket.end());
});
function drain(why) {
  if (OPTS.ignoreDrain) {
    console.log('ignoring ' + why);
    return;
  }
  if (draining) return;
  draining = true;
  console.log('draining (' + why + ')');
  setTimeout(() => {
    server.close();
    server.closeAllConnections?.();
    process.exit(0);
  }, 150);
}
process.stdin.setEncoding('utf8');
process.stdin.on('data', (chunk) => {
  for (const line of chunk.split('\\n')) {
    const command = line.trim();
    if (command === 'drain' || command === 'stop') drain(command);
    else if (command) console.log('unknown command: ' + command);
  }
});
process.on('SIGINT', () => drain('SIGINT'));
process.on('SIGTERM', () => drain('SIGTERM'));
`;
}
