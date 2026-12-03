// Corrections to the colliders, from an audit of collision against what is drawn (tools/collision-audit): colliders
// that stand where nothing is drawn are dropped, raised to what is drawn above head height, or cut down to the part
// that has something behind it, and drawn walls that had no collider get one.
//
// collision-fixes.json is written by tools/collision-audit/fixes.mjs; lengths in it are centimetres.
//   modules.<name>   drop:  [['s' | 'b', index, x0, z0, x1, z1, top]]         a solid or box of the module, by its place in the list
//                    raise: [[... , base]]                                    the same, with the height its base goes up to
//                    add:   [[x0, z0, x1, z1, y0, y1, flags]]                 a box
//                           [[x0, z0, x1, z1, x2, z2, x3, z3, y0, y1, flags]] a four-cornered prism
//   massing          drop / raise, by the building's id and box
//   trees.drop       [[x, z]] the trunk colliders of trees that are not drawn
//   trees.add        [x, z, w, d, y0, h, ...] one flat list: the trunks of drawn trees that had no collider (the woods).
//                    x, z, w, d: the trunk's box in quarter metres; y0, h: its base and height in tenths of a metre
//   world.add        boxes and prisms that belong to no module (street furniture, what is left of a massing collider)
// flags: 1 metal, 4 wood (else concrete), 2 the bots' map takes it in.
//
// A reference carries the box and top the collider had at the audit. One that no longer matches (the module was
// edited since) is skipped and counted as stale: run the audit again. The collision bake refuses a stale file.
//
// The file is large, so it is a chunk of its own: loadFixes() fetches it, and the campus waits for it before the
// first module is put together (index.js). Nothing is corrected before that.
let FIXES = null, loading = null;
export const loadFixes = () => (loading ||= import('./collision-fixes.json').then((m) => (FIXES = m.default)));

const CM = 100, TOL = 0.05; // centimetres in a metre; how far a collider may be from where the audit saw it
const same = (a, b) => Math.abs(a - b) <= TOL;

/** an added shape in the form hotspots.js gives a module's solids ({ solid }) and boxes ({ box }) */
function added(a) {
  const n = a.length, flags = a[n - 1], y0 = a[n - 3] / CM, y1 = a[n - 2] / CM;
  const surface = flags & 1 ? 'metal' : flags & 4 ? 'wood' : 'concrete', noNav = !(flags & 2);
  if (n === 7) {
    return { box: { min: { x: a[0] / CM, y: y0, z: a[1] / CM }, max: { x: a[2] / CM, y: y1, z: a[3] / CM }, surface, noNav, ground: y0, tag: 'fix' } };
  }
  const poly = [];
  let x0 = Infinity, z0 = Infinity, x1 = -Infinity, z1 = -Infinity;
  for (let i = 0; i < n - 3; i += 2) {
    const x = a[i] / CM, z = a[i + 1] / CM;
    poly.push([x, z]);
    x0 = Math.min(x0, x); x1 = Math.max(x1, x); z0 = Math.min(z0, z); z1 = Math.max(z1, z);
  }
  return { solid: { poly, bb: [x0, z0, x1, z1], base: y0, top: y1, relTop: y1 - y0, surface, elevated: false, noNav, noProxy: true, tag: 'fix' } };
}

/**
 * The colliders of one module with its corrections: { solids, boxes, stale }, in the form of the record's own lists
 * (hotspots.js postProcess), or null when the file has nothing for the module. The record's lists are left as they
 * are: they still say what the module covers (massing it replaces, grass, the far proxy).
 */
export function fixModule(name, record, fixes = FIXES) {
  const m = fixes?.modules?.[name];
  if (!m) return null;
  const lists = { s: record.solids.slice(), b: (record.boxes || []).slice() };
  let stale = 0;
  const find = (ref) => {
    const q = lists[ref[0]]?.[ref[1]];
    if (!q) return null;
    const now = ref[0] === 's' ? [q.bb[0], q.bb[1], q.bb[2], q.bb[3], q.top] : [q.min.x, q.min.z, q.max.x, q.max.z, q.max.y];
    for (let i = 0; i < 5; i++) if (!same(now[i], ref[2 + i] / CM)) return null;
    return q;
  };
  const raised = [];
  for (const ref of m.raise || []) {
    const q = find(ref);
    if (!q) { stale++; continue; }
    const base = ref[7] / CM;
    raised.push([ref, ref[0] === 's' ? { ...q, base, elevated: true } : { ...q, min: { ...q.min, y: base }, noNav: true }]);
  }
  const dropped = [];
  for (const ref of m.drop || []) {
    if (find(ref)) dropped.push(ref);
    else stale++;
  }
  for (const [ref, q] of raised) lists[ref[0]][ref[1]] = q;
  for (const ref of dropped) lists[ref[0]][ref[1]] = null;
  const solids = lists.s.filter(Boolean), boxes = lists.b.filter(Boolean);
  for (const a of m.add || []) {
    const q = added(a);
    if (q.solid) solids.push(q.solid);
    else boxes.push(q.box);
  }
  return { solids, boxes, stale };
}

/**
 * The corrections that belong to no module. footprints: the massing buildings (campus/index.js loadCampus, lifted onto
 * the terrain), trees: the trees with a trunk collider. Returns
 *   footprints  those that keep a collider; a raised one carries `raised`, the height of its new base
 *   trees       those that keep theirs
 *   trunks      the trunks that get a collider: { x, z, radius } for the bots' map, like a tree, and the box { min, max }
 *   solids, boxes  the added shapes, as fixModule gives them
 *   stale       references that no longer match
 */
export function fixWorld(footprints, trees, fixes = FIXES) {
  const byId = new Map();
  for (const f of footprints) {
    const a = byId.get(String(f.id));
    if (a) a.push(f);
    else byId.set(String(f.id), [f]);
  }
  let stale = 0;
  const find = (ref) => {
    const f = (byId.get(String(ref[0])) || []).find((q) => same(q.minX, ref[1] / CM) && same(q.minZ, ref[2] / CM) && same(q.maxX, ref[3] / CM) && same(q.maxZ, ref[4] / CM) && same(q.top, ref[5] / CM));
    if (!f) stale++;
    return f;
  };
  const drop = new Set(), raise = new Map();
  for (const ref of fixes?.massing?.drop || []) { const f = find(ref); if (f) drop.add(f); }
  for (const ref of fixes?.massing?.raise || []) { const f = find(ref); if (f) raise.set(f, ref[6] / CM); }
  const gone = fixes?.trees?.drop || [];
  const keptTrees = gone.length ? trees.filter((t) => !gone.some(([x, z]) => same(t.x, x / CM) && same(t.z, z / CM))) : trees;
  stale += gone.length - (trees.length - keptTrees.length);
  const solids = [], boxes = [];
  for (const a of fixes?.world?.add || []) {
    const q = added(a);
    if (q.solid) solids.push(q.solid);
    else boxes.push(q.box);
  }
  const trunks = [], T = fixes?.trees?.add || [];
  for (let i = 0; i + 5 < T.length; i += 6) {
    const x0 = T[i] / 4, z0 = T[i + 1] / 4, x1 = x0 + T[i + 2] / 4, z1 = z0 + T[i + 3] / 4, y0 = T[i + 4] / 10;
    trunks.push({ x: (x0 + x1) / 2, z: (z0 + z1) / 2, radius: Math.max(x1 - x0, z1 - z0) / 2, min: { x: x0, y: y0, z: z0 }, max: { x: x1, y: y0 + T[i + 5] / 10, z: z1 } });
  }
  return {
    footprints: footprints.filter((f) => !drop.has(f)).map((f) => (raise.has(f) ? { ...f, raised: raise.get(f) } : f)),
    trees: keptTrees,
    trunks, solids, boxes, stale,
  };
}

/** footprints for the bots' map (modes/nav.js) from added shapes that stand on the ground */
export const fixNavFootprints = ({ solids, boxes }, id = 'fix') => [
  ...solids.filter((s) => !s.noNav).map((s) => ({ id, poly: s.poly.flatMap((p) => p), base: s.base, top: s.top, minX: s.bb[0], minZ: s.bb[1], maxX: s.bb[2], maxZ: s.bb[3] })),
  ...boxes.filter((b) => !b.noNav).map((b) => ({ id, poly: [b.min.x, b.min.z, b.max.x, b.min.z, b.max.x, b.max.z, b.min.x, b.max.z], base: b.min.y, top: b.max.y, minX: b.min.x, minZ: b.min.z, maxX: b.max.x, maxZ: b.max.z })),
];
