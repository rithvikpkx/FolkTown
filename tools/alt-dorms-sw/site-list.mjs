// list site features of a site module whose points fall in a bbox: node site-list.mjs <module> x0 z0 x1 z1
const [mod, x0, z0, x1, z1] = process.argv.slice(2); const S = (await import(process.cwd() + '/' + mod)).default;
const inb = ([x, z]) => x >= +x0 && x <= +x1 && z >= +z0 && z <= +z1;
for (const [k, arr] of Object.entries(S)) for (const it of arr) {
  const pts = Array.isArray(it) ? (typeof it[0] === 'number' ? [it] : it) : it.pts || [[it.x, it.z]];
  if (!pts.some(inb)) continue;
  console.log(k, Array.isArray(it) ? '' : JSON.stringify({ ...it, pts: undefined }), JSON.stringify(pts).slice(0, 300));
}
