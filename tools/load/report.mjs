// What a traced first visit downloaded before the game was ready, and after.
//   node tools/load/report.mjs <trace.json> [--top N]
import { readFileSync } from 'node:fs';

const t = JSON.parse(readFileSync(process.argv[2], 'utf8'));
const top = Number(process.argv[process.argv.indexOf('--top') + 1] || 25) || 25;
const mb = (n) => (n / 1048576).toFixed(2).padStart(6);
const path = (u) => {
  try {
    return new URL(u).pathname;
  } catch {
    return u.slice(0, 60);
  }
};
const R = t.requests.filter((r) => !r.url.startsWith('data:') && !r.url.startsWith('blob:'));
const ready = t.readyAt ?? Infinity;
const kind = (p) =>
  /\.(js|mjs)$/.test(p)
    ? 'js'
    : /\.(png|jpg|jpeg|webp|ktx2|avif)$/.test(p)
      ? 'image'
      : /\.(glb|gltf|bin|gz)$/.test(p)
        ? 'model/data'
        : /\.(json)$/.test(p)
          ? 'json'
          : /\.(mp3|ogg|wav|m4a)$/.test(p)
            ? 'audio'
            : /\.(woff2?|ttf|otf)$/.test(p)
              ? 'font'
              : /\.(wasm)$/.test(p)
                ? 'wasm'
                : 'other';
console.log(`${t.url}  throttle ${t.kbps || 'none'} kbit/s`);
console.log(
  `ready after ${t.readyAt?.toFixed(1)} s; everything after ${t.total.toFixed(1)} s; boot ${JSON.stringify(t.boot)}`,
);
const done = R.filter((r) => r.end !== undefined && r.end <= ready),
  flying = R.filter((r) => r.start <= ready && (r.end === undefined || r.end > ready)),
  later = R.filter((r) => r.start > ready);
const sum = (a) => a.reduce((s, r) => s + (r.bytes ?? 0), 0);
console.log(
  `before ready: ${done.length} requests finished, ${mb(sum(done))} MB; ${flying.length} still coming (${mb(sum(flying))} MB in the end); after ready: ${later.length} started, ${mb(sum(later))} MB; all ${R.length}, ${mb(sum(R))} MB`,
);
for (const [name, set] of [
  ['finished before ready', done],
  ['in flight at ready', flying],
  ['started after ready', later],
]) {
  const by = {};
  for (const r of set) {
    const k = kind(path(r.url));
    by[k] ??= { n: 0, b: 0 };
    by[k].n++;
    by[k].b += r.bytes ?? 0;
  }
  console.log(
    `  ${name}: ` +
      Object.entries(by)
        .sort((a, b) => b[1].b - a[1].b)
        .map(([k, v]) => `${k} ${v.n} (${mb(v.b).trim()} MB)`)
        .join(', '),
  );
}
const dirs = {};
for (const r of done) {
  const p = path(r.url).split('/').slice(0, 4).join('/');
  dirs[p] ??= { n: 0, b: 0 };
  dirs[p].n++;
  dirs[p].b += r.bytes ?? 0;
}
console.log('by folder, finished before ready:');
for (const [k, v] of Object.entries(dirs)
  .sort((a, b) => b[1].b - a[1].b)
  .slice(0, 14))
  console.log(`  ${mb(v.b)} MB  ${String(v.n).padStart(4)}  ${k}`);
console.log(`largest finished before ready (MB, start s -> end s, priority, encoding):`);
for (const r of [...done].sort((a, b) => (b.bytes ?? 0) - (a.bytes ?? 0)).slice(0, top))
  console.log(
    `  ${mb(r.bytes ?? 0)}  ${r.start.toFixed(1).padStart(6)} -> ${r.end.toFixed(1).padStart(6)}  ${(r.prio ?? '').padEnd(8)} ${(r.enc ?? '-').padEnd(4)} ${path(r.url)}`,
  );
const protos = {};
for (const r of R) protos[r.proto ?? '?'] = (protos[r.proto ?? '?'] ?? 0) + 1;
const conns = new Set(R.map((r) => r.conn).filter(Boolean));
console.log(
  `protocols ${JSON.stringify(protos)}; ${conns.size} connections; errors: ${t.errors.length ? t.errors.slice(0, 3).join(' | ').slice(0, 300) : 'none'}`,
);
