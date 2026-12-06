/**
 * Texture downloads held back while the campus is put together over a slow line.
 *
 * The start waits for the game's code, the terrain, and the models and data the buildings are made from: about 8 MB.
 * It does not wait for textures. But every building asks for its textures as it is built, so about 190 of them
 * (49 MB) used to be downloading at the same time, and on a slow line they took most of it from the files the start
 * does wait for.
 *
 * While the hold is closed, an image asked for through three's ImageLoader (which is what TextureLoader uses) is put
 * in a queue instead of being requested, and `open()` requests them all in the order they were asked for. The
 * texture is the same object either way: blank until its image arrives, as it already was on a slow line.
 *
 * Never held, because somebody may be waiting for the answer and a held load would stall them (a campus module
 * that stalls for 90 s is left out of the world):
 *   - a load that was given an error callback: a promise around a load, `loadAsync`, the textures of a GLTFLoader;
 *   - `blob:` and `data:` addresses, the images inside a GLB: there is nothing to download.
 * So a texture that code waits for must be loaded with an error callback, which waiting code has anyway.
 *
 * A load that nobody waits for but that wants to hear of a failure (to fall back to a plain colour) wraps its
 * error callback in `canWait(...)`: that load is held like the rest. Without the wrapper it still works, it only
 * downloads beside the files the start waits for; `info.passed` counts those, for whoever looks for them.
 *
 * The hold opens as soon as the line shows it is fast (`lineSays`), and in any case when the buildings are built:
 * from then on the start waits for the processor, not for the line. On a fast line the textures download while the
 * processor builds the campus and most are in before the start; holding them there would only make them late.
 * `?texhold=1` holds until the buildings are built whatever the line, `?texhold=0` never holds.
 */
import { ImageLoader } from 'three';

/**
 * A line that delivers a large file at this rate or better is fast: nothing is held on it. Measured on 6 December
 * 2026 (docs/build-status.md): at 16 Mbit/s holding brought the start 0.4 s forward and made the textures start 4 s
 * later, so that line has to count as fast (the terrain came at 0.8 to 0.9 MB/s there, sharing the line with the
 * code); at 5 Mbit/s the hold is worth 1 s and at 2.4 Mbit/s 6 s.
 */
export const FAST_BYTES_PER_S = 0.75e6;
/** Only a file this large says anything about the line: a small one arrives in a packet or two on any line. */
export const LARGE_BYTES = 200e3;

const CAN_WAIT = Symbol.for('folktown.textureHold.canWait');

/**
 * Marks the error callback of a load nobody waits for, so the hold may keep the load:
 * `loader.load(url, onLoad, undefined, canWait(() => material.color.set(fallback)))`.
 */
export function canWait(onError) {
  onError[CAN_WAIT] = true;
  return onError;
}

/** Whether there is something to download at this address (not an image that is already here, inside a GLB). */
const downloads = (url) => typeof url === 'string' && !/^(blob|data):/i.test(url);

/** Whether a load may be held: there is something to download, and nobody is waiting to hear how it ends. */
export const holdable = (url, onError) => downloads(url) && (!onError || onError[CAN_WAIT] === true);

/**
 * What one finished download (a PerformanceResourceTiming entry) says about the line: 'fast' when a large file came
 * out of the browser's cache or at FAST_BYTES_PER_S or better, 'slow' when a large file came slower, and null when
 * the file is too small to say. A visitor whose large files are in the cache has the textures there too.
 */
export function lineSays(entry, fast = FAST_BYTES_PER_S) {
  const body = entry.encodedBodySize || 0;
  if (body < LARGE_BYTES) return null;
  if ((entry.transferSize || 0) < body) return 'fast'; // the body did not cross the line: it was in the cache
  const ms = entry.responseEnd - entry.responseStart;
  return !(ms > 0) || body / (ms / 1000) >= fast ? 'fast' : 'slow';
}

/** The queue itself: `take` a load while it is closed and it starts at `open`. */
export function createHold() {
  const queue = [];
  let closed = false, passed = 0;
  return {
    get closed() { return closed; },
    get waiting() { return queue.length; },
    /** How many downloads went ahead while it was closed, because their error callback says somebody may be waiting. */
    get passed() { return passed; },
    close() { closed = true; },
    /** True when the load was put in the queue (the caller must not start it); false when the caller starts it now. */
    take(url, onError, start) {
      if (!closed) return false;
      if (!holdable(url, onError)) { if (downloads(url)) passed++; return false; }
      queue.push(start);
      return true;
    },
    /** Starts every held load in the order they were asked for, and says how many. Opening twice does nothing more. */
    open() {
      closed = false;
      const starts = queue.splice(0);
      for (const start of starts) {
        try { start(); } catch (e) { console.warn('[texture-hold] a held load did not start', e); }
      }
      return starts.length;
    },
  };
}

const HOLD = Symbol.for('folktown.textureHold');

/**
 * Puts one hold in front of every load of a loader class (three's ImageLoader unless another is given) and returns
 * it; a second call returns the same hold. A held load returns undefined where the loader returns its image, which
 * TextureLoader never looks at.
 */
export function installHold(Loader = ImageLoader) {
  const proto = Loader.prototype;
  if (Object.hasOwn(proto, HOLD)) return proto[HOLD];
  const hold = createHold(), load = proto.load;
  proto.load = function (url, onLoad, onProgress, onError) {
    if (hold.take(url, onError, () => load.call(this, url, onLoad, onProgress, onError))) return undefined;
    return load.call(this, url, onLoad, onProgress, onError);
  };
  proto[HOLD] = hold;
  return hold;
}

/** Whether the browser reports what each download weighed and how long its body took. */
const canMeasure = (Observer) =>
  typeof Observer === 'function' && typeof PerformanceResourceTiming !== 'undefined' && 'transferSize' in PerformanceResourceTiming.prototype;

/**
 * Closes the hold while the campus is being put together, unless the line shows it is fast first. The caller calls
 * `open('hotspots')` when the buildings are built, and `open('built')` in a `finally` around the whole of it, so
 * nothing can leave textures held.
 *
 * `info` says what happened, for the tools: `held` (how many loads waited), `passed` (how many downloads went ahead
 * meanwhile because somebody may be waiting for them), `why` it opened ('fast', 'hotspots', 'built', or 'off' /
 * 'unmeasured' when it never closed), `ms` (how long it was closed) and `line` (the last thing a download said about the line).
 *
 * @param {{ flag?: string | null, Loader?: Function, Observer?: Function, now?: () => number }} [io]
 */
export function holdTexturesWhileSlow({ flag = null, Loader = ImageLoader, Observer = globalThis.PerformanceObserver, now = () => performance.now() } = {}) {
  const info = { held: 0, passed: 0, why: null, ms: null, line: null };
  // a browser that cannot say how fast the line is gets no hold: on a fast line the hold would only make textures late
  if (flag === '0' || (flag !== '1' && !canMeasure(Observer))) {
    info.why = flag === '0' ? 'off' : 'unmeasured';
    return { open() {}, info };
  }
  const hold = installHold(Loader), t0 = now(), passed0 = hold.passed;
  let watch = null;
  const open = (why) => {
    if (info.why) return;
    info.why = why; info.ms = Math.round(now() - t0);
    if (watch) { watch.disconnect(); watch = null; }
    info.passed = hold.passed - passed0;
    info.held = hold.open();
  };
  hold.close();
  if (flag !== '1') {
    watch = new Observer((list) => {
      for (const entry of list.getEntries()) {
        const says = lineSays(entry);
        if (says) info.line = says;
        if (says === 'fast') { open('fast'); return; }
      }
    });
    // buffered: what the page has downloaded so far (its own code, at least) counts too
    watch.observe({ type: 'resource', buffered: true });
  }
  return { open, info };
}
