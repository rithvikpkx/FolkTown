import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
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
  'meeting',
  'lecture',
  'classroom',
  'complab',
  'lab',
  'office',
  'lounge',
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
