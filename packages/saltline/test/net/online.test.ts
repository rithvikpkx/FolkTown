import { readFileSync } from 'node:fs';
import { gunzipSync, gzipSync } from 'node:zlib';
import { closeInfo } from '@folktown/shared/net';
import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  avatarUrl,
  buildId,
  closeError,
  fetchCampus,
  gunzip,
  isGzip,
  lagOptions,
  REFUSED_FLAGS,
  refusedFlag,
  serverUrl,
  sha256Hex,
  toJoinError,
} from '../../src/net/online.js';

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
  it('refuses flags that change the rules, the world or the clock', () => {
    expect(refusedFlag('?walk=1')).toBe('walk');
    expect(refusedFlag('?room=ABCD12&difficulty=easy')).toBe('difficulty');
    expect(refusedFlag('?show')).toBe('show');
    expect(REFUSED_FLAGS).toContain('bake');
  });

  it('allows the online and debug flags', () => {
    expect(refusedFlag('')).toBeNull();
    expect(refusedFlag('?room=ABCD12&server=ws://x&netdebug&lag=100&core=shared')).toBeNull();
  });
});

describe('serverUrl', () => {
  it('takes ?server= over the build setting', () => {
    expect(serverUrl('?server=ws://127.0.0.1:9141', 'wss://play.example/')).toBe(
      'ws://127.0.0.1:9141/',
    );
    expect(serverUrl('', 'wss://play.example/ws')).toBe('wss://play.example/ws');
  });

  it('accepts only ws: and wss: addresses', () => {
    expect(serverUrl('?server=http://127.0.0.1:9141', undefined)).toBeNull();
    expect(serverUrl('?server=not a url', undefined)).toBeNull();
    expect(serverUrl('', undefined)).toBeNull();
    expect(serverUrl('', '')).toBeNull();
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
