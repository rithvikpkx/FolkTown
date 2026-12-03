/**
 * Transports: the in-memory pair and the WebSocket adapter keep the Transport contract (copies,
 * order, held frames, close after frames, silent local close, close-code hygiene).
 */
import { describe, expect, it } from 'vitest';
import {
  createTransportPair,
  ManualClock,
  type SocketLike,
  sanitizeCloseCode,
  socketTransport,
  type Transport,
} from '../src/index.ts';

function collect(t: Transport) {
  const got: (ArrayBuffer | string)[] = [];
  const closes: [number, string][] = [];
  t.onMessage((d) => got.push(d));
  t.onClose((code, reason) => closes.push([code, reason]));
  return { got, closes };
}

const show = (d: ArrayBuffer | string): string | number[] =>
  typeof d === 'string' ? d : [...new Uint8Array(d)];

describe('createTransportPair', () => {
  it('delivers frames in order, asynchronously, as owned copies of the bytes sent', () => {
    const clock = new ManualClock();
    const [a, b] = createTransportPair(clock);
    const rx = collect(b);
    const backing = new Uint8Array([9, 1, 2, 3, 9]);
    a.send(backing.subarray(1, 4));
    a.send('text');
    a.send(new Uint8Array([4, 5]).buffer);
    backing[2] = 77; // the sender reuses its buffer at once
    expect(rx.got).toHaveLength(0); // never inside send
    clock.flush();
    expect(rx.got.map(show)).toEqual([[1, 2, 3], 'text', [4, 5]]);
    expect((rx.got[0] as ArrayBuffer).byteLength).toBe(3);
  });

  it('holds frames that arrive before a handler is set', () => {
    const clock = new ManualClock();
    const [a, b] = createTransportPair(clock);
    a.send('one');
    a.send('two');
    clock.flush();
    const rx = collect(b);
    expect(rx.got).toHaveLength(0);
    clock.flush();
    expect(rx.got).toEqual(['one', 'two']);
  });

  it('closes after the frames sent before it, passes any code through, and is silent locally', () => {
    const clock = new ManualClock();
    const [a, b] = createTransportPair(clock);
    const ra = collect(a);
    const rb = collect(b);
    a.send('x');
    a.send('y');
    a.close(1006, 'drop');
    a.send('after');
    b.send('to a closed end');
    clock.flush();
    expect(rb.got).toEqual(['x', 'y']);
    expect(rb.closes).toEqual([[1006, 'drop']]);
    expect(ra.closes).toEqual([]);
    expect(ra.got).toEqual([]);
    b.close(); // closing an end the peer already closed reports nothing
    clock.flush();
    expect(rb.closes).toHaveLength(1);
  });

  it('delivers in a microtask without a scheduler', async () => {
    const [a, b] = createTransportPair();
    const rx = collect(b);
    a.send('hi');
    expect(rx.got).toEqual([]);
    await Promise.resolve();
    await Promise.resolve();
    expect(rx.got).toEqual(['hi']);
  });
});

class FakeSocket implements SocketLike {
  binaryType = 'blob';
  readyState = 0;
  bufferedAmount = 0;
  readonly sent: (ArrayBuffer | ArrayBufferView | string)[] = [];
  closedWith: [number | undefined, string | undefined] | null = null;
  onopen: ((event: never) => void) | null = null;
  onmessage: ((event: never) => void) | null = null;
  onclose: ((event: never) => void) | null = null;
  onerror: ((event: never) => void) | null = null;

  send(data: ArrayBuffer | ArrayBufferView | string): void {
    this.sent.push(data);
  }

  close(code?: number, reason?: string): void {
    this.closedWith = [code, reason];
    this.readyState = 2;
  }

  open(): void {
    this.readyState = 1;
    (this.onopen as ((e: object) => void) | null)?.({});
  }

  message(data: unknown): void {
    (this.onmessage as ((e: { data: unknown }) => void) | null)?.({ data });
  }

  closed(code: number, reason: string): void {
    this.readyState = 3;
    (this.onclose as ((e: { code: number; reason: string }) => void) | null)?.({ code, reason });
  }
}

describe('socketTransport', () => {
  it('asks for ArrayBuffers and queues sends until the socket opens', () => {
    const sock = new FakeSocket();
    const t = socketTransport(sock);
    expect(sock.binaryType).toBe('arraybuffer');
    const buf = new Uint8Array([1, 2, 3, 4]);
    t.send(buf.subarray(1, 3));
    t.send('hello');
    buf[1] = 99;
    expect(sock.sent).toHaveLength(0);
    expect(t.bufferedAmount).toBe(2 + 5);
    sock.open();
    expect(sock.sent.map((d) => (typeof d === 'string' ? d : show(d as ArrayBuffer)))).toEqual([
      [2, 3],
      'hello',
    ]);
    expect(t.bufferedAmount).toBe(0);
    const view = new Uint8Array([7, 8, 9]).subarray(1);
    t.send(view);
    const last = sock.sent[2] as ArrayBuffer;
    expect(last).toBeInstanceOf(ArrayBuffer);
    expect(show(last)).toEqual([8, 9]);
  });

  it('delivers text, ArrayBuffers and copied views, holding them until a handler is set', async () => {
    const sock = new FakeSocket();
    const t = socketTransport(sock);
    sock.open();
    sock.message('early');
    const got: (ArrayBuffer | string)[] = [];
    t.onMessage((d) => got.push(d));
    expect(got).toEqual([]);
    await Promise.resolve();
    expect(got).toEqual(['early']);
    sock.message(new Uint8Array([5, 6]).buffer);
    const node = new Uint8Array([0, 1, 2, 3]).subarray(2); // a Node Buffer is a view
    sock.message(node);
    sock.message(42); // not a frame: ignored
    expect(got.slice(1).map(show)).toEqual([
      [5, 6],
      [2, 3],
    ]);
  });

  it('reports a remote close once, after the frames before it', () => {
    const sock = new FakeSocket();
    const t = socketTransport(sock);
    const rx = collect(t);
    sock.open();
    sock.message('last words');
    sock.closed(4005, 'room gone');
    sock.closed(1006, '');
    expect(rx.got).toEqual(['last words']);
    expect(rx.closes).toEqual([[4005, 'room gone']]);
    t.send('ignored');
    expect(sock.sent).toHaveLength(0);
  });

  it('closes with codes a WebSocket accepts and short reasons, and never reports its own close', () => {
    const sock = new FakeSocket();
    const t = socketTransport(sock);
    const rx = collect(t);
    sock.open();
    t.close(1002, 'x'.repeat(200));
    expect(sock.closedWith?.[0]).toBe(1000);
    expect(sock.closedWith?.[1]).toHaveLength(40);
    sock.closed(1000, '');
    sock.message('late');
    expect(rx.closes).toEqual([]);
    expect(rx.got).toEqual([]);
    t.close(); // twice is harmless
    expect(sanitizeCloseCode(4005)).toBe(4005);
    expect(sanitizeCloseCode(1006)).toBe(1000);
    expect(sanitizeCloseCode(undefined)).toBe(1000);
    expect(sanitizeCloseCode(3000.5)).toBe(1000);
  });

  it('accepts the shapes of the browser WebSocket and of the ws package', () => {
    // Replicas of the two libraries' declarations (netcode compiles without DOM or Node types).
    interface DomWebSocket {
      binaryType: 'blob' | 'arraybuffer';
      readonly readyState: number;
      readonly bufferedAmount: number;
      send(data: string | ArrayBufferLike | ArrayBufferView): void;
      close(code?: number, reason?: string): void;
      onopen: ((this: DomWebSocket, ev: { type: string }) => unknown) | null;
      onmessage: ((this: DomWebSocket, ev: { data: unknown; origin: string }) => unknown) | null;
      onclose: ((this: DomWebSocket, ev: { code: number; reason: string }) => unknown) | null;
      onerror: ((this: DomWebSocket, ev: { type: string }) => unknown) | null;
    }
    interface WsWebSocket {
      binaryType: 'nodebuffer' | 'arraybuffer' | 'fragments';
      readonly readyState: 0 | 1 | 2 | 3;
      readonly bufferedAmount: number;
      send(data: ArrayBufferView | ArrayBuffer | string, cb?: (err?: Error) => void): void;
      close(code?: number, data?: string): void;
      onopen: ((event: { target: WsWebSocket }) => void) | null;
      onmessage: ((event: { data: unknown; type: string }) => void) | null;
      onclose: ((event: { code: number; reason: string; wasClean: boolean }) => void) | null;
      onerror: ((event: { error: unknown; message: string }) => void) | null;
    }
    const accepts = (_sock: SocketLike): boolean => true;
    const dom = null as unknown as DomWebSocket;
    const ws = null as unknown as WsWebSocket;
    expect(accepts(dom) && accepts(ws)).toBe(true);
  });
});
