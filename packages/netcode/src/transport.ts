/**
 * The link between a NetClient and the server: a reliable, ordered stream of binary and text
 * frames (one WebSocket). `socketTransport` adapts any WebSocket-like object, the browser's or the
 * `ws` package's; `createTransportPair` links two in-memory ends for tests.
 *
 * Every Transport keeps this contract:
 * - `send` never keeps the caller's buffer, so an encoder's output may be reused at once;
 * - binary frames arrive as `ArrayBuffer`s the receiver owns, text frames as strings;
 * - frames that arrive before `onMessage` is set are held, and delivered (asynchronously) once
 *   it is;
 * - `onClose` fires at most once, after every frame received before the close;
 * - after a local `close`, nothing more is delivered and `onClose` does not fire;
 * - `send` after either side closed is ignored.
 */

import type { Scheduler } from './scheduler.ts';

/** What `Transport.send` accepts. Views are sent as their bytes only, never their whole buffer. */
export type TransportData = ArrayBuffer | ArrayBufferView | string;

/** Receives one frame: binary as an owned `ArrayBuffer`, text as a string. */
export type MessageHandler = (data: ArrayBuffer | string) => void;

/** Receives the close code and reason, once. */
export type CloseHandler = (code: number, reason: string) => void;

export interface Transport {
  send(data: TransportData): void;
  /** Sets the message handler, replacing any earlier one; null detaches. */
  onMessage(fn: MessageHandler | null): void;
  /** Sets the close handler, replacing any earlier one; null detaches. */
  onClose(fn: CloseHandler | null): void;
  close(code?: number, reason?: string): void;
  /** Bytes accepted by `send` and not yet handed to the network. */
  readonly bufferedAmount: number;
}

/** An owned copy of `data`'s bytes. */
export function copyBytes(data: ArrayBuffer | ArrayBufferView): ArrayBuffer {
  if (!ArrayBuffer.isView(data)) return data.slice(0);
  const out = new ArrayBuffer(data.byteLength);
  new Uint8Array(out).set(new Uint8Array(data.buffer, data.byteOffset, data.byteLength));
  return out;
}

/** The byte size of a frame (text counted in UTF-16 units, close enough for statistics). */
export function frameBytes(data: TransportData): number {
  return typeof data === 'string' ? data.length : data.byteLength;
}

// ---------------------------------------------------------------------------------------------
// WebSocket adapter

/**
 * The parts of a WebSocket that `socketTransport` uses. The browser's `WebSocket` and the `ws`
 * package's both fit; handler parameters are typed `never` so that either library's event types
 * are accepted. Only `event.data`, `event.code` and `event.reason` are read.
 */
export interface SocketLike {
  binaryType: string;
  readonly readyState: number;
  readonly bufferedAmount: number;
  send(data: ArrayBuffer | ArrayBufferView | string): void;
  close(code?: number, reason?: string): void;
  onopen: ((event: never) => void) | null;
  onmessage: ((event: never) => void) | null;
  onclose: ((event: never) => void) | null;
  onerror: ((event: never) => void) | null;
}

const CONNECTING = 0;
const OPEN = 1;
/** Close reasons are limited to 123 UTF-8 bytes; 40 UTF-16 units never exceed 120. */
const MAX_REASON_UNITS = 40;

/** A close code a WebSocket accepts from an application: 1000 or 3000..4999 (else 1000). */
export function sanitizeCloseCode(code: number | undefined): number {
  if (code === undefined || !Number.isInteger(code)) return 1000;
  return code === 1000 || (code >= 3000 && code <= 4999) ? code : 1000;
}

/**
 * Holds frames until a handler is set, and the close until the frames before it are delivered.
 * Internal to the package (lagsim uses it too); not exported from the barrel.
 */
export class Inbox {
  private messageHandler: MessageHandler | null = null;
  private closeHandler: CloseHandler | null = null;
  private held: (ArrayBuffer | string)[] = [];
  private closeCode = 0;
  private closeReason = '';
  private closePending = false;
  private closeDelivered = false;
  private flushQueued = false;
  private stopped = false;
  private readonly defer: (fn: () => void) => void;
  private readonly alwaysDefer: boolean;

  /** `alwaysDefer`: never deliver inside `receive` or `remoteClose` (the in-memory pair). */
  constructor(defer: (fn: () => void) => void, alwaysDefer: boolean) {
    this.defer = defer;
    this.alwaysDefer = alwaysDefer;
  }

  setMessageHandler(fn: MessageHandler | null): void {
    this.messageHandler = fn;
    if (fn !== null && (this.held.length > 0 || this.closePending)) this.queueFlush();
  }

  setCloseHandler(fn: CloseHandler | null): void {
    this.closeHandler = fn;
    if (fn !== null && this.closePending) this.queueFlush();
  }

  /** Delivers a frame now, or holds it behind earlier ones. */
  receive(data: ArrayBuffer | string): void {
    if (this.stopped || this.closePending) return;
    if (!this.alwaysDefer && this.messageHandler !== null && this.held.length === 0) {
      this.messageHandler(data);
      return;
    }
    this.held.push(data);
    if (this.messageHandler !== null) this.queueFlush();
  }

  /** The remote end closed: deliver once every held frame is out. */
  remoteClose(code: number, reason: string): void {
    if (this.stopped || this.closePending) return;
    this.closePending = true;
    this.closeCode = code;
    this.closeReason = reason;
    if (!this.alwaysDefer && this.held.length === 0) this.deliverClose();
    else this.queueFlush();
  }

  /** Local close: drop everything and stay silent. */
  stop(): void {
    this.stopped = true;
    this.held = [];
    this.messageHandler = null;
    this.closeHandler = null;
  }

  private queueFlush(): void {
    if (this.flushQueued) return;
    this.flushQueued = true;
    this.defer(() => {
      this.flushQueued = false;
      this.flush();
    });
  }

  private flush(): void {
    while (!this.stopped && this.messageHandler !== null && this.held.length > 0) {
      this.messageHandler(this.held.shift() as ArrayBuffer | string);
    }
    if (this.held.length === 0) this.deliverClose();
  }

  private deliverClose(): void {
    if (this.stopped || !this.closePending || this.closeDelivered) return;
    if (this.closeHandler === null) return;
    this.closeDelivered = true;
    this.closeHandler(this.closeCode, this.closeReason);
  }
}

/** Runs `fn` after the current task, without a timer. */
export function microtask(fn: () => void): void {
  void Promise.resolve().then(fn);
}

/**
 * Adapts a WebSocket-like object. Sets `binaryType = 'arraybuffer'`, queues sends made while the
 * socket is connecting (flushed on open), copies binary data before sending (the `ws` package
 * keeps references while congested) and keeps close codes and reasons within what WebSockets
 * accept.
 */
export function socketTransport(sock: SocketLike): Transport {
  sock.binaryType = 'arraybuffer';
  const inbox = new Inbox(microtask, false);
  let outbox: (ArrayBuffer | string)[] = [];
  let outboxBytes = 0;
  let closed = false;

  sock.onopen = () => {
    if (closed) return;
    const queued = outbox;
    outbox = [];
    outboxBytes = 0;
    for (const d of queued) sock.send(d);
  };
  sock.onmessage = (event: { data?: unknown }) => {
    const d = event.data;
    if (typeof d === 'string') inbox.receive(d);
    else if (d instanceof ArrayBuffer) inbox.receive(d);
    else if (ArrayBuffer.isView(d)) inbox.receive(copyBytes(d));
  };
  sock.onclose = (event: { code?: unknown; reason?: unknown }) => {
    if (closed) return;
    closed = true;
    outbox = [];
    outboxBytes = 0;
    const code = typeof event.code === 'number' ? event.code : 1006;
    const reason = typeof event.reason === 'string' ? event.reason : '';
    inbox.remoteClose(code, reason);
  };
  // A close event always follows an error; the handler also keeps `ws` from throwing.
  sock.onerror = () => {};

  return {
    send(data: TransportData): void {
      if (closed) return;
      const state = sock.readyState;
      if (state === CONNECTING) {
        const copy = typeof data === 'string' ? data : copyBytes(data);
        outbox.push(copy);
        outboxBytes += frameBytes(copy);
      } else if (state === OPEN) {
        sock.send(typeof data === 'string' ? data : copyBytes(data));
      }
    },
    onMessage(fn: MessageHandler | null): void {
      inbox.setMessageHandler(fn);
    },
    onClose(fn: CloseHandler | null): void {
      inbox.setCloseHandler(fn);
    },
    close(code?: number, reason?: string): void {
      inbox.stop();
      if (closed) return;
      closed = true;
      outbox = [];
      outboxBytes = 0;
      const state = sock.readyState;
      if (state === CONNECTING || state === OPEN) {
        sock.close(sanitizeCloseCode(code), (reason ?? '').slice(0, MAX_REASON_UNITS));
      }
    },
    get bufferedAmount(): number {
      return sock.bufferedAmount + outboxBytes;
    },
  };
}

// ---------------------------------------------------------------------------------------------
// In-memory pair

class PairEnd implements Transport {
  peer: PairEnd | null = null;
  private readonly inbox: Inbox;
  private closed = false;

  constructor(defer: (fn: () => void) => void) {
    this.inbox = new Inbox(defer, true);
  }

  readonly bufferedAmount = 0;

  send(data: TransportData): void {
    if (this.closed || this.peer === null) return;
    this.peer.deliver(typeof data === 'string' ? data : copyBytes(data));
  }

  onMessage(fn: MessageHandler | null): void {
    this.inbox.setMessageHandler(fn);
  }

  onClose(fn: CloseHandler | null): void {
    this.inbox.setCloseHandler(fn);
  }

  close(code = 1000, reason = ''): void {
    this.inbox.stop();
    if (this.closed) return;
    this.closed = true;
    this.peer?.closedByPeer(code, reason);
  }

  private deliver(data: ArrayBuffer | string): void {
    if (!this.closed) this.inbox.receive(data);
  }

  private closedByPeer(code: number, reason: string): void {
    if (this.closed) return;
    this.closed = true;
    this.inbox.remoteClose(code, reason);
  }
}

/**
 * Two linked in-memory transports. Frames are copied and delivered in order, asynchronously:
 * through `scheduler.setTimeout(fn, 0)` when a scheduler is given (so a `ManualClock` controls
 * delivery), otherwise in a microtask. Any close code passes through unchanged, so a test can
 * close one end with 1006 to act out a dropped connection.
 */
export function createTransportPair(
  scheduler?: Pick<Scheduler, 'setTimeout'>,
): [Transport, Transport] {
  const defer =
    scheduler === undefined
      ? microtask
      : (fn: () => void) => {
          scheduler.setTimeout(fn, 0);
        };
  const a = new PairEnd(defer);
  const b = new PairEnd(defer);
  a.peer = b;
  b.peer = a;
  return [a, b];
}
