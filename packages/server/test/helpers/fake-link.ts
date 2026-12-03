/**
 * A `ClientLink` for room tests. It decodes and keeps every frame the room sends, in order, the
 * way a client would read them: JSON through `parseServerMessage` (so an invalid message fails the
 * test) and snapshots through `decodeServerFrame`, copied out of the decoder's reused objects.
 */

import {
  createServerFrame,
  decodeServerFrame,
  encodeServerMessage,
  MsgType,
  type NetEvent,
  parseServerMessage,
  type RemotePlayer,
  type ServerMessage,
  type Snapshot,
} from '@folktown/shared/net';
import {
  createPlayerState,
  DEFAULT_TUNING,
  type PlayerState,
  readPlayerState,
} from '@folktown/sim/saltline';
import type { ClientLink } from '../../src/contracts.ts';

/** A decoded snapshot that no later decode overwrites. */
export interface SnapshotCopy {
  tick: number;
  ack: number;
  queue: number;
  teleport: boolean;
  starved: boolean;
  ownLength: number;
  /** The own-state block, decoded with `readPlayerState` (null when the block is empty). */
  own: PlayerState | null;
  players: RemotePlayer[];
  events: NetEvent[];
}

export type Frame =
  | { kind: 'json'; message: ServerMessage }
  | { kind: 'snapshot'; snapshot: SnapshotCopy };

type MessageOf<T extends ServerMessage['t']> = Extract<ServerMessage, { t: T }>;

let nextLinkId = 1;

export class FakeLink implements ClientLink {
  readonly id = nextLinkId++;
  readonly address = '127.0.0.1';
  open = true;
  bufferedAmount = 0;
  readonly frames: Frame[] = [];
  /** The first close, or null. */
  closed: { code: number; reason: string | undefined } | null = null;
  private readonly decoded = createServerFrame();

  sendBinary(bytes: Uint8Array): void {
    if (!this.open) return;
    const type = decodeServerFrame(bytes, this.decoded);
    if (type !== MsgType.SNAP) throw new Error(`room sent binary message type ${type}`);
    this.frames.push({ kind: 'snapshot', snapshot: copySnapshot(this.decoded.snapshot) });
  }

  sendJson(message: ServerMessage): void {
    this.sendText(encodeServerMessage(message));
  }

  sendText(text: string): void {
    if (!this.open) return;
    this.frames.push({ kind: 'json', message: parseServerMessage(text) });
  }

  close(code: number, reason?: string): void {
    if (this.closed === null) this.closed = { code, reason };
    this.open = false;
  }

  snapshots(): SnapshotCopy[] {
    const out: SnapshotCopy[] = [];
    for (const f of this.frames) if (f.kind === 'snapshot') out.push(f.snapshot);
    return out;
  }

  lastSnapshot(): SnapshotCopy | undefined {
    for (let i = this.frames.length - 1; i >= 0; i--) {
      const f = this.frames[i];
      if (f?.kind === 'snapshot') return f.snapshot;
    }
    return undefined;
  }

  messages<T extends ServerMessage['t']>(t: T): MessageOf<T>[] {
    const out: MessageOf<T>[] = [];
    for (const f of this.frames) {
      if (f.kind === 'json' && f.message.t === t) out.push(f.message as MessageOf<T>);
    }
    return out;
  }

  lastMessage<T extends ServerMessage['t']>(t: T): MessageOf<T> | undefined {
    const all = this.messages(t);
    return all[all.length - 1];
  }

  /** Every event from every snapshot so far, in order. */
  events(): NetEvent[] {
    const out: NetEvent[] = [];
    for (const s of this.snapshots()) out.push(...s.events);
    return out;
  }

  clear(): void {
    this.frames.length = 0;
  }
}

/** A link that only counts what it is sent: for timing a room without the decode cost. */
export class NullLink implements ClientLink {
  readonly id = nextLinkId++;
  readonly address = '127.0.0.1';
  open = true;
  bufferedAmount = 0;
  binaryFrames = 0;
  binaryBytes = 0;
  textFrames = 0;

  sendBinary(bytes: Uint8Array): void {
    this.binaryFrames++;
    this.binaryBytes += bytes.length;
  }

  sendJson(message: ServerMessage): void {
    this.sendText(encodeServerMessage(message));
  }

  sendText(_text: string): void {
    this.textFrames++;
  }

  close(): void {
    this.open = false;
  }
}

export function copySnapshot(s: Snapshot): SnapshotCopy {
  let own: PlayerState | null = null;
  if (s.ownLength > 0) {
    own = createPlayerState(DEFAULT_TUNING);
    readPlayerState(s.ownView, 0, own);
  }
  return {
    tick: s.tick,
    ack: s.ack,
    queue: s.queue,
    teleport: s.teleport,
    starved: s.starved,
    ownLength: s.ownLength,
    own,
    players: s.players.slice(0, s.playerCount).map((p) => ({ ...p })),
    events: s.events.slice(0, s.eventCount).map((e) => ({ ...e })),
  };
}
