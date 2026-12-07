// Drew and Brittany Brees Student-Athlete Academic Center — alt/athletics.
// build(G, zone) -> { id, group, terrainAware, solids, clear, replaces, footprints, view, stats, update }.
// OSM way 128488702, on the 4.0 m pad between Mackey Arena (south) and the Football Performance Complex (north); John R.
// Wooden Drive climbs past its west side, so the west wall is a retaining plinth that the hill buries.
// No usable reference photo yet (none on Commons, none on purduesports): treated in the brick-and-cast-stone language of
// the Mackey expansion it adjoins: three storeys of red brick on a cast stone base, paired punched windows in a 3.6 m bay
// rhythm with cast stone sills, a cast stone parapet band, glass curtain wall at the north entrance vestibule (the OSM
// bump) and at the south-east corner toward Mackey, flat roof with air handlers. Frame yaw 0 at C.
import { Group } from 'three';
import { Buf, std } from './lib/common.js';
import { lodPump, sumTris } from './lib/g7-extras-kit.js';
import { boxL, brickTex, concreteTex, fillRing, frame, glassTex, hex, qn, ringArea, wall } from './lib/alt-athletics-kit.js';
import data from './data/athletics-bldgs.json';
import { roomkit } from '../roomkit/index.js';
import LAYOUT from '../roomkit/layouts/brees.json';

const ID = 'brees';
const RAW = data.polys['way/128488702'];
const C = [-212.0, -760.0];
const F = frame(C, 0);
const RING = RAW.map(([x, z]) => F.l(x, z));
const H = 14.2, BASE = 1.3;
const FLOORS = [[1.7, 3.6], [5.9, 8.0], [10.1, 12.2]];
const VEST = { x0: -225.6 - C[0], x1: -215.8 - C[0], z0: -791.3 - C[1], z1: -795.4 - C[1] }; // north entrance bump (z1 outer)
const SE = { x: -175.7 - C[0], z0: -740.4 - C[1], z1: -758 - C[1] }; // south-east glass corner, east face

export async function build(G = {}) {
  const T = G.terrain && !G.terrain.flat ? G.terrain : null;
  const Y0 = T ? T.footprintBaseY(RAW) : 4.0;
  const ter = (x, z) => { if (!T) return -0.4; const [X, Z] = F.w(x, z); return T.heightAt(X, Z) - Y0; };
  const M = {
    brick: std({ map: brickTex(41, [150, 62, 46]), vertexColors: true, roughness: 0.9 }),
    stone: std({ map: concreteTex(5, '#e2dccd'), vertexColors: true, roughness: 0.85 }),
    win: std({ map: glassTex(1.2, 2.1, { transom: 0.7, tint: '#26313c', frame: '#5d6166' }), roughness: 0.2, metalness: 0.4 }),
    cw: std({ map: glassTex(1.5, 4.2, { transom: 0.8, tint: '#2b3a48', frame: '#8c9298' }), roughness: 0.15, metalness: 0.5 }),
    roof: std({ map: concreteTex(4, '#9fa1a2'), vertexColors: true, roughness: 0.95 }),
  };
  const NB = { brick: new Buf(M.brick, true), stone: new Buf(M.stone, true), win: new Buf(M.win), cw: new Buf(M.cw), roof: new Buf(M.roof, true) };
  const FB = { brick: new Buf(M.brick, true), roof: new Buf(M.roof, true), cw: new Buf(M.cw) };
  const c = { w: hex('#ffffff'), d: hex('#d6d0c4'), unit: hex('#d9dadb'), cap: hex('#f0ece2') };
  const cw = ringArea(RING) < 0;
  const out = (a, b) => { const dx = b[0] - a[0], dz = b[1] - a[1], L = Math.hypot(dx, dz); return cw ? [-dz / L, dx / L] : [dz / L, -dx / L]; };
  const off = (p, n, d) => [p[0] + n[0] * d, p[1] + n[1] * d];
  const solids = [];
  const yLow = Math.min(-0.6, ...RING.map(([x, z]) => ter(x, z) - 0.3));
  const inVest = (p) => p[0] > VEST.x0 - 0.3 && p[0] < VEST.x1 + 0.3 && p[1] < VEST.z0 + 0.3;

  for (let i = 0; i < RING.length; i++) {
    const a = RING[i], b = RING[(i + 1) % RING.length], n = out(a, b), L = Math.hypot(b[0] - a[0], b[1] - a[1]);
    if (L < 0.2) continue;
    const t = [(b[0] - a[0]) / L, (b[1] - a[1]) / L];
    const mid = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
    const vest = inVest(mid);
    const P = (s, d = 0) => off([a[0] + t[0] * s, a[1] + t[1] * s], n, d);
    const Q = (buf, s0, s1, y0, y1, d, uv, col) => { const pa = P(s0, d), pb = P(s1, d); qn(buf, [pa[0], y0, pa[1]], [pb[0], y0, pb[1]], [pb[0], y1, pb[1]], [pa[0], y1, pa[1]], [n[0], 0, n[1]], uv, col); };
    wall(FB.brick, a, b, yLow, H, n, 0.5, c.w);
    if (vest) { // full-height glass entrance bay, cast stone band above
      Q(NB.cw, 0, L, 0, H - 1.2, 0.02, [[0, 0], [L / 1.5, 0], [L / 1.5, 3], [0, 3]]);
      wall(NB.stone, a, b, yLow, 0, n, 0.5, c.d);
      wall(NB.stone, a, b, H - 1.2, H, n, 0.5, c.cap);
      continue;
    }
    wall(NB.stone, a, b, yLow, BASE, n, 0.5, c.d);
    wall(NB.brick, a, b, BASE, H - 1.0, n, 0.5, c.w);
    wall(NB.stone, P(-0.12, 0.12), P(L + 0.12, 0.12), H - 1.0, H, n, 0.5, c.cap);
    qn(NB.stone, [P(-0.12, 0.12)[0], H, P(-0.12, 0.12)[1]], [P(L + 0.12, 0.12)[0], H, P(L + 0.12, 0.12)[1]], [b[0], H, b[1]], [a[0], H, a[1]], [0, 1, 0], undefined, c.cap);
    const east = a[0] > 33 && b[0] > 33 && L > 30, seS = a[1] > 19 && b[1] > 19 && Math.min(a[0], b[0]) > 23;
    if (seS) Q(NB.cw, 0, L, BASE, H - 1.2, 0.03, [[0, 0], [L / 1.5, 0], [L / 1.5, 3], [0, 3]]);
    else if (east) {
      // south-east corner: full-height curtain wall over the south part of the east face (z > SE.z1)
      const s0 = a[1] < b[1] ? Math.max(0, SE.z1 - a[1]) : 0, s1 = a[1] < b[1] ? L : Math.min(L, a[1] - SE.z1);
      if (s1 - s0 > 2) Q(NB.cw, s0, s1, BASE, H - 1.2, 0.03, [[0, 0], [(s1 - s0) / 1.5, 0], [(s1 - s0) / 1.5, 3], [0, 3]]);
      if (s0 > 4) winRun(0, s0);
      if (L - s1 > 4) winRun(s1, L);
    } else winRun(0, L);
    function winRun(r0, r1) {
      const len = r1 - r0, nb = Math.floor((len - 1.2) / 3.6);
      if (nb < 1) return;
      const s0 = r0 + (len - nb * 3.6) / 2;
      for (let k = 0; k < nb; k++) {
        const s = s0 + k * 3.6 + 0.6, e = s + 2.4;
        if (Math.max(ter(...P(s)), ter(...P(e))) > FLOORS[0][1] - 0.2) { // buried ground floor (west side): upper floors only
          for (const [y0, y1] of FLOORS.slice(1)) win(s, e, y0, y1);
        } else for (const [y0, y1] of FLOORS) win(s, e, y0, y1);
      }
    }
    function win(s, e, y0, y1) {
      if (y0 < ter(...P(s)) + 0.3) return;
      Q(NB.win, s, e, y0, y1, 0.02, [[0, 0], [2, 0], [2, 1], [0, 1]]);
      Q(NB.stone, s - 0.15, e + 0.15, y0 - 0.22, y0, 0.08, undefined, c.cap); // sill
      const pa = P(s - 0.15, 0.08), pb = P(e + 0.15, 0.08), qa = P(s - 0.15, 0), qb = P(e + 0.15, 0);
      qn(NB.stone, [pa[0], y0, pa[1]], [pb[0], y0, pb[1]], [qb[0], y0, qb[1]], [qa[0], y0, qa[1]], [0, 1, 0], undefined, c.cap);
    }
  }
  fillRing(NB.roof, RING, H - 0.3, c.w, false, 0.25);
  fillRing(FB.roof, RING, H, c.w, false, 0.25);
  // vestibule roof and doors
  {
    const { x0, x1, z0, z1 } = VEST;
    boxL(NB.stone, x0 - 0.5, x1 + 0.5, 3.6, 3.9, z1 - 2.4, z1, c.cap, 0.5, { bottom: true }); // entrance canopy
    fillRing(NB.stone, [[x0 - 4, z1 - 0.05], [x1 + 4, z1 - 0.05], [x1 + 4, z1 - 8], [x0 - 4, z1 - 8]], Math.max(0.02, ter((x0 + x1) / 2, z1 - 4) + 0.03), c.d);
  }
  for (const [x, z, w, d, h] of [[-8, 0, 12, 7, 2.6], [14, -10, 8, 5, 2.0], [-22, -18, 6, 6, 1.8]]) boxL(NB.stone, x - w / 2, x + w / 2, H - 0.3, H - 0.3 + h, z - d / 2, z + d / 2, c.unit, 0.25);
  solids.push({ poly: RAW.map((p) => p.slice()), topY: Y0 + H });

  const near = new Group(), far = new Group();
  for (const b of Object.values(NB)) if (b.tris) near.add(b.mesh());
  for (const b of Object.values(FB)) if (b.tris) { const m = b.mesh(); m.castShadow = false; far.add(m); }
  far.visible = false;
  const group = new Group(); group.name = ID;
  const inner = new Group(); inner.position.set(C[0], Y0, C[1]);
  inner.add(near, far); group.add(inner);
  group.add(lodPump(near, far, C, 280));
  const vx = -232, vz = -822, tx = -214, tz = -780;
  // room-kit ground floor from the plan (auto mode): the north glass vestibule opens
  return roomkit(null, LAYOUT, { baseY: Y0 }).finish({
    id: ID, group, terrainAware: true, solids,
    clear: [RAW], footprints: [RAW], replaces: ['way/128488702'],
    view: { x: vx, z: vz, yaw: Math.atan2(-(tx - vx), -(tz - vz)) },
    update() {},
    stats: { tris: sumTris(NB), trisFar: sumTris(FB), draws: near.children.length, drawsFar: far.children.length, solids: solids.length, Y0, centre: C },
  }, { auto: true, stoops: false });
}
