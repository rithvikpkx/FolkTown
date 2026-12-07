import { describe, expect, it } from 'vitest';
// @ts-expect-error plain .mjs tool module, no types
import {
  applyWaivers,
  BUDGET,
  judge,
  KIT_BUDGET,
  kitScope,
  texBytes,
  waiverFor,
} from './interior-budget-lib.mjs';

const ok = {
  lazy: true,
  draws: 20,
  tris: 40_000,
  lights: 6,
  realLights: 0,
  ownTextures: [{ name: 'a', w: 1024, h: 1024 }],
  ownTexBytes: 5 << 20,
  slice: [3, 1, 6, 0.5, 2],
  collidersBefore: {
    solids: 10,
    boxes: 4,
    interiorBoxes: 2,
    lights: 6,
    navOpen: 1,
    worldSolids: 900,
  },
  collidersAfter: {
    solids: 10,
    boxes: 4,
    interiorBoxes: 2,
    lights: 6,
    navOpen: 1,
    worldSolids: 900,
  },
};
const keys = (s: object, b = BUDGET) => judge(s, b).fails.map((f: { key: string }) => f.key);

describe('interior budget', () => {
  it('counts a file texture named by 2+ campus source files as kit, not own', () => {
    const refs = (b: string) => ({ 'maple.jpg': 9, 'seal.jpg': 1 })[b] ?? 0;
    const out = kitScope(
      [
        { scope: 'own', url: 'hifi/x/maple.jpg?v=1' },
        { scope: 'own', url: 'hotspots/a/seal.jpg' },
        { scope: 'own', url: '' },
        { scope: 'world', url: 'hifi/x/maple.jpg' },
      ],
      refs,
    );
    expect(out.map((t: { scope: string }) => t.scope)).toEqual(['kit', 'own', 'own', 'world']);
  });
  it('estimates GPU texture bytes', () => {
    expect(texBytes({ w: 1024, h: 1024 })).toBe(4 << 20); // RGBA8, no mips
    expect(texBytes({ w: 1024, h: 1024, mips: true })).toBe(Math.round((16 << 20) / 3)); // + 1/3 for the chain
    expect(texBytes({ w: 256, h: 256, format: 1022 })).toBe(256 * 256 * 4); // RGB uploads as RGBA
    expect(texBytes({ w: 64, h: 64, type: 1016 })).toBe(64 * 64 * 8); // half-float RGBA
    expect(texBytes({ w: 2048, h: 2048, compressedBytes: 1000 })).toBe(1000); // KTX2: what ships
  });

  it('passes an interior inside every budget', () => {
    expect(keys(ok)).toEqual([]);
  });

  it('fails each breach with its key', () => {
    expect(keys({ ...ok, draws: 41 })).toEqual(['draws']);
    expect(keys({ ...ok, tris: 150_001 })).toEqual(['tris']);
    expect(keys({ ...ok, lights: 9 })).toEqual(['lights']);
    expect(keys({ ...ok, realLights: 1 })).toEqual(['real-lights']);
    expect(keys({ ...ok, lazy: false })).toEqual(['eager']);
    expect(keys({ ...ok, slice: [9] })).toEqual(['slice']);
    expect(keys({ ...ok, ownTextures: Array(7).fill({ w: 512, h: 512 }) })).toEqual(['tex-count']);
    expect(keys({ ...ok, ownTextures: [{ w: 2048, h: 1024 }] })).toEqual(['tex-px']);
    expect(keys({ ...ok, ownTexBytes: 40 << 20 })).toEqual(['tex-mb']);
    expect(keys({ ...ok, collidersAfter: { ...ok.collidersAfter, solids: 12 } })).toEqual([
      'colliders',
    ]);
    expect(
      keys({ ...ok, collidersBefore: { interiorBoxes: 1 }, collidersAfter: { interiorBoxes: 1 } }),
    ).toEqual(['colliders']);
  });

  it('uses the room-kit budget when asked', () => {
    expect(keys({ ...ok, draws: 13 }, KIT_BUDGET)).toEqual(['draws', 'tris', 'lights']);
  });

  it('waives only the named keys', () => {
    const { fails } = judge({ ...ok, draws: 50, tris: 200_000 });
    const w = applyWaivers('x', fails, { x: { draws: 'known; fix pending' } });
    expect(w.live.map((f: { key: string }) => f.key)).toEqual(['tris']);
    expect(w.waived[0].reason).toBe('known; fix pending');
  });

  it('a waiver with max stops covering a breach that gets worse', () => {
    const at = (draws: number) =>
      applyWaivers('x', judge({ ...ok, draws }).fails, { x: { draws: { max: 45, reason: 'r' } } });
    expect(at(45).live).toEqual([]);
    expect(at(46).live.map((f: { key: string }) => f.key)).toEqual(['draws']);
  });

  it('writes baselines with the measured value (timings with headroom)', () => {
    const f = judge({ ...ok, draws: 50, slice: [10] }).fails;
    expect(waiverFor(f[0], 'd')).toMatchObject({ max: 50 });
    expect(waiverFor(f[1], 'd')).toMatchObject({ max: 15 });
    expect(typeof waiverFor({ key: 'eager', msg: 'm' }, 'd')).toBe('string');
  });
});
