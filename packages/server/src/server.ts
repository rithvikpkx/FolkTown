import { timingSafeEqual } from 'node:crypto';
import { createServer, type IncomingMessage, type ServerResponse } from 'node:http';
import type { AddressInfo } from 'node:net';
import type { Config } from './config.ts';
import type { Logger } from './log.ts';
import { VERSION } from './version.ts';

/** A started game server. */
export interface RunningServer {
  readonly port: number;
  readonly startedAt: number;
  /** One line per room, for the `rooms` console command. */
  describeRooms(): string[];
  /** Stops new joins, closes every socket with 1012 and stops listening. */
  drain(): Promise<void>;
}

function sendJson(res: ServerResponse, status: number, body: unknown): void {
  const text = JSON.stringify(body);
  res.writeHead(status, {
    'content-type': 'application/json; charset=utf-8',
    'cache-control': 'no-store',
    'content-length': Buffer.byteLength(text),
  });
  res.end(text);
}

function bearerMatches(req: IncomingMessage, token: string): boolean {
  if (token === '') return false;
  const header = req.headers.authorization ?? '';
  const given = Buffer.from(header.startsWith('Bearer ') ? header.slice(7) : '');
  const want = Buffer.from(token);
  return given.length === want.length && timingSafeEqual(given, want);
}

/** Starts the HTTP server (and, from M3, the WebSocket rooms) and resolves once it's listening. */
export async function startServer(config: Config, log: Logger): Promise<RunningServer> {
  const startedAt = Date.now();
  let draining = false;

  const stats = () => ({ rooms: 0, players: 0 });

  const http = createServer((req, res) => {
    const path = (req.url ?? '/').split('?')[0];
    if (req.method !== 'GET' && req.method !== 'HEAD') {
      res.writeHead(405, { allow: 'GET, HEAD' }).end();
      return;
    }
    if (path === '/healthz') {
      sendJson(res, draining ? 503 : 200, {
        ok: !draining,
        version: VERSION,
        node: process.version,
        startedAt,
        ...stats(),
      });
      return;
    }
    if (path === '/metrics') {
      if (!bearerMatches(req, config.metricsToken)) {
        res.writeHead(404).end();
        return;
      }
      const mem = process.memoryUsage();
      sendJson(res, 200, {
        version: VERSION,
        uptimeS: Math.round((Date.now() - startedAt) / 1000),
        rssBytes: mem.rss,
        heapUsedBytes: mem.heapUsed,
        ...stats(),
      });
      return;
    }
    res
      .writeHead(404, { 'content-type': 'text/plain; charset=utf-8' })
      .end('FolkTown game server\n');
  });

  await new Promise<void>((resolve, reject) => {
    http.once('error', reject);
    http.listen(config.port, config.host, () => {
      http.off('error', reject);
      resolve();
    });
  });
  const port = (http.address() as AddressInfo).port;
  log.info(`listening on ${config.host}:${port}`);

  return {
    port,
    startedAt,
    describeRooms: () => [],
    async drain() {
      if (draining) return;
      draining = true;
      http.closeIdleConnections();
      await new Promise<void>((resolve) => http.close(() => resolve()));
    },
  };
}
