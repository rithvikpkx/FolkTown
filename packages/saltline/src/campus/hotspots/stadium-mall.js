// Stadium Mall & "Gateway to the Future" Arch (Class of 1959) — v2 Upgrade:
// - Double-sided PURDUE UNIVERSITY cut-out brushed-steel arch span (readable left-to-right from BOTH NW & SE, walkable underneath!)
// - 3 stepped horizontal steel arch-to-pier gusset brackets
// - Twin Indiana limestone piers with 3-step pyramidal limestone caps, CLASS OF 1959 stone/bronze tablets on NW & SE faces, and octagonal black/amber pier lanterns
// - Vibrant red-brick paver cross-walk with pale concrete soldier headers + dense Purdue Old Gold marigold roundel flower beds
// - Terrain-aware along the entire 220 m diagonal corridor (0.95 m -> 0.24 m) + clear polygon stopping wild grass from poking through concrete walks.
import { Color, DoubleSide, Group, IcosahedronGeometry, InstancedMesh, Matrix4, Mesh, MeshBasicMaterial, MeshStandardMaterial, Quaternion, SphereGeometry, Vector3 } from 'three';
import { buildWalkTrees } from '../env/trees.js';
import { Buf, distPath, fillPoly, inPoly, rng, std, tex } from './lib/common.js';
import { beam, box8, cnv, ct, cylY, drawCount, lodSwitch, ngon, obox, prism } from './lib/g6-north-kit.js';
import data from './data/stadium-mall.json';

const A0 = [-199.6, -424.8];
const U = [0.631, 0.775], V = [0.775, -0.631];
const L = (s, t) => [A0[0] + U[0] * s + V[0] * t, A0[1] + U[1] * s + V[1] * t];
const LC = [-125, -334];
const park = data.park;
const edgeDist = (x, z) => distPath(x, z, [...park, park[0]]);
const inCorr = (x, z, pad) => inPoly(x, z, park) || edgeDist(x, z) < pad;
const cen = (r) => [r.reduce((s, p) => s + p[0], 0) / r.length, r.reduce((s, p) => s + p[1], 0) / r.length];

function lettersTex() {
  // Bold Trajan/serif cut-out brushed-steel letters: PURDUE UNIVERSITY
  const [c, g] = cnv(2048, 160);
  g.clearRect(0, 0, 2048, 160);
  g.fillStyle = '#383d44';
  g.strokeStyle = '#181a1d';
  g.lineWidth = 4;
  g.font = 'bold 118px Georgia, "Times New Roman", serif';
  g.textBaseline = 'middle';
  g.textAlign = 'center';
  const txt = 'PURDUE UNIVERSITY'.split('');
  const step = 1940 / txt.length;
  txt.forEach((ch, i) => {
    const x = 54 + step * (i + 0.5);
    if (ch !== ' ') {
      g.fillText(ch, x, 84);
      g.strokeText(ch, x, 84);
    }
  });
  return ct(c);
}

function plaqueTex(lines, bg = '#dfd6c4', fg = '#585245', border = true) {
  const [c, g] = cnv(160, 192);
  g.fillStyle = bg; g.fillRect(0, 0, 160, 192);
  if (border) { g.strokeStyle = fg; g.lineWidth = 5; g.strokeRect(8, 8, 144, 176); }
  g.fillStyle = fg; g.font = 'bold 30px Georgia, serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
  lines.forEach((l, i) => g.fillText(l, 80, 56 + i * 40));
  return ct(c);
}

// Terrain-conforming ribbon helper (samples terrain height at each point)
function ribbonT(buf, pts, w, yOff, s, yAt) {
  let acc = 0;
  for (let i = 0; i + 1 < pts.length; i++) {
    const [x0, z0] = pts[i], [x1, z1] = pts[i + 1], len = Math.hypot(x1 - x0, z1 - z0);
    if (len < 1e-3) continue;
    const sub = Math.max(1, Math.ceil(len / 8));
    const nx = (-(z1 - z0) / len) * (w / 2), nz = ((x1 - x0) / len) * (w / 2);
    for (let k = 0; k < sub; k++) {
      const t0 = k / sub, t1 = (k + 1) / sub;
      const ax = x0 + (x1 - x0) * t0, az = z0 + (z1 - z0) * t0;
      const bx = x0 + (x1 - x0) * t1, bz = z0 + (z1 - z0) * t1;
      const sl = len / sub;
      const a = [ax + nx, yAt(ax + nx, az + nz) + yOff, az + nz];
      const b = [ax - nx, yAt(ax - nx, az - nz) + yOff, az - nz];
      const c = [bx - nx, yAt(bx - nx, bz - nz) + yOff, bz - nz];
      const d = [bx + nx, yAt(bx + nx, bz + nz) + yOff, bz + nz];
      buf.tri(a, d, c, [acc * s, 0], [(acc + sl) * s, 0], [(acc + sl) * s, w * s]);
      buf.tri(a, c, b, [acc * s, 0], [(acc + sl) * s, w * s], [acc * s, w * s]);
      acc += sl;
    }
  }
}

export async function build(G = {}, zone = {}) {
  void zone;
  const T = G.terrain || null;
  const archY = T ? T.heightAt(A0[0], A0[1]) : 0;
  // Flatten compact 16 m roundel pad around the Gateway Arch so piers, brick cross-walk & marigold beds sit crisp & level
  if (T && T.flattenPoly) T.flattenPoly(ngon(A0[0], A0[1], 16, 20), archY, 5);
  const yAt = (x, z) => (T ? T.heightAt(x, z) : 0);

  const PO = (f) => ({ polygonOffset: true, polygonOffsetFactor: f, polygonOffsetUnits: f });
  const stoneMap = tex('hifi/cary-quad/stone.jpg');
  const M = {
    conc: std({ map: tex('walk/concrete-albedo.jpg'), color: 0xe4e0d8, roughness: 0.94, ...PO(-1) }),
    walk: std({ map: tex('walk/concrete-albedo.jpg'), color: 0xf0ede6, roughness: 0.94, ...PO(-2) }),
    grass: std({ map: tex('walk/grass-albedo.jpg'), color: 0xdeeca8, roughness: 1, ...PO(-3) }),
    mulch: std({ color: 0x4a3626, roughness: 1, ...PO(-4) }),
    pavers: std({ map: tex('hifi/stadium-mall/pavers.jpg'), normalMap: tex('hifi/stadium-mall/pavers_n.jpg', { srgb: false }), color: 0xffb396, roughness: 0.88, ...PO(-5) }),
    header: std({ color: 0xebe6dc, roughness: 0.9, ...PO(-6) }),
    joint: std({ color: 0x8f8b80, roughness: 1, ...PO(-7) }),
    stone: std({ map: stoneMap, color: 0xfff3dc, emissive: 0x524c41, roughness: 0.84 }),
    groove: std({ map: stoneMap, color: 0x9c9384, emissive: 0x1c1a16, roughness: 0.9 }),
    niche: std({ color: 0x5a554e, roughness: 0.9 }),
    steel: std({ color: 0x26292e, roughness: 0.36, metalness: 0.78 }),
    iron: std({ color: 0x161719, roughness: 0.44, metalness: 0.65 }),
    glass: new MeshStandardMaterial({ color: 0xfff2cc, emissive: 0xffdf99, emissiveIntensity: 1.5, roughness: 0.25, side: DoubleSide }),
    letters: std({ map: lettersTex(), color: 0xffffff, transparent: false, alphaTest: 0.42, roughness: 0.34, metalness: 0.72 }),
    plaqueA: std({ map: plaqueTex(['CLASS', 'OF', '1959'], '#e2d9c8', '#5e5748'), roughness: 0.84 }),
    plaqueB: std({ map: plaqueTex(['GATEWAY', 'TO THE', 'FUTURE'], '#2e2418', '#cfb991'), roughness: 0.48, metalness: 0.55 }),
    wood: std({ color: 0x6e5236, roughness: 0.8 }),
  };
  const B = Object.fromEntries(Object.entries(M).map(([k, m]) => [k, new Buf(m)]));
  const BG = {
    conc: new Buf(M.conc), walk: new Buf(M.walk), grass: new Buf(M.grass),
    mulch: new Buf(M.mulch), pavers: new Buf(M.pavers), header: new Buf(M.header),
  };
  const base = new Group(), near = new Group(), far = new Group();
  base.name = 'stadium-mall-ground'; near.name = 'stadium-mall-near'; far.name = 'stadium-mall-far';

  // Helper: flat polygon fill placed at centroid terrain elevation (for small beds/roundel pads)
  const fillPolyT = (buf, ring, yOff, scale) => {
    const c = cen(ring);
    fillPoly(buf, ring, yAt(c[0], c[1]) + yOff, scale);
  };

  // ---------- 1. Terrain-Conforming Mall Spine, Roundel Plaza, Red-Brick Cross-Walk & Garden Beds ----------
  const spine = [L(-14, 0), L(205, 0)];
  ribbonT(BG.conc, [L(-15, 0), L(205, 0)], 11.4, 0.04, 0.25, yAt);
  ribbonT(BG.walk, spine, 5.2, 0.055, 0.25, yAt);
  // Roundel circular concrete apron around the arch (level at archY)
  fillPoly(BG.conc, ngon(A0[0], A0[1], 15.2, 28), archY + 0.045, 0.25);

  const grass = data.grass.filter((g) => { const c = cen(g.outer); return inCorr(c[0], c[1], 14); });
  for (const g of grass) {
    if (g.tags.leisure === 'garden') fillPolyT(BG.mulch, g.outer, 0.065, 0.3);
    else fillPolyT(BG.grass, g.outer, inPoly(...cen(g.outer), park) ? 0.058 : 0.04, 0.22);
  }
  const walks = data.paths.filter((p) => p.kind !== 'road' && p.hw !== 'service' && p.points.some(([x, z]) => inCorr(x, z, 9)));
  for (const p of walks) {
    const pts = p.points.filter(([x, z]) => inCorr(x, z, 30));
    if (pts.length > 1) ribbonT(BG.conc, pts, p.hw === 'steps' ? 2.4 : p.name === 'Stadium Mall' ? 4.8 : 2.6, 0.05, 0.25, yAt);
  }

  // Vibrant terracotta red-brick cross-walk band under the Gateway Arch + pale concrete soldier header borders (photo 01, 02)
  {
    const brickQ = [L(-2.3, -14.8), L(2.3, -14.8), L(2.3, 14.8), L(-2.3, 14.8)];
    fillPoly(BG.pavers, brickQ, archY + 0.066, 0.55);
    for (const sH of [-2.52, 2.52]) {
      const hdrQ = [L(sH - 0.22, -14.8), L(sH + 0.22, -14.8), L(sH + 0.22, 14.8), L(sH - 0.22, 14.8)];
      fillPoly(BG.header, hdrQ, archY + 0.068, 0.5);
    }
  }
  // Saw-cut concrete expansion joints along the diagonal spine
  for (let s = -12; s < 204; s += 3) {
    if (Math.abs(s) < 2.8) continue;
    const a = L(s, -2.6), b = L(s, 2.6), c = L(s + 0.035, 2.6), d = L(s + 0.035, -2.6);
    const ya = yAt(a[0], a[1]) + 0.065, yb = yAt(b[0], b[1]) + 0.065;
    B.joint.q([a[0], ya, a[1]], [b[0], yb, b[1]], [c[0], yb, c[1]], [d[0], ya, d[1]], 1, 1);
  }
  ribbonT(B.joint, [L(-12, 0), L(-2.8, 0)], 0.035, 0.066, 1, yAt);
  ribbonT(B.joint, [L(2.8, 0), L(204, 0)], 0.035, 0.066, 1, yAt);

  // ---------- 2. "Gateway to the Future" Arch (Twin Limestone Piers + 3-Step Caps + Octagonal Lanterns + Double-Sided Brushed-Steel Arch) ----------
  const solids = [];
  const addSolid = (poly, y0, y1) => solids.push({ poly, baseY: y0, topY: y1, surface: 'concrete' });

  const PT = 6.3, PH = 4.65;
  const Y = (dy) => archY + dy;

  for (const sd of [-1, 1]) {
    const pc = L(0, PT * sd);
    const q = (h) => [[-h, -h], [h, -h], [h, h], [-h, h]].map(([s, t]) => L(s, PT * sd + t));
    const oct = (h, c) => [[-h + c, -h], [h - c, -h], [h, -h + c], [h, h - c], [h - c, h], [-h + c, h], [-h, h - c], [-h, -h + c]].map(([s, t]) => L(s, PT * sd + t));

    // Plinth & base block (0 -> 1.45 m)
    prism(B.stone, q(1.02), Y(-0.4), Y(0.45), 0.6);
    box8(B.stone, q(1.02).map(([x, z]) => [x, Y(0.45), z]), q(0.88).map(([x, z]) => [x, Y(0.65), z]), 0.6);
    prism(B.stone, oct(0.88, 0.14), Y(0.65), Y(1.38), 0.6);
    box8(B.stone, q(0.88).map(([x, z]) => [x, Y(1.38), z]), q(0.75).map(([x, z]) => [x, Y(1.52), z]), 0.6);

    // Tapered fluted octagonal shaft (1.52 -> PH)
    const s0 = oct(0.75, 0.22), s1 = oct(0.63, 0.18);
    for (let i = 0; i < 8; i++) {
      const a = s0[i], b = s0[(i + 1) % 8], c = s1[(i + 1) % 8], d = s1[i];
      B.stone.q([a[0], Y(1.52), a[1]], [b[0], Y(1.52), b[1]], [c[0], Y(PH), c[1]], [d[0], Y(PH), d[1]], 0.6, 0.6);
    }

    // Carved double-fillet vertical recessed panels & pointed Gothic lancet niches on all 4 shaft faces
    for (const [fs, ax] of [[1, 0], [-1, 0], [1, 1], [-1, 1]]) {
      const f = (u, dy) => {
        const o = fs * (0.75 - ((dy - 1.52) / (PH - 1.52)) * 0.12 + 0.016);
        const w = ax ? L(u, PT * sd + o) : L(o, PT * sd + u);
        return [w[0], Y(dy), w[1]];
      };
      const flip = (fs > 0) !== !!ax, g = (u) => (flip ? -u : u);
      const rq = (u0, u1, y0, y1) => B.groove.q(f(g(u0), y0), f(g(u1), y0), f(g(u1), y1), f(g(u0), y1), 0.6, 0.6);
      const frame = (u0, u1, y0, y1, w) => { rq(u0, u1, y0, y0 + w); rq(u0, u1, y1 - w, y1); rq(u0, u0 + w, y0, y1); rq(u1 - w, u1, y0, y1); };
      frame(-0.42, 0.42, 1.72, 3.65, 0.055);
      frame(-0.33, 0.33, 1.82, 3.55, 0.025);
      for (const yy of [3.22, 3.34, 3.46]) rq(-0.22, 0.22, yy, yy + 0.03);
      // Pointed lancet recess near top of shaft
      const y0 = PH - 0.92, y1 = PH - 0.42, y2 = PH - 0.18, hw = 0.16;
      const a = f(flip ? hw : -hw, y0), b = f(flip ? -hw : hw, y0), c = f(flip ? -hw : hw, y1), d = f(flip ? hw : -hw, y1);
      B.niche.q(a, b, c, d, 1, 1); B.niche.tri(d, c, f(0, y2), [0, 0], [1, 0], [0.5, 1]);
    }

    // 3-step pyramidal Indiana limestone pier caps (photo 04!)
    prism(B.stone, q(0.74), Y(PH), Y(PH + 0.26), 0.6);
    prism(B.stone, q(0.62), Y(PH + 0.26), Y(PH + 0.52), 0.6);
    prism(B.stone, q(0.50), Y(PH + 0.52), Y(PH + 0.74), 0.6);

    // Octagonal black cast-metal heritage pier lantern with glowing amber glass & peaked finial (photo 04!)
    const ly0 = PH + 0.74;
    const lanOct = (r) => Array.from({ length: 8 }, (_, i) => {
      const a = (i / 8) * Math.PI * 2 + Math.PI / 8;
      return L(Math.cos(a) * r, PT * sd + Math.sin(a) * r);
    });
    prism(B.iron, lanOct(0.40), Y(ly0), Y(ly0 + 0.14), 1);
    prism(B.glass, lanOct(0.32), Y(ly0 + 0.14), Y(ly0 + 0.92), 1);
    const ribPts = lanOct(0.34);
    for (const rp of ribPts) beam(B.iron, [rp[0], Y(ly0 + 0.12), rp[1]], [rp[0], Y(ly0 + 0.94), rp[1]], 0.04);
    prism(B.iron, lanOct(0.42), Y(ly0 + 0.92), Y(ly0 + 1.02), 1);
    // 8-sided pyramidal lantern hood + finial
    const hBot = lanOct(0.40), hTop = lanOct(0.08);
    for (let i = 0; i < 8; i++) {
      const a = hBot[i], b = hBot[(i + 1) % 8], c = hTop[(i + 1) % 8], d = hTop[i];
      B.iron.q([a[0], Y(ly0 + 1.02), a[1]], [b[0], Y(ly0 + 1.02), b[1]], [c[0], Y(ly0 + 1.32), c[1]], [d[0], Y(ly0 + 1.32), d[1]], 1, 1);
    }
    cylY(B.iron, pc[0], pc[1], 0.035, Y(ly0 + 1.32), Y(ly0 + 1.58), 6, 0.01);

    // Engraved CLASS OF 1959 stone tablets on BOTH NW & SE faces + bronze tablet on NE pier (photo 02, 03, 04!)
    for (const faceSign of [-1, 1]) {
      const ps = (t, dy) => {
        const o = faceSign * (0.75 - ((dy - 1.52) / (PH - 1.52)) * 0.12 + 0.025);
        const w = L(o, PT * sd + t);
        return [w[0], Y(dy), w[1]];
      };
      const pl = (buf, t0, t1, y0, y1) => {
        if (faceSign < 0) buf.q(ps(t1, y0), ps(t0, y0), ps(t0, y1), ps(t1, y1), 1, 1, [[0, 0], [1, 0], [1, 1], [0, 1]]);
        else buf.q(ps(t0, y0), ps(t1, y0), ps(t1, y1), ps(t0, y1), 1, 1, [[0, 0], [1, 0], [1, 1], [0, 1]]);
      };
      if (sd > 0) {
        pl(B.plaqueA, -0.44, -0.06, 2.05, 2.65);
        pl(B.plaqueB, 0.06, 0.44, 2.05, 2.65);
      } else {
        pl(B.plaqueA, -0.22, 0.22, 2.05, 2.65);
      }
    }
    // Only the piers have ground-level solids — the 12.6 m arch span between them is 100% open & walkable!
    addSolid(q(1.04), Y(-0.5), Y(PH + 2.2));
  }

  // Double-sided brushed-steel segmental arch span: PURDUE UNIVERSITY readable left-to-right from BOTH NW & SE!
  const T0 = PT - 0.64, CR = 6.15, SPR = 4.45;
  const RAD = (T0 * T0 + (CR - SPR) ** 2) / (2 * (CR - SPR)), CY = CR - RAD;
  const arcP = (t, dr) => {
    const ang = Math.asin(Math.max(-1, Math.min(1, t / RAD)));
    return [Math.sin(ang) * (RAD + dr), CY + Math.cos(ang) * (RAD + dr)];
  };
  const NS = 32;
  // Twin curved brushed-steel structural flat-bar chords (upper & lower arcs)
  for (const [dr, hh] of [[0.08, 0.13], [-0.74, 0.13]]) {
    for (let i = 0; i < NS; i++) {
      const a = arcP(-T0 + (2 * T0 * i) / NS, dr), b = arcP(-T0 + (2 * T0 * (i + 1)) / NS, dr);
      const wa = L(0, a[0]), wb = L(0, b[0]);
      beam(B.steel, [wa[0], Y(a[1]), wa[1]], [wb[0], Y(b[1]), wb[1]], 0.14, hh);
    }
  }
  // Back-to-back double-sided laser-cut letter strips (s = -0.045 facing NW, s = +0.045 facing SE -> never mirrored!)
  for (let i = 0; i < NS; i++) {
    const t0 = -T0 + (2 * T0 * i) / NS, t1 = -T0 + (2 * T0 * (i + 1)) / NS;
    const o0 = arcP(t0, 0.02), o1 = arcP(t1, 0.02), i0 = arcP(t0, -0.68), i1 = arcP(t1, -0.68);
    const P3 = (sOff, p) => { const w = L(sOff, p[0]); return [w[0], Y(p[1]), w[1]]; };
    // NW-facing side (viewed looking SE along +U, left is +t (NE), right is -t (SW) -> u goes 1 -> 0 as t goes -T0 -> +T0)
    B.letters.q(P3(-0.045, i0), P3(-0.045, i1), P3(-0.045, o1), P3(-0.045, o0), 1, 1, [[1 - i / NS, 0], [1 - (i + 1) / NS, 0], [1 - (i + 1) / NS, 1], [1 - i / NS, 1]]);
    // SE-facing side (viewed looking NW along -U, left is -t (SW), right is +t (NE) -> u goes 0 -> 1 as t goes -T0 -> +T0)
    B.letters.q(P3(0.045, i1), P3(0.045, i0), P3(0.045, o0), P3(0.045, o1), 1, 1, [[(i + 1) / NS, 0], [i / NS, 0], [i / NS, 1], [(i + 1) / NS, 1]]);
  }
  // 3 stepped horizontal black steel gusset/bracket bars linking each arch end to its limestone pier (photo 04!)
  for (const sd of [-1, 1]) {
    const aBot = arcP(sd * T0, -0.78), aTop = arcP(sd * T0, 0.14);
    const wEdge = L(0, sd * (T0 + 0.02));
    obox(B.steel, wEdge, V, 0.07, 0.18, Y(aBot[1] - 0.12), Y(aTop[1] + 0.08), 1, true);
    for (const dy of [-0.62, -0.32, -0.02]) {
      const ptA = arcP(sd * (T0 - 0.25), dy), pIn = L(0, ptA[0]), pPier = L(0, sd * (PT - 0.56));
      beam(B.steel, [pIn[0], Y(ptA[1]), pIn[1]], [pPier[0], Y(ptA[1]), pPier[1]], 0.1, 0.08);
    }
  }

  // ---------- 3. Lush Marigold Roundel Flower Beds & Clipped Boxwood Shrubs (photo 01, 04) ----------
  const shrubs = [], flowers = [], rr = rng(7);
  for (const g of grass) {
    if (g.tags.leisure !== 'garden') continue;
    const xs = g.outer.map((p) => p[0]), zs = g.outer.map((p) => p[1]), ring = [...g.outer, g.outer[0]];
    const roundel = Math.hypot(cen(g.outer)[0] - A0[0], cen(g.outer)[1] - A0[1]) < 17;
    for (let x = Math.min(...xs) + 0.5; x < Math.max(...xs); x += 1.0) {
      for (let z = Math.min(...zs) + 0.5; z < Math.max(...zs); z += 1.0) {
        const jx = x + (rr() - 0.5) * 0.3, jz = z + (rr() - 0.5) * 0.3;
        if (inPoly(jx, jz, g.outer) && distPath(jx, jz, ring) > (roundel ? 0.92 : 0.45)) shrubs.push([jx, jz, roundel ? 0.88 : 1]);
      }
    }
    if (roundel) {
      for (let i = 0; i + 1 < ring.length; i++) {
        const [x0, z0] = ring[i], [x1, z1] = ring[i + 1], l = Math.hypot(x1 - x0, z1 - z0);
        for (let s = 0.1; s < l; s += 0.18) {
          const x = x0 + ((x1 - x0) * s) / l, z = z0 + ((z1 - z0) * s) / l;
          const nx = -(z1 - z0) / l, nz = (x1 - x0) / l;
          for (const o of [0.22, -0.22]) {
            if (inPoly(x + nx * o, z + nz * o, g.outer)) {
              flowers.push([x + nx * o, z + nz * o], [x + nx * o * 2.5, z + nz * o * 2.5], [x + nx * o * 3.8, z + nz * o * 3.8]);
              break;
            }
          }
        }
      }
    }
  }
  const m4 = new Matrix4(), q4 = new Quaternion(), cc = new Color();
  const shG = new IcosahedronGeometry(0.5, 1);
  const shM = new InstancedMesh(shG, new MeshStandardMaterial({ roughness: 0.95, flatShading: false }), Math.max(1, shrubs.length));
  shrubs.forEach(([x, z, k], i) => {
    const s = k * (0.85 + rr() * 0.3);
    m4.compose(new Vector3(x, yAt(x, z) + 0.06 + s * 0.36, z), q4, new Vector3(s, s * 0.78, s));
    shM.setMatrixAt(i, m4);
    shM.setColorAt(i, cc.set(rr() < 0.5 ? 0x2b5026 : 0x3b632e));
  });
  shM.castShadow = shM.receiveShadow = true;

  const flG = new IcosahedronGeometry(0.14, 0);
  const flM = new InstancedMesh(flG, new MeshStandardMaterial({ roughness: 0.88 }), Math.max(1, flowers.length));
  const marigoldPal = [0xf2a616, 0xe87c14, 0xf7be28, 0xd96412];
  flowers.forEach(([x, z], i) => {
    const s = 0.85 + rr() * 0.55;
    m4.compose(new Vector3(x, yAt(x, z) + 0.13, z), q4, new Vector3(s, s * 0.75, s));
    flM.setMatrixAt(i, m4);
    flM.setColorAt(i, cc.set(marigoldPal[Math.floor(rr() * marigoldPal.length)]));
  });
  near.add(shM, flM);

  // ---------- 4. Purdue Acorn Lamps, Black Slatted Benches & Trash Receptacles along Diagonal Promenade ----------
  const lampAt = [], benchAt = [];
  for (let s = 16, k = 0; s < 200; s += 22, k++) { const sd = k % 2 ? 1 : -1, w = L(s, sd * 3.4); if (inPoly(w[0], w[1], park)) lampAt.push(w); }
  for (let s = 28; s < 200; s += 42) for (const sd of [-1, 1]) { const w = L(s + 6, sd * 3.7); if (inPoly(w[0], w[1], park)) benchAt.push([w, sd]); }

  for (const [x, z] of lampAt) {
    const y0 = yAt(x, z);
    cylY(B.iron, x, z, 0.16, y0, y0 + 0.6, 8, 0.1);
    cylY(B.iron, x, z, 0.06, y0 + 0.6, y0 + 3.6, 6, 0.05);
    obox(B.iron, [x, z], U, 0.24, 0.24, y0 + 3.6, y0 + 3.7, 1, true);
    prism(B.glass, [[x - 0.18, z - 0.18], [x + 0.18, z - 0.18], [x + 0.18, z + 0.18], [x - 0.18, z + 0.18]], y0 + 3.7, y0 + 4.2, 1);
    box8(B.iron,
      [[x - 0.27, y0 + 4.2, z - 0.27], [x + 0.27, y0 + 4.2, z - 0.27], [x + 0.27, y0 + 4.2, z + 0.27], [x - 0.27, y0 + 4.2, z + 0.27]],
      [[x - 0.03, y0 + 4.45, z - 0.03], [x + 0.03, y0 + 4.45, z - 0.03], [x + 0.03, y0 + 4.45, z + 0.03], [x - 0.03, y0 + 4.45, z + 0.03]]);
    addSolid([[x - 0.2, z - 0.2], [x + 0.2, z - 0.2], [x + 0.2, z + 0.2], [x - 0.2, z + 0.2]], y0, y0 + 4.4);
  }
  for (const [[x, z], sd] of benchAt) {
    const y0 = yAt(x, z);
    const Pt = (s, t) => [x + U[0] * s + V[0] * t * sd, z + U[1] * s + V[1] * t * sd];
    obox(B.iron, Pt(0, 0), U, 0.92, 0.25, y0 + 0.42, y0 + 0.48, 1, true);
    obox(B.iron, Pt(0, 0.27), U, 0.92, 0.04, y0 + 0.5, y0 + 0.88);
    for (const s of [-0.8, 0.8]) obox(B.iron, Pt(s, 0.02), U, 0.04, 0.28, y0, y0 + 0.42);
    // Matching black cylindrical trash receptacle beside every other bench
    const tr = Pt(1.4, 0.05);
    cylY(B.iron, tr[0], tr[1], 0.24, y0, y0 + 0.82, 8, 0.26);
    addSolid([Pt(-0.92, -0.3), Pt(0.92, -0.3), Pt(0.92, 0.32), Pt(-0.92, 0.32)], y0, y0 + 0.9);
  }

  // ---------- 5. Trees ----------
  const treePts = data.trees.filter(([x, z]) => inCorr(x, z, 10) && Math.hypot(x - A0[0], z - A0[1]) > 7.5 && distPath(x, z, spine) > 3.2);
  const trees = buildWalkTrees({ trees: treePts.map(([x, z]) => ({ x, z, y: yAt(x, z) })) });
  const pump = new Mesh(new SphereGeometry(0.01), new MeshBasicMaterial({ colorWrite: false, depthWrite: false }));
  pump.frustumCulled = false;
  pump.onBeforeRender = (r, s, camera) => trees.update(camera);
  for (const [x, z] of treePts) {
    const r = 0.45, y0 = yAt(x, z);
    addSolid([[x - r, z - r], [x + r, z - r], [x + r, z + r], [x - r, z + r]], y0, y0 + 5.0);
  }

  let tris = 0; for (const b of Object.values(B)) if (b.tris) { near.add(b.mesh()); tris += b.tris; }
  let gtris = 0; for (const b of Object.values(BG)) if (b.tris) { const m = b.mesh(); m.castShadow = false; base.add(m); gtris += b.tris; }
  tris += shrubs.length * (shG.attributes.position.count / 3) + flowers.length * (flG.attributes.position.count / 3);

  // ---------- 6. Far LOD ----------
  const FS = new Buf(std({ color: 0xe8e0d0, roughness: 0.9 })), FI = new Buf(std({ color: 0x1a1c20, roughness: 0.5 }));
  for (const sd of [-1, 1]) prism(FS, [[-0.8, -0.8], [0.8, -0.8], [0.8, 0.8], [-0.8, 0.8]].map(([s, t]) => L(s, PT * sd + t)), Y(-0.4), Y(PH + 2.0), 1);
  for (let i = 0; i < 10; i++) {
    const a = arcP(-T0 + (2 * T0 * i) / 10, 0.12), b = arcP(-T0 + (2 * T0 * (i + 1)) / 10, 0.12);
    const c = arcP(-T0 + (2 * T0 * (i + 1)) / 10, -0.78), d = arcP(-T0 + (2 * T0 * i) / 10, -0.78);
    const P3 = (p) => { const w = L(0, p[0]); return [w[0], Y(p[1]), w[1]]; };
    FI.q(P3(d), P3(c), P3(b), P3(a), 1, 1);
  }
  far.add(FS.mesh(), FI.mesh());
  const farTris = FS.tris + FI.tris + gtris;
  far.visible = false;

  const group = new Group();
  group.name = 'stadium-mall';
  group.add(base, near, far, trees, pump);
  lodSwitch(group, near, far, LC, 280);

  return {
    id: 'stadium-mall',
    terrainAware: true,
    clear: [park, ngon(A0[0], A0[1], 16, 20)],
    group,
    solids,
    update() {},
    stats: {
      tris: tris + gtris,
      groundTris: gtris,
      farTris,
      drawsNear: drawCount(near) + drawCount(base),
      drawsFar: drawCount(far) + drawCount(base),
      trees: treePts.length,
      shrubs: shrubs.length,
      flowers: flowers.length,
      lamps: lampAt.length,
      benches: benchAt.length,
      arch: A0,
      archY,
    },
  };
}
