/**
 * Which game server a branch preview's page connects to.
 *
 * The live site has one game server. A preview has several to choose from (the build's
 * `VITE_GAME_SERVERS`, from tools/net/test-servers.json): the dev server and the test servers,
 * each of which runs the build of whichever preview holds it. The page reads the version of the
 * game server its own site was built with (`/server/manifest.json`), asks every listed server what
 * it runs (`/healthz`) and takes the first one on that version. So a push needs no server address
 * anywhere: the server that follows the branch is the one that answers with the branch's build.
 */

/**
 * The ws:// and wss:// addresses in a comma-separated list, each once.
 *
 * @param {string | null | undefined} raw
 * @returns {string[]}
 */
export function serverList(raw) {
  const out = [];
  for (const part of String(raw ?? '').split(',')) {
    try {
      const url = new URL(part.trim());
      if ((url.protocol === 'ws:' || url.protocol === 'wss:') && !out.includes(url.href)) {
        out.push(url.href);
      }
    } catch {}
  }
  return out;
}

/**
 * Where a game server answers `/healthz`.
 *
 * @param {string} wsUrl
 */
export function healthUrl(wsUrl) {
  const url = new URL(wsUrl);
  url.protocol = url.protocol === 'wss:' ? 'https:' : 'http:';
  url.pathname = '/healthz';
  url.search = '';
  return url.href;
}

/**
 * @param {typeof fetch} doFetch
 * @param {string} url
 * @param {number} timeoutMs
 * @returns {Promise<any | null>}  the JSON, or null for anything else
 */
async function getJson(doFetch, url, timeoutMs) {
  try {
    const res = await doFetch(url, { cache: 'no-store', signal: AbortSignal.timeout(timeoutMs) });
    return res.ok ? await res.json() : null;
  } catch {
    return null;
  }
}

/**
 * The server among `servers` that runs this site's build.
 *
 * - `url` is that server, or null when none runs it (`want` then says which version was looked
 *   for, and `idle` how many servers run nothing).
 * - A site without a `/server/manifest.json` (a build older than the test servers) has no version
 *   to look for: the first listed server is used, as before.
 *
 * @param {{ servers: string[], manifestUrl: string, fetch: typeof fetch, timeoutMs?: number }} io
 * @returns {Promise<{ url: string | null, want: string | null, idle: number }>}
 */
export async function pickServer(io) {
  const timeoutMs = io.timeoutMs ?? 5000;
  const manifest = await getJson(io.fetch, io.manifestUrl, timeoutMs);
  const want = typeof manifest?.version === 'string' ? manifest.version : null;
  if (!want) return { url: io.servers[0] ?? null, want: null, idle: 0 };
  const answers = await Promise.all(
    io.servers.map((server) => getJson(io.fetch, healthUrl(server), timeoutMs)),
  );
  const at = answers.findIndex((h) => h?.ok === true && h.version === want);
  return {
    url: at < 0 ? null : io.servers[at],
    want,
    idle: answers.filter((h) => h?.idle === true).length,
  };
}
