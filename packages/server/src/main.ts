/**
 * Game server entry point: `node src/main.ts` in dev, `node server.mjs` on DanBot.
 *
 * Settings come from the environment, then `.env` in the bundle's folder (the working directory
 * when running from source), then defaults (config.ts). The collision world is loaded once,
 * before listening; missing or corrupt collision files stop the server.
 *
 * Console commands (the DanBot panel console writes to stdin): `status`, `rooms`, and `drain`
 * (or `stop`). SIGTERM and SIGINT drain too. Draining saves the rooms with people in them to the
 * state file (`STATE_FILE`), closes every socket with 1012, and the process exits within 5 s. The
 * next start, if it comes within 2 minutes, opens those rooms again and holds their seats, so the
 * players' tabs resume where they were. Between drains the autosave (statefile.ts) writes the same
 * file every `STATE_SAVE_S` while anyone is in a room, so a crash or a kill that skips the drain
 * loses only the last few seconds of play. From source the state file is off unless `STATE_FILE`
 * names one, so test runs leave no file in the repository.
 *
 * The bundle's banner (build.mjs) refuses Node older than 20.12 before any of this runs.
 */
import { existsSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { createInterface } from 'node:readline';
import { fileURLToPath } from 'node:url';
import { fillBots } from './bots.ts';
import { type Config, ConfigError, loadConfig, loadDotEnv } from './config.ts';
import { createLogger } from './log.ts';
import { createRoomFactory } from './room.ts';
import { hostInfo, hostInfoText } from './runtime.ts';
import { type RunningServer, startServer } from './server.ts';
import { type Autosave, startAutosave } from './statefile.ts';
import { VERSION } from './version.ts';
import { type LoadedWorld, loadCollisionWorld } from './world.ts';

const log = createLogger();
const SHUTDOWN_DEADLINE_MS = 5000;

const fromSource = import.meta.url.endsWith('.ts');
/** The bundle's own folder (`/home/container` on DanBot), or the working directory in dev. */
const baseDir = fromSource ? process.cwd() : dirname(fileURLToPath(import.meta.url));

log.info(`FolkTown game server ${VERSION} on Node ${process.version}`);
log.info(hostInfoText(hostInfo()));

const fromDotEnv = loadDotEnv(join(baseDir, '.env'));
let config: Config;
try {
  config = loadConfig(process.env, baseDir, { fromSource });
} catch (e) {
  if (e instanceof ConfigError) {
    log.error(e.message);
    process.exit(1);
  }
  throw e;
}
if (fromDotEnv.length > 0) log.info(`settings from .env: ${fromDotEnv.join(', ')}`);
log.info(
  `rooms: at most ${config.maxRooms} (${config.publicRoomReserve} kept for public; an address ` +
    `may create ${config.maxRoomsPerIp}, ${config.maxPrivateRoomsPerIp} of them private), ` +
    `default mode ${config.defaultMode}, bot fill ${config.botFill}`,
);
const stateFolderMissing = config.stateFile !== null && !existsSync(dirname(config.stateFile));
if (config.stateFile === null) log.info('state file off (STATE_FILE): a restart ends every match');
else if (stateFolderMissing) {
  log.warn(`state file ${config.stateFile}: its folder doesn't exist, so rooms can't be saved`);
} else if (config.stateSaveMs === 0) {
  log.info(`state file ${config.stateFile}: saved on drain only (STATE_SAVE_S=0)`);
} else {
  log.info(
    `state file ${config.stateFile}: saved on drain and every ${config.stateSaveMs / 1000} s ` +
      'while anyone is in a room',
  );
}

let world: LoadedWorld;
try {
  world = loadCollisionWorld(config.collisionDir);
} catch (e) {
  log.error(`collision world: ${(e as Error).message}`);
  log.error('set COLLISION_DIR to the folder holding collision.bin.gz and collision.json');
  process.exit(1);
}
log.info(
  `collision world ${world.hash.slice(0, 12)} (format ${world.version}, ` +
    `${world.counts.boxes} boxes, ${world.counts.prisms} prisms, ${world.counts.arenas} arenas) ` +
    `from ${world.dir}`,
);

// Rooms top themselves up with bots to BOT_FILL players while anyone holds a seat. Making the
// factory builds the bots' nav (about 0.5 s) now, before listening, not in a room's first tick.
const roomFactory = createRoomFactory({ world, fillBots });

let server: RunningServer;
try {
  server = await startServer(config, log, {
    roomFactory,
    worldHash: world.hash,
    stateFile: config.stateFile,
  });
} catch (e) {
  log.error(`could not start: ${(e as Error).message}`);
  process.exit(1);
}

// Between drains, the rooms with people in them are saved every STATE_SAVE_S (and within a second
// of a seat changing), so the next process restores them after a crash or a kill too. Not when the
// state file's folder was missing at start: every write would fail.
const autosave: Autosave | null =
  config.stateFile !== null && config.stateSaveMs > 0 && !stateFolderMissing
    ? startAutosave({
        file: config.stateFile,
        save: (periodic) => server.rooms.save({ periodic }),
        world: world.hash,
        version: VERSION,
        intervalMs: config.stateSaveMs,
        log,
      })
    : null;

let stopping = false;
async function shutdown(reason: string): Promise<void> {
  if (stopping) return;
  stopping = true;
  log.info(`draining (${reason})`);
  setTimeout(() => {
    log.warn('drain deadline passed; exiting');
    process.exit(0);
  }, SHUTDOWN_DEADLINE_MS).unref();
  // The autosave stops first, so its last write can't land after the drain's.
  await autosave?.stop();
  await server.drain();
  log.info('drained; exiting');
  process.exit(0);
}

process.on('SIGTERM', () => void shutdown('SIGTERM'));
process.on('SIGINT', () => void shutdown('SIGINT'));

createInterface({ input: process.stdin, terminal: false }).on('line', (line) => {
  const cmd = line.trim().toLowerCase();
  if (cmd === '') return;
  if (cmd === 'status') {
    log.info(server.status());
    if (autosave !== null) log.info(autosave.describe());
  } else if (cmd === 'rooms') {
    const rooms = server.describeRooms();
    log.info(rooms.length === 0 ? 'no rooms' : rooms.join('\n'));
  } else if (cmd === 'drain' || cmd === 'stop') void shutdown(`console ${cmd}`);
  else log.info(`unknown command "${cmd}"; try status, rooms or drain`);
});
