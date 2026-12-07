#!/usr/bin/env node
// Footprint dump for a new tools/plans/buildings/<id>.json: builds hotspot modules through the real loader (plain Node,
// cpu-check's shim) and prints, per module, its solids (world rings rounded to 0.1 m, base/top in world y and relative
// to the module floor), boxes, the loader's base y, the group's world bbox, whether it already has an interior and the
// mesh tops (y max of the group above the base). Paste the building's rings into footprint/tops; floors come from the
// module's own storey heights.
// Usage: node tools/plans/footprint.mjs <id>[,<id>...] [--json]
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { loadShim } from './lib/shim.mjs';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(HERE, '../..');
const argv = process.argv.slice(2);
const IDS = (argv.find((a) => !a.startsWith('-')) || '').split(',').filter(Boolean);
if (!IDS.length) {
  console.error('usage: node tools/plans/footprint.mjs <id>[,<id>...] [--json]');
  process.exit(2);
}
const { THREE, freshTerrain, SRC, noop } = await loadShim(ROOT);
const { loadAllHotspots } = await import(
  pathToFileURL(path.join(SRC, 'campus/hifi/hotspots.js')).href
);
const zone = JSON.parse(readFileSync(path.join(ROOT, 'data/zones/hifi-campus.json'), 'utf8'));
const matCache = new Map();
const G = {
  terrain: freshTerrain(),
  camera: new THREE.PerspectiveCamera(70, 16 / 9, 0.1, 900),
  campusTick: [],
  walk: false,
  walkCrossings: [],
  plazaExclude: [],
  mats: {
    get: (k, o = {}) => {
      if (!matCache.has(k))
        matCache.set(k, new THREE.MeshStandardMaterial({ roughness: 0.8, ...o }));
      return matCache.get(k);
    },
  },
  render: {},
  events: { emit: noop, on: noop },
};
const ol = console.log,
  ow = console.warn,
  oi = console.info;
console.log = console.warn = console.info = noop;
let hot;
try {
  hot = await loadAllHotspots(G, zone, { filter: IDS.join(',') });
} finally {
  console.log = ol;
  console.warn = ow;
  console.info = oi;
}
const r1 = (v) => Math.round(v * 10) / 10,
  r2 = (v) => Math.round(v * 100) / 100;
const out = [];
for (const id of IDS) {
  const l = hot.list.find((q) => q.name === id || q.id === id);
  if (!l) {
    out.push({ id, error: 'not built (unknown id, or it failed)' });
    continue;
  }
  const base = l.base ?? 0;
  const box = new THREE.Box3().setFromObject(l.group);
  out.push({
    id,
    base: r2(base),
    interior: !!l.interior,
    bbox: box.isEmpty() ? null : [r1(box.min.x), r1(box.min.z), r1(box.max.x), r1(box.max.z)],
    top: box.isEmpty() ? null : r2(box.max.y - base),
    solids: (l.solids || []).map((s) => ({
      poly: s.poly.map(([x, z]) => [r1(x), r1(z)]),
      base: r2((s.base ?? base) - base),
      top: r2((s.top ?? base) - base),
    })),
    boxes: (l.boxes || []).length,
  });
}
if (argv.includes('--json')) ol(JSON.stringify(out, null, 1));
else
  for (const o of out) {
    if (o.error) {
      ol(`${o.id}: ${o.error}`);
      continue;
    }
    ol(
      `${o.id}: base y ${o.base}, interior ${o.interior}, bbox ${JSON.stringify(o.bbox)}, top ${o.top}, boxes ${o.boxes}`,
    );
    for (const s of o.solids) ol(`  solid base ${s.base} top ${s.top} ${JSON.stringify(s.poly)}`);
  }
process.exit(0);
