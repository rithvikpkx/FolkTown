import { describe, expect, it } from 'vitest';
import { clientIp, ipKey, normalizeIp, parseAddressList } from '../src/ip.ts';

describe('normalizeIp', () => {
  it('trims, lower-cases and unwraps IPv4-mapped addresses', () => {
    expect(normalizeIp(' 198.51.100.7 ')).toBe('198.51.100.7');
    expect(normalizeIp('::ffff:198.51.100.7')).toBe('198.51.100.7');
    expect(normalizeIp('::FFFF:198.51.100.7')).toBe('198.51.100.7');
    expect(normalizeIp('2001:DB8::1')).toBe('2001:db8::1');
    expect(normalizeIp('::ffff:999.1.1.1')).toBe('::ffff:999.1.1.1');
    expect(normalizeIp('Unknown')).toBe('unknown');
    expect(normalizeIp('')).toBe('');
  });
});

describe('parseAddressList', () => {
  it('matches single addresses and CIDR ranges of both families', () => {
    const list = parseAddressList([
      '10.1.2.3',
      '173.245.48.0/20',
      '2001:db8::/32',
      '::ffff:192.0.2.1',
    ]);
    expect(list.check('10.1.2.3', 'ipv4')).toBe(true);
    expect(list.check('10.1.2.4', 'ipv4')).toBe(false);
    expect(list.check('173.245.63.255', 'ipv4')).toBe(true);
    expect(list.check('173.245.64.0', 'ipv4')).toBe(false);
    expect(list.check('2001:db8:ffff::1', 'ipv6')).toBe(true);
    expect(list.check('2001:db9::1', 'ipv6')).toBe(false);
    expect(list.check('192.0.2.1', 'ipv4')).toBe(true);
  });

  it('matches nothing when empty', () => {
    const list = parseAddressList([]);
    expect(list.check('10.1.2.3', 'ipv4')).toBe(false);
    expect(list.check('::1', 'ipv6')).toBe(false);
  });

  it('throws on a malformed entry', () => {
    for (const bad of [
      '',
      'proxy.example',
      '10.0.0.0/33',
      '2001:db8::/129',
      '10.0.0.0/',
      '10.0.0.0/8x',
      '10.0.0.0/-1',
      '10.0.0.0/8/8',
    ]) {
      expect(() => parseAddressList([bad]), bad).toThrow();
    }
  });
});

describe('clientIp', () => {
  const trusted = parseAddressList(['10.1.2.3', '173.245.48.0/20', '2001:db8:cf::/48']);

  it('uses the socket address, normalized, when the peer is not trusted', () => {
    expect(clientIp('203.0.113.9', '198.51.100.7', trusted, '198.51.100.8')).toBe('203.0.113.9');
    expect(clientIp('::ffff:203.0.113.9', undefined, trusted)).toBe('203.0.113.9');
    expect(clientIp('2001:DB8::9', '198.51.100.7', trusted)).toBe('2001:db8::9');
    expect(clientIp(undefined, undefined, trusted)).toBe('');
  });

  it('never reads headers when no proxy is trusted', () => {
    const none = parseAddressList([]);
    expect(clientIp('10.1.2.3', '198.51.100.7', none, '198.51.100.8')).toBe('10.1.2.3');
  });

  it('believes X-Forwarded-For from a trusted peer of either family', () => {
    expect(clientIp('10.1.2.3', '198.51.100.7', trusted)).toBe('198.51.100.7');
    expect(clientIp('::ffff:10.1.2.3', '198.51.100.7', trusted)).toBe('198.51.100.7');
    expect(clientIp('2001:db8:cf::5', '198.51.100.7', trusted)).toBe('198.51.100.7');
  });

  it('normalizes the hop it returns', () => {
    expect(clientIp('10.1.2.3', '2001:DB8:AA::1', trusted)).toBe('2001:db8:aa::1');
    expect(clientIp('10.1.2.3', '::ffff:198.51.100.7', trusted)).toBe('198.51.100.7');
  });

  it('takes the rightmost hop that is not a trusted proxy', () => {
    expect(clientIp('10.1.2.3', '6.6.6.6, 198.51.100.7, 173.245.48.5', trusted)).toBe(
      '198.51.100.7',
    );
    expect(clientIp('10.1.2.3', ['6.6.6.6, 198.51.100.7', '173.245.48.5'], trusted)).toBe(
      '198.51.100.7',
    );
    expect(clientIp('10.1.2.3', '6.6.6.6, 198.51.100.7, 2001:db8:cf::1', trusted)).toBe(
      '198.51.100.7',
    );
  });

  it('skips empty entries', () => {
    expect(clientIp('10.1.2.3', ' 198.51.100.7 ,, ', trusted)).toBe('198.51.100.7');
    expect(clientIp('10.1.2.3', ', 198.51.100.7', trusted)).toBe('198.51.100.7');
    expect(clientIp('10.1.2.3', ['', '198.51.100.7'], trusted)).toBe('198.51.100.7');
  });

  it('stops at an entry it cannot read, so the entries past it cannot pick the address', () => {
    // A proxy that appends ip:port or `unknown` must not let the client's own entries through.
    expect(clientIp('10.1.2.3', '6.6.6.6, 198.51.100.7:4711', trusted)).toBe('10.1.2.3');
    expect(clientIp('10.1.2.3', '6.6.6.6, unknown, 173.245.48.5', trusted)).toBe('173.245.48.5');
    expect(clientIp('10.1.2.3', '6.6.6.6, [2001:db8::1], 173.245.48.5', trusted)).toBe(
      '173.245.48.5',
    );
    // Junk left of the client is never reached.
    expect(clientIp('10.1.2.3', 'unknown, 198.51.100.7', trusted)).toBe('198.51.100.7');
  });

  it('uses the leftmost entry when every entry is a trusted proxy', () => {
    expect(clientIp('10.1.2.3', '173.245.48.5', trusted)).toBe('173.245.48.5');
    expect(clientIp('10.1.2.3', '173.245.48.5, 173.245.48.6', trusted)).toBe('173.245.48.5');
  });

  it('uses CF-Connecting-IP only when X-Forwarded-For holds no address', () => {
    expect(clientIp('173.245.48.9', undefined, trusted, '198.51.100.8')).toBe('198.51.100.8');
    expect(clientIp('173.245.48.9', 'unknown', trusted, '198.51.100.8')).toBe('198.51.100.8');
    expect(clientIp('173.245.48.9', ' , ', trusted, '198.51.100.8')).toBe('198.51.100.8');
    expect(clientIp('173.245.48.9', '198.51.100.7', trusted, '198.51.100.8')).toBe('198.51.100.7');
    expect(clientIp('173.245.48.9', undefined, trusted, ['198.51.100.8', '6.6.6.6'])).toBe(
      '198.51.100.8',
    );
    expect(clientIp('173.245.48.9', undefined, trusted, ' ::FFFF:198.51.100.8 ')).toBe(
      '198.51.100.8',
    );
  });

  it('falls back to the peer when no header holds an address', () => {
    expect(clientIp('173.245.48.9', '', trusted)).toBe('173.245.48.9');
    expect(clientIp('173.245.48.9', 'garbage', trusted, 'nonsense')).toBe('173.245.48.9');
    // Node joins a repeated header with commas, which is not one address.
    expect(clientIp('173.245.48.9', undefined, trusted, '198.51.100.8, 6.6.6.6')).toBe(
      '173.245.48.9',
    );
  });
});

describe('ipKey', () => {
  it('keeps an IPv4 address, normalized', () => {
    expect(ipKey('198.51.100.7')).toBe('198.51.100.7');
    expect(ipKey(' 198.51.100.7 ')).toBe('198.51.100.7');
  });

  it('counts an IPv4-mapped address as its IPv4 address, in any spelling', () => {
    expect(ipKey('::ffff:198.51.100.7')).toBe('198.51.100.7');
    expect(ipKey('::FFFF:198.51.100.7')).toBe('198.51.100.7');
    expect(ipKey('::ffff:c633:6407')).toBe('198.51.100.7');
    expect(ipKey('0:0:0:0:0:FFFF:C633:6407')).toBe('198.51.100.7');
    expect(ipKey('1::ffff:c633:6407')).toBe('1:0:0:0::/64');
  });

  it('groups IPv6 by /64 however the address is written', () => {
    expect(ipKey('2001:db8:aa:bb:1:2:3:4')).toBe('2001:db8:aa:bb::/64');
    expect(ipKey('2001:DB8:AA:BB::9')).toBe('2001:db8:aa:bb::/64');
    expect(ipKey('2001:0db8:00aa:00bb::1')).toBe('2001:db8:aa:bb::/64');
    expect(ipKey('2001:db8:aa:bb::1')).toBe(ipKey('2001:db8:aa:bb:ffff::2'));
    expect(ipKey('2001:db8:aa:bc::1')).not.toBe(ipKey('2001:db8:aa:bb::1'));
    expect(ipKey('fe80::1%eth0')).toBe('fe80:0:0:0::/64');
  });

  it('passes anything that is not an address through', () => {
    expect(ipKey('')).toBe('');
    expect(ipKey('unknown')).toBe('unknown');
  });
});
