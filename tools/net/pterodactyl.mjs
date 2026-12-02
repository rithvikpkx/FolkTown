// Pterodactyl client-API helpers for the DanBot Hosting panel (any Pterodactyl panel works).
//
// Every panel request sends `Authorization: Bearer <key>`, the Pterodactyl Accept header and
// `User-Agent: DBH`, which DBH's FAQ asks for; JSON bodies go as application/json, file writes
// as text/plain and uploads as multipart. 429 and 5xx are retried with backoff; 401, 403 and 404
// become a PanelError with a message that says what to fix. The API key never appears in output
// or in error messages: a network error shows only its code, never the error's own text.

export const DEFAULT_PANEL_URL = 'https://panel.danbot.host';
export const USER_AGENT = 'DBH';
export const ACCEPT = 'Application/vnd.pterodactyl.v1+json';

const RETRY_STATUSES = new Set([429, 500, 502, 503, 504]);
const MAX_RETRY_AFTER_MS = 30_000;

/** A failed panel request. `status` is 0 for network errors. */
export class PanelError extends Error {
  name = 'PanelError';
  /**
   * @param {string} message
   * @param {{ status?: number, method?: string, path?: string, detail?: string,
   *   challenge?: boolean }} [info]
   */
  constructor(message, info = {}) {
    super(message);
    this.status = info.status ?? 0;
    this.method = info.method ?? '';
    this.path = info.path ?? '';
    this.detail = info.detail ?? '';
    this.challenge = info.challenge ?? false;
  }
}

/**
 * A network error's safe details: its code, syscall and host, never its text. An invalid header
 * value puts the value itself, which can be the API key, into the error's text.
 */
function networkReason(e) {
  if (e?.name === 'TimeoutError') return 'timed out';
  const cause = e?.cause;
  const safe = (p) => typeof p === 'string' && /^[\w.:-]+$/.test(p);
  const parts = [cause?.code, cause?.syscall, cause?.hostname].filter(safe);
  if (parts.length > 0) return parts.join(' ');
  return safe(e?.name) ? e.name : 'error';
}

/**
 * Accepts a server ID (`6bd84f61`), a full UUID or a panel URL such as
 * `https://panel.danbot.host/server/6bd84f61/files`. Returns the lowercase ID, or null.
 */
export function parseServerId(input) {
  const text = String(input ?? '').trim();
  if (text === '') return null;
  const fromUrl = /\/server\/([0-9a-f-]{8,36})(?:[/?#]|$)/i.exec(text);
  const id = (fromUrl ? fromUrl[1] : text).toLowerCase();
  if (/^[0-9a-f]{8}$/.test(id)) return id;
  if (/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/.test(id)) return id;
  return null;
}

function escapeRegExp(text) {
  return text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

/**
 * Recovers a variable's value from the rendered startup command, for variables the panel doesn't
 * list (not user-viewable). Returns undefined when the template can't be matched.
 */
export function valueFromStartup(raw, rendered, name) {
  if (!raw || !rendered || rendered.includes('[hidden]')) return undefined;
  const placeholder = /\{\{\s*([A-Za-z0-9_.]+)\s*\}\}|\$\{([A-Za-z0-9_]+)\}/g;
  let pattern = '';
  let last = 0;
  let found = false;
  for (const m of raw.matchAll(placeholder)) {
    pattern += escapeRegExp(raw.slice(last, m.index));
    const key = m[1] ?? m[2];
    if (key === name && !found) {
      pattern += '(.*?)';
      found = true;
    } else {
      pattern += '.*?';
    }
    last = m.index + m[0].length;
  }
  if (!found) return undefined;
  pattern += escapeRegExp(raw.slice(last));
  const match = new RegExp(`^${pattern}$`, 's').exec(rendered);
  return match ? match[1] : undefined;
}

function mentions(raw, name) {
  return new RegExp(`\\{\\{\\s*${name}\\s*\\}\\}|\\$\\{${name}\\}`).test(raw ?? '');
}

/**
 * Works out the DanBot server type from `GET …/startup` (as returned by `client.startup()`).
 * `STARTUP_CMD` means the AIO type; `BOT_JS_FILE` means the Node.js type.
 *
 * @returns {{ type: 'aio' | 'nodejs', variable: string, value: string | undefined,
 *   editable: boolean, visible: boolean, rules: string }}
 */
export function detectServerType(startup) {
  const vars = startup.variables ?? [];
  for (const [type, variable] of [
    ['aio', 'STARTUP_CMD'],
    ['nodejs', 'BOT_JS_FILE'],
  ]) {
    const v = vars.find((x) => x.env_variable === variable);
    if (v) {
      return {
        type,
        variable,
        value: v.server_value ?? v.default_value ?? undefined,
        editable: v.is_editable === true,
        visible: true,
        rules: v.rules ?? '',
      };
    }
    if (mentions(startup.rawStartupCommand, variable)) {
      return {
        type,
        variable,
        value: valueFromStartup(startup.rawStartupCommand, startup.startupCommand, variable),
        editable: false,
        visible: false,
        rules: '',
      };
    }
  }
  const names = vars.map((x) => x.env_variable).join(', ') || 'none';
  throw new Error(
    `Can't tell the server type: no STARTUP_CMD (AIO) or BOT_JS_FILE (Node.js) variable. ` +
      `Startup command: "${startup.rawStartupCommand ?? '?'}"; variables: ${names}.`,
  );
}

/** Node major version named by a Docker image (`…yolks:nodejs_22`) or its label (`Node.js 22`). */
export function nodeMajor(image, label = '') {
  const fromImage = /node(?:js)?[_:-]?v?(\d{1,3})\b/i.exec(image ?? '');
  if (fromImage) return Number(fromImage[1]);
  const fromLabel = /node(?:\.?js)?\s*v?(\d{1,3})\b/i.exec(label ?? '');
  return fromLabel ? Number(fromLabel[1]) : null;
}

/**
 * Picks the image with the newest Node major from the panel's `docker_images` (an object of
 * label → image, or an array of images on older panels). Ties keep `current`.
 *
 * @returns {{ image: string, label: string, major: number } | null}
 */
export function pickNewestNodeImage(dockerImages, current = '') {
  const entries = Array.isArray(dockerImages)
    ? dockerImages.map((image) => [image, image])
    : Object.entries(dockerImages ?? {});
  let best = null;
  for (const [label, image] of entries) {
    const major = nodeMajor(image, label);
    if (major === null) continue;
    if (
      best === null ||
      major > best.major ||
      (major === best.major && image === current && best.image !== current)
    ) {
      best = { image, label, major };
    }
  }
  return best;
}

function isPrivateIpv4(ip) {
  const m = /^(\d+)\.(\d+)\.(\d+)\.(\d+)$/.exec(ip);
  if (!m) return false;
  const [a, b] = [Number(m[1]), Number(m[2])];
  return (
    a === 0 ||
    a === 10 ||
    a === 127 ||
    (a === 172 && b >= 16 && b <= 31) ||
    (a === 192 && b === 168) ||
    (a === 100 && b >= 64 && b <= 127) ||
    (a === 169 && b === 254)
  );
}

/**
 * The address players use to reach the server directly: the default allocation's alias or IP,
 * falling back to the node's SFTP host when the allocation IP is internal.
 *
 * @returns {{ host: string, port: number, ip: string, alias: string, node: string }}
 */
export function serverAddress(attrs) {
  const allocations = (attrs?.relationships?.allocations?.data ?? []).map((a) => a.attributes);
  const alloc = allocations.find((a) => a.is_default) ?? allocations[0];
  if (!alloc) throw new Error('The server has no allocation (address and port).');
  const ip = String(alloc.ip ?? '');
  const alias = String(alloc.ip_alias ?? '');
  let host = alias;
  if (host === '') host = isPrivateIpv4(ip) ? '' : ip;
  if (host === '') host = String(attrs?.sftp_details?.ip ?? '');
  if (host === '')
    throw new Error(`The allocation's address (${ip}) isn't reachable from outside.`);
  return { host, port: Number(alloc.port), ip, alias, node: String(attrs?.node ?? '') };
}

/** RAM, CPU and disk limits; 0 means unlimited. */
export function serverLimits(attrs) {
  const l = attrs?.limits ?? {};
  return {
    memoryMb: Number(l.memory ?? 0),
    swapMb: Number(l.swap ?? 0),
    diskMb: Number(l.disk ?? 0),
    cpuPercent: Number(l.cpu ?? 0),
  };
}

function errorDetail(json) {
  const errors = json?.errors;
  if (!Array.isArray(errors) || errors.length === 0) return '';
  return errors
    .map((e) => e.detail || e.code || '')
    .filter(Boolean)
    .join('; ');
}

function looksLikeChallenge(res, text) {
  if (res.headers.get('cf-mitigated') === 'challenge') return true;
  const type = res.headers.get('content-type') ?? '';
  return (
    (res.status === 403 || res.status === 503) &&
    type.includes('text/html') &&
    /just a moment|challenge-platform|cf-chl|attention required/i.test(text)
  );
}

function retryDelay(res, attempt, baseMs) {
  const header = res?.headers?.get('retry-after');
  if (header) {
    const seconds = Number(header);
    if (Number.isFinite(seconds) && seconds >= 0) {
      return Math.min(seconds * 1000, MAX_RETRY_AFTER_MS);
    }
    const at = Date.parse(header);
    if (Number.isFinite(at)) return Math.min(Math.max(at - Date.now(), 0), MAX_RETRY_AFTER_MS);
  }
  return baseMs * 2 ** attempt;
}

function describeBody(body) {
  if (body === undefined) return '';
  if (typeof body === 'string') return ` (${Buffer.byteLength(body)} bytes of text)`;
  return ` ${JSON.stringify(body)}`;
}

/**
 * Creates a client for one server on a Pterodactyl panel.
 *
 * In dry-run mode nothing is sent: each request is printed through `log` and answered by
 * `simulate(method, url, body)`, which returns `{ status, json }`.
 *
 * @param {{ panelUrl?: string, apiKey?: string, serverId: string, fetch?: typeof fetch,
 *   sleep?: (ms: number) => Promise<void>, log?: (line: string) => void, dryRun?: boolean,
 *   simulate?: (method: string, url: string, body: unknown) => { status: number, json?: unknown },
 *   retries?: number, retryBaseMs?: number, timeoutMs?: number,
 *   uploadTimeoutMs?: number }} options
 */
export function createPanelClient(options) {
  const panelUrl = (options.panelUrl || DEFAULT_PANEL_URL).replace(/\/+$/, '');
  const apiKey = options.apiKey ?? '';
  const serverId = options.serverId;
  const doFetch = options.fetch ?? globalThis.fetch;
  const sleep = options.sleep ?? ((ms) => new Promise((resolve) => setTimeout(resolve, ms)));
  const log = options.log ?? ((line) => console.log(line));
  const dryRun = options.dryRun === true;
  const retries = options.retries ?? 4;
  const retryBaseMs = options.retryBaseMs ?? 500;
  const timeoutMs = options.timeoutMs ?? 30_000;
  const uploadTimeoutMs = options.uploadTimeoutMs ?? 300_000;
  const serverPath = `/api/client/servers/${encodeURIComponent(serverId ?? '')}`;

  function explain(status, method, path, detail, challenge) {
    const where = `${method} ${path}`;
    if (challenge) {
      return new PanelError(
        `The panel answered ${where} with a Cloudflare challenge page instead of the API ` +
          `(HTTP ${status}). That's DBH's bot protection; this tool doesn't get past it. ` +
          'Try again later, or ask DBH staff whether API access from your network is blocked.',
        { status, method, path, detail, challenge: true },
      );
    }
    const info = { status, method, path, detail };
    const suffix = detail ? `: ${detail}` : '';
    if (status === 401) {
      return new PanelError(
        `The panel rejected the API key (401)${suffix}. Create a client API key at ` +
          `${panelUrl}/account/api and save it with tools/net/danbot-setup.sh.`,
        info,
      );
    }
    if (status === 403) {
      return new PanelError(
        `The API key isn't allowed to do ${where} (403)${suffix}. Use a key from the account ` +
          "that owns the server, and check the key's Allowed IPs list on the panel's API page.",
        info,
      );
    }
    if (status === 404) {
      const hint = path.startsWith(serverPath)
        ? ` Check DBH_SERVER_ID (${serverId}): it's the last part of the server's panel URL.`
        : '';
      return new PanelError(`${where} wasn't found on ${panelUrl} (404)${suffix}.${hint}`, info);
    }
    if (status === 409) {
      return new PanelError(
        `The server can't do that right now (409)${suffix}. It may be installing, ` +
          'transferring or suspended; check the panel.',
        info,
      );
    }
    if (status === 429) {
      return new PanelError(`The panel kept rate-limiting ${where} (429)${suffix}.`, info);
    }
    if (status >= 500) {
      return new PanelError(`The panel failed ${where} (HTTP ${status})${suffix}.`, info);
    }
    return new PanelError(`The panel refused ${where} (HTTP ${status})${suffix}.`, info);
  }

  /**
   * Sends one request, retrying 429, 5xx and network errors unless `noRetry` covers the status.
   *
   * @param {string} method
   * @param {string} target A path on the panel, or a full URL (signed Wings URLs).
   * @param {{ body?: unknown, raw?: string | FormData, rawSummary?: string,
   *   noRetry?: number[], panel?: boolean, timeout?: number }} [opts]
   * @returns {Promise<{ status: number, json: any }>}
   */
  async function send(method, target, opts = {}) {
    const isPanel = opts.panel !== false;
    const url = isPanel ? `${panelUrl}${target}` : target;
    const shown = isPanel ? target : target.replace(/token=[^&]+/, 'token=<signed>');
    if (dryRun) {
      const summary = opts.rawSummary ?? describeBody(opts.raw ?? opts.body);
      log(`  → ${method} ${isPanel ? url : shown}${summary}`);
      const sim = options.simulate?.(method, url, opts.body ?? opts.raw) ?? { status: 204 };
      if (sim.status >= 400 && !opts.noRetry?.includes(sim.status)) {
        throw explain(sim.status, method, shown, errorDetail(sim.json), false);
      }
      return { status: sim.status, json: sim.json ?? null };
    }
    const headers = { 'User-Agent': USER_AGENT, Accept: isPanel ? ACCEPT : 'application/json' };
    if (isPanel) headers.Authorization = `Bearer ${apiKey}`;
    let body;
    if (opts.raw instanceof FormData) {
      body = opts.raw;
    } else if (typeof opts.raw === 'string') {
      // files/write takes the file's bytes as the raw body.
      headers['Content-Type'] = 'text/plain';
      body = opts.raw;
    } else {
      headers['Content-Type'] = 'application/json';
      if (opts.body !== undefined) body = JSON.stringify(opts.body);
    }
    for (let attempt = 0; ; attempt++) {
      let res;
      try {
        res = await doFetch(url, {
          method,
          headers,
          body,
          redirect: 'manual',
          signal: AbortSignal.timeout(opts.timeout ?? timeoutMs),
        });
      } catch (e) {
        if (attempt < retries) {
          await sleep(retryBaseMs * 2 ** attempt);
          continue;
        }
        throw new PanelError(
          `Couldn't reach ${isPanel ? panelUrl : 'the node'} for ${method} ${shown} ` +
            `(${networkReason(e)}).`,
          { status: 0, method, path: shown },
        );
      }
      const text = await res.text();
      let json = null;
      if (text !== '') {
        try {
          json = JSON.parse(text);
        } catch {
          json = null;
        }
      }
      if (res.status < 300) return { status: res.status, json };
      const challenge = looksLikeChallenge(res, text);
      if (challenge) throw explain(res.status, method, shown, '', true);
      if (res.status >= 300 && res.status < 400) {
        throw new PanelError(
          `${method} ${shown} was redirected (HTTP ${res.status}) to ` +
            `${res.headers.get('location') ?? '?'}. Check DBH_PANEL_URL (${panelUrl}).`,
          { status: res.status, method, path: shown },
        );
      }
      const detail = errorDetail(json) || (json ? '' : text.slice(0, 200).trim());
      const retryable = RETRY_STATUSES.has(res.status) && !opts.noRetry?.includes(res.status);
      if (retryable && attempt < retries) {
        await sleep(retryDelay(res, attempt, retryBaseMs));
        continue;
      }
      if (opts.noRetry?.includes(res.status)) return { status: res.status, json };
      throw explain(res.status, method, shown, detail, false);
    }
  }

  return {
    panelUrl,
    serverId,

    /** `GET /api/client/account`: proves the key works without touching a server. */
    async account() {
      return (await send('GET', '/api/client/account')).json?.attributes ?? {};
    },

    /** `GET /api/client/servers/{id}`: limits, allocations, node and state flags. */
    async server() {
      return (await send('GET', serverPath)).json?.attributes ?? {};
    },

    /** `GET …/startup`: variables (user-viewable ones), startup command and Docker images. */
    async startup() {
      const json = (await send('GET', `${serverPath}/startup`)).json ?? {};
      return {
        variables: (json.data ?? []).map((d) => d.attributes ?? d),
        startupCommand: json.meta?.startup_command ?? '',
        rawStartupCommand: json.meta?.raw_startup_command ?? '',
        dockerImages: json.meta?.docker_images ?? {},
      };
    },

    /** `PUT …/startup/variable`. Throws PanelError (400) when the variable is read-only. */
    async setVariable(key, value) {
      const res = await send('PUT', `${serverPath}/startup/variable`, { body: { key, value } });
      return res.json?.attributes ?? {};
    },

    /** `PUT …/settings/docker-image`. Throws PanelError (400) when staff pinned the image. */
    async setDockerImage(image) {
      await send('PUT', `${serverPath}/settings/docker-image`, { body: { docker_image: image } });
    },

    /** `GET …/files/upload`: a signed Wings URL for one multipart upload. */
    async uploadUrl() {
      const res = await send('GET', `${serverPath}/files/upload`);
      const url = res.json?.attributes?.url;
      if (typeof url !== 'string' || url === '') {
        throw new PanelError('The panel returned no upload URL.', { method: 'GET' });
      }
      return url;
    },

    /**
     * Uploads files in one multipart POST to a fresh signed URL. Wings creates missing folders.
     *
     * @param {{ name: string, data: Uint8Array | string }[]} files
     * @param {string} [directory] Server folder, `/` for the server root.
     */
    async uploadFiles(files, directory = '/') {
      const signed = await this.uploadUrl();
      const url = new URL(signed);
      url.searchParams.set('directory', directory);
      const form = new FormData();
      for (const f of files) form.append('files', new Blob([f.data]), f.name);
      const list = files
        .map((f) => `${f.name} (${formatBytes(Buffer.byteLength(f.data))})`)
        .join(', ');
      await send('POST', url.toString(), {
        raw: form,
        rawSummary: ` multipart into ${directory}: ${list}`,
        panel: false,
        timeout: uploadTimeoutMs,
      });
    },

    /**
     * `POST …/files/write?file=…` with the content as the raw body.
     *
     * @param {string} path Absolute path on the server, e.g. `/.env`.
     * @param {string} content
     * @param {{ secret?: boolean }} [opts] Secret content is described, never printed.
     */
    async writeFile(path, content, opts = {}) {
      const summary = opts.secret
        ? ` (${Buffer.byteLength(content)} bytes, contents hidden)`
        : ` (${Buffer.byteLength(content)} bytes)`;
      await send('POST', `${serverPath}/files/write?file=${encodeURIComponent(path)}`, {
        raw: content,
        rawSummary: summary,
      });
    },

    /**
     * `POST …/command`. Returns false when the panel says the server is offline (502), which is
     * not retried.
     */
    async command(command) {
      const res = await send('POST', `${serverPath}/command`, {
        body: { command },
        noRetry: [502],
      });
      return res.status < 300;
    },

    /** `POST …/power` with `start`, `stop`, `restart` or `kill`. Wings acts asynchronously. */
    async power(signal) {
      await send('POST', `${serverPath}/power`, { body: { signal } });
    },

    /** `GET …/resources`: `current_state` (offline, starting, running, stopping) and usage. */
    async resources() {
      return (await send('GET', `${serverPath}/resources`)).json?.attributes ?? {};
    },
  };
}

/** `1.2 MB`-style sizes for logs. */
export function formatBytes(n) {
  if (n < 1024) return `${n} B`;
  if (n < 1024 * 1024) return `${(n / 1024).toFixed(1)} KB`;
  return `${(n / 1024 / 1024).toFixed(1)} MB`;
}
