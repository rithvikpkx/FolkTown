import { mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { AWAY_TIMEOUT_MS, HELLO_TIMEOUT_MS } from '@folktown/shared/net';
import { describe, expect, it } from 'vitest';
import {
  ConfigError,
  DEFAULT_ORIGINS,
  DEFAULT_PORT,
  type Env,
  loadConfig,
  loadDotEnv,
  originAllowed,
} from '../src/config.ts';
import { clientIp, ipKey, parseAddressList } from '../src/ip.ts';

describe('loadConfig', () => {
  it('uses defaults for an empty environment', () => {
    const c = loadConfig({}, tmpdir());
    expect(c.port).toBe(DEFAULT_PORT);
    expect(c.host).toBe('0.0.0.0');
    expect(c.allowedOrigins).toEqual(DEFAULT_ORIGINS);
    expect(c.trustedProxies).toEqual([]);
    expect(c.metricsToken).toBe('');
    expect(c.botFill).toBe(8);
    expect(c.awayTimeoutMs).toBe(AWAY_TIMEOUT_MS);
    expect(c.helloTimeoutMs).toBe(HELLO_TIMEOUT_MS);
    expect(c.keepaliveMs).toBe(15_000);
    expect(c.clientBuilds).toEqual([]);
    expect(c.tlsCertFile).toBeNull();
    expect(c.tlsKeyFile).toBeNull();
    expect(c.maxConnections).toBe(200);
    expect(c.maxSocketsPerIp).toBe(48);
    expect(c.maxJoinsPerIp).toBe(32);
    expect(c.maxSeatsPerIp).toBe(32);
    expect(c.maxRooms).toBe(8);
    expect(c.maxRoomsPerIp).toBe(4);
    expect(c.maxPrivateRoomsPerIp).toBe(3);
    expect(c.publicRoomReserve).toBe(2);
    expect(c.defaultMode).toBe('tdm');
  });

  it('reads the room limits and the default mode', () => {
    const c = loadConfig({
      MAX_ROOMS_PER_IP: '0',
      MAX_PRIVATE_ROOMS_PER_IP: '0',
      PUBLIC_ROOM_RESERVE: '4',
      DEFAULT_MODE: ' FFA ',
    });
    expect(c.maxRoomsPerIp).toBe(0);
    expect(c.maxPrivateRoomsPerIp).toBe(0);
    expect(c.publicRoomReserve).toBe(4);
    expect(c.defaultMode).toBe('ffa');
    expect(loadConfig({ DEFAULT_MODE: 'tdm' }).defaultMode).toBe('tdm');
    expect(() => loadConfig({ DEFAULT_MODE: 'ctf' })).toThrow(ConfigError);
    expect(() => loadConfig({ MAX_ROOMS_PER_IP: '1001' })).toThrow(ConfigError);
    expect(() => loadConfig({ MAX_PRIVATE_ROOMS_PER_IP: '-1' })).toThrow(ConfigError);
    expect(() => loadConfig({ PUBLIC_ROOM_RESERVE: '1001' })).toThrow(ConfigError);
  });

  it('reads the per-address socket, join and seat limits', () => {
    const c = loadConfig({
      MAX_SOCKETS_PER_IP: '64',
      MAX_JOINS_PER_IP: ' 40 ',
      MAX_SEATS_PER_IP: '1',
    });
    expect(c.maxSocketsPerIp).toBe(64);
    expect(c.maxJoinsPerIp).toBe(40);
    expect(c.maxSeatsPerIp).toBe(1);
    expect(loadConfig({ MAX_SEATS_PER_IP: ' ' }).maxSeatsPerIp).toBe(32);
    expect(loadConfig({ MAX_SEATS_PER_IP: '10000' }).maxSeatsPerIp).toBe(10_000);
    for (const key of ['MAX_SOCKETS_PER_IP', 'MAX_JOINS_PER_IP', 'MAX_SEATS_PER_IP']) {
      expect(() => loadConfig({ [key]: '0' }), key).toThrow(ConfigError);
      expect(() => loadConfig({ [key]: '10001' }), key).toThrow(ConfigError);
      expect(() => loadConfig({ [key]: '2.5' }), key).toThrow(ConfigError);
    }
  });

  it('resolves TLS files against the base folder and needs both', () => {
    const c = loadConfig(
      { TLS_CERT_FILE: 'origin-cert.pem', TLS_KEY_FILE: '/etc/key.pem' },
      '/home/container',
    );
    expect(c.tlsCertFile).toBe('/home/container/origin-cert.pem');
    expect(c.tlsKeyFile).toBe('/etc/key.pem');
    expect(() => loadConfig({ TLS_CERT_FILE: 'a.pem' })).toThrow(ConfigError);
    expect(() => loadConfig({ TLS_KEY_FILE: 'a.pem', TLS_CERT_FILE: ' ' })).toThrow(ConfigError);
    expect(loadConfig({ COLLISION_DIR: 'bake' }, '/srv').collisionDir).toBe('/srv/bake');
  });

  it('keeps the state file next to the bundle; none from source unless STATE_FILE is set', () => {
    expect(loadConfig({}, '/srv').stateFile).toBe('/srv/rooms-state.json');
    expect(loadConfig({}, '/srv', { fromSource: true }).stateFile).toBeNull();
    expect(loadConfig({ STATE_FILE: '' }, '/srv').stateFile).toBeNull();
    expect(loadConfig({ STATE_FILE: '  ' }, '/srv').stateFile).toBeNull();
    expect(loadConfig({ STATE_FILE: ' state/rooms.json ' }, '/srv').stateFile).toBe(
      '/srv/state/rooms.json',
    );
    expect(loadConfig({ STATE_FILE: 'rooms.json' }, '/srv', { fromSource: true }).stateFile).toBe(
      '/srv/rooms.json',
    );
    expect(loadConfig({ STATE_FILE: '/data/rooms.json' }, '/srv').stateFile).toBe(
      '/data/rooms.json',
    );
  });

  it('saves the rooms every 5 s between drains unless STATE_SAVE_S says otherwise', () => {
    expect(loadConfig({}).stateSaveMs).toBe(5000);
    expect(loadConfig({ STATE_SAVE_S: ' ' }).stateSaveMs).toBe(5000);
    // 0: on drain only.
    expect(loadConfig({ STATE_SAVE_S: '0' }).stateSaveMs).toBe(0);
    expect(loadConfig({ STATE_SAVE_S: ' 12 ' }).stateSaveMs).toBe(12_000);
    expect(loadConfig({ STATE_SAVE_S: '60' }).stateSaveMs).toBe(60_000);
    expect(() => loadConfig({ STATE_SAVE_S: '61' })).toThrow(ConfigError);
    expect(() => loadConfig({ STATE_SAVE_S: '2.5' })).toThrow(ConfigError);
    expect(() => loadConfig({ STATE_SAVE_S: '-1' })).toThrow(ConfigError);
    expect(() => loadConfig({ STATE_SAVE_S: 'often' })).toThrow(ConfigError);
  });

  it('reads the away timeout and the accepted client builds', () => {
    const c = loadConfig({ AWAY_TIMEOUT_S: '300', CLIENT_BUILDS: 'abc1234, def5678-dirty' });
    expect(c.awayTimeoutMs).toBe(300_000);
    expect(c.clientBuilds).toEqual(['abc1234', 'def5678-dirty']);
    expect(() => loadConfig({ AWAY_TIMEOUT_S: '5' })).toThrow(ConfigError);
    expect(() => loadConfig({ CLIENT_BUILDS: 'bad build' })).toThrow(ConfigError);
  });

  it('shortens the hello and keepalive times for test scripts, within limits', () => {
    const c = loadConfig({ HELLO_TIMEOUT_S: '1', KEEPALIVE_S: '2' });
    expect(c.helloTimeoutMs).toBe(1000);
    expect(c.keepaliveMs).toBe(2000);
    expect(() => loadConfig({ HELLO_TIMEOUT_S: '0' })).toThrow(ConfigError);
    expect(() => loadConfig({ HELLO_TIMEOUT_S: '61' })).toThrow(ConfigError);
    expect(() => loadConfig({ KEEPALIVE_S: '0' })).toThrow(ConfigError);
    expect(() => loadConfig({ KEEPALIVE_S: '0.5' })).toThrow(ConfigError);
  });

  it("prefers Pterodactyl's SERVER_PORT over PORT", () => {
    expect(loadConfig({ PORT: '9000' }).port).toBe(9000);
    expect(loadConfig({ PORT: '9000', SERVER_PORT: '25565' }).port).toBe(25565);
  });

  it('rejects unusable values', () => {
    expect(() => loadConfig({ SERVER_PORT: 'abc' })).toThrow(ConfigError);
    expect(() => loadConfig({ SERVER_PORT: '70000' })).toThrow(ConfigError);
    expect(() => loadConfig({ BOT_FILL: '17' })).toThrow(ConfigError);
    expect(() => loadConfig({ ALLOWED_ORIGINS: 'folktown.rithvik.si' })).toThrow(ConfigError);
    expect(() => loadConfig({ TRUSTED_PROXIES: '10.0.0.0/33' })).toThrow(ConfigError);
    expect(() => loadConfig({ TRUSTED_PROXIES: 'proxy.example' })).toThrow(ConfigError);
  });

  it('splits lists and drops blanks', () => {
    const c = loadConfig({
      ALLOWED_ORIGINS: ' https://a.example , ,https://b.example:8443',
      TRUSTED_PROXIES: '10.0.0.0/8, 2001:db8::1',
    });
    expect(c.allowedOrigins).toEqual(['https://a.example', 'https://b.example:8443']);
    expect(c.trustedProxies).toEqual(['10.0.0.0/8', '2001:db8::1']);
  });

  it('finds collision files in the working directory first', () => {
    const dir = mkdtempSync(join(tmpdir(), 'ft-cfg-'));
    expect(loadConfig({}, dir).collisionDir).not.toBe(dir);
    writeFileSync(join(dir, 'collision.bin.gz'), '');
    expect(loadConfig({}, dir).collisionDir).toBe(dir);
    expect(loadConfig({ COLLISION_DIR: '/x' }, dir).collisionDir).toBe('/x');
  });
});

describe('loadDotEnv', () => {
  it('fills only keys that are not already set', () => {
    const dir = mkdtempSync(join(tmpdir(), 'ft-env-'));
    const file = join(dir, '.env');
    writeFileSync(file, 'METRICS_TOKEN=abc\nSERVER_PORT=1\n# comment\nBOT_FILL="4"\n');
    const env: Env = { SERVER_PORT: '2' };
    expect(loadDotEnv(file, env).sort()).toEqual(['BOT_FILL', 'METRICS_TOKEN']);
    expect(env).toEqual({ SERVER_PORT: '2', METRICS_TOKEN: 'abc', BOT_FILL: '4' });
  });

  it('ignores a missing file', () => {
    expect(loadDotEnv(join(tmpdir(), 'no-such-dir', '.env'), {})).toEqual([]);
  });
});

describe('originAllowed', () => {
  const allowed = ['https://folktown.rithvik.si', 'https://folktown-*.vercel.app'];

  it('allows listed origins and clients that send none', () => {
    expect(originAllowed('https://folktown.rithvik.si', allowed)).toBe(true);
    expect(originAllowed('HTTPS://FOLKTOWN.RITHVIK.SI', allowed)).toBe(true);
    expect(originAllowed(undefined, allowed)).toBe(true);
  });

  it('matches one label for each wildcard', () => {
    expect(originAllowed('https://folktown-git-multiplayer-x.vercel.app', allowed)).toBe(true);
    expect(originAllowed('https://folktown-a.b.vercel.app', allowed)).toBe(false);
    expect(originAllowed('https://evil.example/https://folktown-a.vercel.app', allowed)).toBe(
      false,
    );
  });

  it('refuses everything else', () => {
    expect(originAllowed('https://folktown.rithvik.si.evil.example', allowed)).toBe(false);
    expect(originAllowed('http://folktown.rithvik.si', allowed)).toBe(false);
    expect(originAllowed('null', allowed)).toBe(false);
  });
});

describe('clientIp', () => {
  const trusted = parseAddressList(['10.1.2.3', '173.245.48.0/20']);

  it('uses the socket address when the peer is not trusted', () => {
    expect(clientIp('203.0.113.9', '1.1.1.1', trusted)).toBe('203.0.113.9');
    expect(clientIp('::ffff:203.0.113.9', undefined, trusted)).toBe('203.0.113.9');
  });

  it('believes X-Forwarded-For from a trusted proxy', () => {
    expect(clientIp('10.1.2.3', '198.51.100.7', trusted)).toBe('198.51.100.7');
    expect(clientIp('::ffff:10.1.2.3', '198.51.100.7', trusted)).toBe('198.51.100.7');
  });

  it('takes the rightmost untrusted hop, so a client cannot prepend a fake one', () => {
    expect(clientIp('10.1.2.3', '6.6.6.6, 198.51.100.7, 173.245.48.5', trusted)).toBe(
      '198.51.100.7',
    );
    expect(clientIp('10.1.2.3', ['6.6.6.6', '198.51.100.7'], trusted)).toBe('198.51.100.7');
  });

  it('falls back sensibly on junk', () => {
    expect(clientIp('10.1.2.3', 'garbage', trusted)).toBe('10.1.2.3');
    expect(clientIp('10.1.2.3', '173.245.48.5', trusted)).toBe('173.245.48.5');
    expect(clientIp(undefined, undefined, trusted)).toBe('');
  });

  it('uses CF-Connecting-IP from a trusted peer when X-Forwarded-For is missing', () => {
    expect(clientIp('173.245.48.9', undefined, trusted, '198.51.100.8')).toBe('198.51.100.8');
    expect(clientIp('173.245.48.9', 'junk', trusted, ['2001:db8::8'])).toBe('2001:db8::8');
    expect(clientIp('173.245.48.9', '198.51.100.7', trusted, '198.51.100.8')).toBe('198.51.100.7');
    expect(clientIp('203.0.113.9', undefined, trusted, '198.51.100.8')).toBe('203.0.113.9');
    expect(clientIp('173.245.48.9', undefined, trusted, 'nonsense')).toBe('173.245.48.9');
  });
});

describe('ipKey', () => {
  it('keeps IPv4 addresses and groups IPv6 by /64', () => {
    expect(ipKey('198.51.100.7')).toBe('198.51.100.7');
    expect(ipKey('2001:db8:aa:bb:1:2:3:4')).toBe('2001:db8:aa:bb::/64');
    expect(ipKey('2001:db8:aa:bb::9')).toBe('2001:db8:aa:bb::/64');
    expect(ipKey('2001:db8::1')).toBe('2001:db8:0:0::/64');
    expect(ipKey('::1')).toBe('0:0:0:0::/64');
    expect(ipKey('64:ff9b::198.51.100.7')).toBe('64:ff9b:0:0::/64');
    expect(ipKey('fe80::1%eth0')).toBe('fe80:0:0:0::/64');
    expect(ipKey('')).toBe('');
  });
});
