import { describe, expect, it, vi } from 'vitest';
import { createLateQueue } from './latetex.js';

type Tex = { name: string; version: number; image: 'none' | 'raw' | 'decoded'; gpu: boolean };

/** A texture as the queue sees it: `raw` is an image the browser would decode inside the upload. */
const tex = (name: string, image: Tex['image'] = 'none'): Tex => ({
  name,
  version: image === 'none' ? 0 : 1,
  image,
  gpu: false,
});

/** The world around the queue: uploads are recorded with the kind of image they were given. */
function world({ decodeFails = false } = {}) {
  const uploads: string[] = [];
  const decoding = new Set<Tex>();
  let finish: () => void = () => {};
  let clock = 0;
  const queue = createLateQueue({
    uploaded: (t: Tex) => t.gpu,
    ready: (t: Tex) => t.version > 0 && t.image !== 'none',
    busy: (t: Tex) => decoding.has(t),
    undecoded: (t: Tex) => t.image === 'raw',
    upload: (t: Tex) => {
      uploads.push(`${t.name}:${t.image}`);
      t.gpu = true;
      clock += 40; // every upload blows the frame budget
    },
    decode: (entries: { t: Tex }[]) => {
      for (const e of entries) decoding.add(e.t);
      return new Promise<void>((ok, no) => {
        finish = () => {
          for (const e of entries) {
            decoding.delete(e.t);
            if (!decodeFails) e.t.image = 'decoded';
          }
          if (decodeFails) no(new Error('decode failed'));
          else ok();
        };
      });
    },
    now: () => clock,
  });
  /** What three would do when it draws with the texture: upload it if it counts as loaded. */
  const draw = (t: Tex) => {
    if (!t.gpu && t.version > 0 && t.image !== 'none') {
      uploads.push(`${t.name}:${t.image}:by-renderer`);
      t.gpu = true;
    }
  };
  const settle = async () => {
    finish();
    await new Promise((r) => setTimeout(r, 0));
  };
  return { queue, uploads, draw, settle };
}

describe('textures that arrive after the game is ready', () => {
  it('are never uploaded from the undecoded image, by the queue or by the renderer', async () => {
    const w = world();
    const brick = tex('brick');
    const pending = [{ t: brick }];
    expect(w.queue.step(pending, 3)).toBe(0); // still downloading
    // the download finishes between two frames
    brick.image = 'raw';
    brick.version = 1;
    expect(w.queue.step(pending, 3)).toBe(0);
    w.draw(brick); // the same frame's render must not decode it on the main thread either
    expect(w.uploads).toEqual([]);
    // frames go by while it decodes
    w.queue.step(pending, 3);
    w.draw(brick);
    expect(w.uploads).toEqual([]);
    await w.settle();
    expect(brick.version).toBe(1);
    expect(w.queue.step(pending, 3)).toBe(1);
    expect(w.uploads).toEqual(['brick:decoded']);
    expect(pending).toEqual([]);
  });

  it('uploads one decoded texture a frame when each upload fills the budget', async () => {
    const w = world();
    const list = ['a', 'b', 'c'].map((n) => tex(n, 'raw'));
    const pending = list.map((t) => ({ t }));
    w.queue.step(pending, 3);
    await w.settle();
    expect(w.queue.step(pending, 3)).toBe(1);
    expect(w.queue.step(pending, 3)).toBe(1);
    expect(w.queue.step(pending, 3)).toBe(1);
    expect(w.uploads).toEqual(['a:decoded', 'b:decoded', 'c:decoded']);
  });

  it('still holds back an arrival in a frame whose budget an earlier upload has spent', async () => {
    const w = world();
    const first = tex('first', 'decoded');
    const late = tex('late', 'raw');
    const pending = [{ t: first }, { t: late }];
    expect(w.queue.step(pending, 3)).toBe(1); // `first` spends the budget
    w.draw(late);
    expect(w.uploads).toEqual(['first:decoded']);
    expect(w.queue.held.has(late)).toBe(true);
  });

  it('keeps a version bump made while the texture was held', async () => {
    const w = world();
    const t = tex('t', 'raw');
    const pending = [{ t }];
    w.queue.step(pending, 3);
    expect(t.version).toBe(0);
    t.version = 5; // someone set needsUpdate while it was decoding
    await w.settle();
    expect(t.version).toBe(5);
  });

  it('falls back to the plain upload when decoding fails, and does not try again', async () => {
    const w = world({ decodeFails: true });
    const t = tex('t', 'raw');
    const pending = [{ t }];
    w.queue.step(pending, 3);
    await w.settle();
    expect(w.queue.step(pending, 3)).toBe(1);
    expect(w.uploads).toEqual(['t:raw']);
  });

  it('lets three show a texture as it is when its decode hangs', async () => {
    vi.useFakeTimers();
    try {
      const w = world();
      const t = tex('t', 'raw');
      const pending = [{ t }];
      w.queue.step(pending, 3); // the decode never finishes
      await vi.advanceTimersByTimeAsync(9000);
      w.draw(t);
      expect(w.uploads).toEqual([]);
      await vi.advanceTimersByTimeAsync(2000);
      w.draw(t);
      expect(w.uploads).toEqual(['t:raw:by-renderer']);
    } finally {
      vi.useRealTimers();
    }
  });

  it('drops textures the renderer has uploaded in the meantime and leaves unloaded ones alone', () => {
    const w = world();
    const done = tex('done', 'decoded');
    done.gpu = true;
    const waiting = tex('waiting');
    const pending = [{ t: done }, { t: waiting }];
    expect(w.queue.step(pending, 3)).toBe(0);
    expect(pending.map((e) => e.t.name)).toEqual(['waiting']);
    expect(w.uploads).toEqual([]);
  });
});
