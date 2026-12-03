import { readFileSync } from 'node:fs';
import { gunzipSync, gzipSync } from 'node:zlib';
import { NetClient } from '@folktown/netcode';
import { closeInfo } from '@folktown/shared/net';
import { createWorld } from '@folktown/sim/saltline';
import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  avatarUrl,
  buildId,
  closeError,
  fetchCampus,
  forgetRoom,
  gunzip,
  isGzip,
  isLoopback,
  lagOptions,
  REFUSED_FLAGS,
  refusedFlag,
  resumeFor,
  serverParam,
  serverUrl,
  sha256Hex,
  toJoinError,
  tokenOnClose,
  tokenToForget,
  worldRefusal,
} from '../../src/net/online.js';
import { saveResume } from '../../src/net/resume-store.js';

const HIFI = new URL('../../public/campus/hifi/', import.meta.url);
const CAMPUS_BAD = 'The campus data failed its check. Reload the page and try again.';

/** A fetch that serves `files` by name and 404s the rest. */
function fakeFetch(files) {
  const calls = [];
  const get = async (url) => {
    calls.push(url);
    const name = String(url).split('/').pop();
    if (!(name in files)) return new Response('missing', { status: 404 });
    const body = files[name];
    return new Response(typeof body === 'string' ? body : new Uint8Array(body));
  };
  get.calls = calls;
  return get;
}

afterEach(() => {
  vi.restoreAllMocks();
});

describe('refusedFlag', () => {
  it('refuses flags that change the rules, the world or the clock, as written', () => {
    expect(refusedFlag('?walk=1')).toBe('?walk');
    expect(refusedFlag('?room=ABCD12&difficulty=easy')).toBe('?difficulty');
    expect(refusedFlag('?show')).toBe('?show');
    expect(refusedFlag('?level=harbour')).toBe('?level');
    expect(REFUSED_FLAGS).toContain('bake');
  });

  it('refuses the bench, from the query or the hash', () => {
    expect(refusedFlag('?bench=1')).toBe('?bench');
    expect(refusedFlag('', '#bench')).toBe('#bench');
    expect(refusedFlag('?room=ABCD12', '#bench')).toBe('#bench');
    expect(refusedFlag('?room=ABCD12', '#other')).toBeNull();
  });

  it('allows the online and debug flags', () => {
    expect(refusedFlag('')).toBeNull();
    expect(refusedFlag('?room=ABCD12&server=ws://x&netdebug&lag=100&core=shared')).toBeNull();
  });
});

describe('worldRefusal', () => {
  const campus = (params = {}, extra = {}) => ({ params, level: { hifi: {} }, ...extra });

  it('passes the full hifi campus', () => {
    expect(worldRefusal(campus())).toBeNull();
    expect(worldRefusal(campus({ zone: 'hifi-campus', seed: '7', core: 'shared' }))).toBeNull();
  });

  it('refuses walk mode, including a walk-only build that sets it without the address', () => {
    expect(worldRefusal(campus({ walk: '1' }))).toBe('Online play is off in walk mode.');
  });

  it('refuses any other world: what the collision bake would refuse', () => {
    const refused = [
      campus({ level: 'harbour' }),
      { params: { level: 'harbour' }, level: { name: 'harbour' } },
      campus({ zone: 'lawson' }),
      campus({ massing: '0' }),
      campus({ hot: 'pmu' }),
      campus({ stubs: '1' }),
      campus({ arena: 'free' }),
      campus({}, { showcase: 'armory' }),
      { params: {}, level: { stub: true, hifi: {} } },
      { params: {}, level: {} },
      { params: {} },
      {},
      undefined,
    ];
    for (const G of refused) expect(worldRefusal(G)).toMatch(/only on the full campus/);
  });
});

describe('isLoopback', () => {
  it('knows this machine by name, IPv4 and IPv6', () => {
    for (const host of ['localhost', 'LOCALHOST', '127.0.0.1', '[::1]', '::1']) {
      expect(isLoopback(host)).toBe(true);
    }
    for (const host of ['', 'folktown.vercel.app', '127.0.0.2', '0.0.0.0', 'localhost.evil.test']) {
      expect(isLoopback(host)).toBe(false);
    }
  });
});

describe('serverParam', () => {
  const SITE = { host: 'folktown-git-multiplayer.vercel.app' };

  it('ignores ?server= for another machine on the site itself', () => {
    expect(serverParam('?server=wss://elsewhere.example/', SITE)).toBeNull();
    for (const raw of [
      'ws://127.0.0.1.elsewhere.example/',
      'ws://localhost.elsewhere.example/',
      'ws://127.0.0.1@elsewhere.example/',
      'ws://elsewhere.example/?h=127.0.0.1',
      'not a url',
    ]) {
      expect(serverParam(`?server=${encodeURIComponent(raw)}`, SITE)).toBeNull();
    }
  });

  it('honours ?server= for a server on this machine', () => {
    for (const raw of ['ws://127.0.0.1:9141', 'ws://localhost:9141', 'ws://[::1]:9141']) {
      expect(serverParam(`?server=${encodeURIComponent(raw)}`, SITE)).toBe(raw);
    }
  });

  it('honours any ?server= on a page served from this machine, or in a dev build', () => {
    const live = 'wss://folktown.duckdns.org:8624';
    for (const host of ['127.0.0.1', 'localhost', '[::1]']) {
      expect(serverParam(`?server=${live}`, { host })).toBe(live);
    }
    expect(serverParam(`?server=${live}`, { ...SITE, dev: true })).toBe(live);
    expect(serverParam('', { host: '127.0.0.1' })).toBeNull();
    expect(serverParam('?server=', { host: '127.0.0.1' })).toBeNull();
  });
});

describe('serverUrl', () => {
  it('takes an allowed ?server= over the build setting', () => {
    expect(serverUrl('?server=ws://127.0.0.1:9141', 'wss://play.example/')).toBe(
      'ws://127.0.0.1:9141/',
    );
    expect(serverUrl('', 'wss://play.example/ws')).toBe('wss://play.example/ws');
    expect(
      serverUrl('?server=wss://folktown.duckdns.org:8624', 'wss://play.example/ws', {
        host: '127.0.0.1',
      }),
    ).toBe('wss://folktown.duckdns.org:8624/');
  });

  it("uses the build's server when ?server= isn't allowed here", () => {
    const site = { host: 'folktown-git-multiplayer.vercel.app' };
    expect(serverUrl('?server=wss://elsewhere.example/', 'wss://play.example/ws', site)).toBe(
      'wss://play.example/ws',
    );
    expect(serverUrl('?server=wss://elsewhere.example/', undefined, site)).toBeNull();
  });

  it('accepts only ws: and wss: addresses', () => {
    expect(serverUrl('?server=http://127.0.0.1:9141', undefined)).toBeNull();
    expect(serverUrl('?server=not a url', undefined)).toBeNull();
    expect(serverUrl('', undefined)).toBeNull();
    expect(serverUrl('', '')).toBeNull();
    expect(
      serverUrl('?server=http://example.test/', 'wss://play.example/', { dev: true }),
    ).toBeNull();
  });
});

describe('buildId', () => {
  it('passes a valid id and falls back to dev', () => {
    expect(buildId('2026.12.02+abc-1')).toBe('2026.12.02+abc-1');
    expect(buildId(undefined)).toBe('dev');
    expect(buildId('')).toBe('dev');
    expect(buildId('has space')).toBe('dev');
    expect(buildId('x'.repeat(65))).toBe('dev');
  });
});

describe('avatarUrl', () => {
  const base = 'https://folktown.example/index.html?room=ABCD12';

  it('takes ?avatar= only from this site', () => {
    expect(avatarUrl('?avatar=/avatars/a.glb', undefined, base)).toBe(
      'https://folktown.example/avatars/a.glb',
    );
    expect(avatarUrl('?avatar=https://elsewhere.example/a.glb', undefined, base)).toBeNull();
    expect(avatarUrl('?avatar=https://elsewhere.example/a.glb', '/b.glb', base)).toBe('/b.glb');
  });

  it('falls back to the build setting, then to the procedural rig', () => {
    expect(avatarUrl('', '/avatars/b.glb', base)).toBe('/avatars/b.glb');
    expect(avatarUrl('', undefined, base)).toBeNull();
  });
});

describe('lagOptions', () => {
  it('reads ?lag= and ?jitter= in ms, capped', () => {
    expect(lagOptions('?lag=150&jitter=40')).toEqual({ rttMs: 150, jitterMs: 40 });
    expect(lagOptions('?lag=9000&jitter=5000')).toEqual({ rttMs: 2000, jitterMs: 1000 });
    expect(lagOptions('?lag=80&jitter=-5')).toEqual({ rttMs: 80, jitterMs: 0 });
  });

  it('is off without a usable ?lag=', () => {
    expect(lagOptions('')).toBeNull();
    expect(lagOptions('?jitter=40')).toBeNull();
    expect(lagOptions('?lag=soon')).toBeNull();
    expect(lagOptions('?lag=-1')).toBeNull();
  });
});

describe('gzip and hashing', () => {
  it('spots gzip and unzips it', async () => {
    const text = new TextEncoder().encode('saltline '.repeat(200));
    const zipped = new Uint8Array(gzipSync(text));
    expect(isGzip(zipped)).toBe(true);
    expect(isGzip(text)).toBe(false);
    expect(isGzip(new Uint8Array([0x1f]))).toBe(false);
    expect(await gunzip(zipped)).toEqual(text);
  });

  it('hashes with SHA-256, or gives null without crypto.subtle', async () => {
    const abc = new TextEncoder().encode('abc');
    expect(await sha256Hex(abc)).toBe(
      'ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad',
    );
    expect(await sha256Hex(abc, null)).toBeNull();
  });
});

describe('fetchCampus', () => {
  const zipped = readFileSync(new URL('collision.bin.gz', HIFI));
  const meta = JSON.parse(readFileSync(new URL('collision.json', HIFI), 'utf8'));

  it('loads the campus bake and checks it against collision.json', async () => {
    const get = fakeFetch({ 'collision.json': JSON.stringify(meta), 'collision.bin.gz': zipped });
    const { world, hash } = await fetchCampus('/campus/hifi/', { fetch: get });
    expect(hash).toBe(meta.sha256.toLowerCase());
    expect(typeof world.moveCapsule).toBe('function');
    expect(get.calls).toEqual(['/campus/hifi/collision.json', '/campus/hifi/collision.bin.gz']);
  });

  it('takes bytes a server already unzipped', async () => {
    const raw = gunzipSync(zipped);
    const get = fakeFetch({ 'collision.json': JSON.stringify(meta), 'collision.bin.gz': raw });
    const { hash } = await fetchCampus('/c/', { fetch: get });
    expect(hash).toBe(meta.sha256.toLowerCase());
  });

  it('refuses a bake whose hash does not match', async () => {
    vi.spyOn(console, 'warn').mockImplementation(() => {});
    const get = fakeFetch({
      'collision.json': JSON.stringify({ ...meta, sha256: '0'.repeat(64) }),
      'collision.bin.gz': zipped,
    });
    await expect(fetchCampus('/c/', { fetch: get })).rejects.toEqual({
      code: 0,
      message: CAMPUS_BAD,
      reason: '',
    });
  });

  it('refuses collision.json without a hash', async () => {
    vi.spyOn(console, 'warn').mockImplementation(() => {});
    const get = fakeFetch({ 'collision.json': '{}', 'collision.bin.gz': zipped });
    await expect(fetchCampus('/c/', { fetch: get })).rejects.toEqual({
      code: 0,
      message: CAMPUS_BAD,
      reason: '',
    });
  });

  it('reports a failed download as a join error', async () => {
    vi.spyOn(console, 'warn').mockImplementation(() => {});
    const get = fakeFetch({ 'collision.json': JSON.stringify(meta) });
    await expect(fetchCampus('/c/', { fetch: get })).rejects.toMatchObject({
      code: 0,
      message: expect.stringMatching(/campus data/),
    });
    const offline = async () => {
      throw new TypeError('Failed to fetch');
    };
    await expect(fetchCampus('/c/', { fetch: offline })).rejects.toMatchObject({ code: 0 });
  });
});

describe('join errors', () => {
  it('carry the close code, its message and the server reason', () => {
    expect(closeError(4008, 'private room limit')).toEqual({
      code: 4008,
      message: closeInfo(4008).message,
      reason: 'private room limit',
    });
    expect(closeError(1006, undefined)).toEqual({
      code: 1006,
      message: closeInfo(1006).message,
      reason: '',
    });
  });

  it('reach the lobby as plain JoinErrors, anything else as a generic failure', () => {
    const err = { code: 4008, message: 'm', reason: 'room limit', extra: 1 };
    expect(toJoinError(err)).toEqual({ code: 4008, message: 'm', reason: 'room limit' });
    expect(toJoinError({ code: 0, message: 'm' })).toEqual({ code: 0, message: 'm', reason: '' });
    const log = vi.spyOn(console, 'error').mockImplementation(() => {});
    expect(toJoinError(new Error('boom'))).toMatchObject({ code: 0, reason: '' });
    expect(log).toHaveBeenCalledTimes(1);
  });
});

describe('forgetRoom', () => {
  it('makes the next resume ask for the join the visit started with, without a token', () => {
    const sent = [];
    const transport = () => ({
      send: (data) => sent.push(String(data)),
      onMessage() {},
      onClose() {},
      close() {},
      bufferedAmount: 0,
    });
    const client = new NetClient({
      transport: transport(),
      hello: {
        name: 'Tester',
        join: { kind: 'quick', mode: 'tdm' },
        build: 'dev',
        world: 'ebf3533d',
      },
      world: createWorld(),
      input: () => {},
      now: () => 0,
    });
    const hello = () => JSON.parse(sent.at(-1));
    expect(hello()).toMatchObject({
      t: 'hello',
      join: { kind: 'quick', mode: 'tdm' },
      resume: null,
    });

    // After a welcome the client knows its room and holds a token: a resume asks for that seat.
    client.room = 'ABC234';
    client.resumeToken = 'tokentokentoken1';
    client.resume(transport());
    expect(hello()).toMatchObject({
      join: { kind: 'room', code: 'ABC234' },
      resume: 'tokentokentoken1',
    });

    // The room is gone: Quick Play again, with the same mode.
    forgetRoom(client);
    client.resume(transport());
    expect(hello()).toMatchObject({ join: { kind: 'quick', mode: 'tdm' }, resume: null });
    expect(client.room).toBe('');
    expect(sent).toHaveLength(3);
  });
});

describe('stored resume tokens', () => {
  const server = 'wss://game.example:8624';
  const join = { kind: 'room', code: 'ABC234' } as const;

  /** A Map-backed localStorage, for the real store (resume-store.js). */
  function stubStorage() {
    const map = new Map<string, string>();
    vi.stubGlobal('localStorage', {
      get length() {
        return map.size;
      },
      key: (i: number) => [...map.keys()][i] ?? null,
      getItem: (k: string) => map.get(k) ?? null,
      setItem: (k: string, v: string) => void map.set(k, String(v)),
      removeItem: (k: string) => void map.delete(k),
    });
  }

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("go with a join by room code (the room's newest), not with Quick Play or Create", () => {
    const load = vi.fn((_server, room) => (room === 'ABC234' ? 'tokentokentoken1' : null));
    const token = resumeFor(join, server, 'Sam', load);
    expect(token).toBe('tokentokentoken1');
    expect(load).toHaveBeenCalledWith(server, 'ABC234', 'Sam');
    expect(resumeFor({ kind: 'room', code: 'XYZ789' }, server, 'Sam', load)).toBeNull();
    load.mockClear();
    expect(resumeFor({ kind: 'quick', mode: 'tdm' }, server, 'Sam', load)).toBeNull();
    const create = { kind: 'create', private: true, mode: 'ffa' } as const;
    expect(resumeFor(create, server, 'Sam', load)).toBeNull();
    expect(resumeFor(undefined, server, 'Sam', load)).toBeNull();
    expect(load).not.toHaveBeenCalled();
  });

  it('go only under the name they were filed with: another name joins as a new player', () => {
    stubStorage();
    expect(saveResume(server, 'ABC234', 'tokentokentoken1', 'Sam')).toBe(true);
    // The same name takes the seat over (or claims the held seat on a reload); another doesn't.
    expect(resumeFor(join, server, 'Sam')).toBe('tokentokentoken1');
    expect(resumeFor(join, server, 'Alex')).toBeNull();
    expect(resumeFor(join, server, 'sam')).toBeNull();
    // The entry outlives a join under another name: Sam's reload still resumes.
    expect(resumeFor(join, server, 'Sam')).toBe('tokentokentoken1');
  });

  it("after a takeover, a join by code under the same name sends the newer tab's token", () => {
    stubStorage();
    saveResume(server, 'ABC234', 'tokenOfTabAAAAAA', 'Sam'); // tab A's welcome
    saveResume(server, 'ABC234', 'tokenOfTabBBBBBB', 'Sam'); // tab B's: it took the seat over
    // A's reconnect is refused with 4001 before any welcome: nothing is cleared, nothing saved.
    expect(tokenOnClose(4001)).toBeNull();
    // A opens the room again (Back to title, then the link): B's token, a normal takeover.
    expect(resumeFor(join, server, 'Sam')).toBe('tokenOfTabBBBBBB');
  });

  it('are forgotten when the room or the seat is gone, and kept when another tab took over', () => {
    expect(tokenOnClose(4005)).toBe('clear');
    expect(tokenOnClose(4006)).toBe('clear-own');
    for (const code of [4001, 1000, 1006, 1012, 4002, 4003, 4004]) {
      expect(tokenOnClose(code)).toBeNull();
    }
  });

  it('are forgotten on leaving only while the link is up, when leave frees the seat', () => {
    const token = 'tokentokentoken1';
    expect(tokenToForget({ phase: 'joined', resumeToken: token })).toBe(token);
    // Down for a resume, or closed for a reload: the server holds the seat for the token.
    expect(tokenToForget({ phase: 'connecting', resumeToken: token })).toBeNull();
    expect(tokenToForget({ phase: 'closed', resumeToken: token })).toBeNull();
    expect(tokenToForget({ phase: 'joined', resumeToken: null })).toBeNull();
    expect(tokenToForget(null)).toBeNull();
  });
});
