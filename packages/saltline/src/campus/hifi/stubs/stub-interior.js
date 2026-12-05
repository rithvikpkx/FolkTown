// Integrator test stub (loaded only with ?stubs=1): a 14 x 9 m reading room on the Memorial Mall lawn at (-60, 300), built
// with interior-kit's lazyInterior, so it exercises the loader's lazy-interior path (hifi/hotspots.js header): the
// colliders, interiorBoxes, navOpen and the two light descriptors exist from the load; the meshes are built the first
// time the camera comes within 120 m and shown only within 40 m or inside.
import { Group } from 'three';
import { lazyInterior } from '../../hotspots/lib/interior-kit.js';

export async function build(G) {
  const group = new Group();
  group.name = 'stub-interior';
  const W = 14, D = 9, H = 4.2, O = [-67, 295.5];
  const baseY = G.terrain ? G.terrain.footprintBaseY([[O[0], O[1]], [O[0] + W, O[1]], [O[0] + W, O[1] + D], [O[0], O[1] + D]]) : 0;
  const lazy = lazyInterior((K) => {
    K.slab({ x0: 0, z0: 0, x1: W, z1: D }, 0.2, { mat: 'floor' });
    K.slab({ x0: 5.8, z0: D + 0.15, x1: 8.2, z1: D + 1.2 }, 0.2, { thick: 0.2 }); // entrance step (walk-mode step-over test)
    K.wallWithOpenings([0, 0], [W, 0], { y1: H, windows: [{ u: 3.5 }, { u: 10.5 }] });
    K.wallWithOpenings([W, 0], [W, D], { y1: H });
    K.wallWithOpenings([W, D], [0, D], { y1: H, doors: [{ u: 7, width: 2.2, y1: 2.6, glass: true }] });
    K.wallWithOpenings([0, D], [0, 0], { y1: H });
    K.ceilingGrid({ x0: 0, z0: 0, x1: W, z1: D }, H - 0.1, { maxLights: 2 });
    // furniture library smoke: stepped seat rows, railing, round + rectangular tables, counter, strip, lamp, pools
    K.seatRows({ x0: 0.4, z0: 0.4, x1: 6.4, z1: 4.4 }, { dir: '+z', rows: 4, rise: 0.3, tread: 0.95 });
    K.railing([6.6, 0.4], [6.6, 4.4], { glass: true });
    K.table(9, 6.6, { r: 0.6, chairs: 4 });
    K.table(4, 6.8, { w: 1.8, d: 0.9, chairs: 2 });
    K.counter([8, 0.6], [11.5, 0.6], { glassGuard: true });
    K.fixtureStrip([1, 7.8], [6.5, 7.8], H - 0.1);
    K.lamp(11.8, 7.6);
    for (const [x, z] of [[4, 6.8], [9, 6.6], [9.8, 1.5]]) K.lightPool(x, z, 2.2, { intensity: 0.3 });
    K.bookshelves([12.8, 0.6], [12.8, 8.4]);
    K.interior({ x0: 0, z0: 0, x1: W, z1: D }, -0.5, H);
  }, { origin: O, baseY, yaw: 0.5 }, { radius: 120, entrances: [[7, D + 0.5]] }); // rotated: y-ranged solids (lintel, slabs) for the walk-mode test
  return { id: 'stub-interior', group, terrainAware: true, ...lazy, view: { x: -60, z: 315 }, stats: { lazy: true } };
}
