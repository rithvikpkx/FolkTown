import fs from 'node:fs';
import http from 'node:http';
import type { AddressInfo } from 'node:net';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
// @ts-expect-error plain ESM tool module
import { PREDEPLOY_STEPS, runPredeploySuite } from '../net/predeploy-suite.mjs';
// @ts-expect-error plain ESM tool module
import {
  checkHostCertificates,
  DEFAULT_CERT_HOSTS,
  probeServerHealthz,
  REPO_ROOT,
  readSiteCollisionWorldId,
  simulateAtomicReleaseRollout,
  verifyProductionClientConfig,
  WORLD_MISMATCH_CLOSE_CODE,
} from './ops-checks.mjs';

describe('T-0053 · HTTPS/WSS host check, server-before-site release workflow, <21d cert alert and predeploy gate', () => {
  describe('[cpu] V-OPS-001 · Production HTTPS/WSS client config and /healthz probe', () => {
    it('confirms every production WebSocket and asset URL uses https:// or wss:// on pre-launch or owned-domain hosts', () => {
      const repoCheck = verifyProductionClientConfig();
      expect(repoCheck.ok).toBe(true);
      expect(repoCheck.violations).toHaveLength(0);
      expect(repoCheck.checkedUrls.length).toBeGreaterThanOrEqual(13);

      // Post-launch owned domain support (`<domain>`, `play.<domain>`, `dev.<domain>`)
      const launchCheck = verifyProductionClientConfig({
        ownedDomain: 'folktown.gg',
        overrideUrls: [
          'https://folktown.gg',
          'https://folktown.gg/campus/hifi/collision.bin.gz',
          'wss://play.folktown.gg',
          'wss://dev.folktown.gg:2089',
        ],
      });
      expect(launchCheck.ok).toBe(true);

      // Rejects insecure `http://`, `ws://`, and unapproved third-party hosts
      const badHttp = verifyProductionClientConfig({
        overrideUrls: ['http://folktown.vercel.app/index.html'],
      });
      expect(badHttp.ok).toBe(false);
      expect(badHttp.violations[0]?.reason).toContain('Insecure protocol');

      const badWs = verifyProductionClientConfig({
        overrideUrls: ['ws://folktown.duckdns.org:8624'],
      });
      expect(badWs.ok).toBe(false);

      const badHost = verifyProductionClientConfig({
        overrideUrls: ['https://analytics-tracker.example.com/collect'],
      });
      expect(badHost.ok).toBe(false);
      expect(badHost.violations[0]?.reason).toContain('Unapproved host');
    });

    it('probes /healthz over loopback and validates HTTP 200 JSON payload and world ID parity', async () => {
      const siteWorld = readSiteCollisionWorldId();
      expect(siteWorld).toMatch(/^[0-9a-f]{64}$/);

      let mode: 'healthy' | 'draining' | 'malformed' = 'healthy';
      const server = http.createServer((req, res) => {
        if (req.url === '/healthz') {
          if (mode === 'draining') {
            res.writeHead(503, { 'content-type': 'application/json' });
            res.end(JSON.stringify({ ok: false, world: siteWorld }));
            return;
          }
          if (mode === 'malformed') {
            res.writeHead(200, { 'content-type': 'application/json' });
            res.end('{"not_valid_health": true}');
            return;
          }
          res.writeHead(200, { 'content-type': 'application/json' });
          res.end(
            JSON.stringify({
              ok: true,
              version: 'v0.1.0+abc1234',
              node: process.version,
              world: siteWorld,
              rooms: 2,
            }),
          );
          return;
        }
        res.writeHead(404).end();
      });

      await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', () => resolve()));
      try {
        const { port } = server.address() as AddressInfo;
        const wsAddr = `ws://127.0.0.1:${port}`;

        const okProbe = await probeServerHealthz(wsAddr, { expectedWorldId: siteWorld });
        expect(okProbe.ok).toBe(true);
        expect(okProbe.world).toBe(siteWorld);

        const wrongWorld = await probeServerHealthz(wsAddr, {
          expectedWorldId: '0'.repeat(64),
        });
        expect(wrongWorld.ok).toBe(false);
        expect(wrongWorld.reason).toContain('World mismatch');

        mode = 'draining';
        const drainingProbe = await probeServerHealthz(wsAddr);
        expect(drainingProbe.ok).toBe(false);
        expect(drainingProbe.status).toBe(503);

        mode = 'malformed';
        const malformedProbe = await probeServerHealthz(wsAddr);
        expect(malformedProbe.ok).toBe(false);
      } finally {
        await new Promise<void>((resolve) => server.close(() => resolve()));
      }
    });
  });

  describe('[cpu] V-OPS-007 · Server-before-site main workflow and zero-4003 bake rollout rehearsal', () => {
    it('verifies release-main.yml deploys live server before site and checks post-deploy world parity', () => {
      const workflowPath = path.join(REPO_ROOT, '.github/workflows/release-main.yml');
      const yaml = fs.readFileSync(workflowPath, 'utf8');

      expect(yaml).toContain('branches:\n      - main');
      const serverStepIdx = yaml.indexOf('deploy-danbot.mjs');
      const waitHealthIdx = yaml.indexOf('--wait-healthz');
      const siteStepIdx = yaml.indexOf('site-build.mjs');
      const parityStepIdx = yaml.indexOf('--verify-parity');

      expect(serverStepIdx).toBeGreaterThan(0);
      expect(waitHealthIdx).toBeGreaterThan(serverStepIdx);
      expect(siteStepIdx).toBeGreaterThan(waitHealthIdx);
      expect(parityStepIdx).toBeGreaterThan(siteStepIdx);
    });

    it('records zero 4003 closes during a server-before-site bake change rollout rehearsal', () => {
      const safeRollout = simulateAtomicReleaseRollout({
        oldWorldId: 'bake-old-aaaa',
        newWorldId: 'bake-new-bbbb',
        activeClients: 16,
        joiningClients: 24,
        serverFirst: true,
      });

      expect(safeRollout.ok).toBe(true);
      expect(safeRollout.close4003Count).toBe(0);
      expect(safeRollout.droppedActivePlayers).toBe(0);
      expect(safeRollout.finalServerWorldId).toBe('bake-new-bbbb');
      expect(safeRollout.finalSiteWorldId).toBe('bake-new-bbbb');

      // Contrast: site-before-server DOES trigger 4003 mismatches
      const unsafeRollout = simulateAtomicReleaseRollout({
        oldWorldId: 'bake-old-aaaa',
        newWorldId: 'bake-new-bbbb',
        activeClients: 16,
        joiningClients: 12,
        serverFirst: false,
      });
      expect(unsafeRollout.ok).toBe(false);
      expect(unsafeRollout.close4003Count).toBe(12);
      expect(unsafeRollout.events[0]?.closeCode).toBe(WORLD_MISMATCH_CLOSE_CODE);
    });
  });

  describe('[cpu] V-OPS-011 · Daily < 21-day TLS certificate expiry checker', () => {
    it('triggers an alert on a fake 20-day certificate and passes cleanly on >= 21-day certificates', async () => {
      const certWorkflowPath = path.join(REPO_ROOT, '.github/workflows/cert-check.yml');
      const certYaml = fs.readFileSync(certWorkflowPath, 'utf8');
      expect(certYaml).toContain('schedule:');
      expect(certYaml).toMatch(/cron:\s*['"]0 9 \* \* \*['"]/);
      expect(certYaml).toContain('--check-certs --min-days 21');

      const nowMs = Date.UTC(2026, 11, 7, 12, 0, 0);
      const dayMs = 86_400_000;

      // Fake 20-day certificate on folktown.duckdns.org triggers alert
      const firedAlerts: Array<{ host: string; daysRemaining: number }> = [];
      const expiringRes = await checkHostCertificates(DEFAULT_CERT_HOSTS, {
        nowMs,
        minDays: 21,
        onAlert: (a: { host: string; daysRemaining: number }) => firedAlerts.push(a),
        inspectCert: async (host: string) => ({
          host,
          validTo: new Date(
            nowMs + (host === 'folktown.duckdns.org' ? 20 : 60) * dayMs,
          ).toUTCString(),
        }),
      });

      expect(expiringRes.ok).toBe(false);
      expect(expiringRes.alerts).toHaveLength(1);
      expect(firedAlerts).toHaveLength(1);
      expect(firedAlerts[0]?.host).toBe('folktown.duckdns.org');
      expect(firedAlerts[0]?.daysRemaining).toBeCloseTo(20, 4);

      // Healthy 45-day certificates across all hosts produce 0 alerts
      const healthyRes = await checkHostCertificates(DEFAULT_CERT_HOSTS, {
        nowMs,
        minDays: 21,
        inspectCert: async (host: string) => ({
          host,
          validTo: new Date(nowMs + 45 * dayMs).toUTCString(),
        }),
      });
      expect(healthyRes.ok).toBe(true);
      expect(healthyRes.alerts).toHaveLength(0);
    });
  });

  describe('[cpu] V-NET-066 · Single-command 7-step network pre-deploy suite', () => {
    it('executes all 7 required network gates in order and fails whenever any sub-check fails', async () => {
      expect(PREDEPLOY_STEPS.map((s: { id: string }) => s.id)).toEqual([
        'bench',
        'abuse',
        'checks',
        'restart',
        'tabs',
        'soak',
        'golden_traces',
      ]);

      const executedOrder: string[] = [];
      const allPass = await runPredeploySuite({
        runner: async (step: { id: string }) => {
          executedOrder.push(step.id);
          return { exitCode: 0, durationMs: 5 };
        },
      });
      expect(allPass.ok).toBe(true);
      expect(allPass.failedStep).toBeNull();
      expect(executedOrder).toEqual([
        'bench',
        'abuse',
        'checks',
        'restart',
        'tabs',
        'soak',
        'golden_traces',
      ]);

      // Verify failing any one of the 7 steps fails the combined suite
      for (const targetFailStep of PREDEPLOY_STEPS) {
        const failedRun = await runPredeploySuite({
          runner: async (step: { id: string }) => ({
            exitCode: step.id === targetFailStep.id ? 1 : 0,
          }),
        });
        expect(failedRun.ok).toBe(false);
        expect(failedRun.failedStep).toBe(targetFailStep.id);
      }
    });
  });
});
