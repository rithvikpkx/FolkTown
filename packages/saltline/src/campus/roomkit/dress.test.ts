import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { MeshBasicMaterial } from 'three';
import { describe, expect, it } from 'vitest';
import { Buf } from '../hotspots/lib/common.js';
import { chairMesh, doorTris, drawDoor, drawPiece, pieceTris, rectIndex } from './dress.js';
import { rsubAll } from './geom.js';
import { DRESS_CAP, prep, shellTris } from './prep.js';

// the dress pass (dress.js, furniture.js, prep.js rooms): door sets, paint / floors and furniture stay geometry-only,
// never block a way through, and come out the same on every build

type Rect = [number, number, number, number];
const DIR = join(__dirname, 'layouts');
const layouts = readdirSync(DIR)
  .filter((f) => f.endsWith('.json'))
  .map((f) => JSON.parse(readFileSync(join(DIR, f), 'utf8')));

const hit = (a: Rect, b: Rect) => a[0] < b[2] && a[2] > b[0] && a[1] < b[3] && a[3] > b[1];
const grow = (r: Rect, d: number): Rect => [r[0] - d, r[1] - d, r[2] + d, r[3] + d];
const CIRC = new Set(['corridor', 'lobby', 'lounge', 'stair', 'lift']);
const SHAPES = new Set([
  'desk',
  'monitor',
  'chair',
  'table',
  'bench',
  'stool',
  'sofa',
  'ctable',
  'plant',
  'fountain',
  'lockers',
  'board',
  'flag',
  'wboard',
  'counter',
  'tablet',
  'shelf',
  'screen',
  'clock',
  'hood',
  'bin',
  'wayfind',
  'bed',
  'ddesk',
  'wardrobe',
  'pew',
]);
const isRect = (r: unknown) =>
  Array.isArray(r) && r.length === 4 && r.every((v) => Number.isFinite(v));
const isCol = (c: unknown) =>
  Array.isArray(c) && c.length === 3 && c.every((v) => typeof v === 'number' && v >= 0 && v <= 1);

describe('room-kit dress pass', () => {
  for (const L of layouts) {
    describe(L.id, () => {
      const rec = { wins: [], doors: [], recesses: [] };
      const P = prep(L, rec);
      const doors = P.dress.doors;
      const leaves = doors.flatMap((d: { leaves: { r: Rect }[] }) => d.leaves);

      it('dresses doorways: frames on every door-sized opening, leaves on many', () => {
        // stair-stepped slivers (diagonal walls) and wide archways get no set
        const sized = P.doorRects.filter((r: Rect) => {
          const w = Math.max(r[2] - r[0], r[3] - r[1]);
          return w >= 0.6 && w <= 2.4;
        });
        expect(doors.length).toBe(sized.length);
        expect(leaves.length).toBeGreaterThan(0);
      });

      it('open leaves stand clear of walls, passages, the stair core and every doorway', () => {
        const W = rectIndex(P.walls);
        const avoid: Rect[] = [...P.passages, ...(P.core ? [grow(P.core.rect, 0.3)] : [])];
        for (const lf of leaves) {
          const r = lf.r as Rect;
          expect(W.any(grow(r, -0.02))).toBe(false);
          for (const a of avoid) expect(hit(a, r)).toBe(false);
          for (const d of P.doorRects) expect(hit(d, r)).toBe(false);
        }
      });

      it('leaves swing into enclosed rooms, never a corridor, lobby or the core', () => {
        for (const d of doors)
          for (const lf of d.leaves) {
            const r = lf.r as Rect,
              // the far end of the leaf, 10 cm in from its free edge
              tip =
                d.ax === 0
                  ? [(r[0] + r[2]) / 2, lf.free - lf.sgn * 0.1]
                  : [lf.free - lf.sgn * 0.1, (r[1] + r[3]) / 2];
            const rm = P.roomAt(tip[0], tip[1]);
            expect(rm).toBeTruthy();
            expect(CIRC.has(rm.t)).toBe(false);
          }
      });

      it('keeps a capsule width between open leaves and clear of furniture', () => {
        for (let i = 0; i < leaves.length; i++)
          for (let j = i + 1; j < leaves.length; j++)
            expect(hit(grow(leaves[i].r, 0.6), leaves[j].r)).toBe(false);
        for (const rm of P.rooms)
          for (const p of rm.furn)
            for (const lf of leaves) expect(hit(grow(lf.r, 0.6), p.b)).toBe(false);
      });

      it('door sets, rooms and furniture carry geometry and colour only (blank signs, no labels)', () => {
        for (const d of doors) {
          expect(Object.keys(d).sort()).toEqual(['ax', 'leaves', 'plaque', 't0', 't1', 'u0', 'u1']);
          for (const lf of d.leaves) {
            expect(isRect(lf.r)).toBe(true);
            expect(isCol(lf.col)).toBe(true);
            for (const v of Object.values(lf)) expect(typeof v).not.toBe('string');
          }
          if (d.plaque) expect(Object.keys(d.plaque).sort()).toEqual(['r', 'sgn']);
        }
        for (const rm of P.rooms) {
          expect(['vct', 'wood', 'carpet']).toContain(rm.floor.m);
          for (const p of rm.furn) {
            for (const k of Object.keys(p))
              expect(['b', 'y0', 'y1', 'col', 'c', 's', 'f', 'k', 'g', 'on']).toContain(k);
            expect(isRect(p.b)).toBe(true);
            expect(p.y1).toBeGreaterThan(p.y0);
            if (p.col) expect(isCol(p.col)).toBe(true);
            if (p.s !== undefined) expect(SHAPES.has(p.s)).toBe(true);
          }
        }
      });

      it('furniture stays inside its room and off the stair core', () => {
        for (const rm of P.rooms)
          for (const p of rm.furn) {
            const b = p.b as Rect;
            // inside the union of the room's rects (furniture fills the
            // largest rect inscribed in the union, which may span several)
            const g = 0.05;
            const out = rsubAll([[b[0] + g, b[1] + g, b[2] - g, b[3] - g]], rm.rects, 0.01);
            expect(
              out.reduce((a: number, r: Rect) => a + (r[2] - r[0]) * (r[3] - r[1]), 0),
            ).toBeLessThan(0.01);
            if (P.core) expect(hit(P.core.rect, b)).toBe(false);
          }
      });

      it('counts its triangles exactly and keeps them under the dress budget', () => {
        const mat = new MeshBasicMaterial();
        const B = new Buf(mat, true);
        const chairs: unknown[] = [];
        let est = 0;
        for (const d of doors) {
          drawDoor(B, d, 0, 3);
          est += doorTris(d);
        }
        for (const rm of P.rooms)
          for (const p of rm.furn) {
            drawPiece(B, p, 0, chairs);
            if (p.s !== 'chair' && p.s !== 'tablet' && p.s !== 'pew') est += pieceTris(p);
          }
        expect(B.tris).toBe(est);
        for (const kind of ['chair', 'tablet', 'pew']) {
          const some = (chairs as { kind?: string }[]).filter((c) => (c.kind || 'chair') === kind);
          if (!some.length) continue;
          const g = chairMesh(mat, some, kind).geometry;
          const n = (g.index ? g.index.count : g.attributes.position.count) / 3;
          expect(n).toBe(pieceTris({ s: kind }));
          est += n * some.length;
        }
        expect(P.dress.tris).toBe(est);
        if (P.dress.trimmed)
          expect(est).toBeLessThanOrEqual(
            DRESS_CAP - shellTris(P.boxWalls.length, P.wallFaces.length),
          );
      });

      it('draws the plan walls from the outline: faces look into the rooms, never into a wall', () => {
        if (!L.ground.outline) return;
        expect(P.wallFaces.length).toBeGreaterThan(0);
        const W = rectIndex(P.walls);
        let bad = 0;
        for (const s of P.wallFaces) {
          expect(Math.hypot(s.u[0], s.u[1])).toBeCloseTo(1, 6);
          expect(s.u[0] * s.n[0] + s.u[1] * s.n[1]).toBeCloseTo(0, 6);
          const m = s.len / 2,
            x = s.a[0] + s.u[0] * m + s.n[0] * 0.15,
            z = s.a[1] + s.u[1] * m + s.n[1] * 0.15;
          if (W.has(x, z)) bad++;
        }
        // a handful of slivers between walls 0.1 m apart
        expect(bad).toBeLessThanOrEqual(Math.ceil(P.wallFaces.length * 0.01));
      });

      it('is deterministic', () => {
        const strip = (_: string, v: unknown) => (typeof v === 'function' ? undefined : v);
        const Q = prep(L, rec);
        expect(JSON.stringify(Q.dress, strip)).toBe(JSON.stringify(P.dress, strip));
        expect(JSON.stringify(Q.rooms, strip)).toBe(JSON.stringify(P.rooms, strip));
      });
    });
  }
});
