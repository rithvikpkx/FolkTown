// Recitation Building / Schleman Hall (1923 REC; OSM way/117147167), centre (-97, 165).
// v2 upgrades:
//  - Twin East pedimented Indiana limestone porches with Tuscan column bases/capitals, guttae, dentil pediments,
//    carved RECITATION BVILDING frieze + 3D laurel-wreath medallions, & warm khaki-taupe 10-lite glazed double doors;
//  - West columned balcony porch with sculpted urn balusters + monumental tall arched multi-pane stair landing window;
//  - Patinated verdigris-copper downspouts with strap brackets & belt-course elbows;
//  - Rough-cut split-face ashlar limestone water table, olive-bronze multi-pane muntin grids over parallaxGlassMaterial(),
//    and organic shrubCluster foundation beds replacing cone rows.
import { Group } from 'three';
import {
  Kit, pbr, flat, parallaxGlass, wallEdges, lodRoot, cv, ctex, hasDOM, bayTexture, shrubCluster,
} from './lib/g3-southwest-kit.js';

const ID = 'recitation', C = [-97, 165], FAR = 250;
const FP = [
  [-108.6, 192.1], [-83.2, 191.6], [-83.5, 178.4], [-86.2, 178.5], [-86.8, 150.4], [-84.0, 150.4],
  [-84.2, 137.0], [-109.9, 137.6], [-109.6, 151.0], [-108.2, 151.0], [-108.0, 157.7], [-106.3, 157.6],
  [-106.0, 172.4], [-107.4, 172.4], [-107.3, 177.9], [-107.3, 179.1], [-108.9, 179.1],
];
const PAV_N = [-109.8, 137.3, -84.1, 150.9], PAV_S = [-108.8, 178.6, -83.4, 191.9], CEN = [-107.6, 150.4, -86.8, 178.5];
const XE = -86.8;
const Y_BASE = 1.25, Y_BELT0 = 4.35, Y_BELT1 = 4.75, Y_FR0 = 12.7, Y_DEN0 = 13.55, Y_DEN1 = 13.8, Y_CR1 = 14.15, Y_EAVE = 14.4, SLOPE = 0.68, OH = 1.2, Y_DECK = 18.6;
const FLOORS = [[1.45, 3.95], [5.3, 8.1], [9.5, 12.2]];
const PORCH_E = [{ zc: 152.75, text: false }, { zc: 176.15, text: true }], PORCH_HW = 2.0, PORCH_D = 2.0;
const PORCH_W = { zc: 160.2 };

function inscription() {
  if (!hasDOM) return null;
  const c = cv(1024, 128), g = c.getContext('2d');
  g.fillStyle = '#e5ddcb'; g.fillRect(0, 0, 1024, 128);
  // subtle V-cut shadow + incised Roman serif RECITATION BVILDING
  g.font = '700 62px Georgia, "Times New Roman", serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
  g.fillStyle = '#f6f0e4'; g.fillText('RECITATION  BVILDING', 513, 67);
  g.fillStyle = '#6e6659'; g.fillText('RECITATION  BVILDING', 512, 65);
  // flanking carved laurel-wreath medallions
  for (const cx of [58, 966]) {
    g.strokeStyle = '#8b8273'; g.lineWidth = 7; g.beginPath(); g.arc(cx, 64, 34, 0, Math.PI * 2); g.stroke();
    g.strokeStyle = '#c4bba9'; g.lineWidth = 3; g.beginPath(); g.arc(cx, 64, 24, 0, Math.PI * 2); g.stroke();
  }
  return ctex(c);
}

// Rough-cut split-face ashlar limestone block texture for the 0..1.25 m water table
function ashlarTex() {
  if (!hasDOM) return null;
  const c = cv(256, 128), g = c.getContext('2d');
  g.fillStyle = '#d6ccb8'; g.fillRect(0, 0, 256, 128);
  const tones = ['#ddd4c1', '#cfc5b0', '#d8ceb9', '#c9bfaa'];
  for (let r = 0; r < 4; r++) {
    const off = (r % 2) * 32;
    for (let k = -1; k < 5; k++) {
      g.fillStyle = tones[(r * 3 + k + 4) % tones.length];
      g.fillRect(k * 64 + off + 2, r * 32 + 2, 60, 28);
      g.strokeStyle = '#a89f8d'; g.lineWidth = 2;
      g.strokeRect(k * 64 + off + 1, r * 32 + 1, 62, 30);
    }
  }
  return ctex(c);
}

function mats() {
  const stone = pbr('hifi/math/concrete', { color: 0xeee5d2, ns: 0.35 });
  const Std = stone.constructor;
  return {
    brick: pbr('hifi/math/brick-dark', { color: 0x7a4038, ns: 0.9 }),
    rough: hasDOM ? new Std({ map: ashlarTex(), roughness: 0.92, side: 2 }) : pbr('hifi/math/concrete', { color: 0xd6ccb8, ns: 0.75 }),
    walk: pbr('hifi/math/concrete', { color: 0xc8c4bc, ns: 0.25 }),
    rack: flat(0x282a2d, { roughness: 0.45, metalness: 0.65 }),
    stone,
    stoneCarved: pbr('hifi/math/concrete', { color: 0xf2ead7, ns: 0.42 }),
    tile: pbr('hifi/recitation/clay-tile', { color: 0xf49d7e, ns: 0.9 }),
    glass: parallaxGlass({ color: 0x5d6f7b, room: [3.2, 4.1, 5.2], lit: 0.48, blinds: 0.85, fresnel: 1.25, seed: 23, name: 'recitation_glass' }),
    doorGlass: parallaxGlass({ color: 0x3b4852, room: [3.0, 3.6, 5.8], lit: 0.68, strength: 1.15, blinds: 0.15, fresnel: 1.2, seed: 24, name: 'recitation_door_glass' }),
    frame: flat(0x5a5242, { roughness: 0.52, metalness: 0.25 }), // olive-bronze steel sash
    soffit: flat(0x2d2723, { roughness: 0.9 }),
    copper: flat(0x4a3d33, { roughness: 0.52, metalness: 0.35 }), // weathered bronze eave gutters
    verdigris: flat(0x558474, { roughness: 0.58, metalness: 0.40 }), // patinated verdigris copper downspouts (photo 03!)
    deck: flat(0xa9aaa6, { roughness: 0.95 }),
    sky: flat(0xd4d6d3, { roughness: 0.55, metalness: 0.22 }),
    door: flat(0x9c8f74, { roughness: 0.48, metalness: 0.18 }), // warm khaki-taupe painted doors (photo 03!)
    bronze: flat(0x473a2c, { roughness: 0.4, metalness: 0.62 }),
    dark: flat(0x1d2024, { roughness: 0.7 }),
    shrub: flat(0x365029, { roughness: 0.96 }),
    mulch: flat(0x4a3428, { roughness: 1 }),
    inscr: hasDOM ? new Std({ map: inscription(), roughness: 0.86, side: 2 }) : stone,
    far: hasDOM ? new Std({ map: bayTexture({ wall: '#6a3a30', win: '#3a4048', frame: '#7a705c', wx: [0.22, 0.78], wy: [0.2, 0.82], mull: 2, band: { color: '#d8d0bf', y0: 0.0, y1: 0.06 } }), roughness: 0.9 }) : flat(0x6a3a30),
    farRoof: flat(0x70362a, { roughness: 0.9 }),
    farStone: flat(0xd8d0bf),
  };
}

// Fine olive-bronze 4x4 multi-pane steel windows over parallaxGlassMaterial
function bayOps(uc, w) {
  const ops = [];
  for (let f = 0; f < 3; f++) {
    const [v0, v1] = FLOORS[f];
    ops.push({
      u0: uc - w / 2, u1: uc + w / 2, v0, v1, depth: 0.22,
      glass: 'glass', frame: 'frame', fw: 0.042,
      mull: [0.25, 0.5, 0.75], tran: [0.25, 0.5, 0.75],
      sill: { mat: 'stone', h: 0.13, out: 0.065, ext: 0.08 }, recessMat: 'brick',
    });
  }
  return ops;
}
const evenly = (L, n, margin) => Array.from({ length: n }, (_, k) => (n === 1 ? L / 2 : margin + ((L - 2 * margin) * k) / (n - 1)));

// Khaki-taupe 10-lite glazed double doors (2 leaves x 2x5 divided lights + 3x2 glazed transom, photo 03)
function doorOp(uc) {
  return {
    u0: uc - 0.84, u1: uc + 0.84, v0: 0.16, v1: 3.38, depth: 0.44,
    glass: 'doorGlass', frame: 'door', fw: 0.065,
    mull: [0.25, 0.5, 0.75], tran: [0.16, 0.30, 0.44, 0.58, 0.72, 0.86],
    overlay: [{ mat: 'door', v0: 0.16, v1: 0.46, d: 0.015 }, { mat: 'frame', v0: 2.34, v1: 2.44, d: 0.02 }],
    recessMat: 'stone',
  };
}

function facade(e) {
  const [nx, nz] = e.n, L = e.L, ax = (e.a[0] + e.b[0]) / 2;
  let cs = [], w = 1.92;
  if (nx > 0.9 && ax > -85) { cs = evenly(L, 3, L / 2 - 3.3); w = 2.05; }
  else if (nx > 0.9 && Math.abs(ax - XE) < 0.6) {
    const uOf = (z) => ((z - e.a[1]) / (e.b[1] - e.a[1])) * L;
    const u0 = uOf(PORCH_E[0].zc), u1 = uOf(PORCH_E[1].zc);
    const lo = Math.min(u0, u1) + PORCH_HW + 1.6, hi = Math.max(u0, u1) - PORCH_HW - 1.6;
    cs = evenly(hi - lo, 6, 0).map((u) => u + lo); w = 1.95;
    const ops = [];
    for (const u of cs) ops.push(...bayOps(u, w));
    for (const u of [u0, u1]) {
      for (let f = 1; f < 3; f++) {
        const [v0, v1] = FLOORS[f];
        ops.push({ u0: u - 0.88, u1: u + 0.88, v0: f === 1 ? v0 + 0.9 : v0, v1, depth: 0.22, glass: 'glass', frame: 'frame', fw: 0.044, mull: [0.33, 0.67], tran: [0.33, 0.66], sill: f === 2 ? { mat: 'stone', h: 0.12 } : null, recessMat: 'brick' });
      }
      ops.push(doorOp(u));
    }
    return { ops, cs: [...cs, u0, u1] };
  } else if (Math.abs(nz) > 0.9 && L > 20) { cs = evenly(L, 7, 2.6); w = 1.58; }
  else if (nx < -0.9 && L > 4) {
    const n = Math.max(1, Math.floor((L - 1.0) / 3.3));
    cs = evenly(L, n, (L - (n - 1) * 3.3) / 2);
    if (Math.abs(ax + 106.15) < 0.3) {
      const uw = ((PORCH_W.zc - e.a[1]) / (e.b[1] - e.a[1])) * L;
      cs = cs.filter((u) => Math.abs(u - uw) > 2.4);
      const ops = [];
      for (const u of cs) ops.push(...bayOps(u, w));
      ops.push(
        doorOp(uw),
        // Monumental tall multi-pane stair landing window below its semicircular fanlight (photo 05)
        { u0: uw - 1.02, u1: uw + 1.02, v0: 5.3, v1: 9.65, depth: 0.30, glass: 'glass', frame: 'frame', fw: 0.045, mull: [0.2, 0.4, 0.6, 0.8], tran: [0.18, 0.36, 0.54, 0.72, 0.88], recessMat: 'stone' },
      );
      return { ops, cs, west: uw };
    }
  } else if (L > 2.2 && L < 8 && Math.abs(nz) > 0.9) { cs = []; }
  const ops = [];
  for (const u of cs) ops.push(...bayOps(u, w));
  return { ops, cs };
}

function along(K, e, mat, u, len, y0, y1, out0, out1) {
  const t = [(e.b[0] - e.a[0]) / e.L, (e.b[1] - e.a[1]) / e.L], P = (uu) => [e.a[0] + t[0] * uu, e.a[1] + t[1] * uu];
  const a = P(u - len / 2), b = P(u + len / 2), dx = b[0] - a[0], dz = b[1] - a[1], L = Math.hypot(dx, dz);
  const sg = ((-dz / L) * e.n[0] + (dx / L) * e.n[1]) >= 0 ? 1 : -1;
  K.obox(mat, a, b, out1 - out0, y0, y1, { off: sg * (out0 + out1) / 2 });
}

// Twin East classical pedimented limestone porches (photo 03)
function porchEast(K, zc, text) {
  const xw = XE, xf = XE + PORCH_D, hw = PORCH_HW;
  // Two stepped limestone plinth landings
  K.box('stone', xw, 0, zc - hw - 0.32, xf + 0.62, 0.15, zc + hw + 0.32, { s: 0.5 });
  K.box('stone', xw, 0.15, zc - hw - 0.16, xf + 0.18, 0.30, zc + hw + 0.16, { s: 0.5 });
  // Tapered Tuscan columns with moulded torus bases & capitals + wall antae
  for (const s of [-1, 1]) {
    const z = zc + s * (hw - 0.44), x = xf - 0.40;
    K.box('stone', x - 0.38, 0.30, z - 0.38, x + 0.38, 0.54, z + 0.38, { s: 0.5 }); // plinth
    K.cyl('stoneCarved', x, z, 0.34, 0.54, 0.66, 16, { r1: 0.30 }); // torus base
    K.cyl('stone', x, z, 0.29, 0.66, 3.68, 16, { r1: 0.245 }); // entasis shaft
    K.cyl('stoneCarved', x, z, 0.25, 3.68, 3.82, 16, { r1: 0.33 }); // echinus
    K.box('stoneCarved', x - 0.38, 3.82, z - 0.38, x + 0.38, 4.02, z + 0.38, { s: 0.5 }); // abacus
    K.box('stone', xw, 0.30, zc + s * hw - (s > 0 ? 0.56 : 0), xw + 0.56, 4.02, zc + s * hw + (s < 0 ? 0.56 : 0), { s: 0.5 });
  }
  // Moulded limestone door surround framing the khaki-taupe 10-lite double doors + bronze door pulls
  K.box('stone', xw, 0.15, zc - 1.38, xw + 0.14, 3.78, zc - 0.84, { s: 0.5 });
  K.box('stone', xw, 0.15, zc + 0.84, xw + 0.14, 3.78, zc + 1.38, { s: 0.5 });
  K.box('stone', xw, 3.38, zc - 1.38, xw + 0.16, 3.78, zc + 1.38, { s: 0.5 });
  for (const s of [-1, 1]) K.box('bronze', xw - 0.36, 1.05, zc + s * 0.08 - 0.02, xw - 0.30, 1.35, zc + s * 0.08 + 0.02);
  // Entablature: architrave + guttae blocks + RECITATION BVILDING carved frieze + 3D laurel medallions
  K.box('stone', xw, 4.02, zc - hw, xf, 4.86, zc + hw, { s: 0.5 });
  K.box('stoneCarved', xw, 4.02, zc - hw - 0.04, xf + 0.04, 4.18, zc + hw + 0.04, { s: 0.5 }); // architrave
  for (const dz of [-1.45, -0.72, 0, 0.72, 1.45]) K.box('stoneCarved', xf - 0.02, 4.00, zc + dz - 0.14, xf + 0.07, 4.08, zc + dz + 0.14); // guttae
  if (text) {
    const B = K.b('inscr');
    B.q([xf + 0.015, 4.20, zc + hw - 0.14], [xf + 0.015, 4.20, zc - hw + 0.14], [xf + 0.015, 4.78, zc - hw + 0.14], [xf + 0.015, 4.78, zc + hw - 0.14], 1, 1, [[0, 0], [1, 0], [1, 1], [0, 1]]);
  }
  // 3D laurel wreath medallion reliefs at both ends of the frieze
  for (const s of [-1, 1]) K.box('stoneCarved', xf - 0.02, 4.28, zc + s * (hw - 0.36) - 0.18, xf + 0.07, 4.72, zc + s * (hw - 0.36) + 0.18);
  // Dentil course + projecting cornice + dentiled triangular pediment + limestone attic parapet
  for (let z = zc - hw + 0.1; z <= zc + hw - 0.1; z += 0.16) K.box('stoneCarved', xf - 0.02, 4.78, z - 0.04, xf + 0.10, 4.88, z + 0.04);
  K.box('stone', xw, 4.86, zc - hw - 0.14, xf + 0.16, 5.08, zc + hw + 0.14, { s: 0.5 });
  const B = K.b('stone'), yA = 5.08, yT = 6.04, z0 = zc - hw - 0.14, z1 = zc + hw + 0.14, X1 = xf + 0.16;
  B.tri([X1, yA, z0], [X1, yA, z1], [X1, yT, zc], [0, 0], [1, 0], [0.5, 0.5]);
  B.q([xw, yA, z0], [X1, yA, z0], [X1, yT, zc], [xw, yT, zc]);
  B.q([X1, yA, z1], [xw, yA, z1], [xw, yT, zc], [X1, yT, zc]);
  // Raking cornice dentils along the pediment slopes
  for (const s of [-1, 1]) {
    for (let k = 1; k <= 8; k++) {
      const f = k / 9, zz = zc + s * (hw + 0.1) * (1 - f), yy = yA + (yT - yA) * f - 0.08;
      K.box('stoneCarved', X1 - 0.04, yy, zz - 0.04, X1 + 0.06, yy + 0.09, zz + 0.04);
    }
  }
  K.box('stone', xw, 5.08, zc - hw + 0.14, xw + 1.05, 6.78, zc + hw - 0.14, { s: 0.5 });
  K.box('stoneCarved', xw, 6.72, zc - hw + 0.08, xw + 1.12, 6.88, zc + hw - 0.08, { s: 0.5 }); // attic cap
}

// West classical balcony porch + monumental arched multi-pane stairwell window (photo 05)
function porchWest(K, zc) {
  const xw = -106.15, xf = xw - 1.65, hw = 1.92;
  K.box('stone', xf - 0.55, 0, zc - hw - 0.32, xw, 0.16, zc + hw + 0.32, { s: 0.5 });
  for (const s of [-1, 1]) {
    const z = zc + s * (hw - 0.42), x = xf + 0.36;
    K.box('stone', x - 0.34, 0.16, z - 0.34, x + 0.34, 0.44, z + 0.34);
    K.cyl('stoneCarved', x, z, 0.30, 0.44, 0.54, 14, { r1: 0.27 });
    K.cyl('stone', x, z, 0.26, 0.54, 3.66, 16, { r1: 0.225 });
    K.cyl('stoneCarved', x, z, 0.23, 3.66, 3.78, 14, { r1: 0.30 });
    K.box('stoneCarved', x - 0.34, 3.78, z - 0.34, x + 0.34, 3.98, z + 0.34);
  }
  K.box('stone', xf, 3.98, zc - hw, xw, 4.62, zc + hw, { s: 0.5 });
  K.box('stoneCarved', xf - 0.14, 4.62, zc - hw - 0.14, xw, 4.82, zc + hw + 0.14, { s: 0.5 });
  // Balustraded stone balcony with classical urn-profiled balusters & corner dies
  K.box('stone', xf, 4.82, zc - hw, xf + 0.24, 4.98, zc + hw);
  for (const s of [-1, 1]) K.box('stoneCarved', xf - 0.04, 4.82, zc + s * (hw - 0.18) - 0.18, xf + 0.28, 5.84, zc + s * (hw - 0.18) + 0.18);
  for (let z = zc - hw + 0.42; z <= zc + hw - 0.42; z += 0.26) {
    K.cyl('stoneCarved', xf + 0.12, z, 0.06, 4.98, 5.26, 8, { caps: false, r1: 0.09 });
    K.cyl('stoneCarved', xf + 0.12, z, 0.09, 5.26, 5.66, 8, { caps: false, r1: 0.05 });
  }
  K.box('stoneCarved', xf - 0.04, 5.66, zc - hw, xf + 0.28, 5.84, zc + hw);
  for (const z of [zc - hw, zc + hw]) K.box('stone', xf, 4.82, z - (z > zc ? 0.22 : 0), xw, 5.84, z + (z > zc ? 0 : 0.22));
  // Monumental semicircular arched stair window head (springing y = 9.65, r = 1.02) + radial olive-bronze muntins + keystone + spandrel tablet
  const r = 1.02, yS = 9.65, n = 14, xg = xw - 0.02, G = K.b('glass'), FR = K.b('frame');
  for (let i = 0; i < n; i++) {
    const a0 = (Math.PI * i) / n, a1 = (Math.PI * (i + 1)) / n;
    const p = (a, rr) => [zc + Math.cos(a) * rr, yS + Math.sin(a) * rr];
    const [z0, y0] = p(a0, r), [z1, y1] = p(a1, r), [z2, y2] = p(a1, r + 0.36), [z3, y3] = p(a0, r + 0.36);
    G.tri([xg + 0.24, yS, zc], [xg + 0.24, y0, z0], [xg + 0.24, y1, z1], [0.5, 0], [0, 1], [1, 1]);
    K.b('stoneCarved').q([xg - 0.06, y0, z0], [xg - 0.06, y1, z1], [xg - 0.06, y2, z2], [xg - 0.06, y3, z3]);
  }
  // Radial fanlight muntins + inner concentric arch bar on west stair window
  for (let i = 1; i < 6; i++) {
    const a = (Math.PI * i) / 6;
    const dz = Math.cos(a) * r, dy = Math.sin(a) * r, nz = -dy / r * 0.022, ny = dz / r * 0.022;
    FR.q([xg + 0.20, yS + ny, zc + nz], [xg + 0.20, yS + dy + ny, zc + dz + nz], [xg + 0.20, yS + dy - ny, zc + dz - nz], [xg + 0.20, yS - ny, zc - nz]);
  }
  K.box('frame', xg + 0.18, yS - 0.04, zc - r, xg + 0.26, yS + 0.04, zc + r);
  K.box('brick', xg, yS, zc - r, xg + 0.24, yS + r, zc + r, { skip: ['nx'] });
  K.box('stoneCarved', xg - 0.14, yS + r + 0.02, zc - 0.22, xg + 0.02, yS + r + 0.62, zc + 0.22); // scroll keystone
  K.box('stoneCarved', xg - 0.08, yS + r + 0.72, zc - 1.25, xg + 0.02, yS + r + 1.18, zc + 1.25); // carved spandrel tablet (photo 05)
  for (const s of [-1, 1]) K.box('stone', xg - 0.07, 5.3, zc + s * 1.02 - (s > 0 ? 0 : 0.36), xg + 0.02, yS, zc + s * 1.02 + (s > 0 ? 0.36 : 0));
}

function nearKit(M) {
  const K = new Kit(M), SB = 1 / 1.74, SVB = 1 / 0.87;
  const E = wallEdges(FP);
  for (const e of E) {
    const f = facade(e);
    K.wall(e.a, e.b, { y0: 0, y1: Y_CR1, ops: f.ops, mat: 'brick', su: SB, sv: SVB, normal: e.n });
    const [nx, nz] = e.n, ax = (e.a[0] + e.b[0]) / 2;
    if ((nx > 0.9 && ax > -85) || (Math.abs(nz) > 0.9 && e.L > 20)) for (const u of [0.4, e.L - 0.4]) along(K, e, 'stone', u, 1.0, Y_BELT1, Y_FR0, 0, 0.13);
    const cs = [...f.cs].sort((a, b) => a - b);
    for (let i = 0; i + 1 < cs.length; i++) {
      const u = (cs[i] + cs[i + 1]) / 2;
      along(K, e, 'stoneCarved', u, 0.50, Y_FR0 - 0.48, Y_FR0 + 0.32, 0, 0.17);
      along(K, e, 'stoneCarved', u, 0.38, Y_FR0 - 0.62, Y_FR0 - 0.46, 0, 0.12); // stepped corbel scroll tail
    }
    if (e.L > 1.2) for (let u = 0.25; u < e.L - 0.15; u += 0.32) along(K, e, 'stoneCarved', u, 0.13, Y_DEN0, Y_DEN1, 0.05, 0.18);
  }
  // Rough-cut split-face ashlar limestone water table, smooth belt course, frieze, crown cornice
  K.band('rough', FP, 0, Y_BASE, 0.09, { s: 0.75, bottom: false });
  K.band('stone', FP, Y_BASE - 0.12, Y_BASE + 0.03, 0.14, { s: 0.5 });
  K.band('stone', FP, Y_BELT0, Y_BELT1, 0.10, { s: 0.5 });
  K.band('stone', FP, Y_FR0, Y_DEN0, 0.05, { s: 0.5 });
  K.band('stone', FP, Y_DEN1, Y_DEN1 + 0.14, 0.22, { s: 0.5 });
  K.band('stone', FP, Y_DEN1 + 0.14, Y_CR1, 0.32, { s: 0.5 });

  // Clay-tile hip roofs + flat skylight deck
  const ro = { oh: OH, fascia: 'soffit', fh: 0.25, soffit: 'soffit', s: 1 / 2.4 };
  for (const [x0, z0, x1, z1] of [PAV_N, PAV_S]) K.hipRect('tile', x0, z0, x1, z1, Y_EAVE, SLOPE, ro);
  K.hipRect('tile', CEN[0], CEN[1] - 2.0, CEN[2], CEN[3] + 2.0, Y_EAVE, SLOPE, { ...ro, ridgeMax: Y_DECK });
  const run = (Y_DECK - Y_EAVE) / SLOPE;
  const DX0 = CEN[0] - OH + run, DX1 = CEN[2] + OH - run, DZ0 = CEN[1] - 2.0 - OH + run, DZ1 = CEN[3] + 2.0 + OH - run;
  K.box('deck', DX0 - 0.05, Y_DECK - 0.02, DZ0 - 0.05, DX1 + 0.05, Y_DECK + 0.04, DZ1 + 0.05, { skip: ['bottom'] });
  K.band('copper', [[DX0, DZ0], [DX1, DZ0], [DX1, DZ1], [DX0, DZ1]], Y_DECK - 0.05, Y_DECK + 0.15, 0.08, { bottom: false });
  for (const z of [152.5, 160.5, 168.5]) K.box('sky', (DX0 + DX1) / 2 - 1.6, Y_DECK, z, (DX0 + DX1) / 2 + 1.6, Y_DECK + 0.55, z + 4.4);
  for (const [x, z] of [[-95.5, 157.8], [-98.5, 165.2], [-94.5, 173.0], [-99.6, 174.4]]) K.cyl('dark', x, z, 0.22, Y_DECK, Y_DECK + 0.9, 8);

  // Weathered copper eave gutters + patinated VERDIGRIS COPPER downspouts with strap brackets (photo 03!)
  for (const [x0, z0, x1, z1] of [PAV_N, PAV_S, [CEN[0], CEN[1] - 2.0, CEN[2], CEN[3] + 2.0]]) {
    K.band('copper', [[x0 - OH, z0 - OH], [x1 + OH, z0 - OH], [x1 + OH, z1 + OH], [x0 - OH, z1 + OH]], Y_EAVE - 0.38, Y_EAVE - 0.18, 0.12, { s: 1 });
  }
  const downspouts = [[-86.55, 150.85], [-86.0, 178.25], [-83.75, 137.45], [-83.1, 191.4], [-110.15, 137.85], [-108.95, 191.9], [-108.45, 151.25], [-107.65, 172.6]];
  for (const [x, z] of downspouts) {
    K.cyl('verdigris', x, z, 0.095, 0.15, Y_EAVE - 0.22, 10, { caps: false });
    K.cyl('copper', x, z, 0.12, Y_BELT0 - 0.05, Y_BELT1 + 0.05, 8); // belt-course collar elbow
    for (let y = 1.6; y < Y_FR0; y += 2.2) K.cyl('bronze', x, z, 0.115, y, y + 0.09, 8); // strap brackets
  }

  // East & West classical porches
  for (const p of PORCH_E) porchEast(K, p.zc, p.text);
  porchWest(K, PORCH_W.zc);

  // Organic layered foundation planting beds (no identical cones!)
  for (const [z0, z1] of [[155.0, 173.9]]) {
    K.box('mulch', XE, 0, z0, XE + 1.65, 0.06, z1, { skip: ['bottom'] });
    for (let z = z0 + 1.0; z < z1 - 0.8; z += 2.1) shrubCluster(K, 'shrub', XE + 0.82, z, 0.05, 0.65, 0.78, z * 11.3);
  }
  for (const [x0, z0, x1, z1] of [[-83.5, 179.5, -81.9, 190.8], [-84.1, 138.0, -82.5, 149.6]]) {
    K.box('mulch', x0, 0, z0, x1, 0.06, z1, { skip: ['bottom'] });
    for (let z = z0 + 1.0; z < z1 - 0.8; z += 2.2) shrubCluster(K, 'shrub', (x0 + x1) / 2, z, 0.05, 0.62, 0.72, z * 7.9);
  }
  // Oval Drive east sidewalk, recessed forecourt paving, & inverted-U bike racks
  K.box('walk', -81.9, 0, 135.0, -78.6, 0.07, 194.0, { skip: ['bottom'], s: 0.4 });
  K.box('walk', XE + 1.65, 0, 150.9, -81.9, 0.07, 178.4, { skip: ['bottom'], s: 0.4 });
  for (let z = 158.0; z <= 171.0; z += 1.0) {
    for (const x of [-83.45, -82.55]) K.cyl('rack', x, z, 0.03, 0.07, 0.84, 6, { caps: false });
    K.box('rack', -83.48, 0.82, z - 0.03, -82.52, 0.88, z + 0.03);
  }
  return K;
}

function farKit(M) {
  const K = new Kit(M), s = 1 / 3.4;
  K.ringWalls('far', FP, 0, Y_CR1, s);
  K.band('farStone', FP, 0, Y_BASE, 0.05, { top: false, bottom: false });
  K.band('farStone', FP, Y_FR0, Y_CR1, 0.2, { top: false, bottom: false });
  for (const [x0, z0, x1, z1] of [PAV_N, PAV_S]) K.hipRect('farRoof', x0, z0, x1, z1, Y_EAVE, SLOPE, { oh: OH });
  K.hipRect('farRoof', CEN[0], CEN[1] - 2.0, CEN[2], CEN[3] + 2.0, Y_EAVE, SLOPE, { oh: OH, ridgeMax: Y_DECK });
  return K;
}

function solids() {
  const S = [FP.map((p) => [...p])];
  for (const p of PORCH_E) for (const s of [-1, 1]) {
    const z = p.zc + s * (PORCH_HW - 0.44), x = XE + PORCH_D - 0.40;
    S.push([[x - 0.36, z - 0.36], [x + 0.36, z - 0.36], [x + 0.36, z + 0.36], [x - 0.36, z + 0.36]]);
  }
  for (const s of [-1, 1]) {
    const z = PORCH_W.zc + s * 1.5, x = -106.15 - 1.65 + 0.36;
    S.push([[x - 0.34, z - 0.34], [x + 0.34, z - 0.34], [x + 0.34, z + 0.34], [x - 0.34, z + 0.34]]);
  }
  return S;
}

export async function build(G = {}, zone) {
  void G; void zone;
  const M = mats();
  const near = nearKit(M).group('recitation-near'), far = farKit(M).group('recitation-far');
  const { root } = lodRoot(ID, near, far, C, FAR);
  const group = new Group(); group.name = ID; group.add(root);
  const stats = { tris: near.userData.tris, draws: near.userData.draws, trisFar: far.userData.tris, drawsFar: far.userData.draws };
  group.userData.stats = stats;
  return {
    id: ID,
    replaces: ['way/117147167'],
    footprints: [FP],
    group,
    solids: solids(),
    stats,
    update() {},
  };
}
