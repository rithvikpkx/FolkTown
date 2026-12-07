import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { Group, Mesh, MeshBasicMaterial, PlaneGeometry } from 'three';
import { describe, expect, it } from 'vitest';
import { cutApertures, dropCovered, exitsFromLayout, stoops, subtractBox } from './auto.js';
import { rmerge, rsub } from './geom.js';
import { inflate, terrainOver } from './index.js';
import { frameOf, prep } from './prep.js';

const DIR = join(__dirname, 'layouts');
const layouts = readdirSync(DIR)
  .filter((f) => f.endsWith('.json'))
  .map((f) => JSON.parse(readFileSync(join(DIR, f), 'utf8')));

// coarse room types tools/plans/lib/plan.mjs roomType() emits; anything else could be a leaked label
const TYPES = new Set([
  'stair',
  'lift',
  'restroom',
  'corridor',
  'lobby',
  'service',
  'storage',
  'kitchen',
  'dorm',
  'meeting',
  'lecture',
  'classroom',
  'complab',
  'lab',
  'office',
  'lounge',
  'gym',
  'worship',
  'chancel',
]);

describe('room-kit layouts (committed plan derivatives)', () => {
  it('has layouts', () => expect(layouts.length).toBeGreaterThan(0));

  for (const L of layouts) {
    describe(L.id, () => {
      it('carries geometry and coarse types only (no names, numbers or areas)', () => {
        const text = JSON.stringify(L);
        // no free-text fields beyond the fixed provenance note
        for (const k of ['name', 'label', 'number', 'num', 'dept', 'sf', 'area', 'use', 'occupant'])
          expect(text).not.toMatch(new RegExp(`"${k}"\\s*:`, 'i'));
        for (const r of L.ground.rooms) {
          expect(Object.keys(r).sort()).toEqual(['rects', 't']);
          expect(TYPES.has(r.t), `room type ${r.t}`).toBe(true);
        }
      });

      it('frame round-trips', () => {
        const F = frameOf(L);
        const [X, Z] = F.toW(12.3, -4.5);
        const [x, z] = F.toL(X, Z);
        expect(x).toBeCloseTo(12.3, 9);
        expect(z).toBeCloseTo(-4.5, 9);
      });

      it('prep is deterministic', () => {
        const rec = { wins: [], doors: [], recesses: [] };
        const a = JSON.stringify(prep(L, rec), (_, v) => (typeof v === 'function' ? undefined : v));
        const b = JSON.stringify(prep(L, rec), (_, v) => (typeof v === 'function' ? undefined : v));
        expect(a).toBe(b);
      });
    });
  }
});

describe('room-kit rect geometry', () => {
  it('subtracts a hole into covering pieces', () => {
    const parts = rsub([0, 0, 4, 4], [1, 1, 2, 2]);
    const area = parts.reduce((s, r) => s + (r[2] - r[0]) * (r[3] - r[1]), 0);
    expect(area).toBeCloseTo(15, 9);
  });
  it('merges abutting rects', () => {
    expect(
      rmerge([
        [0, 0, 1, 1],
        [1, 0, 2, 1],
      ]),
    ).toEqual([[0, 0, 2, 1]]);
  });
});

describe('room-kit terrain guard', () => {
  it('finds the highest terrain inside the shell rings only', () => {
    // a ridge at x = 10 (outside the first ring), a bump at (2, 2) inside it
    const T = {
      heightAt: (x: number, z: number) =>
        Math.abs(x - 10) < 0.5 ? 5 : Math.hypot(x - 2, z - 2) < 1 ? 0.3 : 0,
    };
    const o = terrainOver(T, [
      [
        [0, 0],
        [6, 0],
        [6, 6],
        [0, 6],
      ],
    ]);
    expect(o.max).toBeCloseTo(0.3, 9);
    expect(Math.hypot(o.at[0] - 2, o.at[1] - 2)).toBeLessThan(1);
  });
  it('inflates a ring outward whatever its winding', () => {
    const sq = [
      [0, 0],
      [4, 0],
      [4, 4],
      [0, 4],
    ];
    for (const r of [sq, [...sq].reverse()]) {
      const o = inflate(r, 1);
      const xs = o.map((p) => p[0]),
        zs = o.map((p) => p[1]);
      expect(Math.min(...xs)).toBeCloseTo(-1, 9);
      expect(Math.max(...xs)).toBeCloseTo(5, 9);
      expect(Math.min(...zs)).toBeCloseTo(-1, 9);
      expect(Math.max(...zs)).toBeCloseTo(5, 9);
    }
  });
});

describe('roomkit auto integration', () => {
  const area = (polys) =>
    polys.reduce((s, p) => {
      let a = 0;
      for (let i = 0; i < p.length; i++) {
        const [x0, y0] = p[i].p,
          [x1, y1] = p[(i + 1) % p.length].p;
        a += x0 * y1 - x1 * y0;
      }
      return s + Math.abs(a) / 2;
    }, 0);
  it('subtracts a box from a triangle, keeping the area outside it', () => {
    // triangle in the plane z = 0 (box-local), box x -1..1, y 0..2, z -1..1: a 2 x 2 hole
    const v = (x, y) => ({ p: [x, y, 0], a: new Float32Array([x, y]) });
    const pieces = subtractBox([v(-5, -5), v(5, -5), v(0, 10)], { hu: 1, h: 2, n0: -1, n1: 1 });
    expect(area(pieces)).toBeCloseTo(75 - 4, 6);
    for (const p of pieces) for (const q of p) expect(q.a[0]).toBeCloseTo(q.p[0], 6); // attributes interpolate
  });
  it('cuts a door into a facade mesh and hides nothing else', () => {
    const g = new Group(),
      wall = new Mesh(new PlaneGeometry(10, 6, 1, 1), new MeshBasicMaterial()); // x -5..5, y -3..3, z 0
    wall.position.set(0, 3, 0);
    const other = new Mesh(new PlaneGeometry(1, 1), new MeshBasicMaterial());
    other.position.set(20, 1, 0);
    g.add(wall, other);
    const g0 = wall.geometry,
      o0 = other.geometry;
    const st = cutApertures(g, [
      { c: [0, 0.02, 0], u: [1, 0], n: [0, 1], hu: 0.6, h: 2.3, n0: -1.5, n1: 0.8 },
    ]);
    expect(st.meshes).toBe(1);
    expect(other.geometry).toBe(o0);
    expect(wall.geometry).not.toBe(g0);
    expect(g0.attributes.position.count).toBe(4); // the original (maybe shared) geometry is untouched
    const p = wall.geometry.attributes.position;
    let a = 0;
    for (let i = 0; i < p.count; i += 3) {
      const ax = p.getX(i + 1) - p.getX(i),
        ay = p.getY(i + 1) - p.getY(i),
        bx = p.getX(i + 2) - p.getX(i),
        by = p.getY(i + 2) - p.getY(i);
      a += Math.abs(ax * by - ay * bx) / 2;
    }
    expect(a).toBeCloseTo(60 - 1.2 * 2.3, 4);
    // nothing left inside the opening
    for (let i = 0; i < p.count; i += 3) {
      const cx = (p.getX(i) + p.getX(i + 1) + p.getX(i + 2)) / 3,
        cy = (p.getY(i) + p.getY(i + 1) + p.getY(i + 2)) / 3 + 3;
      expect(Math.abs(cx) < 0.6 && cy > 0.02 && cy < 2.32).toBe(false);
    }
  });
  it('drops ground solids inside the shell and keeps the rest', () => {
    const ring = [
      [0, 0],
      [10, 0],
      [10, 10],
      [0, 10],
    ];
    const h = {
      solids: [
        [
          [0.2, 0.2],
          [9.8, 0.2],
          [9.8, 9.8],
          [0.2, 9.8],
        ],
        { poly: ring, baseY: 6, topY: 9 },
        [
          [12, 0],
          [14, 0],
          [14, 2],
          [12, 2],
        ],
      ],
      boxes: [{ min: { x: 1, y: 0, z: 1 }, max: { x: 2, y: 1, z: 2 } }],
    };
    const d = dropCovered(h, [ring]);
    expect(d.dropped.length).toBe(2);
    expect(d.solids.length).toBe(2);
    expect(d.boxes.length).toBe(0);
  });
  it('turns layout exits into entrances in world space', () => {
    for (const L of layouts) {
      const F = frameOf(L),
        ex = exitsFromLayout(L, F.toW, 0.1, 3.1);
      expect(ex.length).toBe((L.ground.exits || []).length);
      for (const e of ex)
        expect(Math.hypot(e.b[0] - e.a[0], e.b[1] - e.a[1])).toBeGreaterThanOrEqual(0.999);
    }
    // per-exit grade and aperture depth pass through
    const L0 = layouts[0],
      L1 = {
        ...L0,
        ground: { ...L0.ground, exits: [{ c: [0, 0], w: 2, axis: 'x', g: 0.4, cut: 4.2 }] },
      },
      [e1] = exitsFromLayout(L1, frameOf(L1).toW, 0.1, 3.1);
    expect(e1.g).toBe(0.4);
    expect(e1.cut).toBe(4.2);
  });
  it('builds outside steps down from a raised floor to the grade', () => {
    // wall along local x, outside at o < 0; toW identity
    const P = { P: (_s, u, o) => [u, o] },
      exits = [{ s: {}, u0: 0, u1: 1.2 }];
    const st = stoops(exits, P, (x, z) => [x, z], { FY: 0.9, baseY: 2 });
    expect(st.solids.length).toBe(5); // landing + 4 risers of 0.18
    expect(st.solids[0].topY).toBeCloseTo(2.9, 6);
    for (let i = 1; i < st.solids.length; i++) {
      expect(st.solids[i].topY).toBeLessThan(st.solids[i - 1].topY);
      expect(st.solids[i - 1].topY - st.solids[i].topY).toBeLessThanOrEqual(0.181);
      expect(Math.max(...st.solids[i].poly.map((p) => p[1]))).toBeLessThanOrEqual(-1.2 + 1e-9);
    }
    expect(st.mesh?.name).toBe('roomkit-stoops');
    expect(stoops(exits, P, (x, z) => [x, z], { FY: 0.1 }).solids.length).toBe(0); // flush floor: none
    // colliders under steps the module draws itself: its rise / landing / run / width, no mesh
    const drawn = [
        { s: {}, u0: 0, u1: 1.2, stoop: { land: 0.55, run: 0.32, rise: 0.2, pad: 2, mesh: false } },
      ],
      sd = stoops(drawn, P, (x, z) => [x, z], { FY: 1.2 });
    expect(sd.mesh).toBeNull();
    expect(sd.solids.length).toBe(6);
    expect(Math.min(...sd.solids[5].poly.map((p) => p[1]))).toBeCloseTo(-2.15, 6);
    expect(Math.min(...sd.solids[0].poly.map((p) => p[0]))).toBeCloseTo(-2, 6);
    expect(
      stoops([{ ...drawn[0], stoop: false }], P, (x, z) => [x, z], { FY: 1.2 }).solids.length,
    ).toBe(0);
  });
});
