import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { outlinesWithParts } from './index.js';

const rect = (id: string, x0: number, z0: number, x1: number, z1: number) => ({ id, poly: [[x0, z0], [x1, z0], [x1, z1], [x0, z1]] });

describe('outlinesWithParts', () => {
  it('names an outline that two parts cover', () => {
    const outline = rect('outline', 0, 0, 40, 20);
    expect(outlinesWithParts([outline, rect('west', 0, 0, 20, 20), rect('east', 20, 0, 40, 20)])).toEqual(['outline']);
  });

  it('lets a part poke half a metre out, and no further', () => {
    const outline = rect('outline', 0, 0, 40, 20);
    expect(outlinesWithParts([outline, rect('west', -0.4, 0, 20, 20), rect('east', 20, 0, 40, 20.4)])).toEqual(['outline']);
    expect(outlinesWithParts([outline, rect('west', -3, 0, 20, 20), rect('east', 20, 0, 40, 20)])).toEqual([]);
  });

  it('leaves a building with a shed in its yard, or a single twin, alone', () => {
    const big = rect('big', 0, 0, 40, 20);
    expect(outlinesWithParts([big, rect('shed', 2, 2, 6, 6), rect('hut', 30, 2, 34, 6)])).toEqual([]);
    expect(outlinesWithParts([big, rect('twin', 0.1, 0.1, 39.9, 19.9)])).toEqual([]);
    expect(outlinesWithParts([big, rect('next door', 50, 0, 90, 20), rect('across', 0, 30, 40, 50)])).toEqual([]);
  });

  it('finds the three such buildings of the campus', () => {
    // Hillenbrand and Earhart halls are drawn by their own modules, which replace outline and parts alike; the
    // parking garage on McCutcheon Drive is massing, and was drawn twice
    const zone = JSON.parse(readFileSync(new URL('../../../../data/zones/hifi-campus.json', import.meta.url), 'utf8'));
    const found = outlinesWithParts(zone.colliders);
    expect(found.sort()).toEqual(['relation/14483073', 'way/128487952', 'way/128488694']);
    // and with them gone, nothing is left to find
    expect(outlinesWithParts(zone.colliders.filter((c: { id: string }) => !found.includes(c.id)))).toEqual([]);
  });
});
