import { describe, expect, it } from 'vitest';
import { fixModule, fixNavFootprints, fixWorld } from './collision-fixes.js';

/** a module record with the two lists the physics reads, as hotspots.js postProcess makes them */
const record = () => ({
  solids: [
    { poly: [[0, 0], [2, 0], [2, 1], [0, 1]], bb: [0, 0, 2, 1], base: 98, top: 104.5, surface: 'concrete', elevated: false, noNav: false },
    { poly: [[5, 0], [9, 0], [9, 4], [5, 4]], bb: [5, 0, 9, 4], base: 98, top: 112, surface: 'brick', elevated: false, noNav: false },
  ],
  boxes: [{ min: { x: 3, y: 100, z: 3 }, max: { x: 4, y: 100.4, z: 4 }, surface: 'wood', noNav: false, ground: 100 }],
});
const none = { drop: [], raise: [], add: [] };

describe('fixModule', () => {
  it('says nothing for a module the file does not name', () => {
    expect(fixModule('bed', record(), { modules: {} })).toBeNull();
  });

  it('drops and raises colliders by their place in the list, and leaves the record as it was', () => {
    const rec = record();
    const out = fixModule('bed', rec, { modules: { bed: { ...none, drop: [['s', 0, 0, 0, 200, 100, 10450]], raise: [['s', 1, 500, 0, 900, 400, 11200, 10300]] } } });
    expect(out?.stale).toBe(0);
    expect(out?.solids).toHaveLength(1);
    expect(out?.solids[0]).toMatchObject({ bb: [5, 0, 9, 4], base: 103, top: 112, elevated: true });
    expect(out?.boxes).toEqual(rec.boxes);
    expect(rec.solids).toHaveLength(2);
    expect(rec.solids[1].base).toBe(98);
  });

  it('skips a reference that no longer matches and counts it', () => {
    // the first solid is not where the audit saw it: the module was edited since
    const out = fixModule('bed', record(), { modules: { bed: { ...none, drop: [['s', 0, 100, 0, 300, 100, 10450], ['s', 7, 0, 0, 1, 1, 1], ['b', 0, 300, 300, 400, 400, 10040]] } } });
    expect(out?.stale).toBe(2);
    expect(out?.solids).toHaveLength(2);
    expect(out?.boxes).toHaveLength(0);
  });

  it('adds boxes and four-cornered prisms in the form of the lists they join', () => {
    const out = fixModule('bed', record(), { modules: { bed: { ...none, add: [[100, 0, 200, 100, 9800, 10060, 2], [0, 0, 300, 300, 290, 310, -10, 10, 9940, 10250, 1]] } } });
    expect(out?.boxes[1]).toEqual({ min: { x: 1, y: 98, z: 0 }, max: { x: 2, y: 100.6, z: 1 }, surface: 'concrete', noNav: false, ground: 98, tag: 'fix' });
    const prism = out?.solids[2];
    expect(prism).toMatchObject({ base: 99.4, top: 102.5, surface: 'metal', noNav: true, tag: 'fix', elevated: false });
    expect(prism?.poly).toHaveLength(4);
    expect(prism?.bb.map((v: number) => +v.toFixed(2))).toEqual([-0.1, 0, 3, 3.1]);
  });
});

describe('fixWorld', () => {
  const footprints = [
    { id: 777, poly: [10, 0, 14, 0, 14, 4, 10, 4], base: 100, top: 110, minX: 10, maxX: 14, minZ: 0, maxZ: 4 },
    { id: 778, poly: [20, 0, 24, 0, 24, 4, 20, 4], base: 100, top: 108, minX: 20, maxX: 24, minZ: 0, maxZ: 4 },
    { id: 779, poly: [30, 0, 34, 0, 34, 4, 30, 4], base: 100, top: 108, minX: 30, maxX: 34, minZ: 0, maxZ: 4 },
  ];
  const trees = [{ x: 20.35, z: 20.35, radius: 0.35 }, { x: 40, z: 40, radius: 0.35 }];
  const fixes = {
    massing: { drop: [['777', 1000, 0, 1400, 400, 11000]], raise: [['778', 2000, 0, 2400, 400, 10800, 10500]] },
    trees: { drop: [[2035, 2035]] },
    world: { add: [[100, 0, 700, 20, 9940, 10250, 3], [0, 0, 100, 20, 9940, 10250, 0]] },
  };

  it('takes out and raises massing and tree colliders, and adds the shapes of the world', () => {
    const out = fixWorld(footprints, trees, fixes);
    expect(out.stale).toBe(0);
    expect(out.footprints.map((f) => [f.id, f.raised])).toEqual([[778, 105], [779, undefined]]);
    expect(out.trees).toEqual([trees[1]]);
    expect(out.boxes).toHaveLength(2);
    expect(footprints).toHaveLength(3);
  });

  it('reads the trunks of the woods from their flat list', () => {
    // a trunk three cells by two at (43, 43), from 99.4 m for 9.6 m
    const out = fixWorld(footprints, trees, { trees: { add: [172, 172, 3, 2, 994, 96] } });
    expect(out.trunks).toEqual([{ x: 43.375, z: 43.25, radius: 0.375, min: { x: 43, y: 99.4, z: 43 }, max: { x: 43.75, y: 109, z: 43.5 } }]);
    expect(out.stale).toBe(0);
    expect(fixWorld(footprints, trees, fixes).trunks).toEqual([]);
  });

  it('gives the bots only the shapes flagged for them', () => {
    const nav = fixNavFootprints(fixWorld(footprints, trees, fixes));
    expect(nav).toHaveLength(1);
    expect(nav[0]).toMatchObject({ minX: 1, maxX: 7, minZ: 0, maxZ: 0.2, base: 99.4, top: 102.5 });
    expect(nav[0].poly).toHaveLength(8);
  });

  it('counts references to buildings and trees that are not there any more', () => {
    const out = fixWorld(footprints.slice(1), trees.slice(1), fixes);
    expect(out.stale).toBe(2);
    expect(out.footprints).toHaveLength(2);
    expect(out.trees).toHaveLength(1);
  });

  it('changes nothing with an empty file', () => {
    const out = fixWorld(footprints, trees, { version: 1, modules: {}, massing: { drop: [], raise: [] }, trees: { drop: [] }, world: { add: [] } });
    expect(out.footprints).toEqual(footprints);
    expect(out.trees).toBe(trees);
    expect(out.solids.length + out.boxes.length).toBe(0);
  });
});
