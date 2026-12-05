// academic-core: dense dark spruces (Colorado / Norway spruce as planted round campus), merged into two meshes (foliage + trunks)
// per call. Each tree is 8..12 jittered tiers; a tier is a needle-textured cone shell that bends down into a drooping skirt whose
// lower edge is a ragged alpha cut (hanging branchlets), a dark underside back to the trunk, and a few hanging frond cards that
// break the silhouette. Spire narrows to a thin leader. The needle texture is drawn once on a canvas (luminance + light tips);
// the vertex colours carry the hue (dark blue-green ~#2f4a3a, lighter new-growth tips). Coordinator critique: the earlier
// stacked smooth cones read as low-poly cartoon beside the real spruces.
import { BufferGeometry, CanvasTexture, Color, DoubleSide, Float32BufferAttribute, Group, Mesh, MeshStandardMaterial, RepeatWrapping, SRGBColorSpace } from 'three';
import { liftMaterial } from './alt-academic-core-leaflift.js';

const hash = (n) => { const s = Math.sin(n * 127.1 + 311.7) * 43758.5453; return s - Math.floor(s); };

let NEEDLE = null;
function needleTex() { // 256 x 256, u wraps round the tier, v 0 (inner, at the trunk) .. 1 (skirt edge)
  if (NEEDLE || typeof document === 'undefined') return NEEDLE;
  const W = 256, H = 256, c = Object.assign(document.createElement('canvas'), { width: W, height: H }), g = c.getContext('2d');
  let s = 7; const r = () => ((s = (Math.imul(s, 1664525) + 1013904223) >>> 0) / 4294967296);
  const grey = (l, a = 1) => `rgba(${Math.round(l * 255)},${Math.round(l * 255)},${Math.round(l * 255)},${a})`;
  g.clearRect(0, 0, W, H);
  // dense opaque body
  const body = g.createLinearGradient(0, 0, 0, H * 0.5); body.addColorStop(0, grey(0.74)); body.addColorStop(1, grey(0.88));
  g.fillStyle = body; g.fillRect(0, 0, W, H * 0.5);
  g.lineCap = 'round';
  const wrapped = (fn) => { for (const o of [-W, 0, W]) fn(o); };
  // hanging branchlets: a curved axis with needle strokes, ending at a random depth (ragged skirt), lighter at the tips
  for (let i = 0; i < 90; i++) {
    const x0 = r() * W, y0 = r() * H * 0.5, len = H * (0.3 + r() * 0.68), bend = (r() - 0.5) * 30, end = Math.min(H - 2, y0 + len);
    wrapped((o) => {
      const steps = 16;
      for (let k = 0; k <= steps; k++) {
        const t = k / steps, y = y0 + (end - y0) * t, x = x0 + o + bend * t * t, w = (1 - t * 0.6) * (3 + r() * 3);
        const tip = t > 0.72, l = tip ? 0.93 + r() * 0.07 : 0.62 + r() * 0.3;
        g.strokeStyle = grey(l); g.lineWidth = 1.6;
        g.beginPath(); g.moveTo(x, y); g.lineTo(x - w, y + w * 0.9); g.moveTo(x, y); g.lineTo(x + w, y + w * 0.9); g.stroke();
      }
      g.strokeStyle = grey(0.5); g.lineWidth = 2.2; g.beginPath(); g.moveTo(x0 + o, y0); g.quadraticCurveTo(x0 + o + bend * 0.3, (y0 + end) / 2, x0 + o + bend, end); g.stroke();
    });
  }
  // dark gaps between needle masses in the body (depth)
  for (let i = 0; i < 700; i++) { const x = r() * W, y = r() * H * 0.5, w = 1.5 + r() * 2.5; g.fillStyle = grey(0.42 + r() * 0.15, 0.85); wrapped((o) => { g.beginPath(); g.ellipse(x + o, y, w, w * 0.6, 0.3 + r(), 0, 6.283); g.fill(); }); }
  // short bright needle flecks (tip variation)
  for (let i = 0; i < 900; i++) { const x = r() * W, y = r() * H * 0.95, l = 0.88 + r() * 0.12; g.strokeStyle = grey(l, 0.9); g.lineWidth = 1.2; const a = 0.8 + r() * 1.5; g.beginPath(); g.moveTo(x, y); g.lineTo(x + Math.cos(a) * 4, y + Math.sin(a) * 4); g.stroke(); }
  // the flecks must not add opaque pixels below the ragged skirt: keep alpha only where the branchlets are
  const img = g.getImageData(0, 0, W, H), d = img.data;
  for (let y = Math.floor(H * 0.5); y < H; y++) for (let x = 0; x < W; x++) { const p = (y * W + x) * 4; if (d[p + 3] < 200) d[p + 3] = 0; }
  g.putImageData(img, 0, 0);
  NEEDLE = new CanvasTexture(c); NEEDLE.wrapS = RepeatWrapping; NEEDLE.anisotropy = 8; NEEDLE.colorSpace = SRGBColorSpace;
  return NEEDLE;
}

/** list: [{ x, z, y?, h (total height, m), r (base crown radius), seed? }]. o: { dark, light, trunk } colours.
 *  Returns a Group (castShadow) with userData.tris. ~0.9k tris per tree. */
export function conifers(list, o = {}) {
  const dark = new Color(o.dark ?? 0x1c3024), light = new Color(o.light ?? 0x48684c), trunkC = new Color(o.trunk ?? 0x6a5a4c);
  const P = [], N = [], Cc = [], U = [], TP = [], TN = [];
  const SEG = 14;
  for (const [ti, t] of list.entries()) {
    const seed = t.seed ?? ti * 7.31 + t.x * 0.13 + t.z * 0.07, y0 = t.y ?? 0, H = t.h, R = t.r * 0.9;
    const hueT = (hash(seed * 1.7) - 0.5) * 0.25; // some trees a little bluer / greener
    const col = (k, bright = 1) => { const c = dark.clone().lerp(light, Math.min(1, Math.max(0, k + hueT * 0.5))); c.offsetHSL(hueT * 0.04, 0, 0); return c.multiplyScalar(bright); };
    // per-vertex: position, outward-up foliage normal (soft round shading), colour, uv
    const V = (p, c, uv) => {
      let nx = p[0] - t.x, nz = p[2] - t.z; const hl = Math.hypot(nx, nz) || 1; nx /= hl; nz /= hl;
      const ny = 0.25 + 0.6 * ((p[1] - y0) / H), l = Math.hypot(nx, ny, nz); P.push(...p); N.push(nx / l, ny / l, nz / l); Cc.push(c.r, c.g, c.b); U.push(uv[0], uv[1]);
    };
    const tri = (a, b, c) => { V(...a); V(...b); V(...c); };
    const quad = (a, b, c, d) => { tri(a, b, c); tri(a, c, d); };
    const tiers = Math.min(12, Math.max(8, Math.round(H / 1.15))), crown0 = H * 0.09, top = H * 0.93, span = top - crown0;
    // optional lean (t.lean, radians, toward t.leanDir or a seeded direction): tier centres drift with height
    const la = t.leanDir ?? hash(seed * 3.3) * 6.283, ls = Math.tan(t.lean ?? 0), leanX = Math.cos(la) * ls, leanZ = Math.sin(la) * ls;
    const step = span / tiers;
    for (let i = 0; i < tiers; i++) {
      const f = i / (tiers - 1);
      const yb = y0 + crown0 + span * (i / tiers) + (hash(seed + i * 1.3) - 0.5) * step * 0.3;
      const rb = Math.max(0.18, R * Math.pow(1 - f * 0.94, 1.05) * (0.84 + hash(seed + i) * 0.32));
      const th = step * (2.4 + hash(seed + i * 2.1) * 0.5) + rb * 0.2, droop = rb * (0.2 + hash(seed + i * 4.7) * 0.12);
      const lx = (hash(seed + i * 3) - 0.5) * 0.12 + leanX * (yb - y0), lz = (hash(seed + i * 5) - 0.5) * 0.12 + leanZ * (yb - y0);
      const cx = t.x + lx, cz = t.z + lz, rot = hash(seed * 2 + i) * 6.283, rep = Math.max(3, Math.round((6.283 * rb) / 1.0));
      const ring = (k, rr, y) => { const a = rot + (k / SEG) * 6.283; return [cx + Math.cos(a) * rr, y, cz + Math.sin(a) * rr]; };
      const jr = [], jd = [];
      for (let k = 0; k < SEG; k++) { const tipK = k % 2 === 0; jr.push(tipK ? 1.0 + hash(seed + i * 11 + k) * 0.22 : 0.68 + hash(seed + i * 11 + k) * 0.18); jd.push(tipK ? 1.0 + hash(seed + i * 13 + k) * 0.9 : 0.3 + hash(seed + i * 13 + k) * 0.4); }
      const kTier = 0.25 + f * 0.25 + (hash(seed + i * 9) - 0.5) * 0.12;
      const cIn = col(kTier - 0.25, 0.7), cMid = col(kTier), cTip = col(kTier + 0.4, 1.05), cBelly = col(0, 0.45);
      for (let k = 0; k < SEG; k++) {
        const k1 = (k + 1) % SEG, u0 = (k / SEG) * rep, u1 = ((k + 1) / SEG) * rep;
        const a0 = ring(k, rb * 0.08, yb + th), a1 = ring(k + 1, rb * 0.08, yb + th);
        const m0 = ring(k, rb * 0.62 * jr[k], yb + th * 0.36), m1 = ring(k + 1, rb * 0.62 * jr[k1], yb + th * 0.36);
        const e0 = ring(k, rb * jr[k], yb - droop * jd[k]), e1 = ring(k + 1, rb * jr[k1], yb - droop * jd[k1]);
        quad([a0, cIn, [u0, 0]], [m0, cMid, [u0, 0.42]], [m1, cMid, [u1, 0.42]], [a1, cIn, [u1, 0]]);
        quad([m0, cMid, [u0, 0.42]], [e0, cTip, [u0, 1]], [e1, cTip, [u1, 1]], [m1, cMid, [u1, 0.42]]);
        // dark belly from just inside the skirt back to the trunk (opaque part of the texture)
        const b0 = ring(k, rb * 0.8 * jr[k], yb + th * 0.05), b1 = ring(k + 1, rb * 0.8 * jr[k1], yb + th * 0.05), bc = [cx, yb + th * 0.3, cz];
        tri([b0, cBelly, [u0, 0.3]], [bc, cBelly, [(u0 + u1) / 2, 0.05]], [b1, cBelly, [u1, 0.3]]);
      }
      // hanging frond cards past the skirt (break the cone outline)
      const nc = 8 + Math.floor(hash(seed + i * 17) * 5);
      for (let c = 0; c < nc; c++) {
        const a = rot + hash(seed + i * 19 + c) * 6.283, ca = Math.cos(a), sa = Math.sin(a), w = rb * (0.12 + hash(seed + i * 23 + c) * 0.08);
        const pt = (rr, y, side) => [cx + ca * rr - sa * w * side, y, cz + sa * rr + ca * w * side];
        const r0 = rb * 0.4, r1 = rb * 0.85, r2 = rb * (1.08 + hash(seed + c * 3 + i) * 0.22);
        const y_0 = yb + th * 0.42, y_1 = yb + th * 0.02, y_2 = yb - droop * 1.6;
        const uA = hash(seed + c * 7 + i) * 2, uB = uA + 0.2;
        quad([pt(r0, y_0, -0.6), cMid, [uA, 0.2]], [pt(r1, y_1, -1), cMid, [uA, 0.55]], [pt(r1, y_1, 1), cMid, [uB, 0.55]], [pt(r0, y_0, 0.6), cMid, [uB, 0.2]]);
        quad([pt(r1, y_1, -1), cMid, [uA, 0.55]], [pt(r2, y_2, -0.3), cTip, [uA, 1]], [pt(r2, y_2, 0.3), cTip, [uB, 1]], [pt(r1, y_1, 1), cMid, [uB, 0.55]]);
      }
    }
    // leader: thin spire above the last tier
    const ly = y0 + top, cL = col(0.55), tx0 = t.x + leanX * top, tz0 = t.z + leanZ * top, tx1 = t.x + leanX * H, tz1 = t.z + leanZ * H;
    for (let k = 0; k < 6; k++) {
      const a0 = (k / 6) * 6.283, a1 = ((k + 1) / 6) * 6.283, rr = Math.max(0.06, R * 0.05);
      tri([[tx0 + Math.cos(a0) * rr, ly - step, tz0 + Math.sin(a0) * rr], cL, [k / 6, 0.2]], [[tx1, y0 + H, tz1], cL, [(k + 0.5) / 6, 0]], [[tx0 + Math.cos(a1) * rr, ly - step, tz0 + Math.sin(a1) * rr], cL, [(k + 1) / 6, 0.2]]);
    }
    // trunk: tapered hexagonal post up into the crown
    const tr = Math.max(0.12, t.r * 0.09), th = H * 0.45, S6 = 6;
    for (let k = 0; k < S6; k++) {
      const a0 = (k / S6) * 6.283, a1 = ((k + 1) / S6) * 6.283;
      const p = (a, r, y) => [t.x + Math.cos(a) * r, y0 + y, t.z + Math.sin(a) * r];
      const q = [p(a0, tr, -0.2), p(a1, tr, -0.2), p(a1, tr * 0.5, th), p(a0, tr * 0.5, th)];
      for (const [a, b, c] of [[0, 2, 1], [0, 3, 2]]) {
        TP.push(...q[a], ...q[b], ...q[c]);
        const am = (a0 + a1) / 2, nx = Math.cos(am), nz = Math.sin(am); TN.push(nx, 0, nz, nx, 0, nz, nx, 0, nz);
      }
    }
  }
  const g = new Group(); g.name = 'ac_conifers';
  const fg = new BufferGeometry();
  fg.setAttribute('position', new Float32BufferAttribute(P, 3)); fg.setAttribute('normal', new Float32BufferAttribute(N, 3));
  fg.setAttribute('color', new Float32BufferAttribute(Cc, 3)); fg.setAttribute('uv', new Float32BufferAttribute(U, 2));
  const map = needleTex();
  const fm = liftMaterial(new MeshStandardMaterial({ vertexColors: true, map, alphaTest: map ? 0.5 : 0, roughness: 0.9, side: DoubleSide }), { gain: 1.35, through: 0.02 });
  const tg = new BufferGeometry(); tg.setAttribute('position', new Float32BufferAttribute(TP, 3)); tg.setAttribute('normal', new Float32BufferAttribute(TN, 3));
  const tm = liftMaterial(new MeshStandardMaterial({ color: trunkC, roughness: 0.95 }), { gain: 1.6, through: 0 });
  for (const [geo, mat, nm] of [[fg, fm, 'ac_conifer_foliage'], [tg, tm, 'ac_conifer_trunks']]) {
    geo.computeBoundingSphere(); const m = new Mesh(geo, mat); m.name = nm; m.castShadow = true; m.receiveShadow = true; g.add(m);
  }
  g.userData.tris = (P.length + TP.length) / 9;
  return g;
}

/** Trunk colliders matching conifers(): one square post per tree (the drawn trunk is a tapered hexagon, radius max(0.12, r*0.09)). */
export function coniferSolids(list) {
  return list.map((t) => {
    const y0 = t.y ?? 0, tr = Math.max(0.12, t.r * 0.09) * 0.9;
    return { poly: [[t.x - tr, t.z - tr], [t.x + tr, t.z - tr], [t.x + tr, t.z + tr], [t.x - tr, t.z + tr]], baseY: y0, topY: y0 + t.h * 0.45, surface: 'wood' };
  });
}

// trunk radius / height of the shared walk-tree species (env/trees.js), used for their colliders
const WALK = { oak: [0.34, 4.2], maple: [0.3, 3.4], locust: [0.24, 4.6], linden: [0.28, 3.0], pear: [0.16, 2.4], spruce: [0.26, 2.0] };
/** Trunk colliders for buildWalkTrees() entries: [{ x, z, y?, sp, scale }]. */
export function walkTreeSolids(list) {
  return list.map((t) => {
    const [r, h] = WALK[t.sp] || WALK.maple, s = t.scale ?? 1, tr = r * s, y0 = t.y ?? 0;
    return { poly: [[t.x - tr, t.z - tr], [t.x + tr, t.z - tr], [t.x + tr, t.z + tr], [t.x - tr, t.z + tr]], baseY: y0, topY: y0 + h * s + 0.6, surface: 'wood' };
  });
}
