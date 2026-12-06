import { BlockList, isIP } from 'node:net';

/** Strips the IPv4-mapped IPv6 prefix, so `::ffff:1.2.3.4` and `1.2.3.4` count as one address. */
export function normalizeIp(ip: string): string {
  const lower = ip.trim().toLowerCase();
  return lower.startsWith('::ffff:') && isIP(lower.slice(7)) === 4 ? lower.slice(7) : lower;
}

/** Builds a matcher from addresses and CIDR ranges. Throws on a malformed entry. */
export function parseAddressList(entries: readonly string[]): BlockList {
  const list = new BlockList();
  for (const entry of entries) {
    const [addr = '', prefix, extra] = entry.split('/');
    const ip = normalizeIp(addr);
    const family = isIP(ip);
    if (family === 0 || extra !== undefined) {
      throw new Error(`"${entry}" is not an IP address or CIDR range`);
    }
    const type = family === 4 ? 'ipv4' : 'ipv6';
    if (prefix === undefined) {
      list.addAddress(ip, type);
      continue;
    }
    const bits = Number(prefix);
    const max = family === 4 ? 32 : 128;
    if (!/^\d+$/.test(prefix) || bits > max) throw new Error(`"${entry}" has a bad prefix length`);
    list.addSubnet(ip, bits, type);
  }
  return list;
}

function matches(list: BlockList, ip: string): boolean {
  const family = isIP(ip);
  return family !== 0 && list.check(ip, family === 4 ? 'ipv4' : 'ipv6');
}

function headerValue(value: string | string[] | undefined): string | undefined {
  return Array.isArray(value) ? value[0] : value;
}

/**
 * The client's address. Forwarding headers are believed only when the socket's peer is a trusted
 * proxy. Then `X-Forwarded-For` is read from the right, as nginx's `real_ip_recursive` reads it:
 * each proxy appends the peer it saw, so the first entry that isn't itself a trusted proxy is the
 * client, and whatever lies to its left may be the client's own invention. An entry that isn't a
 * bare address (`unknown`, `1.2.3.4:5678`) ends the walk at the nearest trusted proxy, since
 * nothing past it can be vouched for; when every entry is a trusted proxy, the leftmost is used.
 * Empty entries are skipped. When `X-Forwarded-For` holds no address at all, Cloudflare's
 * `CF-Connecting-IP` is used. Anyone else gets their socket address, so a client can't pick its
 * own address to dodge per-IP caps.
 */
export function clientIp(
  remote: string | undefined,
  forwardedFor: string | string[] | undefined,
  trusted: BlockList,
  cfConnectingIp?: string | string[],
): string {
  const peer = normalizeIp(remote ?? '');
  if (!matches(trusted, peer)) return peer;
  const hops = (Array.isArray(forwardedFor) ? forwardedFor.join(',') : (forwardedFor ?? ''))
    .split(',')
    .map(normalizeIp)
    .filter((h) => h !== '');
  if (hops.some((h) => isIP(h) !== 0)) {
    let nearest = peer;
    for (let i = hops.length - 1; i >= 0; i--) {
      const hop = hops[i] as string;
      if (isIP(hop) === 0) return nearest;
      if (!matches(trusted, hop)) return hop;
      nearest = hop;
    }
    return nearest;
  }
  const cf = normalizeIp(headerValue(cfConnectingIp) ?? '');
  return isIP(cf) !== 0 ? cf : peer;
}

/** The 16-bit groups of a valid IPv6 address (`isIP(ip) === 6`). */
function ipv6Groups(ip: string): number[] {
  let s = ip.split('%')[0] ?? '';
  const lastColon = s.lastIndexOf(':');
  const last = s.slice(lastColon + 1);
  if (last.includes('.')) {
    const [a = 0, b = 0, c = 0, d = 0] = last.split('.').map(Number);
    s = `${s.slice(0, lastColon + 1)}${((a << 8) | b).toString(16)}:${((c << 8) | d).toString(16)}`;
  }
  const [head = '', tail] = s.split('::');
  const parse = (part: string) => (part === '' ? [] : part.split(':').map((g) => parseInt(g, 16)));
  const front = parse(head);
  if (tail === undefined) return front;
  const back = parse(tail);
  return [...front, ...new Array<number>(8 - front.length - back.length).fill(0), ...back];
}

/**
 * The key per-address limits count under: an IPv4 address as it is, an IPv6 address by its /64
 * prefix, because one IPv6 host usually holds a whole /64. The address is normalized first, and an
 * IPv4-mapped address in any spelling (`::ffff:1.2.3.4`, `::FFFF:102:304`) counts as its IPv4
 * address, so one client can't hold two keys and mapped clients don't all share `0:0:0:0::/64`.
 */
export function ipKey(ip: string): string {
  const normal = normalizeIp(ip);
  if (isIP(normal) !== 6) return normal;
  const groups = ipv6Groups(normal);
  const [g5 = 0, g6 = 0, g7 = 0] = groups.slice(5);
  if (g5 === 0xffff && groups.slice(0, 5).every((g) => g === 0)) {
    return `${g6 >> 8}.${g6 & 255}.${g7 >> 8}.${g7 & 255}`;
  }
  return `${groups
    .slice(0, 4)
    .map((g) => g.toString(16))
    .join(':')}::/64`;
}
