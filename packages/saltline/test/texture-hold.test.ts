/**
 * The texture hold (src/campus/hifi/texture-hold.js): on a slow line texture downloads wait until the campus is
 * built, a load somebody waits for is never held, and a fast line opens the hold at once.
 */
import { ImageLoader, TextureLoader } from 'three';
import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  canWait,
  createHold,
  FAST_BYTES_PER_S,
  holdable,
  holdTexturesWhileSlow,
  installHold,
  LARGE_BYTES,
  lineSays,
} from '../src/campus/hifi/texture-hold.js';

/** A loader class of its own for each test, so no hold is shared: `load` notes what it was asked for. */
function fakeLoader() {
  const started: string[] = [];
  class Loader {
    load(url: string, onLoad?: (image: unknown) => void) {
      started.push(url);
      onLoad?.({ url });
      return { url };
    }
  }
  return { Loader, started };
}

/** A stand-in for PerformanceObserver: the test hands it the finished downloads. */
function fakeObserver() {
  const made: { deliver: (entries: object[]) => void; connected: boolean; options: unknown }[] = [];
  class Observer {
    connected = false;
    options: unknown = null;
    constructor(private readonly callback: (list: { getEntries: () => object[] }) => void) {
      made.push(this as never);
    }
    observe(options: unknown) {
      this.connected = true;
      this.options = options;
    }
    disconnect() {
      this.connected = false;
    }
    deliver(entries: object[]) {
      if (this.connected) this.callback({ getEntries: () => entries });
    }
  }
  return { Observer, made };
}

/** A finished download of `bytes` whose body took `ms` to arrive; `cached` when it never crossed the line. */
const download = (bytes: number, ms: number, cached = false) => ({
  encodedBodySize: bytes,
  transferSize: cached ? 300 : bytes + 300,
  responseStart: 1000,
  responseEnd: 1000 + ms,
});

describe('which loads may be held', () => {
  it('holds a load nobody hears the end of', () => {
    expect(holdable('/campus/hifi/walc/brick.jpg', undefined)).toBe(true);
    expect(holdable('https://folktown.example/campus/ctx/far-ground.jpg', undefined)).toBe(true);
  });

  it('never holds a load that was given an error callback: somebody is waiting for it', () => {
    expect(holdable('/campus/hifi/sky/day.jpg', () => {})).toBe(false);
  });

  it('holds a load whose error callback is marked as one nobody waits for', () => {
    const fallBack = () => {};
    expect(canWait(fallBack)).toBe(fallBack);
    expect(holdable('/campus/hotspots/union/brick-pmu.jpg', fallBack)).toBe(true);
    expect(holdable('blob:https://folktown.example/3f1c', fallBack)).toBe(false);
  });

  it('never holds an image that is already here (inside a GLB)', () => {
    expect(holdable('blob:https://folktown.example/3f1c', undefined)).toBe(false);
    expect(holdable('data:image/png;base64,AAAA', undefined)).toBe(false);
    expect(holdable(undefined, undefined)).toBe(false);
  });
});

describe('the hold', () => {
  it('lets every load through until it is closed', () => {
    const hold = createHold();
    const start = vi.fn();
    expect(hold.take('/a.jpg', undefined, start)).toBe(false);
    expect(start).not.toHaveBeenCalled(); // the caller starts it
    expect(hold.waiting).toBe(0);
  });

  it('keeps the loads asked for while it is closed and starts them, in order, when it opens', () => {
    const hold = createHold();
    const order: string[] = [];
    hold.close();
    for (const url of ['/a.jpg', '/b.jpg', '/c.jpg']) {
      expect(hold.take(url, undefined, () => order.push(url))).toBe(true);
    }
    expect(order).toEqual([]);
    expect(hold.waiting).toBe(3);

    expect(hold.open()).toBe(3);
    expect(order).toEqual(['/a.jpg', '/b.jpg', '/c.jpg']);
    expect(hold.open()).toBe(0);
    expect(order).toHaveLength(3);
    expect(hold.take('/d.jpg', undefined, () => order.push('/d.jpg'))).toBe(false);
  });

  it('passes a waited-for load straight through even while closed, and counts the downloads among them', () => {
    const hold = createHold();
    expect(hold.take('/early.jpg', () => {}, vi.fn())).toBe(false);
    expect(hold.passed).toBe(0); // open: nothing to count

    hold.close();
    expect(hold.take('/sky.jpg', () => {}, vi.fn())).toBe(false);
    expect(hold.take('blob:x', undefined, vi.fn())).toBe(false);
    expect(hold.waiting).toBe(0);
    expect(hold.passed).toBe(1); // the sky; the blob is no download

    const failed = vi.fn();
    expect(hold.take('/union/brick.jpg', canWait(failed), vi.fn())).toBe(true);
    expect(hold.passed).toBe(1);
  });

  it('starts the rest when one held load throws as it starts', () => {
    const hold = createHold();
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const second = vi.fn();
    hold.close();
    hold.take('/a.jpg', undefined, () => {
      throw new Error('no such loader');
    });
    hold.take('/b.jpg', undefined, second);
    expect(hold.open()).toBe(2);
    expect(second).toHaveBeenCalledOnce();
    expect(warn).toHaveBeenCalledOnce();
    warn.mockRestore();
  });
});

describe('what a finished download says about the line', () => {
  it('says nothing when the file is small', () => {
    expect(lineSays(download(LARGE_BYTES - 1, 1))).toBeNull();
    expect(lineSays(download(12_000, 4000))).toBeNull();
  });

  it('says slow for a large file that came slowly', () => {
    expect(lineSays(download(3_276_749, 10_900))).toBe('slow'); // the terrain at 2.4 Mbit/s
    expect(lineSays(download(3_276_749, 6600))).toBe('slow'); // and at 4 Mbit/s
    expect(lineSays(download(FAST_BYTES_PER_S * 0.4, 401))).toBe('slow'); // a hair under the limit
  });

  it('says fast for a large file that came quickly, or in no time at all', () => {
    expect(lineSays(download(3_276_749, 221))).toBe('fast'); // the terrain at 14.8 MB/s
    expect(lineSays(download(3_276_749, 3700))).toBe('fast'); // and sharing a 16 Mbit/s line with the code
    expect(lineSays(download(FAST_BYTES_PER_S * 0.4, 400))).toBe('fast'); // exactly the limit
    expect(lineSays(download(500_000, 0))).toBe('fast');
  });

  it('says fast for a large file out of the cache, however long it took to read', () => {
    expect(lineSays(download(3_276_749, 9000, true))).toBe('fast');
    expect(
      lineSays({ encodedBodySize: 600_000, transferSize: 0, responseStart: 5, responseEnd: 5 }),
    ).toBe('fast');
  });
});

describe('a hold in front of a loader', () => {
  it('is one hold per loader class, and holds only while closed', () => {
    const { Loader, started } = fakeLoader();
    const hold = installHold(Loader);
    expect(installHold(Loader)).toBe(hold);

    const loader = new Loader();
    expect(loader.load('/a.jpg')).toEqual({ url: '/a.jpg' });
    hold.close();
    const got = vi.fn();
    expect(loader.load('/b.jpg', got)).toBeUndefined();
    expect(started).toEqual(['/a.jpg']);
    expect(got).not.toHaveBeenCalled();

    hold.open();
    expect(started).toEqual(['/a.jpg', '/b.jpg']);
    expect(got).toHaveBeenCalledWith({ url: '/b.jpg' });
  });

  describe("on three's own loaders", () => {
    type Listener = (event: unknown) => void;
    /** Stands in for the page's <img>: remembers its listeners and the address it was given. */
    function fakeImages() {
      const images: { src: string; listeners: Record<string, Listener> }[] = [];
      vi.stubGlobal('document', {
        createElementNS: () => {
          const image = {
            src: '',
            listeners: {} as Record<string, Listener>,
            addEventListener(type: string, fn: Listener) {
              image.listeners[type] = fn;
            },
            removeEventListener() {},
          };
          images.push(image);
          return image;
        },
      });
      return images;
    }

    afterEach(() => {
      installHold(ImageLoader).open();
      vi.unstubAllGlobals();
    });

    it('a texture asked for while closed gets its image after the hold opens', () => {
      const images = fakeImages();
      const hold = installHold(ImageLoader);
      hold.close();
      const loaded = vi.fn();
      const texture = new TextureLoader().load('/campus/hifi/walc/brick.jpg', loaded);
      expect(images).toHaveLength(0); // nothing was requested
      expect(hold.waiting).toBe(1);
      expect(texture.image).toBeFalsy();

      hold.open();
      expect(images.map((i) => i.src)).toEqual(['/campus/hifi/walc/brick.jpg']);
      images[0].listeners.load.call(images[0], {});
      expect(texture.image).toBe(images[0]);
      expect(loaded).toHaveBeenCalledWith(texture);
    });

    it('a load that code waits for is requested at once: an error callback, and loadAsync', async () => {
      const images = fakeImages();
      const hold = installHold(ImageLoader);
      hold.close();

      new TextureLoader().load('/campus/sky/day.jpg', undefined, undefined, () => {});
      expect(images.map((i) => i.src)).toEqual(['/campus/sky/day.jpg']);

      const waited = new TextureLoader().loadAsync('/weapons/m4.jpg');
      expect(images.map((i) => i.src)).toEqual(['/campus/sky/day.jpg', '/weapons/m4.jpg']);
      images[1].listeners.load.call(images[1], {});
      expect((await waited).image).toBe(images[1]);
      expect(hold.waiting).toBe(0);
    });
  });
});

describe('holding textures while the campus is built', () => {
  it('holds them until the campus is built when no download says the line is fast', () => {
    const { Loader, started } = fakeLoader();
    const { Observer, made } = fakeObserver();
    let clock = 100;
    const hold = holdTexturesWhileSlow({ Loader, Observer, now: () => clock });
    expect(made[0].options).toEqual({ type: 'resource', buffered: true });

    const loader = new Loader();
    loader.load('/a.jpg');
    made[0].deliver([download(40_000, 900), download(3_276_749, 10_900)]); // small, then large and slow
    loader.load('/b.jpg');
    expect(started).toEqual([]);
    expect(hold.info).toMatchObject({ why: null, line: 'slow' });
    (loader.load as (...a: unknown[]) => unknown)('/sky.jpg', undefined, undefined, () => {}); // waited for
    expect(started).toEqual(['/sky.jpg']);

    clock = 30_100;
    hold.open('built');
    expect(started).toEqual(['/sky.jpg', '/a.jpg', '/b.jpg']);
    expect(hold.info).toEqual({ held: 2, passed: 1, why: 'built', ms: 30_000, line: 'slow' });
    expect(made[0].connected).toBe(false);

    loader.load('/c.jpg');
    expect(started).toEqual(['/sky.jpg', '/a.jpg', '/b.jpg', '/c.jpg']);
  });

  it('opens as soon as a large download came quickly, and stays open', () => {
    const { Loader, started } = fakeLoader();
    const { Observer, made } = fakeObserver();
    let clock = 0;
    const hold = holdTexturesWhileSlow({ Loader, Observer, now: () => clock });
    const loader = new Loader();
    loader.load('/a.jpg');
    expect(started).toEqual([]);

    clock = 240;
    made[0].deliver([download(520_000, 900), download(3_276_749, 221)]); // slow start, then the line's speed
    expect(started).toEqual(['/a.jpg']);
    expect(hold.info).toEqual({ held: 1, passed: 0, why: 'fast', ms: 240, line: 'fast' });
    expect(made[0].connected).toBe(false);

    loader.load('/b.jpg');
    expect(started).toEqual(['/a.jpg', '/b.jpg']);
    clock = 9000;
    hold.open('built');
    expect(hold.info).toEqual({ held: 1, passed: 0, why: 'fast', ms: 240, line: 'fast' });
  });

  it('opens for a visitor whose large files are in the cache', () => {
    const { Loader, started } = fakeLoader();
    const { Observer, made } = fakeObserver();
    const hold = holdTexturesWhileSlow({ Loader, Observer, now: () => 0 });
    new Loader().load('/a.jpg');
    made[0].deliver([download(751_000, 30, true)]);
    expect(started).toEqual(['/a.jpg']);
    expect(hold.info.why).toBe('fast');
  });

  it('?texhold=1 holds until the campus is built whatever the line', () => {
    const { Loader, started } = fakeLoader();
    const { Observer, made } = fakeObserver();
    const hold = holdTexturesWhileSlow({ flag: '1', Loader, Observer, now: () => 0 });
    expect(made).toHaveLength(0); // the line is not asked
    new Loader().load('/a.jpg');
    expect(started).toEqual([]);
    hold.open('built');
    expect(started).toEqual(['/a.jpg']);
    expect(hold.info).toMatchObject({ held: 1, why: 'built' });
  });

  it('?texhold=0 never holds', () => {
    const { Loader, started } = fakeLoader();
    const { Observer, made } = fakeObserver();
    const hold = holdTexturesWhileSlow({ flag: '0', Loader, Observer, now: () => 0 });
    new Loader().load('/a.jpg');
    expect(started).toEqual(['/a.jpg']);
    expect(made).toHaveLength(0);
    hold.open('built');
    expect(hold.info).toEqual({ held: 0, passed: 0, why: 'off', ms: null, line: null });
  });

  it('never holds in a browser that cannot say how fast the line is', () => {
    const { Loader, started } = fakeLoader();
    const hold = holdTexturesWhileSlow({ Loader, Observer: null, now: () => 0 });
    new Loader().load('/a.jpg');
    expect(started).toEqual(['/a.jpg']);
    expect(hold.info.why).toBe('unmeasured');
  });
});
