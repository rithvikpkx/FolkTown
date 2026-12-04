// The bots' map (modes/nav.js) and places it can't reach. A goal in a part of the grid that is closed off from the
// start used to cost a search of every cell of the start's part: 0.4 s a search on the campus, for every bot, every
// 0.6 s, which froze the game whenever a bot aimed for such a place (the base of the Bell Tower, once the collision
// corrections had put its piers on the map).
import { describe, expect, it } from 'vitest';
import { buildNav } from './nav.js';

const rect = (x0: number, z0: number, x1: number, z1: number) => ({ poly: [x0, z0, x1, z0, x1, z1, x0, z1], minX: x0, minZ: z0, maxX: x1, maxZ: z1 });
const v = (x: number, z: number) => ({ x, y: 0, z });

// A 400 m square with a walled yard in the middle: four walls around (0, 0), 30 m across on the inside
const walls = () => [rect(-21, -21, 21, -15), rect(-21, 15, 21, 21), rect(-21, -21, -15, 21), rect(15, -21, 21, 21)];
const yard = () => buildNav({ bounds: { minX: -200, minZ: -200, maxX: 200, maxZ: 200 }, footprints: walls(), trees: [] });

describe('the bots’ map: places it cannot reach', () => {
  it('finds a way between two open places, and counts the cells it looked at', () => {
    const nav = yard();
    const path = nav.findPath(v(-100, -100), v(100, 100));
    expect(path).not.toBeNull();
    expect(path!.at(-1)).toMatchObject({ x: 100, z: 100 });
    expect(nav.expanded).toBeGreaterThan(0);
  });

  it('says at once that a walled-in place has no way in, without searching the map', () => {
    const nav = yard();
    expect(nav.isWalkable(0, 0)).toBe(true);
    expect(nav.reachable(v(-100, -100), v(0, 0))).toBe(false);
    expect(nav.findPath(v(-100, -100), v(0, 0))).toBeNull();
    expect(nav.expanded).toBe(0);
    // and the same from the inside out
    expect(nav.findPath(v(0, 0), v(-100, -100))).toBeNull();
    expect(nav.expanded).toBe(0);
    // inside the yard there is a way, as before
    expect(nav.findPath(v(-5, -5), v(6, 7))).not.toBeNull();
  });

  it('gives the way to the nearest place it can reach, with the goal as the last point', () => {
    const nav = yard();
    const path = nav.findPathNear(v(-100, 0), v(-12, 0));
    expect(path).not.toBeNull();
    expect(path!.at(-1)).toMatchObject({ x: -12, z: 0 });
    // the point before it is outside the west wall, as near the goal as the map lets a bot get
    const near = path!.at(-2)!;
    expect(near.x).toBeLessThan(-21);
    expect(near.x).toBeGreaterThan(-30);
    expect(Math.abs(near.z)).toBeLessThan(6);
    expect(nav.isWalkable(near.x, near.z)).toBe(true);
    // a goal that can be reached gets the same way from both
    expect(nav.findPathNear(v(-100, -100), v(100, 100))).toEqual(nav.findPath(v(-100, -100), v(100, 100)));
  });

  it('gives no way at all when nothing near the goal can be reached', () => {
    const nav = buildNav({ bounds: { minX: -200, minZ: -200, maxX: 200, maxZ: 200 }, footprints: [rect(-80, -80, 80, -70), rect(-80, 70, 80, 80), rect(-80, -80, -70, 80), rect(70, -80, 80, 80)], trees: [] });
    expect(nav.findPathNear(v(-150, 0), v(0, 0))).toBeNull(); // the walls are 70 m from the goal, more than it looks around
  });

  it('follows the map when it changes: a wall that closes a place off, and a doorway carved into one', () => {
    const nav = yard();
    expect(nav.findPath(v(-100, 0), v(100, 0))).not.toBeNull();
    // a wall across the whole map, added after the build (a module that is built late)
    nav.block([rect(40, -200, 46, 200)]);
    expect(nav.reachable(v(-100, 0), v(100, 0))).toBe(false);
    expect(nav.findPath(v(-100, 0), v(100, 0))).toBeNull();
    expect(nav.expanded).toBe(0);
    // a doorway through the yard's west wall, written into the grid the way carveNav does
    const g = nav._grid();
    for (let x = -24; x <= -12; x += 1) for (let z = -1; z <= 1; z += 1) g.blocked[Math.floor((z - g.minZ) / g.cell) * g.w + Math.floor((x - g.minX) / g.cell)] = 0;
    expect(nav.reachable(v(-100, 0), v(0, 0))).toBe(true);
    expect(nav.findPath(v(-100, 0), v(0, 0))).not.toBeNull();
  });
});
