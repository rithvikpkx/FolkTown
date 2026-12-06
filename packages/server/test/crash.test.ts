/**
 * Crashes, end to end: real server processes (src/main.ts) on a synthetic bake, killed with
 * SIGKILL, so no drain runs, then started again on the same state file. While anyone is in a room
 * the autosave (`STATE_SAVE_S`) keeps that file up to date, so the rooms come back as they do
 * after a drain. A restored room that nobody comes back to isn't saved again, the file goes once
 * everyone has left, and a drain still saves as before.
 */
import { type ChildProcess, spawn } from 'node:child_process';
import {
  existsSync,
  mkdtempSync,
  readdirSync,
  readFileSync,
  realpathSync,
  rmSync,
  statSync,
} from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { createInterface } from 'node:readline';
import { setTimeout as sleep } from 'node:timers/promises';
import { fileURLToPath } from 'node:url';
import {
  CloseCode,
  PROTOCOL_VERSION,
  parseServerMessage,
  type WelcomeMessage,
} from '@folktown/shared/net';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { WebSocket } from 'ws';
import type { SavedRooms } from '../src/contracts.ts';
import {
  type BakeDir,
  type SyntheticBake,
  writeSyntheticBakeDir,
} from './helpers/synthetic-bake.ts';

const MAIN = fileURLToPath(new URL('../src/main.ts', import.meta.url));
const ORIGIN = 'http://localhost:5173';
/** A server takes a second or so to start from source; this leaves room for a busy machine. */
const START_MS = 20_000;
/** The autosave looks at the rooms every second, so a seat change is on disk within about that. */
const SAVE_MS = 5000;
const LISTENING = /listening on 127\.0\.0\.1:(\d+)/;

interface Server {
  readonly child: ChildProcess;
  /** Its stdout and stderr lines: `<ISO> msg`, `<ISO> WARN msg` or `<ISO> ERROR msg`. */
  readonly lines: string[];
  readonly port: number;
  /** Settles once the process has ended and all its output has been read. */
  readonly ended: Promise<{ code: number | null; signal: NodeJS.Signals | null }>;
}

let tmp = '';
let stateFile = '';
let collision: BakeDir & { bake: SyntheticBake };
const servers: Server[] = [];
const sockets: WebSocket[] = [];

beforeEach(() => {
  // The real path, so the server logs the same path the test has (on macOS /var is /private/var).
  tmp = realpathSync(mkdtempSync(join(tmpdir(), 'folktown-crash-')));
  stateFile = join(tmp, 'rooms-state.json');
  collision = writeSyntheticBakeDir();
});

afterEach(async () => {
  for (const ws of sockets.splice(0)) ws.terminate();
  const ran = servers.splice(0);
  for (const s of ran) {
    if (s.child.exitCode === null && s.child.signalCode === null) s.child.kill('SIGKILL');
  }
  await Promise.all(ran.map((s) => s.ended));
  rmSync(tmp, { recursive: true, force: true });
  collision.cleanup();
  // An ERROR line from any of the test's servers fails the test.
  expect(ran.flatMap((s) => s.lines.filter((line) => /^\S+ ERROR /.test(line)))).toEqual([]);
});

/** Starts src/main.ts on the test's bake and state file, and waits until it listens. */
async function startServer(env: Record<string, string> = {}): Promise<Server> {
  const child = spawn(process.execPath, [MAIN], {
    // An empty folder, so no .env is read: these settings are all there is.
    cwd: tmp,
    stdio: ['pipe', 'pipe', 'pipe'],
    env: {
      PATH: process.env.PATH ?? '',
      HOME: process.env.HOME ?? '',
      HOST: '127.0.0.1',
      SERVER_PORT: '0',
      COLLISION_DIR: collision.dir,
      STATE_FILE: stateFile,
      BOT_FILL: '0',
      STATE_SAVE_S: '1',
      ...env,
    },
  });
  const lines: string[] = [];
  const ended = new Promise<{ code: number | null; signal: NodeJS.Signals | null }>((resolve) => {
    child.on('close', (code, signal) => resolve({ code, signal }));
  });
  // Pushed before it listens, so afterEach kills it even when it never does.
  const server = { child, lines, port: 0, ended };
  servers.push(server);
  const port = await new Promise<number>((resolve, reject) => {
    const timer = setTimeout(() => {
      reject(new Error(`no "listening" line in ${START_MS} ms:\n${lines.join('\n')}`));
    }, START_MS);
    const onLine = (line: string) => {
      lines.push(line);
      const m = LISTENING.exec(line);
      if (m) {
        clearTimeout(timer);
        resolve(Number(m[1]));
      }
    };
    createInterface({ input: child.stdout }).on('line', onLine);
    createInterface({ input: child.stderr }).on('line', onLine);
    child.on('close', (code, signal) => {
      clearTimeout(timer);
      reject(
        new Error(`the server ended (${code ?? signal}) before listening:\n${lines.join('\n')}`),
      );
    });
  });
  server.port = port;
  return server;
}

/** SIGKILL: the process stops dead, as in a crash or an out-of-memory kill. */
async function kill(s: Server): Promise<void> {
  s.child.kill('SIGKILL');
  expect(await s.ended).toEqual({ code: null, signal: 'SIGKILL' });
}

function hello(overrides: Record<string, unknown> = {}): string {
  return JSON.stringify({
    t: 'hello',
    protocol: PROTOCOL_VERSION,
    build: 'dev',
    world: collision.bake.hash,
    name: 'Boiler',
    join: { kind: 'quick' },
    resume: null,
    ...overrides,
  });
}

/** A `ws` client that keeps the text frames it gets and how it closed. */
class Client {
  readonly ws: WebSocket;
  readonly texts: string[] = [];
  closed: { code: number; reason: string } | null = null;
  readonly opened: Promise<boolean>;

  constructor(port: number) {
    this.ws = new WebSocket(`ws://127.0.0.1:${port}/`, { origin: ORIGIN });
    sockets.push(this.ws);
    this.ws.on('message', (data, isBinary) => {
      if (!isBinary) this.texts.push(data.toString());
    });
    // A killed server can reset the connection: an error comes before the close.
    this.ws.on('error', () => {});
    this.ws.on('close', (code, reason) => {
      this.closed = { code, reason: reason.toString() };
    });
    this.opened = new Promise((resolve) => {
      this.ws.once('open', () => resolve(true));
      this.ws.once('close', () => resolve(false));
    });
  }

  /** Opens, sends a hello and resolves with the welcome. */
  async join(overrides: Record<string, unknown> = {}): Promise<WelcomeMessage> {
    expect(await this.opened).toBe(true);
    this.ws.send(hello(overrides));
    await vi.waitFor(() => expect(this.texts.length).toBeGreaterThan(0), { timeout: 5000 });
    const welcome = parseServerMessage(this.texts[0] as string);
    expect(welcome.t).toBe('welcome');
    return welcome as WelcomeMessage;
  }

  async waitClosed(timeout = 5000): Promise<{ code: number; reason: string }> {
    await vi.waitFor(() => expect(this.closed).not.toBeNull(), { timeout, interval: 10 });
    return this.closed as { code: number; reason: string };
  }
}

/** The state file now, or null when there is none. */
function readState(): SavedRooms | null {
  let text: string;
  try {
    text = readFileSync(stateFile, 'utf8');
  } catch (err) {
    if ((err as NodeJS.ErrnoException).code === 'ENOENT') return null;
    throw err;
  }
  // Every write renames a whole file into place, so a read never sees part of one.
  return JSON.parse(text) as SavedRooms;
}

/** The Resume tokens in a state file, room by room. */
function tokensIn(state: SavedRooms | null): string[][] | null {
  return state === null ? null : state.rooms.map((r) => r.seats.map((s) => s.token));
}

/** Polls until there is a state file and `check` passes on it; resolves with what it read. */
function untilSaved(check: (state: SavedRooms) => void): Promise<SavedRooms> {
  return vi.waitFor(
    () => {
      const state = readState();
      expect(state, 'no state file').not.toBeNull();
      check(state as SavedRooms);
      return state as SavedRooms;
    },
    { timeout: SAVE_MS, interval: 50 },
  );
}

/** The restore line server.ts logs, up to the file's age. */
function restoredLine(rooms: string, seats: string): string {
  return `restored ${rooms} with ${seats} from ${stateFile} (saved `;
}

/** The lines that tell of a restore: server.ts's summary and rooms.ts's line per room. */
function restoreLines(s: Server): string[] {
  return s.lines.filter((line) => line.includes('restored'));
}

describe('crashes', () => {
  it("a killed server's rooms come back in the next process", async () => {
    // A 60 s period, so every write before the kill is one that a seat change set off.
    const p1 = await startServer({ STATE_SAVE_S: '60' });
    expect(p1.lines).toContainEqual(
      expect.stringContaining(
        `state file ${stateFile}: saved on drain and every 60 s while anyone is in a room`,
      ),
    );
    const anna = new Client(p1.port);
    const a = await anna.join({
      name: 'Anna',
      join: { kind: 'create', private: true, mode: 'tdm' },
    });
    const code = a.room;
    const boris = new Client(p1.port);
    const b = await boris.join({ name: 'Boris', join: { kind: 'room', code } });

    // Both joins are on disk within about a second, written as a drain writes the file: mode 600,
    // and each seat with the token its client holds.
    const saved = await untilSaved((s) => expect(tokensIn(s)).toEqual([[a.resume, b.resume]]));
    expect(saved).toMatchObject({
      format: 1,
      world: collision.bake.hash,
      rooms: [
        {
          code,
          isPrivate: true,
          mode: 'tdm',
          seats: [
            { slot: a.id, name: 'Anna' },
            { slot: b.id, name: 'Boris' },
          ],
        },
      ],
    });
    expect(statSync(stateFile).mode & 0o777).toBe(0o600);

    // Boris drops and resumes. His welcome brings a new token, and the file follows.
    boris.ws.close();
    await boris.waitClosed();
    const boris2 = new Client(p1.port);
    const b2 = await boris2.join({ name: 'Boris', join: { kind: 'room', code }, resume: b.resume });
    expect(b2).toMatchObject({ id: b.id, room: code });
    expect(b2.resume).not.toBe(b.resume);
    await untilSaved((s) => expect(tokensIn(s)).toEqual([[a.resume, b2.resume]]));

    // The kill: no drain, so no 1012 and nothing saved on the way out. The file is what's left.
    await kill(p1);
    expect((await anna.waitClosed()).code).toBe(1006);
    expect((await boris2.waitClosed()).code).toBe(1006);
    expect(p1.lines.filter((line) => line.includes('draining'))).toEqual([]);
    expect(tokensIn(readState())).toEqual([[a.resume, b2.resume]]);

    const p2 = await startServer({ STATE_SAVE_S: '60' });
    expect(p2.lines).toContainEqual(
      expect.stringContaining(restoredLine('1 room', '2 held seats')),
    );
    // Boris's tab resumes with the newest token it has: the same seat in the same room.
    const boris3 = new Client(p2.port);
    const b3 = await boris3.join({
      name: 'Boris',
      join: { kind: 'room', code },
      resume: b2.resume,
    });
    expect(b3).toMatchObject({ id: b.id, room: code, private: true });
    expect(b3.resume).not.toBe(b2.resume);
    expect(b3.roster.map((r) => [r.id, r.name, r.away])).toEqual([
      [a.id, 'Anna', true],
      [b.id, 'Boris', false],
    ]);
    // Someone came back, so the room is saved again, with Anna's seat still under her token.
    await untilSaved((s) => expect(tokensIn(s)).toEqual([[a.resume, b3.resume]]));
    const health = await (await fetch(`http://127.0.0.1:${p2.port}/healthz`)).json();
    expect(health).toMatchObject({ rooms: 1, players: 2, connections: 1 });
  });

  it("a restored room nobody came back to isn't saved again", async () => {
    const p1 = await startServer();
    const c = await new Client(p1.port).join({ name: 'Cleo' });
    await untilSaved((s) => expect(tokensIn(s)).toEqual([[c.resume]]));
    await kill(p1);

    const p2 = await startServer();
    expect(p2.lines).toContainEqual(expect.stringContaining(restoredLine('1 room', '1 held seat')));
    // Nobody comes back. If the room was what crashed the server, saving it again would bring it
    // back on every start, so nothing is written, though a periodic save falls due every second.
    const end = Date.now() + 2500;
    while (Date.now() < end) {
      expect(readdirSync(tmp)).toEqual([]);
      await sleep(50);
    }
    await kill(p2);

    // So the next start has nothing to restore, and the room's code and token are gone.
    const p3 = await startServer();
    expect(restoreLines(p3)).toEqual([]);
    const late = new Client(p3.port);
    expect(await late.opened).toBe(true);
    late.ws.send(hello({ name: 'Cleo', join: { kind: 'room', code: c.room }, resume: c.resume }));
    expect((await late.waitClosed()).code).toBe(CloseCode.ROOM_NOT_FOUND);
  });

  it('when everyone leaves, the file goes', async () => {
    const p1 = await startServer();
    expect(p1.lines).toContainEqual(
      expect.stringContaining(
        `state file ${stateFile}: saved on drain and every 1 s while anyone is in a room`,
      ),
    );
    const dana = new Client(p1.port);
    const d = await dana.join({ name: 'Dana' });
    const first = await untilSaved((s) => expect(tokensIn(s)).toEqual([[d.resume]]));
    // While she plays, the file is written again every second with the match as it is then.
    const tick = first.rooms[0]?.tick ?? 0;
    await untilSaved((s) => {
      expect(s.savedAt).toBeGreaterThan(first.savedAt);
      expect(s.rooms[0]?.tick).toBeGreaterThan(tick);
    });

    // The client's Leave sends `leave`: the server frees the seat at once and closes with 1000.
    dana.ws.send(JSON.stringify({ t: 'leave' }));
    expect((await dana.waitClosed()).code).toBe(CloseCode.NORMAL);
    await vi.waitFor(() => expect(existsSync(stateFile)).toBe(false), {
      timeout: SAVE_MS,
      interval: 50,
    });
    expect(readdirSync(tmp)).toEqual([]);
    await kill(p1);

    const p2 = await startServer();
    expect(restoreLines(p2)).toEqual([]);
  });

  it('a drain still saves, with periodic saves on', async () => {
    const p1 = await startServer();
    const emil = new Client(p1.port);
    const e = await emil.join({ name: 'Emil' });
    // The autosave writes first, so the drain's save follows one of its writes.
    await untilSaved((s) => expect(tokensIn(s)).toEqual([[e.resume]]));
    p1.child.kill('SIGTERM');
    expect((await emil.waitClosed()).code).toBe(CloseCode.SERVER_RESTART);
    expect(await p1.ended).toEqual({ code: 0, signal: null });
    expect(p1.lines).toContainEqual(
      expect.stringContaining(`saved 1 room with 1 seat to ${stateFile}`),
    );

    const p2 = await startServer();
    expect(p2.lines).toContainEqual(expect.stringContaining(restoredLine('1 room', '1 held seat')));
    const again = new Client(p2.port);
    const back = await again.join({
      name: 'Emil',
      join: { kind: 'room', code: e.room },
      resume: e.resume,
    });
    expect(back).toMatchObject({ id: e.id, room: e.room });
    expect(back.resume).not.toBe(e.resume);
  });

  it('with STATE_SAVE_S=0 only a drain saves', async () => {
    const p1 = await startServer({ STATE_SAVE_S: '0' });
    expect(p1.lines).toContainEqual(
      expect.stringContaining(`state file ${stateFile}: saved on drain only (STATE_SAVE_S=0)`),
    );
    const f = await new Client(p1.port).join({ name: 'Fay' });
    // Twice as long as the autosave would take to write a new seat.
    await sleep(2000);
    expect(readdirSync(tmp)).toEqual([]);
    p1.child.kill('SIGTERM');
    expect(await p1.ended).toEqual({ code: 0, signal: null });
    expect(tokensIn(readState())).toEqual([[f.resume]]);
  });
});
