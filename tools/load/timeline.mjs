// Per 2 s of a trace: how many bytes each kind of file was receiving (spread evenly over each request's life),
// to see what had the line and when it idled.   node tools/load/timeline.mjs <trace.json> [until s]
import { readFileSync } from 'node:fs';

const t = JSON.parse(readFileSync(process.argv[2], 'utf8')),
  until = Number(process.argv[3] || (t.readyAt ?? 60) + 4);
const p = (u) => {
  try {
    return new URL(u).pathname;
  } catch {
    return u;
  }
};
const kind = (x) =>
  /\.(js|mjs)$/.test(x)
    ? 'js'
    : /terrain/.test(x)
      ? 'terrain'
      : /\.(png|jpg|jpeg|webp)$/.test(x)
        ? 'image'
        : /\.(glb|gltf|bin|gz)$/.test(x)
          ? 'model'
          : 'other';
const kinds = ['js', 'terrain', 'model', 'image', 'other'],
  step = 2;
console.log('  t (s)   ' + kinds.map((k) => k.padStart(8)).join('') + '   total KB/s');
for (let a = 0; a < until; a += step) {
  const sum = Object.fromEntries(kinds.map((k) => [k, 0]));
  for (const r of t.requests) {
    if (/^(data|blob):/.test(r.url) || !(r.bytes > 0) || r.end == null) continue;
    const s = r.first ?? r.start,
      e = Math.max(r.end, s + 0.001);
    const overlap = Math.max(0, Math.min(e, a + step) - Math.max(s, a));
    if (overlap > 0) sum[kind(p(r.url))] += r.bytes * (overlap / (e - s));
  }
  const total = kinds.reduce((n, k) => n + sum[k], 0);
  console.log(
    `${String(a).padStart(4)}-${String(a + step).padEnd(4)}` +
      kinds.map((k) => (sum[k] / 1024 / step).toFixed(0).padStart(8)).join('') +
      `   ${(total / 1024 / step).toFixed(0).padStart(6)}` +
      (t.readyAt >= a && t.readyAt < a + step ? '   <- ready' : ''),
  );
}
