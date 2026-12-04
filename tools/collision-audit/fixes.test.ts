/**
 * Tests for tools/collision-audit/fixes.mjs: cells of the audit (0.25 m) to shapes, and audited squares to the
 * corrections file. The squares here are written by hand in the form page.js gives them.
 */
import { describe, expect, it } from 'vitest';
// @ts-expect-error a plain .mjs tool without types
import { buildFixes, CELL, components, fit, holes, key, outline, rects, simplify, unkey } from './fixes.mjs';

type Cell = { x: number; z: number };
const cells = (list: number[][]): Cell[] => list.map(([x, z]) => ({ x, z }));
const block = (x0: number, z0: number, w: number, h: number): Cell[] =>
  [...Array(w * h)].map((_, i) => ({ x: x0 + (i % w), z: z0 + Math.floor(i / w) }));
const asMap = (list: Cell[]) => new Map(list.map((c) => [key(c.x, c.z), c]));

/** is the point inside the shape (a box or a prism)? */
function inside(shape: number[], x: number, z: number): boolean {
  if (shape.length === 4) return x >= shape[0] && x <= shape[2] && z >= shape[1] && z <= shape[3];
  let c = false;
  for (let n = shape.length / 2, i = 0, j = n - 1; i < n; j = i++) {
    const xi = shape[i * 2], zi = shape[i * 2 + 1], xj = shape[j * 2], zj = shape[j * 2 + 1];
    if (zi > z !== zj > z && x < ((xj - xi) * (z - zi)) / (zj - zi) + xi) c = !c;
  }
  return c;
}
const covers = (shapes: number[][], list: Cell[]) =>
  list.every((c) => shapes.some((s) => inside(s, (c.x + 0.5) * CELL, (c.z + 0.5) * CELL)));

describe('cell keys', () => {
  it('round-trip, negative cells included', () => {
    for (const [x, z] of [[0, 0], [-1, -1], [-13400, 9800], [3200, -11600]]) expect(unkey(key(x, z))).toEqual([x, z]);
  });
});

describe('rects', () => {
  it('covers an L with two rectangles and nothing else', () => {
    const l = [...block(0, 0, 4, 1), ...block(0, 1, 1, 3)];
    const out = rects(l);
    expect(out).toHaveLength(2);
    const area = out.reduce((a: number, [x0, z0, x1, z1]: number[]) => a + (x1 - x0) * (z1 - z0), 0);
    expect(area).toBe(l.length);
  });
});

describe('components', () => {
  it('joins cells that touch at a corner and keeps apart those that do not', () => {
    const out = components(asMap(cells([[0, 0], [1, 1], [2, 2], [5, 0], [5, 1]])));
    expect(out.map((c: Cell[]) => c.length).sort()).toEqual([2, 3]);
  });
  it('can ask for a shared side', () => {
    const out = components(asMap(cells([[0, 0], [1, 1], [2, 2], [5, 0], [5, 1]])), true);
    expect(out.map((c: Cell[]) => c.length).sort()).toEqual([1, 1, 1, 2]);
  });
});

describe('holes', () => {
  it('fills the middle of a ring (a parked car) and nothing outside it', () => {
    const ring = block(0, 0, 8, 6).filter((c) => c.x === 0 || c.x === 7 || c.z === 0 || c.z === 5);
    const out = holes(ring);
    expect(out).toHaveLength(6 * 4);
    expect(out.every((c: Cell) => c.x > 0 && c.x < 7 && c.z > 0 && c.z < 5)).toBe(true);
  });
  it('leaves an open horseshoe alone', () => {
    const shoe = block(0, 0, 8, 6).filter((c) => c.x === 0 || c.x === 7 || c.z === 0);
    expect(holes(shoe)).toEqual([]);
  });
});

describe('outline', () => {
  it('goes round an L once, corner by corner', () => {
    const l = [...block(0, 0, 4, 1), ...block(0, 1, 1, 3)];
    expect(outline(l)).toEqual([[0, 0], [4, 0], [4, 1], [1, 1], [1, 4], [0, 4]]);
  });
  it('passes twice through a corner two of its cells share', () => {
    // a 2 by 2 block with a tail that comes back to touch it at a corner
    const shape = cells([[0, 0], [1, 0], [0, 1], [1, 1], [2, 1], [3, 1], [3, 0], [3, -1], [2, -1]]);
    const out = outline(shape);
    expect(out.filter(([x, z]: number[]) => x === 2 && z === 0)).toHaveLength(2);
    // every side of the outline is one cell side or more, and it closes
    let area = 0;
    out.forEach(([x, z]: number[], i: number) => { const [nx, nz] = out[(i + 1) % out.length]; area += x * nz - nx * z; });
    expect(Math.abs(area) / 2).toBe(shape.length);
  });
});

describe('simplify', () => {
  it('turns a staircase into its slope and keeps a real corner', () => {
    const stairs: number[][] = [[0, 0]];
    for (let i = 0; i < 20; i++) stairs.push([i + 1, i], [i + 1, i + 1]);
    stairs.push([0, 20]);
    const out = simplify(stairs, 0.75);
    expect(out).toEqual([[0, 0], [20, 20], [0, 20]]);
  });
});

describe('fit', () => {
  it('makes one box of a straight run along an axis', () => {
    const run = block(10, 4, 40, 1);
    const out = fit(run);
    expect(out).toHaveLength(1);
    expect(out[0]).toHaveLength(4);
    expect(covers(out, run)).toBe(true);
  });
  it('makes one thin prism of a diagonal fence instead of a staircase of boxes', () => {
    // a 45-degree staircase of cells, 15 m long
    const run: Cell[] = [];
    for (let i = 0; i < 42; i++) run.push({ x: i, z: i }, { x: i + 1, z: i });
    const out = fit(run);
    expect(out).toHaveLength(1);
    expect(out[0]).toHaveLength(8);
    expect(covers(out, run)).toBe(true);
    // thin: a point a metre to the side of the run is outside it
    expect(inside(out[0], 20 * CELL + 1, 20 * CELL - 1)).toBe(false);
  });
  it('keeps a long fence a degree off the axis thin', () => {
    // 100 m long, drifting 2 m sideways: its bounding box would be a wall 2 m thick
    const run: Cell[] = [];
    for (let i = 0; i < 400; i++) run.push({ x: i, z: Math.round(i * 0.02) });
    const out = fit(run);
    expect(out).toHaveLength(1);
    expect(out[0]).toHaveLength(8);
    const [ax, az, bx, bz, cx, cz] = out[0];
    expect(Math.hypot(bx - ax, bz - az)).toBeGreaterThan(99);
    expect(Math.hypot(cx - bx, cz - bz)).toBeLessThan(0.8);
  });

  it('traces a corner of two walls as one prism that leaves the ground inside it open', () => {
    const corner = [...block(0, 0, 40, 2), ...block(0, 2, 2, 38)];
    const out = fit(corner);
    expect(out).toHaveLength(1);
    expect(out[0]).toHaveLength(12);
    expect(covers(out, corner)).toBe(true);
    expect(inside(out[0], 20 * CELL, 20 * CELL)).toBe(false);
  });
  it('traces a building with a notch cut out of it as one prism', () => {
    // 20 m by 15 m with a 3 m by 2 m bite out of one side
    const body = block(0, 0, 80, 60).filter((c) => !(c.x >= 30 && c.x < 42 && c.z < 8));
    const out = fit(body, true);
    expect(out).toHaveLength(1);
    expect(out[0]).toHaveLength(16);
    expect(covers(out, body)).toBe(true);
    expect(inside(out[0], 36 * CELL, 4 * CELL)).toBe(false);
  });
  it('cuts a fence that goes all the way round a court in two, and leaves the court open', () => {
    const court = block(0, 0, 120, 80).filter((c) => c.x < 1 || c.x > 118 || c.z < 1 || c.z > 78);
    const out = fit(court);
    expect(out.length).toBeGreaterThanOrEqual(2);
    expect(covers(out, court)).toBe(true);
    expect(out.some((s: number[]) => inside(s, 60 * CELL, 40 * CELL))).toBe(false);
  });
  it('fills a small ring: a parked car is solid through and through', () => {
    const car = block(0, 0, 18, 8).filter((c) => c.x < 1 || c.x > 16 || c.z < 1 || c.z > 6);
    // (the caller fills what a ring encloses before fitting walls; loose fitting does it by itself)
    const out = fit(car, true);
    expect(out).toHaveLength(1);
    expect(inside(out[0], 9 * CELL, 4 * CELL)).toBe(true);
  });
  it('takes a rough blob as one box only when asked to be loose', () => {
    const blob = block(0, 0, 6, 6).filter((c) => !((c.x === 0 || c.x === 5) && (c.z === 0 || c.z === 5)) && !(c.x === 5 && c.z < 3));
    expect(fit(blob, true)).toHaveLength(1);
    expect(covers(fit(blob), blob)).toBe(true);
  });
});

// one 64 m square at the origin with a 32 m margin, as page.js reports it
const square = (over: Record<string, unknown>) => ({ x0: -32, z0: -32, walk: [], inv: [], wall: [], carve: [], keep: [], sky: [], expo: [], who: {}, ...over });
// cell (c, r) of that square is the world cell (c - 128, r - 128)
const flat3 = (list: Cell[], k: number, ...v: number[]) => list.flatMap((c) => [c.x, c.z, k, ...v]);

describe('buildFixes', () => {
  // collider 0: a 2 m by 1 m solid of the module "bed", base 98, top 104.5
  const cols = [['m:bed:s3', 0, 0, 2, 1, 98, 104.5, null], ['o:777', 10, 0, 14, 4, 98, 110, null], ['tree', 20, 20, 20.7, 20.7, 100, 106, null]];
  const all = block(128, 128, 8, 4);

  it('drops a collider the flood walked all over', () => {
    const { fixes, stats } = buildFixes(cols, [square({ carve: flat3(all, 0, -32768) })], ['bed']);
    expect(fixes.modules.bed.drop).toEqual([['s', 3, 0, 0, 200, 100, 10450]]);
    expect(fixes.modules.bed.raise).toEqual([]);
    expect(fixes.modules.bed.add).toEqual([]);
    expect(stats.dropped).toBe(1);
  });

  it('raises it instead when something is drawn overhead', () => {
    const { fixes } = buildFixes(cols, [square({ carve: flat3(all, 0, 10300) })], ['bed']);
    expect(fixes.modules.bed.raise).toEqual([['s', 3, 0, 0, 200, 100, 10450, 10300]]);
    expect(fixes.modules.bed.drop).toEqual([]);
  });

  it('keeps the part with something drawn behind it, as high as that is', () => {
    const carved = all.filter((c) => c.x < 132), kept = all.filter((c) => c.x >= 132);
    const { fixes, stats } = buildFixes(cols, [square({ carve: flat3(carved, 0, -32768), keep: flat3(kept, 0, 10060, 10000) })], ['bed']);
    expect(fixes.modules.bed.drop).toHaveLength(1);
    // one box over the kept half, from the collider's base to the drawn top, in the bots' map
    expect(fixes.modules.bed.add).toEqual([[100, 0, 200, 100, 9800, 10060, 2]]);
    expect(stats.trimmed).toBe(1);
  });

  it('does not keep a sliver along the edge with nothing drawn in it', () => {
    // the flood took all but one line of cells at the edge, under a roof (kept at 0: nothing drawn there)
    const line = all.filter((c) => c.z === 128), rest = all.filter((c) => c.z !== 128);
    let out = buildFixes(cols, [square({ carve: flat3(rest, 0, -32768), keep: flat3(line, 0, 0, 10000) })], ['bed']);
    expect(out.fixes.modules.bed.drop).toHaveLength(1);
    expect(out.fixes.modules.bed.add).toEqual([]);
    // a block of such cells three thick is the inside of a building and stays
    const thick = all.filter((c) => c.z <= 130), thin = all.filter((c) => c.z > 130);
    out = buildFixes(cols, [square({ carve: flat3(thin, 0, -32768), keep: flat3(thick, 0, 0, 10000) })], ['bed']);
    expect(out.fixes.modules.bed.add).toHaveLength(1);
  });

  it('lowers a block that towers over a knee-high wall, though the flood never got in', () => {
    const rim = all.filter((c) => c.x === 128 || c.x === 135 || c.z === 128 || c.z === 131), mid = all.filter((c) => !rim.includes(c));
    const { fixes, stats } = buildFixes(cols, [square({ keep: flat3(rim, 0, 10060, 10000), sky: flat3(mid, 0) })], ['bed']);
    expect(stats.lowered).toBe(1);
    expect(fixes.modules.bed.drop).toHaveLength(1);
    expect(fixes.modules.bed.add.length).toBeGreaterThan(0);
    for (const a of fixes.modules.bed.add) expect(a[a.length - 2]).toBe(10060);
  });

  it('leaves a collider alone when review.json says it stays', () => {
    const { fixes, stats } = buildFixes(cols, [square({ carve: flat3(all, 0, -32768) })], ['bed'], ['m:bed:s3']);
    expect(fixes.modules).toEqual({});
    expect(stats.untouched).toBe(1);
  });

  it('leaves a collider alone for a couple of cells at a corner', () => {
    const { fixes, stats } = buildFixes(cols, [square({ carve: flat3(all.slice(0, 2), 0, -32768), keep: flat3(all.slice(2), 0, 0, 10000) })], ['bed']);
    expect(fixes.modules).toEqual({});
    expect(stats.untouched).toBe(1);
  });

  it('files massing buildings and trees under their own headings', () => {
    const building = block(168, 128, 16, 16), trunk = block(208, 208, 3, 3);
    const { fixes } = buildFixes(cols, [square({ carve: [...flat3(building, 1, -32768), ...flat3(trunk, 2, -32768)] })], ['bed']);
    expect(fixes.massing.drop).toEqual([['777', 1000, 0, 1400, 400, 11000]]);
    expect(fixes.trees.drop).toEqual([[2035, 2035]]);
  });

  it('gives a drawn wall a collider unless one that stays is already there', () => {
    const wallAt = (c: Cell, ks: number[]) => [c.x, c.z, 10000, 10250, null, 1, ks, 1];
    const run = block(140, 160, 24, 1);
    const who = { 1: { mod: 'bed', path: 'bed/fence', mat: 'chain_link', metal: true } };
    // no collider there at all: one metal box 6 m long, from 0.6 m under the feet to the top of the wall
    let out = buildFixes(cols, [square({ wall: run.map((c) => wallAt(c, [])), who })], ['bed']);
    expect(out.fixes.modules.bed.add).toEqual([[300, 800, 900, 825, 9940, 10250, 3]]);
    // the massing building blocks there and stays: nothing to add
    out = buildFixes(cols, [square({ wall: run.map((c) => wallAt(c, [1])), who })], ['bed']);
    expect(out.fixes.modules).toEqual({});
    // the same building gives way: the wall needs its own collider after all
    out = buildFixes(cols, [square({ wall: run.map((c) => wallAt(c, [1])), carve: flat3(block(168, 128, 16, 16), 1, -32768), who })], ['bed']);
    expect(out.fixes.modules.bed.add).toHaveLength(1);
  });

  it('gives the bare trunk of a campus tree a wooden box', () => {
    const who = { 1: { mod: 'campus_trees', path: 'campus_trees', mat: '#8f7d6f', metal: false } };
    const { fixes, stats } = buildFixes(cols, [square({ wall: block(300, 300, 3, 3).map((c) => [c.x, c.z, 10000, 10900, null, 1, [], 1]), who })], ['bed']);
    // in the trees' own list: the cells' box in quarter metres (cell 300 - 128 = 172, three by three), from 0.6 m
    // under the feet (99.4 m) for 9.6 m, in tenths of a metre
    expect(fixes.trees.add).toEqual([172, 172, 3, 3, 994, 96]);
    expect(fixes.world.add).toEqual([]);
    expect(stats.trunks).toBe(1);
  });

  it('puts what no module owns in the world list, and skips thin posts whoever draws them', () => {
    const wallAt = (c: Cell, id: number) => [c.x, c.z, 10000, 10250, null, id, [], 1];
    const who = { 1: { mod: 'hifi_roads', path: 'hifi_roads/signs', mat: 'sign', metal: true }, 2: { mod: 'hifi_massing', path: 'hifi_massing/chunk', mat: 'brick', metal: false }, 3: { mod: 'bed', path: 'bed/porch', mat: 'wood', metal: false } };
    // a sign post two cells long, a 3 m wall, and a porch column that covers two cells by two
    const walls = [...block(140, 160, 2, 1).map((c) => wallAt(c, 1)), ...block(150, 170, 12, 1).map((c) => wallAt(c, 2)), ...block(180, 180, 2, 2).map((c) => wallAt(c, 3))];
    const { fixes, stats } = buildFixes(cols, [square({ wall: walls, who })], ['bed']);
    expect(fixes.world.add).toHaveLength(1);
    expect(fixes.world.add[0].slice(-1)).toEqual([2]);
    expect(fixes.modules).toEqual({});
    expect(stats.skippedPosts).toBe(6);
  });

  it('gives a pier three cells long a collider, and a sapling too', () => {
    const wallAt = (c: Cell, id: number) => [c.x, c.z, 10000, 10250, null, id, [], 1];
    const who = { 1: { mod: 'bed', path: 'bed/pier', mat: 'brick', metal: false }, 2: { mod: 'campus_trees', path: 'campus_trees', mat: '#8f7d6f', metal: false } };
    const { fixes, stats } = buildFixes(cols, [square({ wall: [...block(180, 180, 1, 3).map((c) => wallAt(c, 1)), wallAt({ x: 200, z: 200 }, 2)], who })], ['bed']);
    expect(fixes.modules.bed.add).toHaveLength(1);
    expect(fixes.trees.add).toEqual([72, 72, 1, 1, 994, 31]);
    expect(stats.skippedPosts).toBe(0);
  });

  // Squares that say what is firm at each kept cell (keepN: 6): the top of what is drawn, the ground, the top of what
  // is firm (solid geometry or a hedge; -100000: nothing firm)
  const NONE = -100000;
  const tops = (a: number[][]) => a.map((q) => q[q.length - 2]);

  it('makes what stays of a planting bed as high as its kerb, not as high as the grass in it', () => {
    // grass 1.5 m high all over a bed whose kerb and soil are 0.25 m: under a 6.5 m block, as in front of WALC
    const { fixes, stats } = buildFixes(cols, [square({ keepN: 6, keep: flat3(all, 0, 10150, 10000, 10025) })], ['bed']);
    expect(stats.lowered).toBe(1);
    expect(fixes.modules.bed.drop).toHaveLength(1);
    expect(fixes.modules.bed.add.length).toBeGreaterThan(0);
    expect(new Set(tops(fixes.modules.bed.add))).toEqual(new Set([10025])); // a step up, not a wall to jump at
  });

  it('keeps nothing where only grass and flowers are drawn', () => {
    const kerb = all.filter((c) => c.x < 132), grass = all.filter((c) => c.x >= 132);
    const { fixes } = buildFixes(cols, [square({ keepN: 6, keep: [...flat3(kerb, 0, 10150, 10000, 10025), ...flat3(grass, 0, 10150, 10000, NONE)] })], ['bed']);
    expect(fixes.modules.bed.drop).toHaveLength(1);
    expect(fixes.modules.bed.add).toEqual([[0, 0, 100, 100, 9800, 10025, 2]]);
  });

  it('keeps a hedge as high as the hedge', () => {
    const { fixes } = buildFixes(cols, [square({ keepN: 6, keep: flat3(all, 0, 10120, 10000, 10120) })], ['bed']);
    expect(new Set(tops(fixes.modules.bed.add))).toEqual(new Set([10120]));
  });

  it('leaves no sliver as high as the old block for a lamp post that stands at the rim of the bed', () => {
    // the post's cells reach the top of what is drawn far above (the lamp): three cells at the bed's rim
    const post = all.filter((c) => c.x === 135 && c.z <= 130), bed = all.filter((c) => !post.includes(c));
    let out = buildFixes(cols, [square({ keepN: 6, keep: [...flat3(bed, 0, 10150, 10000, 10025), ...flat3(post, 0, 10450, 10000, 10450)] })], ['bed']);
    expect(new Set(tops(out.fixes.modules.bed.add))).toEqual(new Set([10025]));
    expect(out.stats.keptPosts).toBe(3);
    // the same post well inside the bed (three cells by three) keeps its block: only a sliver at the rim goes
    const inside = all.filter((c) => c.x >= 131 && c.x <= 133 && c.z >= 129), around = all.filter((c) => !inside.includes(c));
    out = buildFixes(cols, [square({ keepN: 6, keep: [...flat3(around, 0, 10150, 10000, 10025), ...flat3(inside, 0, 10450, 10000, 10450)] })], ['bed']);
    expect(new Set(tops(out.fixes.modules.bed.add))).toEqual(new Set([10025, 10450]));
    expect(out.stats.keptPosts).toBe(0);
    // a pier is no post (five cells across, and a kept cell also has what is drawn in the cells around it): it stays
    // as high as the block was
    const pier = all.filter((c) => c.x >= 131), rest = all.filter((c) => c.x > 128 && c.x < 131), open = all.filter((c) => c.x === 128);
    out = buildFixes(cols, [square({ keepN: 6, carve: flat3(open, 0, -32768), keep: [...flat3(rest, 0, 10150, 10000, 10025), ...flat3(pier, 0, 10450, 10000, 10450)] })], ['bed']);
    expect(new Set(tops(out.fixes.modules.bed.add))).toEqual(new Set([10025, 10450]));
  });

  it('lets the trunk of a tree at the rim have its own box: a sliver that goes is not counted as kept', () => {
    // the same three cells, drawn by a tree this time (Loeb fountain's beds): the old block covered them, and when it
    // gives way the trunk must not be taken for something the block still stops
    const post = all.filter((c) => c.x === 135 && c.z <= 130), bed = all.filter((c) => !post.includes(c));
    const who = { 1: { mod: 'campus_trees', path: 'campus_trees', mat: '#8f7d6f', metal: false } };
    const { fixes, stats } = buildFixes(cols, [square({ keepN: 6, keep: [...flat3(bed, 0, 10150, 10000, 10025), ...flat3(post, 0, 10450, 10000, 10450)], wall: post.map((c) => [c.x, c.z, 10000, 10900, null, 1, [0], 1]), who })], ['bed']);
    expect(stats.keptPosts).toBe(3);
    expect(new Set(tops(fixes.modules.bed.add))).toEqual(new Set([10025]));
    expect(fixes.trees.add).toEqual([7, 0, 1, 3, 994, 96]);
    expect(stats.trunks).toBe(1);
  });

  it('cuts a block twice as high as its bench down to the bench, and leaves one that fits alone', () => {
    // WALC's bench blocks: 0.53 m of limestone under a collider 1.2 m high, which nobody can jump over
    const bench = [['m:bed:s3', 0, 0, 2, 1, 98, 101.2, null]];
    let out = buildFixes(bench, [square({ keepN: 6, keep: flat3(all, 0, 10053, 10000, 10053) })], ['bed']);
    expect(out.stats.lowered).toBe(1);
    expect(out.fixes.modules.bed.drop).toHaveLength(1);
    expect(new Set(tops(out.fixes.modules.bed.add))).toEqual(new Set([10055]));
    // 0.3 m over the bench is near enough
    const fits = [['m:bed:s3', 0, 0, 2, 1, 98, 100.83, null]];
    out = buildFixes(fits, [square({ keepN: 6, keep: flat3(all, 0, 10053, 10000, 10053) })], ['bed']);
    expect(out.stats.untouched).toBe(1);
    expect(out.fixes.modules.bed).toBeUndefined();
  });

  it('reads squares written before the firm top was recorded as before: as high as what is drawn', () => {
    const { fixes } = buildFixes(cols, [square({ keep: flat3(all, 0, 10150, 10000) })], ['bed']);
    expect(new Set(tops(fixes.modules.bed.add))).toEqual(new Set([10150]));
  });
});
