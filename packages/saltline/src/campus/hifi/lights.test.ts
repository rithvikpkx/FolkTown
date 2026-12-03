import { Group, PointLight, Scene, ShaderChunk, Vector3 } from 'three';
import { describe, expect, it } from 'vitest';
import { createLightPool, describeOnly, POOL, pickLights, RANGE } from './lights.js';

/** Point lights three would count: visible, and every parent visible. */
function counted(scene: Scene): number {
  let n = 0;
  scene.traverse((o) => {
    if (!(o as PointLight).isPointLight) return;
    for (let q: typeof o | null = o; q; q = q.parent) if (!q.visible) return;
    n++;
  });
  return n;
}

/** A building with `n` described lights in a row along x, 6 m apart, starting at x0. */
function building(scene: Scene, n: number, x0: number): PointLight[] {
  const group = new Group();
  scene.add(group);
  const lights = [...Array(n)].map((_, i) => {
    const l = new PointLight(0xffe2b8, 14, 18, 1.6);
    l.position.set(x0 + i * 6, 3, 0);
    group.add(l);
    return l;
  });
  describeOnly(lights);
  return lights;
}

describe('interior light pool', () => {
  it('keeps the number of lights three counts the same wherever the camera goes', () => {
    const scene = new Scene();
    const pool = createLightPool(scene);
    const walc = building(scene, 8, 50);
    const armory = building(scene, 28, 400);
    const seen = new Set<number>();
    // far from everything, walking up to and through one building, then on to a bigger one
    for (let x = -300; x <= 700; x += 1.5) {
      pool.update(new Vector3(x, 1.7, 0), [walc, armory]);
      seen.add(counted(scene));
    }
    expect([...seen]).toEqual([POOL]);
  });

  it('shows the nearest lights with their own colour, range and position', () => {
    const scene = new Scene();
    const pool = createLightPool(scene);
    const lights = building(scene, 3, 10);
    lights[1].color.set(0x3366ff);
    lights[1].distance = 26;
    expect(pool.update(new Vector3(16, 1.7, 0), [lights])).toBe(3);
    // nearest first: the one at x 16, straight above the camera
    expect(pool.lights[0].position.toArray()).toEqual([16, 3, 0]);
    expect(pool.lights[0].color.getHex()).toBe(0x3366ff);
    expect(pool.lights[0].distance).toBe(26);
    expect(pool.lights[0].intensity).toBe(14);
    expect(pool.lights.slice(3).every((l: PointLight) => l.intensity === 0)).toBe(true);
  });

  it('lights nothing when the camera is out of range, and nothing for an unlit building', () => {
    const scene = new Scene();
    const pool = createLightPool(scene);
    const lights = building(scene, 8, 50);
    expect(pool.update(new Vector3(50 - RANGE - 1, 3, 0), [lights])).toBe(0);
    expect(pool.update(new Vector3(60, 1.7, 0), [])).toBe(0);
    expect(pool.lights.every((l: PointLight) => l.intensity === 0)).toBe(true);
  });

  it('fades a light in from the edge of the range instead of switching it on', () => {
    const at = (d: number) => {
      const c = [{ d, k: -1 }];
      pickLights(c);
      return c[0].k;
    };
    expect(at(RANGE - 0.01)).toBeLessThan(0.01);
    expect(at(RANGE * 0.9)).toBeCloseTo(0.5, 5);
    expect(at(RANGE * 0.8)).toBe(1);
    expect(at(5)).toBe(1);
  });

  it('with more lights than the pool holds, the one about to drop out has already faded to nothing', () => {
    const cands = [...Array(POOL + 4)].map((_, i) => ({ d: 4 + i * 3, k: -1 }));
    const first = cands[0],
      last = cands[POOL - 1],
      out = cands[POOL];
    expect(pickLights(cands)).toBe(POOL);
    expect(first.k).toBe(1);
    // the cut-off is the distance of the first light left out, so the last one shown is close to it and dim
    expect(last.k).toBeGreaterThan(0);
    expect(last.k).toBeLessThan(0.6);
    expect(out.k).toBe(-1);
    // a light exactly at the cut-off contributes nothing: swapping it with its neighbour cannot be seen
    const tie = [...Array(POOL + 1)].map((_, i) => ({ d: i < POOL - 1 ? 5 : 20, k: -1 }));
    pickLights(tie);
    expect(tie[POOL - 1].k).toBe(0);
  });

  it('makes three skip the shading of point lights that do not reach the fragment', () => {
    const chunk = ShaderChunk.lights_fragment_begin;
    const loop = chunk.slice(
      chunk.indexOf('NUM_POINT_LIGHTS > 0'),
      chunk.indexOf('NUM_SPOT_LIGHTS > 0'),
    );
    expect(loop).toContain('if ( directLight.visible ) { RE_Direct( directLight,');
    // only the point-light loop is changed
    expect(chunk.match(/if \( directLight\.visible \) \{ RE_Direct/g)).toHaveLength(1);
    expect(chunk.match(/RE_Direct\( directLight,/g)).toHaveLength(3);
  });
});
