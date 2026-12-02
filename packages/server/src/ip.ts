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
    const [addr = '', prefix] = entry.split('/');
    const ip = normalizeIp(addr);
    const family = isIP(ip);
    if (family === 0) throw new Error(`"${entry}" is not an IP address or CIDR range`);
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

/**
 * The client's address. `X-Forwarded-For` is believed only when the socket's peer is a trusted
 * proxy; then the rightmost entry that isn't itself a trusted proxy is the client. Anyone else
 * gets their socket address, so a client can't pick its own address to dodge per-IP caps.
 */
export function clientIp(
  remote: string | undefined,
  forwardedFor: string | string[] | undefined,
  trusted: BlockList,
): string {
  const peer = normalizeIp(remote ?? '');
  if (!matches(trusted, peer) || forwardedFor === undefined) return peer;
  const hops = (Array.isArray(forwardedFor) ? forwardedFor.join(',') : forwardedFor)
    .split(',')
    .map(normalizeIp)
    .filter((h) => isIP(h) !== 0);
  for (let i = hops.length - 1; i >= 0; i--) {
    const hop = hops[i] as string;
    if (!matches(trusted, hop)) return hop;
  }
  return hops[0] ?? peer;
}
