// Northwestern Avenue median fence in front of Seng-Liang Wang Hall (team alt/academic-eng), generated in code.
// The black ornamental post-and-chain fence that runs down the middle of Northwestern Ave between the two carriageways
// (OSM ways 932656634 SE-bound / 1097616378-9 NW-bound) along the Wang Hall block, on a narrow raised concrete median.
// Separate from wang.js so it can follow the road grade: terrainAware, every post sampled on the terrain (no lift, no
// flattening of the road). Frame: the WANG st frame (s along U = NW, t along V = NE); see wang.js.
// Reference: reference/alt/wang/cso-01.jpg (CSO Architects, needs-clearance); spacing and height scaled from it.
import { Group } from 'three';
import { Buf, std } from './lib/common.js';
import { tube, vCyl, lodPump, sumTris } from './lib/g7-extras-kit.js';

const ID = 'wang-fence', FAR = 220;
const U = [-0.6363383, -0.7714101], V = [0.7714101, -0.6363383];
const W = (s, t) => [s * U[0] + t * V[0], s * U[1] + t * V[1]];
// median line between the carriageway centrelines (near: t 294.0 @ s 154.7 -> 295.1 @ s 248.2; far: zone paths)
const FARC = [[125.9, 281.9], [155.2, 282.7], [169.2, 283.1], [199.3, 285.6], [239.7, 285.5], [262, 285.3]];
const nearT = (s) => 294.0 + ((s - 154.7) * 1.1) / 93.5;
const farT = (s) => { for (let i = 0; i + 1 < FARC.length; i++) { const [a, ta] = FARC[i], [b, tb] = FARC[i + 1]; if (s <= b || i + 2 === FARC.length) return ta + ((tb - ta) * Math.min(1, Math.max(0, (s - a) / (b - a)))); } return 285; };
const midT = (s) => (nearT(s) + farT(s)) / 2;
const S0 = 130, S1 = 262, STEP = 2.44, CURB = 0.32, CH = 0.15, PH = 1.0;

export async function build(G = {}) {
  const T = G?.terrain && typeof G.terrain.heightAt === 'function' && !G.terrain.flat ? G.terrain : null;
  const hAt = (x, z) => (T ? T.heightAt(x, z) : 0);
  const M = {
    conc: std({ color: 0xcfcac0, roughness: 0.9 }),
    iron: std({ color: 0x17181a, roughness: 0.45, metalness: 0.55 }),
  };
  const B = Object.fromEntries(Object.entries(M).map(([k, m]) => [k, new Buf(m)]));
  const Fb = { iron: new Buf(M.iron), conc: new Buf(M.conc) };
  const n = Math.round((S1 - S0) / STEP), posts = [];
  for (let i = 0; i <= n; i++) {
    const s = S0 + ((S1 - S0) * i) / n, t = midT(s), [x, z] = W(s, t);
    posts.push({ s, t, x, z, y: hAt(x, z) });
  }
  // raised median curb: a strip of short boxes following the grade (one per span), rounded ends
  const off = (p, d) => { const [x, z] = W(p.s, p.t + d); return [x, z]; };
  for (let i = 0; i + 1 < posts.length; i++) {
    const a = posts[i], b = posts[i + 1];
    const [ax0, az0] = off(a, -CURB), [ax1, az1] = off(a, CURB), [bx0, bz0] = off(b, -CURB), [bx1, bz1] = off(b, CURB);
    const ya = a.y + CH, yb = b.y + CH, ya0 = a.y - 0.08, yb0 = b.y - 0.08;
    for (const buf of [B.conc, Fb.conc]) {
      buf.q([ax0, ya, az0], [ax1, ya, az1], [bx1, yb, bz1], [bx0, yb, bz0], 0.5, 0.5); // top
      buf.q([ax1, ya0, az1], [bx1, yb0, bz1], [bx1, yb, bz1], [ax1, ya, az1], 0.5, 0.5); // +t side
      buf.q([bx0, yb0, bz0], [ax0, ya0, az0], [ax0, ya, az0], [bx0, yb, bz0], 0.5, 0.5); // -t side
    }
  }
  { // end caps
    for (const [p, sg] of [[posts[0], -1], [posts[posts.length - 1], 1]]) {
      const [x0, z0] = off(p, -CURB), [x1, z1] = off(p, CURB), y = p.y + CH, y0 = p.y - 0.08;
      const q = sg > 0 ? [[x1, y0, z1], [x0, y0, z0], [x0, y, z0], [x1, y, z1]] : [[x0, y0, z0], [x1, y0, z1], [x1, y, z1], [x0, y, z0]];
      B.conc.q(...q, 0.5, 0.5);
    }
  }
  // posts: square-ish shaft with a collar, a cap and a ball finial; chain swags (two per span, offset) between posts
  for (const p of posts) {
    const y0 = p.y + CH;
    vCyl(B.iron, p.x, p.z, 0.075, y0, y0 + 0.12, 8);
    vCyl(B.iron, p.x, p.z, 0.045, y0 + 0.12, y0 + PH - 0.12, 8);
    vCyl(B.iron, p.x, p.z, 0.06, y0 + PH - 0.12, y0 + PH - 0.06, 8);
    vCyl(B.iron, p.x, p.z, 0.03, y0 + PH - 0.06, y0 + PH, 6);
    vCyl(B.iron, p.x, p.z, 0.045, y0 + PH, y0 + PH + 0.05, 6, undefined, 0.06);
    vCyl(B.iron, p.x, p.z, 0.06, y0 + PH + 0.05, y0 + PH + 0.11, 6, undefined, 0.02);
    vCyl(Fb.iron, p.x, p.z, 0.05, y0, y0 + PH + 0.08, 4);
  }
  for (let i = 0; i + 1 < posts.length; i++) {
    const a = posts[i], b = posts[i + 1], K = 6;
    for (const [hy, sag] of [[PH - 0.2, 0.22], [0.45, 0.1]]) {
      let prev = null;
      for (let k = 0; k <= K; k++) {
        const u = k / K, x = a.x + (b.x - a.x) * u, z = a.z + (b.z - a.z) * u;
        const y = a.y + (b.y - a.y) * u + CH + hy - sag * 4 * u * (1 - u);
        const cur = [x, y, z];
        if (prev) tube(B.iron, prev, cur, 0.014, 4);
        prev = cur;
      }
    }
  }
  const near = new Group(), far = new Group();
  for (const b of Object.values(B)) if (b.p.length) near.add(b.mesh());
  for (const b of Object.values(Fb)) if (b.p.length) far.add(b.mesh());
  far.visible = false;
  const mid = posts[posts.length >> 1];
  const group = new Group(); group.name = ID;
  const pump = lodPump(near, far, [mid.x, mid.z], FAR);
  pump.position.y = mid.y + 0.5;
  group.add(near, far, pump);
  const vp = W(150, 300.6), tg = W(200, midT(200));
  return {
    id: ID, group, solids: [], clear: [], terrainAware: true, update() {},
    stats: { tris: sumTris(B), trisFar: sumTris(Fb), draws: near.children.length, drawsFar: far.children.length, posts: posts.length },
    view: { x: vp[0], z: vp[1], yaw: Math.atan2(-(tg[0] - vp[0]), -(tg[1] - vp[1])) },
  };
}
