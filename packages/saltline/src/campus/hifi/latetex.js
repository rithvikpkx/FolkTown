// Textures whose image finishes downloading after the game is ready (the queue behind prewarm.js' per-frame uploads).
//
// Handing such an image to WebGL as it is makes the browser decode it on the main thread inside the upload: about 45 ms
// for a 2048 px JPEG, and once more for every material that loaded the same file. On a slow connection the textures
// keep arriving for a minute after ready, and that was a minute of stutter.
//
// So a texture that turns up ready with an undecoded image is not uploaded as it is. It is handed to `decode` (prewarm's
// toBitmaps: points the copies of one file at one source and decodes off the main thread) and held back until that is
// done: its version is set to 0, which makes three, and this queue, treat it as not loaded yet. After that it is
// uploaded like any other texture, within the frame budget.

/**
 * @param {object} io
 * @param {(t: object) => boolean} io.uploaded   the texture is on the GPU
 * @param {(t: object) => boolean} io.ready      its image has loaded (false while version is 0)
 * @param {(t: object) => boolean} io.busy       its source is being decoded
 * @param {(t: object) => boolean} io.undecoded  its image would be decoded on the main thread by an upload
 * @param {(t: object) => void} io.upload
 * @param {(entries: object[]) => unknown} io.decode  may return a promise; merging copies must happen before it returns
 * @param {() => number} [io.now]
 * @param {number} [io.giveUpMs]  a decode that takes longer stops holding its textures back
 */
export function createLateQueue({
  uploaded,
  ready,
  busy,
  undecoded,
  upload,
  decode,
  now = () => performance.now(),
  giveUpMs = 10000,
}) {
  const held = new Map(); // texture -> the version to give back
  const release = (entries) => {
    for (const e of entries) {
      const v = held.get(e.t);
      if (v === undefined) continue;
      held.delete(e.t);
      e.t.version = Math.max(e.t.version, v);
    }
  };
  return {
    held,
    /**
     * One frame. `pending` is [{ t }], nearest first; an entry is removed once its texture is uploaded. Uploads until
     * `budgetMs` is spent (always at least one) and returns how many.
     */
    step(pending, budgetMs) {
      const t0 = now();
      const fresh = [];
      let n = 0;
      let spent = false;
      for (let i = 0; i < pending.length; i++) {
        const e = pending[i];
        const t = e.t;
        if (uploaded(t)) {
          pending.splice(i--, 1);
          continue;
        }
        if (held.has(t) || !ready(t) || busy(t)) continue;
        if (!e.sent && undecoded(t)) {
          e.sent = true; // once: a failed decode falls back to the plain upload
          fresh.push(e);
          continue;
        }
        if (spent) continue; // keep looking for arrivals to hold back
        upload(t);
        pending.splice(i--, 1);
        n++;
        if (now() - t0 > budgetMs) spent = true;
      }
      if (fresh.length) {
        const done = decode(fresh);
        for (const e of fresh) {
          held.set(e.t, e.t.version);
          e.t.version = 0;
        }
        // a decode that hangs must not keep a loaded texture off the screen: then three uploads it as it is when it is drawn
        let timer;
        const gaveUp = new Promise((ok) => {
          timer = setTimeout(ok, giveUpMs);
        });
        Promise.race([Promise.resolve(done).catch(() => {}), gaveUp]).then(() => {
          clearTimeout(timer);
          release(fresh);
        });
      }
      return n;
    },
  };
}
