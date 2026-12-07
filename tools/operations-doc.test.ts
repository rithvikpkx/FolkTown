import { existsSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(HERE, '..');
const OPS_DOC = path.join(ROOT, 'docs/operations.md');
const TEST_SERVERS_JSON = path.join(ROOT, 'tools/net/test-servers.json');

function extractMarkdownTableRows(markdown: string, headingPattern: RegExp): string[][] {
  const match = headingPattern.exec(markdown);
  if (!match) return [];
  const after = markdown.slice(match.index + match[0].length);
  const nextHeading = after.search(/\n##\s+/);
  const section = nextHeading >= 0 ? after.slice(0, nextHeading) : after;
  const rows: string[][] = [];
  for (const rawLine of section.split('\n')) {
    const line = rawLine.trim();
    if (!line.startsWith('|') || !line.endsWith('|')) continue;
    const cells = line
      .slice(1, -1)
      .split('|')
      .map((c) => c.trim());
    // Skip header separator row |---|---|
    if (cells.every((c) => /^:?-{2,}:?$/.test(c))) continue;
    rows.push(cells);
  }
  return rows;
}

describe('docs/operations.md inventory, $0/mo cost ceiling, and runbook (V-OPS-003, V-OPS-004, V-OPS-020, V-OPS-023, V-OPS-026, V-DONE-018)', () => {
  it('exists and contains no leaked credentials or private keys', () => {
    expect(existsSync(OPS_DOC)).toBe(true);
    const md = readFileSync(OPS_DOC, 'utf8');
    expect(md).not.toMatch(/-----BEGIN [A-Z ]*PRIVATE KEY-----/);
    expect(md).not.toMatch(/ptlc_[A-Za-z0-9]{16,}/);
    expect(md).not.toMatch(/ptla_[A-Za-z0-9]{16,}/);
  });

  it('lists live, dev, and all t1–t10 test servers as separate DanBot instances and no other game host (V-OPS-003)', () => {
    const md = readFileSync(OPS_DOC, 'utf8');
    const testServers = JSON.parse(readFileSync(TEST_SERVERS_JSON, 'utf8')) as {
      servers: { slot: string; url: string; id: string }[];
    };

    const rows = extractMarkdownTableRows(md, /^##\s+Host Inventory\b.*$/m);
    expect(rows.length).toBeGreaterThanOrEqual(13); // header + live + dev + t1..t10
    const dataRows = rows.slice(1);
    expect(dataRows).toHaveLength(12); // live + dev + 10 test servers

    const seenSlots = new Set<string>();
    const seenServerIds = new Set<string>();
    const seenEndpoints = new Set<string>();

    for (const row of dataRows) {
      const [slotCell, providerCell, _nodeCell, idCell, endpointCell] = row;
      const slot = (slotCell ?? '').replace(/`/g, '');
      const provider = providerCell ?? '';
      const serverId = (idCell ?? '').replace(/`/g, '');
      const endpoint = (endpointCell ?? '').replace(/`/g, '');

      expect(provider, `slot ${slot} must run on DanBot Hosting`).toBe('DanBot Hosting');
      expect(seenSlots.has(slot), `duplicate slot ${slot}`).toBe(false);
      expect(seenServerIds.has(serverId), `duplicate DanBot server id ${serverId}`).toBe(false);
      expect(seenEndpoints.has(endpoint), `duplicate endpoint ${endpoint}`).toBe(false);
      expect(endpoint.startsWith('wss://'), `endpoint ${endpoint} must be wss://`).toBe(true);

      seenSlots.add(slot);
      seenServerIds.add(serverId);
      seenEndpoints.add(endpoint);
    }

    expect(seenSlots.has('live')).toBe(true);
    expect(seenServerIds.has('dbe1d5d3')).toBe(true);
    for (const s of testServers.servers) {
      expect(seenSlots.has(s.slot), `missing slot ${s.slot}`).toBe(true);
      expect(seenServerIds.has(s.id), `missing DanBot id ${s.id}`).toBe(true);
      expect(seenEndpoints.has(s.url), `missing endpoint ${s.url}`).toBe(true);
    }
  });

  it('lists every outside service with free/existing plan and $0.00/month pre-launch total (V-OPS-020, V-DONE-018)', () => {
    const md = readFileSync(OPS_DOC, 'utf8');
    const rows = extractMarkdownTableRows(md, /^##\s+Outside Services\b.*$/m);
    expect(rows.length).toBeGreaterThanOrEqual(9);
    const dataRows = rows.slice(1);

    for (const row of dataRows) {
      const [service, _purpose, plan, preLaunchCost] = row;
      // Every single service row (including Total) must be $0.00/month pre-launch
      expect(preLaunchCost, `service ${service} must cost $0.00/month pre-launch`).toContain(
        '$0.00/month',
      );
      // Plan must never be a paid subscription tier (Pro, Enterprise, Paid VPS, etc.)
      expect(plan, `service ${service} must not use a paid plan`).not.toMatch(
        /\b(Pro|Business|Enterprise|Paid|VPS)\b/i,
      );
    }

    const allServiceText = dataRows.map((r) => r[0] ?? '').join(' ');
    for (const expectedService of [
      'Vercel',
      'DanBot',
      'DuckDNS',
      "Let's Encrypt",
      'GitHub',
      'Open-Meteo',
      'Cloudflare',
      'Domain',
      'Total',
    ]) {
      expect(allServiceText).toContain(expectedService);
    }
  });

  it('documents all 10 required runbook procedures including both data.cs.purdue.edu accounts (V-OPS-023, V-OPS-004, V-OPS-026)', () => {
    const md = readFileSync(OPS_DOC, 'utf8');

    const requiredSections: [string, RegExp][] = [
      ['deploy', /^###\s+1\.\s+Deploy\b/m],
      ['roll back', /^###\s+2\.\s+Roll back\b/m],
      ['restart without loss', /^###\s+3\.\s+Restart without loss\b/m],
      [
        'add a second live DanBot server instance',
        /^###\s+4\.\s+Add a second live DanBot server instance\b/m,
      ],
      [
        'buy the domain at launch and move onto it',
        /^###\s+5\.\s+Buy the domain at launch and move onto it\b/m,
      ],
      ['rotate certificates and secrets', /^###\s+6\.\s+Rotate certificates and secrets\b/m],
      ['restore backups', /^###\s+7\.\s+Restore backups\b/m],
      ['moderate players', /^###\s+8\.\s+Moderate players\b/m],
      [
        'run the abuse, soak and perf suites',
        /^###\s+9\.\s+Run the abuse, soak and perf suites\b/m,
      ],
      [
        'manage agent sessions on both data accounts',
        /^###\s+10\.\s+Manage agent sessions on both data accounts\b/m,
      ],
    ];

    for (const [name, pattern] of requiredSections) {
      expect(pattern.test(md), `missing runbook section: ${name}`).toBe(true);
    }

    // Verify exact operational commands are present across the runbook
    expect(md).toContain('deploy-danbot.mjs');
    expect(md).toContain('vercel rollback');
    expect(md).toContain('pnpm net:restart');
    expect(md).toContain('VITE_GAME_SERVERS');
    expect(md).toContain('pnpm net:setup');
    expect(md).toContain('acme.sh --renew');
    expect(md).toContain('PRAGMA integrity_check');
    expect(md).toContain('/api/moderation/reports');
    expect(md).toContain('pnpm net:abuse');
    expect(md).toContain('pnpm net:soak');
    expect(md).toContain('pnpm verify:perf');

    // V-OPS-026: start, status, and stop commands documented for both Rithvik's and Ojas's data accounts
    expect(md).toMatch(/Account 1:.*Rithvik.*data\.cs\.purdue\.edu/);
    expect(md).toMatch(/Account 2:.*Ojas.*data\.cs\.purdue\.edu/);
    expect(md).toContain('tools/agyfleet/agyctl new');
    expect(md).toContain('tools/agyfleet/agyctl ls');
    expect(md).toContain('tools/agyfleet/agyctl stop');
    expect(md).toContain('Single-Account Failover');
  });
});
