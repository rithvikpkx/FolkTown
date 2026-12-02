/**
 * Game server entry point: `node src/main.ts` in dev, `node server.mjs` on DanBot.
 *
 * Console commands (the DBH panel console writes to stdin): `status`, `rooms`, `drain`.
 */
import { join } from 'node:path';
import { createInterface } from 'node:readline';
import { ConfigError, loadConfig, loadDotEnv } from './config.ts';
import { createLogger } from './log.ts';
import { startServer } from './server.ts';
import { VERSION } from './version.ts';

const log = createLogger();
const SHUTDOWN_DEADLINE_MS = 5000;

const fromDotEnv = loadDotEnv(join(process.cwd(), '.env'));
let config: ReturnType<typeof loadConfig>;
try {
  config = loadConfig();
} catch (e) {
  if (e instanceof ConfigError) {
    log.error(e.message);
    process.exit(1);
  }
  throw e;
}

log.info(`FolkTown game server ${VERSION} on Node ${process.version}`);
if (fromDotEnv.length > 0) log.info(`settings from .env: ${fromDotEnv.join(', ')}`);
const server = await startServer(config, log);

let stopping = false;
async function shutdown(reason: string): Promise<void> {
  if (stopping) return;
  stopping = true;
  log.info(`draining (${reason})`);
  setTimeout(() => process.exit(0), SHUTDOWN_DEADLINE_MS).unref();
  await server.drain();
  log.info('drained; exiting');
  process.exit(0);
}

process.on('SIGTERM', () => void shutdown('SIGTERM'));
process.on('SIGINT', () => void shutdown('SIGINT'));

function status(): string {
  const mem = process.memoryUsage();
  const uptime = Math.round((Date.now() - server.startedAt) / 1000);
  return `version ${VERSION}, node ${process.version}, up ${uptime}s, rss ${Math.round(mem.rss / 1048576)} MB`;
}

createInterface({ input: process.stdin, terminal: false }).on('line', (line) => {
  const cmd = line.trim().toLowerCase();
  if (cmd === '') return;
  if (cmd === 'status') log.info(status());
  else if (cmd === 'rooms') {
    const rooms = server.describeRooms();
    log.info(rooms.length === 0 ? 'no rooms' : rooms.join('\n'));
  } else if (cmd === 'drain' || cmd === 'stop') void shutdown(`console ${cmd}`);
  else log.info(`unknown command "${cmd}"; try status, rooms or drain`);
});
