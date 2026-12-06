/**
 * Downloads started ahead of the code that will ask for them.
 *
 * A campus module that waits for a file in its `build` (the two statues wait for their models) used to ask for it
 * only when its turn to build came. The modules are built one after another, so by then the line had been idle for
 * as long as the modules before it took to build: seconds, on a slow line where that file then held the start up.
 *
 * A module opts in by exporting `ahead()`, which calls `fetchAhead(url)` for each file its build will wait for.
 * hifi/hotspots.js calls `ahead()` as soon as every module's code is in. The build then takes the bytes with
 * `takeAhead(url)` and falls back to an ordinary load when there are none, or when they failed.
 * `ahead()` must only start downloads: it runs before that module's build, in no particular order. It cannot wait
 * for anything either: the builds that follow keep the page busy for seconds, so an address it would only learn
 * from another import is asked for too late. When every build is done the loader warns about a download asked for
 * ahead that no build took.
 */
const started = new Map(); // address -> Promise<ArrayBuffer>

/** Starts downloading `url` now, once. A failure is kept for whoever takes it. */
export function fetchAhead(url, fetchFn = fetch) {
  if (started.has(url)) return;
  const bytes = Promise.resolve()
    .then(() => fetchFn(url))
    .then((res) => {
      if (!res.ok) throw new Error(`${url}: HTTP ${res.status}`);
      return res.arrayBuffer();
    });
  bytes.catch(() => {}); // not an unhandled rejection while nobody has taken it yet
  started.set(url, bytes);
}

/** The download started ahead for `url`, as a promise of its bytes, or null. It is handed out once. */
export function takeAhead(url) {
  const bytes = started.get(url) ?? null;
  started.delete(url);
  return bytes;
}

/**
 * The addresses asked for ahead that no build took, which are then forgotten. Each was a wasted download: the
 * module's `ahead()` and its build do not name the same address, or the build never got that far.
 */
export function dropAhead() {
  const urls = [...started.keys()];
  started.clear();
  return urls;
}
