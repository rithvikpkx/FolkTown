import { afterEach, describe, expect, it } from 'vitest';
import { loadConfig } from '../src/config.ts';
import { silentLogger } from '../src/log.ts';
import { type RunningServer, startServer } from '../src/server.ts';

let server: RunningServer | undefined;

afterEach(async () => {
  await server?.drain();
  server = undefined;
});

async function start(env: Record<string, string> = {}): Promise<RunningServer> {
  server = await startServer(
    loadConfig({ HOST: '127.0.0.1', SERVER_PORT: '0', ...env }),
    silentLogger,
  );
  return server;
}

describe('http endpoints', () => {
  it('answers /healthz with the version and counts', async () => {
    const s = await start();
    const res = await fetch(`http://127.0.0.1:${s.port}/healthz`);
    expect(res.status).toBe(200);
    expect(res.headers.get('cache-control')).toBe('no-store');
    const body = (await res.json()) as Record<string, unknown>;
    expect(body).toMatchObject({ ok: true, version: 'dev', node: process.version, rooms: 0 });
    expect(body.startedAt).toBe(s.startedAt);
  });

  it('hides /metrics without the right token', async () => {
    const s = await start({ METRICS_TOKEN: 'sesame' });
    const url = `http://127.0.0.1:${s.port}/metrics`;
    expect((await fetch(url)).status).toBe(404);
    expect((await fetch(url, { headers: { authorization: 'Bearer nope' } })).status).toBe(404);
    const ok = await fetch(url, { headers: { authorization: 'Bearer sesame' } });
    expect(ok.status).toBe(200);
    expect(await ok.json()).toHaveProperty('rssBytes');
  });

  it('keeps /metrics off when no token is set', async () => {
    const s = await start();
    const res = await fetch(`http://127.0.0.1:${s.port}/metrics`, {
      headers: { authorization: 'Bearer ' },
    });
    expect(res.status).toBe(404);
  });

  it('refuses other methods', async () => {
    const s = await start();
    expect((await fetch(`http://127.0.0.1:${s.port}/healthz`, { method: 'POST' })).status).toBe(
      405,
    );
  });
});
