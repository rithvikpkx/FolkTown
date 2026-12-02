import { mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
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
import { clientIp, parseAddressList } from '../src/ip.ts';

describe('loadConfig', () => {
  it('uses defaults for an empty environment', () => {
    const c = loadConfig({}, tmpdir());
    expect(c.port).toBe(DEFAULT_PORT);
    expect(c.host).toBe('0.0.0.0');
    expect(c.allowedOrigins).toEqual(DEFAULT_ORIGINS);
    expect(c.trustedProxies).toEqual([]);
    expect(c.metricsToken).toBe('');
    expect(c.botFill).toBe(8);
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
});
