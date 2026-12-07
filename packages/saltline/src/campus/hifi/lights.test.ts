import { Group, PointLight, Scene, Vector3 } from 'three';
import { describe, expect, it } from 'vitest';
import { createLightPool, describeOnly, POOL, pickLights, RANGE } from './lights.js';

function makeDescribedLights(
  count: number,
  stepMeters = 2.5,
): { group: Group; lights: PointLight[] } {
  const group = new Group();
  const lights: PointLight[] = [];
  for (let i = 0; i < count; i++) {
    const lt = new PointLight(0xffddaa, 4 + (i % 3), 14, 2);
    lt.position.set((i + 1) * stepMeters, 2.8, 0);
    group.add(lt);
    lights.push(lt);
  }
  group.updateMatrixWorld(true);
  describeOnly(lights);
  return { group, lights };
}

describe('lights.js fixed PointLight pool (V-PERF-021)', () => {
  it('keeps the scene visible PointLight count fixed at POOL across 0, 3, 8, and 32 active lights', () => {
    const scene = new Scene();
    const pool = createLightPool(scene);
    const camPos = new Vector3(0, 1.7, 0);

    const visiblePoolLights = () =>
      scene.children.filter((o): o is PointLight => (o as PointLight).isPointLight && o.visible);

    expect(POOL).toBe(8);
    expect(visiblePoolLights()).toHaveLength(POOL);

    for (const activeCount of [0, 3, 8, 32]) {
      const { group, lights } = makeDescribedLights(activeCount, 1.5);
      scene.add(group);

      // Module descriptor lights stay permanently hidden so Three.js never recompiles shaders
      for (const lt of lights) {
        expect(lt.visible).toBe(false);
      }

      const shown = pool.update(camPos, [lights]);
      expect(shown).toBe(Math.min(POOL, activeCount));

      // Total visible PointLights in the scene is invariant regardless of activeCount
      let totalVisibleInScene = 0;
      scene.traverse((o) => {
        if ((o as PointLight).isPointLight && o.visible) totalVisibleInScene++;
      });
      expect(totalVisibleInScene).toBe(POOL);

      const litSlots = pool.lights.filter((l) => l.intensity > 0);
      const darkSlots = pool.lights.filter((l) => l.intensity === 0);
      expect(litSlots).toHaveLength(Math.min(POOL, activeCount));
      expect(darkSlots).toHaveLength(POOL - Math.min(POOL, activeCount));

      scene.remove(group);
    }
  });

  it('sorts candidates nearest-first, excludes lights beyond RANGE, and fades near the cutoff', () => {
    const scene = new Scene();
    const pool = createLightPool(scene);
    const camPos = new Vector3(0, 0, 0);

    const near = new PointLight(0xff0000, 10, 12, 2);
    near.position.set(4, 0, 0);
    const mid = new PointLight(0x00ff00, 10, 12, 2);
    mid.position.set(20, 0, 0);
    const outOfRange = new PointLight(0x0000ff, 10, 12, 2);
    outOfRange.position.set(RANGE + 10, 0, 0);
    const g = new Group();
    g.add(near, mid, outOfRange);
    g.updateMatrixWorld(true);
    describeOnly([near, mid, outOfRange]);

    const n = pool.update(camPos, [[outOfRange, mid, near]]);
    expect(n).toBe(2);
    expect(pool.lights[0].position.x).toBeCloseTo(4, 5);
    expect(pool.lights[1].position.x).toBeCloseTo(20, 5);
    expect(pool.lights[2].intensity).toBe(0);

    const cands = [{ d: 5 }, { d: 52 }, { d: 18 }] as Array<{ d: number; k?: number }>;
    expect(pickLights(cands, 8, 55)).toBe(3);
    expect(cands.map((c) => c.d)).toEqual([5, 18, 52]);
    expect(cands[0].k).toBe(1);
    expect(cands[2].k).toBeGreaterThan(0);
    expect(cands[2].k).toBeLessThan(1);
  });
});
