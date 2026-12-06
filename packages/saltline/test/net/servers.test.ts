import { describe, expect, it } from 'vitest';
import { healthUrl, pickServer, serverList } from '../../src/net/servers.js';

const DEV = 'wss://dev.game.test:2089/';
const T1 = 'wss://pool.game.test:4001/';
const T2 = 'wss://pool.game.test:4002/';

/** A fetch that answers `pages` by address (a value, or a function that may throw) and 404s the rest. */
function fakeFetch(pages: Record<string, unknown>) {
  const calls: string[] = [];
  const doFetch = (async (url: string) => {
    calls.push(String(url));
    const page = pages[String(url)];
    if (page === undefined) return new Response('nothing here', { status: 404 });
    return Response.json(typeof page === 'function' ? page() : page);
  }) as unknown as typeof fetch;
  return { doFetch, calls };
}

const pick = (pages: Record<string, unknown>, servers = [DEV, T1, T2]) => {
  const { doFetch, calls } = fakeFetch(pages);
  return pickServer({ servers, manifestUrl: '/server/manifest.json', fetch: doFetch }).then(
    (result) => ({ ...result, calls }),
  );
};

describe('the servers a preview may use', () => {
  it("reads the build's list: ws and wss addresses, each once", () => {
    expect(
      serverList(' wss://dev.game.test:2089, wss://pool.game.test:4001 ,wss://dev.game.test:2089'),
    ).toEqual([DEV, T1]);
    expect(serverList('https://not-a-socket.test, nonsense, ws://127.0.0.1:8787')).toEqual([
      'ws://127.0.0.1:8787/',
    ]);
    expect(serverList(undefined)).toEqual([]);
    expect(serverList('')).toEqual([]);
  });

  it('asks a server for /healthz over http(s) on the same host and port', () => {
    expect(healthUrl('wss://pool.game.test:4001')).toBe('https://pool.game.test:4001/healthz');
    expect(healthUrl('ws://127.0.0.1:8787/?x=1')).toBe('http://127.0.0.1:8787/healthz');
  });
});

describe("picking the server that runs this site's build", () => {
  const manifest = { version: 'site-mine00000000', world: 'w' };

  it("takes the server on the site's version, whichever it is", async () => {
    const result = await pick({
      '/server/manifest.json': manifest,
      'https://dev.game.test:2089/healthz': { ok: true, version: 'site-dev000000000' },
      'https://pool.game.test:4001/healthz': { ok: true, idle: true, version: 'idle' },
      'https://pool.game.test:4002/healthz': { ok: true, version: 'site-mine00000000' },
    });
    expect(result).toMatchObject({ url: T2, want: 'site-mine00000000', idle: 1 });
    expect(result.calls).toHaveLength(4);
  });

  it('prefers the earlier server when two run the same build', async () => {
    const result = await pick({
      '/server/manifest.json': manifest,
      'https://dev.game.test:2089/healthz': { ok: true, version: 'site-mine00000000' },
      'https://pool.game.test:4002/healthz': { ok: true, version: 'site-mine00000000' },
    });
    expect(result.url).toBe(DEV);
  });

  it('finds none when no server runs the build, a server is draining, or one cannot be reached', async () => {
    const result = await pick({
      '/server/manifest.json': manifest,
      'https://dev.game.test:2089/healthz': { ok: false, version: 'site-mine00000000' }, // draining
      'https://pool.game.test:4001/healthz': () => {
        throw new TypeError('Failed to fetch');
      },
      'https://pool.game.test:4002/healthz': { ok: true, idle: true, version: 'idle' },
    });
    expect(result).toMatchObject({ url: null, want: 'site-mine00000000', idle: 1 });
  });

  it('uses the first server on a site without a list of its own, asking nobody', async () => {
    const result = await pick({});
    expect(result).toMatchObject({ url: DEV, want: null });
    expect(result.calls).toEqual(['/server/manifest.json']);
    expect((await pick({ '/server/manifest.json': { files: [] } })).url).toBe(DEV);
    expect((await pick({}, [])).url).toBeNull();
  });
});
