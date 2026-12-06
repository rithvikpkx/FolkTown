// Mechanical Engineering, Gatewood Wing: walk-in "Dr. Milton B. Hollander Atrium" behind the MID block's SE (east) entrance,
// with the 1895 Heavilon Hall clock as the hero (team alt/academic-eng; me.js's owner team is inactive, see its header).
// Lazy interior (hifi/hotspots.js "Lazy interiors": colliders eager, meshes lazy): meInterior() runs plan() once on a DRY
// interior kit (colliders, interiorBoxes, navOpen, light descriptors) and returns build(), which re-runs plan() on a
// MESH-ONLY kit with the real materials the first time the camera comes near. plan() is deterministic.
// Frame: kit origin (0, 0), yaw so that local x = s and local z = t of the phys-kit st frame (lib/alt-academic-eng-phys-kit.js
// W(s, t)), baseY 0. me.js cuts the hall out of the MID solid with meNotch() (a keyhole through the entrance door).
// Refs (reference/alt/me/interior/, sources.txt): Purdue ME tour photos of the atrium (metour-atrium2: brown columns, terrazzo,
// tile ceilings, two tiers of cream wall panels with oak doors, the glass-guard gallery with a wood rail, the clock on its
// balcony), the clock close-up (metour-clock: Roman dial with a clear centre and an aluminium bar, two brown tube arches, the
// green cast-iron movement on curved legs, the pendulum in a glass case hung under the white balcony), the L2 commons
// (metour-commons: ochre walls, oak doors, oval nameplates, brown banded carpet, column with a copper collar, poster easels)
// and the Commons toy cases (A Hazy, CC BY-SA 4.0: cherry cases, glass shelves, lit toys).
// No plan was found, so the layout is INFERRED (documented in docs/alt/academic-eng/interiors.md):
//   hall s -6.62..23.5 x t 129.8..149.6 inside the MID block, entered from the SE door (t ~137.5); ground floor FL 0.02 with a
//   4.1 m tile ceiling over the lobby (s < 10) and under the side galleries; the void s 10..21 x t 135..146 open to the upper
//   ceiling at 8.1; a 2nd-floor ring of galleries at 4.6 (near s 7.5..10, left t < 135, right t > 146, far s 21..23.5) with
//   frosted-glass guards; a straight stair along the void's left edge (26 risers of 0.176) to a landing; the clock balcony
//   (s 17..21 x t 142.5..146, soffit 3.85) projecting into the void; a skylight shaft s 11..17 x t 136..146 from 8.1 to the
//   glazed gable (eave 13.6, ridge 16) that me.js draws on the roof.
import { Color, MeshStandardMaterial } from 'three';
import { createInterior } from './interior-kit.js';
import { std, tex, rng } from './common.js';
import { clearArchGlassMaterial } from './glass.js';
import { canvasTex } from './g7-extras-kit.js';
import { ST, U, V } from './alt-academic-eng-phys-kit.js';

// polished floor: keep the env brightness, drop most of its colour (after krach.js greyEnv; one keyed program, compiled
// while the lazy group is hidden), so the sky probe does not tint the cream terrazzo blue
const greyEnv = (m, key) => {
  m.onBeforeCompile = (s) => {
    s.fragmentShader = s.fragmentShader.replace('#include <lights_fragment_maps>', `#include <lights_fragment_maps>
      #ifdef USE_ENVMAP
      radiance = mix(vec3(dot(radiance, vec3(0.2126, 0.7152, 0.0722))), radiance, 0.15);
      iblIrradiance = mix(vec3(dot(iblIrradiance, vec3(0.2126, 0.7152, 0.0722))), iblIrradiance, 0.15);
      #endif`);
  };
  m.customProgramCacheKey = () => key + 'EnvGrey';
  return m;
};

// ---------------------------------------------------------------- plan (local = st metres)
// heights: floor, ground ceiling, gallery floor, upper ceiling, shaft top, gable eave and ridge, balcony soffit
const FL = 0.02, CE = 4.1, L2 = 4.6, CE2 = 8.1, SHT = 12.6, UP = 13.6, RID = 16, BS = 3.85;
// hall, near-gallery back wall XN, void edge XV, far ground wall XF
const X0 = -6.62, X1 = 23.5, Z0 = 129.8, Z1 = 149.6, XN = 7.5, XV = 10, XF = 21;
// void (XV..XF x VZ0..VZ1), skylight shaft (HX0..HX1 x HZ0..HZ1), clock balcony (BX0..XF x BZ0..VZ1), landing edge GZ
const VZ0 = 135, VZ1 = 146, HX0 = 11, HX1 = 17, HZ0 = 136, HZ1 = 146, HZM = 141, BX0 = 17, BZ0 = 142.5, GZ = 136.6;
// stair: first riser at STX, centre line STZ, width 1.6, along +x
const STX = 10.1, STZ = 135.8, STW = 1.6, TREAD = 0.29, NST = Math.ceil((L2 - FL) / 0.18 - 1e-9), SH = (L2 - FL) / NST, SEND = STX + NST * TREAD;
// clock: dial centre and radius (facing -x), arches
const DX = 17.6, DY = 6.8, DZ = 144.25, DR = 1.07; // polish: dial 12% larger (was 0.95 at 6.9)
// SE entrance facade (MIDW face 5): P5 -> P6, EU along it, EN inward (~ +s); FP(u, o) = point u along, o inward
const P5 = ST(104.2, -76.8), P6 = ST(114.5, -85.1);
const EL = Math.hypot(P6[0] - P5[0], P6[1] - P5[1]), EU = [(P6[0] - P5[0]) / EL, (P6[1] - P5[1]) / EL], EN = [EU[1], -EU[0]];
const FP = (u, o) => [P5[0] + EU[0] * u + EN[0] * o, P5[1] + EU[1] * u + EN[1] * o];
// me.js gwFace bays on this face: NB bays, door in the middle bay (2 m), windows 1.55 m (0.75..3.7)
const NB = Math.round(EL / 3.0), BWD = EL / NB, CS = Array.from({ length: NB }, (_, k) => (k + 0.5) * BWD), DC = CS[Math.floor(NB / 2)];
const DU = [DC - 1.0, DC + 1.0], WU = CS.filter((c) => c !== DC).map((c) => [c - 0.775, c + 0.775]);
/** t where the facade-normal line through u meets the inner wall plane s = X0 */
const tX0 = (u) => { const p = FP(u, 0), o = (X0 - p[0]) / EN[0]; return p[1] + EN[1] * o; };
/** facade point u at depth o, 3D */
const F3 = (u, o, y) => { const p = FP(u, o); return [p[0], y, p[1]]; };

const c3 = (h) => new Color(h).toArray();
const WH = c3(0xeeeee8), CREAM = c3(0xe6dfc8), GOLD = c3(0xcfa24c), BRN = c3(0x5a3a2a), DST = c3(0x3a3d41), STEEL = c3(0xbfc3c7);
const ALU = c3(0xd6d8da), BLK = c3(0x141516), BLUE = c3(0x1f4fb0), IRON = c3(0x1f4a3e), BRASS = c3(0xc9a24a), COPPER = c3(0xb46c3c);
const MAT = c3(0x3a3c40), GRY = c3(0x8e9194), BAND = c3(0x5c4636), CHAIR = c3(0x6a5a4c), TEAL = c3(0x2f6f7a), RUST = c3(0xa4552e);

const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const crs = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
/** quad with an outward normal (flips the winding when needed); col: vertex colour for coloured buckets */
const qn = (B, a, b, c, d, n, uvs, col) => {
  if (dot(crs(sub(b, a), sub(c, a)), n) >= 0) B.q(a, b, c, d, 1, 1, uvs, col);
  else B.q(a, d, c, b, 1, 1, uvs && [uvs[0], uvs[3], uvs[2], uvs[1]], col);
};
/** triangle with an outward normal */
const tn = (B, a, b, c, n, ua = [0, 0], ub = [0, 0], uc = [0, 0], col) => {
  if (dot(crs(sub(b, a), sub(c, a)), n) >= 0) B.tri(a, b, c, ua, ub, uc, col); else B.tri(a, c, b, ua, uc, ub, col);
};
/** axis-plane quad: axis 'x' (plane x=c, u=z), 'z' (plane z=c, u=x), 'y' (plane y=c, u=x, v=z); n = +-1 along the axis */
function aq(B, axis, c, u0, u1, v0, v1, n, uvs, col) {
  const P = axis === 'x' ? (u, v) => [c, v, u] : axis === 'z' ? (u, v) => [u, v, c] : (u, v) => [u, c, v];
  const N = axis === 'x' ? [n, 0, 0] : axis === 'z' ? [0, 0, n] : [0, n, 0];
  qn(B, P(u0, v0), P(u1, v0), P(u1, v1), P(u0, v1), N, uvs || [[u0, v0], [u1, v0], [u1, v1], [u0, v1]], col);
}
/** axis-plane wall u0..u1 x v0..v1 split round rectangular holes [hu0, hv0, hu1, hv1] */
function wallRect(B, axis, c, u0, u1, v0, v1, holes, n, col) {
  const us = [...new Set([u0, u1, ...holes.flatMap((h) => [h[0], h[2]]).filter((v) => v > u0 && v < u1)])].sort((a, b) => a - b);
  const vs = [...new Set([v0, v1, ...holes.flatMap((h) => [h[1], h[3]]).filter((v) => v > v0 && v < v1)])].sort((a, b) => a - b);
  const open = (u, v) => holes.some((h) => u > h[0] && u < h[2] && v > h[1] && v < h[3]);
  for (let j = 0; j + 1 < vs.length; j++) {
    let i = 0;
    while (i + 1 < us.length) {
      const vc = (vs[j] + vs[j + 1]) / 2;
      if (open((us[i] + us[i + 1]) / 2, vc)) { i++; continue; }
      let k = i + 1;
      while (k + 1 < us.length && !open((us[k] + us[k + 1]) / 2, vc)) k++;
      aq(B, axis, c, us[i], us[k], vs[j], vs[j + 1], n, undefined, col);
      i = k;
    }
  }
}
/** vertical cylinder (n sides) r over y0..y1, optional top cap */
function cyl(B, cx, cz, r, y0, y1, n, col, { top = true } = {}) {
  for (let i = 0; i < n; i++) {
    const a0 = (i / n) * Math.PI * 2, a1 = ((i + 1) / n) * Math.PI * 2, am = (a0 + a1) / 2;
    const p = (a, y) => [cx + Math.cos(a) * r, y, cz + Math.sin(a) * r];
    qn(B, p(a0, y0), p(a1, y0), p(a1, y1), p(a0, y1), [Math.cos(am), 0, Math.sin(am)], [[(a0 * r), y0], [(a1 * r), y0], [(a1 * r), y1], [(a0 * r), y1]], col);
    if (top) tn(B, [cx, y1, cz], p(a0, y1), p(a1, y1), [0, 1, 0], [0, 0], [0, 0], [0, 0], col);
  }
}
const ring = (cx, cz, r, n = 12) => Array.from({ length: n }, (_, i) => [cx + Math.cos((i / n) * Math.PI * 2) * r, cz + Math.sin((i / n) * Math.PI * 2) * r]);
const rect = (x0, z0, x1, z1) => [[x0, z0], [x1, z0], [x1, z1], [x0, z1]];
/** local (lx, lz) of an object at (cx, cz) with kit yaw ry -> local [x, z] (interior-kit box convention) */
const L = (cx, cz, ry, lx, lz) => [cx + lx * Math.cos(ry) + lz * Math.sin(ry), cz - lx * Math.sin(ry) + lz * Math.cos(ry)];
/** kit yaw for furniture whose front (local -z) faces local direction (dx, dz) */
const face = (dx, dz) => Math.atan2(-dx, -dz);
/** canvas-pixel rectangle of a W x H atlas -> aq uvs; mirrored for faces whose u axis runs right-to-left for the viewer */
const atl = (W, H) => (x0, y0, x1, y1, axis, n) => {
  const u0 = x0 / W, u1 = x1 / W, v0 = 1 - y1 / H, v1 = 1 - y0 / H, flip = (axis === 'x' && n > 0) || (axis === 'z' && n < 0);
  return flip ? [[u1, v0], [u0, v0], [u0, v1], [u1, v1]] : [[u0, v0], [u1, v0], [u1, v1], [u0, v1]];
};
const SA = atl(512, 512), TA = atl(1024, 512);

// ---------------------------------------------------------------- materials (build only: no textures load before)
function materials() {
  const R = rng(1895);
  const rep = (t, x, y = x) => { t.repeat.set(x, y); return t; };
  // terrazzo: polished light grey with fine white / grey / black chips (metour-atrium2; 512 px = 2 m)
  const terr = canvasTex(512, 512, (g, w, h) => {
    g.fillStyle = '#ede6d8'; g.fillRect(0, 0, w, h); // warm cream (polish: was cool grey)
    for (let i = 0; i < 70; i++) { g.fillStyle = R() < 0.5 ? 'rgba(255,252,244,0.10)' : 'rgba(196,182,160,0.07)'; g.beginPath(); g.ellipse(R() * w, R() * h, 30 + R() * 70, 20 + R() * 50, R() * 3, 0, Math.PI * 2); g.fill(); }
    const C = ['#fbf8f1', '#d6cdbd', '#e2dacb', '#b9ad99', '#f3eee4', '#6a6258', '#948a7b'];
    for (let i = 0; i < 16000; i++) { g.fillStyle = C[(R() * (R() < 0.05 ? 7 : 5)) | 0]; const s = 0.7 + R() * R() * 1.6; g.fillRect(R() * w, R() * h, s, s * (0.6 + R() * 0.8)); } // fine chips
  });
  // cream wall panels: one canvas per 2.4 x 1.6 m panel, reveal joint on the left and bottom edges
  const panel = canvasTex(256, 256, (g, w, h) => {
    g.fillStyle = '#e8e1cb'; g.fillRect(0, 0, w, h);
    for (let i = 0; i < 900; i++) { g.fillStyle = R() < 0.5 ? 'rgba(120,110,90,0.05)' : 'rgba(255,255,250,0.10)'; g.fillRect(R() * w, R() * h, 2, 2); }
    const gr = g.createLinearGradient(0, 0, 0, h); gr.addColorStop(0, 'rgba(255,255,250,0.06)'); gr.addColorStop(1, 'rgba(90,80,60,0.06)'); g.fillStyle = gr; g.fillRect(0, 0, w, h);
    g.fillStyle = '#a99f88'; g.fillRect(0, 0, 3, h); g.fillRect(0, h - 3, w, 3);
    g.fillStyle = 'rgba(255,255,250,0.6)'; g.fillRect(3, 0, 1, h - 3); g.fillRect(3, h - 4, w - 3, 1);
  });
  // ceiling tile: 2 x 2 tiles of 0.6 m (256 px = 1.2 m) with fissures
  const tile = canvasTex(256, 256, (g, w, h) => {
    g.fillStyle = '#f0efea'; g.fillRect(0, 0, w, h);
    for (let i = 0; i < 1600; i++) { g.fillStyle = 'rgba(120,118,110,0.10)'; g.fillRect(R() * w, R() * h, 1.5, 1.5); }
    g.fillStyle = '#d2d0c8'; g.fillRect(0, 0, w, 3); g.fillRect(0, h / 2 - 1, w, 3); g.fillRect(0, 0, 3, h); g.fillRect(w / 2 - 1, 0, 3, h);
  });
  // carpet: taupe 0.6 m tiles laid in quarter turns (metour-commons; 256 px = 1.2 m)
  const carpet = canvasTex(256, 256, (g, w, h) => {
    g.fillStyle = '#8c8377'; g.fillRect(0, 0, w, h);
    for (let ty = 0; ty < 2; ty++) for (let tx = 0; tx < 2; tx++) {
      const x0 = tx * 128, y0 = ty * 128, vert = (tx + ty) % 2;
      for (let k = 0; k < 64; k++) { g.fillStyle = R() < 0.5 ? 'rgba(60,52,44,0.18)' : 'rgba(190,180,165,0.14)'; if (vert) g.fillRect(x0 + k * 2, y0, 1, 128); else g.fillRect(x0, y0 + k * 2, 128, 1); }
      for (let i = 0; i < 500; i++) { g.fillStyle = R() < 0.5 ? 'rgba(50,44,38,0.2)' : 'rgba(205,195,180,0.18)'; g.fillRect(x0 + R() * 128, y0 + R() * 128, 1.5, 1.5); }
    }
    g.fillStyle = 'rgba(40,34,28,0.25)'; g.fillRect(0, 0, w, 1); g.fillRect(0, h / 2, w, 1); g.fillRect(0, 0, 1, h); g.fillRect(w / 2, 0, 1, h);
  });
  // clock dial (alpha): white ring with radial Roman numerals and minute marks, clear centre (metour-clock)
  const dial = canvasTex(1024, 1024, (g, w, h) => {
    const c = w / 2, R0 = c * 0.985, Ri = c * 0.58;
    g.clearRect(0, 0, w, h);
    g.fillStyle = '#f3f1ea'; g.beginPath(); g.arc(c, c, R0, 0, Math.PI * 2); g.arc(c, c, Ri, 0, Math.PI * 2, true); g.fill();
    g.strokeStyle = 'rgba(0,0,0,0.12)'; g.lineWidth = 3; g.beginPath(); g.arc(c, c, Ri + 2, 0, Math.PI * 2); g.stroke();
    g.fillStyle = '#121212';
    for (let m = 0; m < 60; m++) { // minute marks: short bars at the rim
      if (m % 5 === 0) continue;
      g.save(); g.translate(c, c); g.rotate((m / 60) * Math.PI * 2); g.fillRect(-5, -R0 + 22, 10, 30); g.restore();
    }
    const RN = ['XII', 'I', 'II', 'III', 'IIII', 'V', 'VI', 'VII', 'VIII', 'IX', 'X', 'XI'];
    g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = 'bold 118px "Times New Roman", Georgia, serif';
    for (let k = 0; k < 12; k++) {
      g.save(); g.translate(c, c); g.rotate((k / 12) * Math.PI * 2); g.translate(0, -c * 0.775);
      g.scale(0.62, 1); g.fillText(RN[k], 0, 0); g.restore();
    }
  }, { repeat: false });
  // toy cases: two 1.8 m cases per canvas (512 px each): lit shelves of colourful toys (Commons toys photo)
  const toy = canvasTex(1024, 512, (g, w, h) => {
    for (let half = 0; half < 2; half++) {
      const x0 = half * 512;
      const gr = g.createLinearGradient(0, 0, 0, h); gr.addColorStop(0, '#c9c0a0'); gr.addColorStop(1, '#8f8770'); g.fillStyle = gr; g.fillRect(x0, 0, 512, h);
      for (let s = 0; s < 4; s++) {
        const y1 = ((s + 1) / 4) * h, y0 = (s / 4) * h;
        for (const lx of [0.25, 0.75]) { const rg = g.createRadialGradient(x0 + lx * 512, y0 + 6, 2, x0 + lx * 512, y0 + 30, 110); rg.addColorStop(0, 'rgba(255,240,200,0.75)'); rg.addColorStop(1, 'rgba(255,240,200,0)'); g.fillStyle = rg; g.fillRect(x0, y0, 512, y1 - y0); }
        let x = x0 + 14;
        while (x < x0 + 490) {
          const tw = 34 + R() * 70, th = 28 + R() * 72, col = ['#e0b020', '#d23a2a', '#2a62c8', '#2c9a4a', '#f2f2ee', '#1a1a1a', '#e87a20', '#8a4ad0', '#c8c8c8'][(R() * 9) | 0];
          g.fillStyle = col; const kind = R();
          if (kind < 0.35) g.fillRect(x, y1 - th - 6, tw, th);
          else if (kind < 0.65) { g.beginPath(); g.ellipse(x + tw / 2, y1 - th / 2 - 6, tw / 2, th / 2, 0, 0, Math.PI * 2); g.fill(); }
          else { g.fillRect(x + tw * 0.25, y1 - th * 0.6 - 6, tw * 0.5, th * 0.6); g.beginPath(); g.arc(x + tw / 2, y1 - th * 0.6 - 6 - tw * 0.2, tw * 0.22, 0, Math.PI * 2); g.fill(); }
          g.fillStyle = 'rgba(0,0,0,0.25)'; g.fillRect(x + 2, y1 - 6, tw, 3);
          x += tw + 10 + R() * 18;
        }
        g.fillStyle = 'rgba(235,245,240,0.8)'; g.fillRect(x0, y1 - 6, 512, 3); // glass shelf edge
      }
      g.fillStyle = '#b8922e'; g.fillRect(x0, 0, 6, h); g.fillRect(x0 + 506, 0, 6, h); g.fillRect(x0 + 253, 0, 6, h);
    }
  }, { repeat: false });
  // lab backdrop: workshop seen through the capstone lab glass (benches, machines, pegboard)
  const lab = canvasTex(1024, 256, (g, w, h) => {
    g.fillStyle = '#c9ccc8'; g.fillRect(0, 0, w, h);
    g.fillStyle = '#b3a07a'; g.fillRect(0, 40, w, 90); // pegboard
    for (let y = 46; y < 128; y += 8) for (let x = 4; x < w; x += 8) { g.fillStyle = 'rgba(60,50,30,0.35)'; g.fillRect(x, y, 2, 2); }
    for (let i = 0; i < 40; i++) { g.fillStyle = ['#c23a2a', '#2a4a8a', '#222', '#d8a020', '#777'][(R() * 5) | 0]; g.fillRect(R() * w, 50 + R() * 60, 6 + R() * 18, 4 + R() * 20); }
    for (let k = 0; k < 7; k++) { const x = 20 + k * 145; g.fillStyle = k % 3 === 1 ? '#4a6a8a' : '#5f6468'; g.fillRect(x, 120, 100, 100); g.fillStyle = '#2b2d30'; g.fillRect(x + 10, 135, 50, 30); g.fillStyle = '#9aa0a4'; g.fillRect(x + 70, 140, 20, 60); }
    g.fillStyle = '#7a6a52'; g.fillRect(0, 205, w, 14); g.fillStyle = '#3a3c40'; g.fillRect(0, 219, w, 37);
  }, { repeat: false });
  // sign atlas: atrium name (y 0..64), lab header (64..128), clock plaque / ME 1130 / oval nameplate (128..256),
  // 3D printing lab header (256..384), two posters + Purdue ME screen (384..512)
  const sign = canvasTex(512, 512, (g) => {
    g.textAlign = 'center'; g.textBaseline = 'middle';
    g.fillStyle = '#efeee8'; g.fillRect(0, 0, 512, 64);
    g.fillStyle = '#5a4630'; g.font = '600 25px Georgia, serif'; g.fillText('DR. MILTON B. HOLLANDER ATRIUM', 256, 33);
    g.fillStyle = '#26282b'; g.fillRect(0, 64, 512, 64);
    g.fillStyle = '#f2f2ee'; g.font = 'bold 30px Helvetica, Arial, sans-serif'; g.fillText('MECHANICAL ENGINEERING', 256, 92);
    g.fillStyle = '#cfb991'; g.fillRect(150, 112, 212, 3);
    // clock plaque (0..256)
    g.fillStyle = '#6a4a2a'; g.fillRect(0, 128, 256, 128); g.strokeStyle = '#d9b97a'; g.lineWidth = 4; g.strokeRect(8, 136, 240, 112);
    g.fillStyle = '#f1dfb0'; g.font = 'bold 22px Georgia, serif'; g.fillText('HEAVILON HALL', 128, 166); g.fillText('CLOCK', 128, 194);
    g.font = '600 26px Georgia, serif'; g.fillText('1895', 128, 226);
    // ME 1130 room sign (256..384)
    g.fillStyle = '#2b2d30'; g.fillRect(256, 128, 128, 128); g.fillStyle = '#ffffff'; g.font = 'bold 30px Helvetica, Arial, sans-serif'; g.fillText('ME', 320, 172); g.fillText('1130', 320, 210);
    // oval nameplate (384..512)
    g.fillStyle = '#efe9da'; g.fillRect(384, 128, 128, 128);
    g.fillStyle = '#1d1e20'; g.beginPath(); g.ellipse(448, 192, 58, 30, 0, 0, Math.PI * 2); g.fill();
    g.strokeStyle = '#c9a24a'; g.lineWidth = 3; g.beginPath(); g.ellipse(448, 192, 54, 26, 0, 0, Math.PI * 2); g.stroke();
    g.fillStyle = '#d9c08a'; g.font = '600 11px Georgia, serif'; g.fillText('GIFT OF', 448, 184); g.fillText('THE CLASS OF 1962', 448, 200);
    // 3D printing lab header (256..384)
    g.fillStyle = '#18191b'; g.fillRect(0, 256, 512, 128);
    g.fillStyle = '#cfb991'; g.font = 'bold 46px Helvetica, Arial, sans-serif'; g.fillText('3D PRINTING LAB', 256, 306);
    g.fillStyle = '#ffffff'; g.font = '18px Helvetica, Arial, sans-serif'; g.fillText('School of Mechanical Engineering', 256, 350);
    // posters (0..128, 128..256) and the Purdue ME screen (256..512)
    for (const [x, c] of [[0, '#f6f4ee'], [128, '#eef2f4']]) {
      g.fillStyle = c; g.fillRect(x, 384, 128, 128); g.fillStyle = '#1e3f7a'; g.fillRect(x + 6, 390, 116, 16);
      for (let i = 0; i < 4; i++) { g.fillStyle = ['#d23a2a', '#2a62c8', '#e0b020', '#2c9a4a'][(i + x / 128) % 4]; g.fillRect(x + 10 + (i % 2) * 56, 414 + ((i / 2) | 0) * 40, 50, 34); }
    }
    g.fillStyle = '#0d0e10'; g.fillRect(256, 384, 256, 128);
    g.fillStyle = '#cfb991'; g.font = 'bold 40px Georgia, serif'; g.fillText('PURDUE', 384, 430);
    g.fillStyle = '#ffffff'; g.font = '600 15px Helvetica, Arial, sans-serif'; g.fillText('Mechanical Engineering', 384, 470);
  }, { repeat: false });
  rep(terr, 1 / 2); rep(panel, 1 / 2.4, 1 / 1.6); rep(tile, 1 / 1.2); rep(carpet, 1 / 1.2);
  const maple = rep(tex('hotspots/academic-eng/maple.jpg'), 0.8);
  const M = {
    terr: greyEnv(std({ map: terr, roughness: 0.16, envMapIntensity: 1.0, emissive: 0x2e2a22 }), 'meTerr'),
    panel: std({ map: panel, roughness: 0.8, emissive: 0x24211b }),
    tile: std({ map: tile, roughness: 0.9, emissive: 0x3a3730 }),
    carpet: std({ map: carpet, roughness: 1, emissive: 0x0e0c0a }),
    white: std({ color: 0xefeee9, roughness: 0.75, emissive: 0x2a2925 }),
    colm: std({ color: 0x5a3a2a, roughness: 0.32, metalness: 0.2 }),
    vc: std({ vertexColors: true, roughness: 0.85, emissive: 0x1c1915 }),
    vcS: std({ vertexColors: true, roughness: 0.35, metalness: 0.6 }),
    fab: std({ vertexColors: true, roughness: 0.95, emissive: 0x080808 }),
    wood: std({ map: maple, color: 0xe09460, roughness: 0.5, emissive: 0x1a0c04 }),
    glass: clearArchGlassMaterial({ name: 'me_int_glass' }),
    frost: std({ color: 0xe6efec, transparent: true, opacity: 0.26, roughness: 0.15, depthWrite: false }),
    light: new MeshStandardMaterial({ name: 'me_int_light', color: 0xffffff, emissive: 0xfff3e0, emissiveIntensity: 2.0, roughness: 0.4 }),
    dial: std({ map: dial, alphaTest: 0.5, emissive: 0xffffff, emissiveMap: dial, emissiveIntensity: 0.25, roughness: 0.4 }),
    toy: std({ map: toy, emissiveMap: toy, emissive: 0xffffff, emissiveIntensity: 0.45, roughness: 0.5 }),
    lab: std({ map: lab, emissiveMap: lab, emissive: 0xffffff, emissiveIntensity: 0.3, roughness: 0.7 }),
    sign: std({ map: sign, emissiveMap: sign, emissive: 0xffffff, emissiveIntensity: 0.35, roughness: 0.5 }),
  };
  for (const [k, m] of Object.entries(M)) { if (!m.name) m.name = 'me_int_' + k; if (k !== 'glass' && k !== 'light' && k !== 'frost') m.userData.interior = true; }
  return M;
}

/** the hall cut out of me.js's MID solid: a keyhole (st points) from the entrance door through to the hall rectangle */
export function meNotch() {
  const a = FP(DU[0], 0), b = FP(DU[1], 0);
  return [a, [X0, a[1]], [X0, Z0], [X1, Z0], [X1, Z1], [X0, Z1], [X0, b[1]], b];
}

/**
 * @returns build-result fields: { solids, boxes, interiorBoxes, lights, navOpen, interior }
 */
export function meInterior() {
  const o = { origin: [0, 0], yaw: Math.atan2(V[0], U[0]), name: 'me_interior', surface: 'concrete', baseY: 0 };
  const D = createInterior({ ...o, dry: true });
  plan(D, true);
  const res = D.finish();
  const interior = {
    anchor: D.toW(8, 139.7), radius: 120, show: 40,
    entrances: [[...D.toW(-7.6, (FP(DC, 0)[1])), 1.2]],
    build: async () => {
      const materialsReady = materials();
      await new Promise((r) => (typeof requestAnimationFrame === 'function' ? requestAnimationFrame(() => r()) : r()));
      const K = createInterior({ ...o, meshOnly: true, materials: materialsReady });
      plan(K, false);
      const { tris } = K.finish();
      K.group.userData.tris = tris;
      K.group.traverse((m) => { if (m.isMesh) m.castShadow = false; });
      interior.built = K.group;
      return { group: K.group };
    },
  };
  return { solids: res.solids, boxes: res.boxes, interiorBoxes: res.interiorBoxes, lights: res.lights, navOpen: res.navOpen, interior };
}

function plan(K, dry) {
  const COLK = new Set(['vc', 'vcS', 'fab']);
  const B = (k) => K.buf(k, COLK.has(k));
  const cc = (k, col) => (COLK.has(k) ? col || WH : undefined);
  const Q = (k, axis, c, u0, u1, v0, v1, n, col, uvs) => { if (!dry) aq(B(k), axis, c, u0, u1, v0, v1, n, uvs, cc(k, col)); };
  const QN = (k, a, b, c, d, n, col, uvs) => { if (!dry) qn(B(k), a, b, c, d, n, uvs, cc(k, col)); };
  const TN = (k, a, b, c, n, col, ua, ub, uc) => { if (!dry) tn(B(k), a, b, c, n, ua, ub, uc, cc(k, col)); };
  const WR = (k, axis, c, u0, u1, v0, v1, holes, n, col) => { if (!dry) wallRect(B(k), axis, c, u0, u1, v0, v1, holes, n, cc(k, col)); };
  const fx = (x0, y0, z0, x1, y1, z1, k, col) => { if (!dry) K.box(B(k), (x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2, x1 - x0, y1 - y0, z1 - z0, 0, cc(k, col)); };
  const rb = (cx, cy, cz, sx, sy, sz, ry, k, col) => { if (!dry) K.box(B(k), cx, cy, cz, sx, sy, sz, ry, cc(k, col)); };
  const beam = (k, p, q, w, col) => { if (!dry) K.beam(B(k), p, q, w, cc(k, col)); };
  const CY = (k, cx, cz, r, y0, y1, n, col, op) => { if (!dry) cyl(B(k), cx, cz, r, y0, y1, n, cc(k, col), op); };
  const hit = (x0, z0, x1, z1, y0, y1, op = {}) => K.collide(rect(x0, z0, x1, z1), y0, y1, { surface: 'concrete', ...op });
  const hitP = (poly, y0, y1, op = {}) => K.collide(poly, y0, y1, { surface: 'concrete', ...op });
  const hitR = (cx, cz, sx, sz, ry, y0, y1, op = {}) => hitP([[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([a, b]) => L(cx, cz, ry, (a * sx) / 2, (b * sz) / 2)), y0, y1, op);
  const fl = { noNav: true };
  const dl = (x, z, y, r = 0.1) => { if (dry) return; const Lt = B('light'); for (let i = 0; i < 8; i++) { const a1 = (i / 8) * Math.PI * 2, a0 = ((i + 1) / 8) * Math.PI * 2; tn(Lt, [x, y, z], [x + Math.sin(a0) * r, y, z + Math.cos(a0) * r], [x + Math.sin(a1) * r, y, z + Math.cos(a1) * r], [0, -1, 0]); } };
  /** sign-atlas quad on an axis plane from canvas pixels */
  const SG = (axis, c, u0, u1, v0, v1, n, px) => Q('sign', axis, c, u0, u1, v0, v1, n, null, SA(...px, axis, n));

  // ---------------------------------------------------------------- floors (+ floor colliders)
  Q('terr', 'y', FL, X0, XF, Z0, Z1, 1);
  QN('terr', F3(DU[0], -0.05, FL), F3(DU[1], -0.05, FL), [X0, FL, tX0(DU[1])], [X0, FL, tX0(DU[0])], [0, 1, 0], null,
    [[FP(DU[0], -0.05)[0] / 2, FP(DU[0], -0.05)[1] / 2], [FP(DU[1], -0.05)[0] / 2, FP(DU[1], -0.05)[1] / 2], [X0 / 2, tX0(DU[1]) / 2], [X0 / 2, tX0(DU[0]) / 2]]); // threshold
  Q('vc', 'y', FL + 0.004, X0, X0 + 2.2, FP(DC, 0)[1] - 1.1, FP(DC, 0)[1] + 1.1, 1, MAT); // walk-off mat
  hit(X0, Z0, XF, Z1, -0.3, FL, fl);
  hit(-7.45, tX0(DU[0]) - 0.1, X0 + 0.01, tX0(DU[1]) + 0.1, -0.3, FL, fl);

  // ---------------------------------------------------------------- SE wall (inner face X0): panels, reveals, glass, open doors
  const tw = (u) => tX0(u);
  const holesE = [...WU.map(([a, b]) => [tw(a), 0.75, tw(b), 3.7]), [tw(DU[0]), 0, tw(DU[1]), 3.7]];
  WR('panel', 'x', X0, Z0, Z1, FL, CE, holesE, 1);
  if (!dry) {
    const Wt = B('white'), G = B('glass');
    for (const [a, b, y0, oG] of [...WU.map(([a, b]) => [a, b, 0.75, 0.21]), [DU[0], DU[1], FL, 0.25]]) {
      const ta = tw(a), tb = tw(b);
      qn(Wt, F3(a, oG - 0.01, y0), [X0, y0, ta], [X0, 3.7, ta], F3(a, oG - 0.01, 3.7), [EU[0], 0, EU[1]]);
      qn(Wt, F3(b, oG - 0.01, y0), [X0, y0, tb], [X0, 3.7, tb], F3(b, oG - 0.01, 3.7), [-EU[0], 0, -EU[1]]);
      qn(Wt, F3(a, oG - 0.01, 3.7), F3(b, oG - 0.01, 3.7), [X0, 3.7, tb], [X0, 3.7, ta], [0, -1, 0]);
      if (y0 > 0.1) { // sill ledge, slightly proud of the panel
        qn(Wt, F3(a, oG - 0.01, y0), F3(b, oG - 0.01, y0), [X0 + 0.06, y0, tb], [X0 + 0.06, y0, ta], [0, 1, 0]);
        qn(Wt, [X0 + 0.06, y0 - 0.05, ta], [X0 + 0.06, y0 - 0.05, tb], [X0 + 0.06, y0, tb], [X0 + 0.06, y0, ta], [1, 0, 0]);
        qn(G, F3(a, oG, y0), F3(b, oG, y0), F3(b, oG, 3.7), F3(a, oG, 3.7), [EN[0], 0, EN[1]]);
      }
    }
    qn(G, F3(DU[0], 0.25, 3.22), F3(DU[1], 0.25, 3.22), F3(DU[1], 0.25, 3.7), F3(DU[0], 0.25, 3.7), [EN[0], 0, EN[1]]); // transom
  }
  // door frame + two leaves swung inward to lie along the reveals (clear width ~1.84 m)
  { const S = 'vcS', o = 0.25;
    for (const u of [DU[0] + 0.03, DU[1] - 0.03]) { const p = FP(u, o); fx(p[0] - 0.04, FL, p[1] - 0.03, p[0] + 0.04, 3.7, p[1] + 0.03, S, DST); }
    { const a = FP(DU[0], o), b = FP(DU[1], o); beam(S, [a[0], 3.2, a[1]], [b[0], 3.2, b[1]], 0.07, DST); }
    for (const [u, sd] of [[DU[0] + 0.06, 1], [DU[1] - 0.06, -1]]) {
      const h = FP(u, 0.3), e = [h[0] + EN[0] * 0.95, h[1] + EN[1] * 0.95], t = [EU[0] * sd * 0.025, EU[1] * sd * 0.025];
      if (!dry) qn(B('glass'), [h[0] + t[0], FL + 0.05, h[1] + t[1]], [e[0] + t[0], FL + 0.05, e[1] + t[1]], [e[0] + t[0], 3.12, e[1] + t[1]], [h[0] + t[0], 3.12, h[1] + t[1]], [EU[0] * sd, 0, EU[1] * sd]);
      for (const [y0, y1] of [[FL, FL + 0.12], [3.06, 3.15]]) beam(S, [h[0] + t[0], (y0 + y1) / 2, h[1] + t[1]], [e[0] + t[0], (y0 + y1) / 2, e[1] + t[1]], y1 - y0, DST);
      beam(S, [e[0] + t[0], FL, e[1] + t[1]], [e[0] + t[0], 3.15, e[1] + t[1]], 0.06, DST);
      beam(S, [h[0] + t[0] * 3 + EN[0] * 0.75, 0.9, h[1] + t[1] * 3 + EN[1] * 0.75], [h[0] + t[0] * 3 + EN[0] * 0.75, 1.9, h[1] + t[1] * 3 + EN[1] * 0.75], 0.035, STEEL); // pull
      hitP([[h[0], h[1]], [e[0], e[1]], [e[0] + t[0] * 2, e[1] + t[1] * 2], [h[0] + t[0] * 2, h[1] + t[1] * 2]], 0, 3.15);
    }
  }

  // ---------------------------------------------------------------- ceilings: tile at CE (lobby, under the galleries) and CE2, downlights
  Q('tile', 'y', CE, X0, XV, Z0, Z1, -1);
  Q('tile', 'y', CE, XV, XF, Z0, VZ0, -1);
  Q('tile', 'y', CE, XV, XF, VZ1, Z1, -1);
  Q('white', 'y', CE, SEND, XF, VZ0, GZ, -1); // landing soffit
  WR('tile', 'y', CE2, XN, X1, Z0, Z1, [[HX0, HZ0, HX1, HZ1]], -1);
  for (let x = -5.4; x < XV - 0.3; x += 2.4) for (let z = 131.0; z < Z1 - 0.3; z += 2.4) dl(x, z, CE - 0.005);
  for (let x = 11.6; x < XF - 0.3; x += 2.4) for (const z of [131.0, 133.4, 147.8]) dl(x, z, CE - 0.005);
  for (let x = 8.75; x < X1; x += 2.4) for (let z = 131.0; z < Z1 - 0.3; z += 2.4) {
    if (x > HX0 - 0.3 && x < HX1 + 0.3 && z > HZ0 - 0.3 && z < HZ1 + 0.3) continue;
    dl(x, z, CE2 - 0.005, 0.12);
  }

  // ---------------------------------------------------------------- void edges: slab fascias, balcony, far ground wall
  Q('white', 'x', XV, VZ0, VZ1, CE, L2, 1);
  Q('white', 'z', VZ1, XV, BX0, CE, L2, -1);
  Q('white', 'z', GZ, SEND, XF, CE, L2, 1);
  Q('white', 'z', VZ0, XV, SEND, CE, L2, 1);
  Q('white', 'x', BX0, BZ0, VZ1, BS, L2, -1);
  Q('white', 'z', BZ0, BX0, XF, BS, L2, -1);
  Q('white', 'y', BS, BX0, XF, BZ0, VZ1, -1);
  // far ground wall x = XF (faces -x): ME 1130 under the left gallery, doors + screen in the void, 3D printing lab storefront
  const SFZ = [146.4, 149.2];
  WR('panel', 'x', XF, Z0, VZ0, FL, CE, [], -1);
  WR('panel', 'x', XF, VZ0, VZ1, FL, L2, [], -1);
  WR('panel', 'x', XF, VZ1, Z1, FL, CE, [[SFZ[0], 0, SFZ[1], 3.0]], -1);
  // ---------------------------------------------------------------- walls: ground Z0 / Z1, L2 ring
  const LAB = [-1.0, 8.0], LABY = [0.1, 3.6], ELV = [12.4, 15.4];
  WR('panel', 'z', Z0, X0, XF, FL, CE, [[LAB[0], LABY[0], LAB[1], LABY[1]]], 1);
  WR('panel', 'z', Z1, X0, XF, FL, CE, [], -1);
  WR('vc', 'z', Z0, XN, X1, L2, CE2, [], 1, GOLD); // commons: ochre wall (metour-commons)
  WR('panel', 'z', Z1, XN, X1, L2, CE2, [], -1);
  WR('panel', 'x', X1, Z0, Z1, L2, CE2, [], -1);
  WR('panel', 'x', XN, Z0, Z1, L2, CE2, [], 1);
  // base trim on every ground and gallery wall
  for (const [axis, c, u0, u1, y, n] of [['z', Z0, X0, XF, FL, 1], ['z', Z1, X0, XF, FL, -1], ['x', XF, Z0, Z1, FL, -1], ['x', X0, Z0, Z1, FL, 1],
    ['z', Z0, XN, X1, L2, 1], ['z', Z1, XN, X1, L2, -1], ['x', X1, Z0, Z1, L2, -1], ['x', XN, Z0, Z1, L2, 1]]) {
    const d = 0.012 * n;
    if (axis === 'z') Q('vc', 'z', c + d, u0, u1, y, y + 0.1, n, BAND); else Q('vc', 'x', c + d, u0, u1, y, y + 0.1, n, BAND);
  }

  // ---------------------------------------------------------------- columns (brown, copper base collar)
  const column = (x, z, y0, y1, r = 0.43) => {
    CY('colm', x, z, r, y0, y1, 18, null, { top: false });
    CY('vcS', x, z, r + 0.06, y0, y0 + 0.28, 18, COPPER);
    hitP(ring(x, z, r + 0.06, 10), y0, y1);
  };
  for (const [x, z] of [[-0.8, 133.2], [-0.8, 146.2], [6.4, 133.2], [6.4, 146.2]]) column(x, z, FL, CE);
  for (const z of [135.4, 146.0]) column(23.3, z, L2, CE2, 0.4);

  // ---------------------------------------------------------------- L2: carpet, slabs, guards
  WR('carpet', 'y', L2, XN, X1, Z0, Z1, [[XV, GZ, BX0, VZ1], [BX0, GZ, XF, BZ0], [XV, VZ0, SEND, GZ]], 1);
  // commons runner (banded brown) along the left gallery
  Q('vc', 'y', L2 + 0.004, XN + 0.3, X1 - 0.3, 131.6, 133.2, 1, BAND);
  hit(XN, Z0, XV, Z1, CE, L2, fl); // near gallery
  hit(XV, Z0, X1, VZ0, CE, L2, fl); // left gallery
  hit(XV, VZ1, X1, Z1, CE, L2, fl); // right gallery
  hit(XF, VZ0, X1, VZ1, CE, L2, fl); // far gallery
  hit(SEND, VZ0, XF, GZ, CE, L2, fl); // landing
  hit(BX0, BZ0, XF, VZ1, BS, L2, fl); // clock balcony
  hit(XF, Z0, X1, Z1, 0, CE); // rooms under the far gallery
  const guard = (x0, z0, x1, z1, y = L2) => {
    const alongX = Math.abs(x1 - x0) > Math.abs(z1 - z0), c = alongX ? z0 : x0;
    const a = alongX ? Math.min(x0, x1) : Math.min(z0, z1), b = alongX ? Math.max(x0, x1) : Math.max(z0, z1);
    Q('frost', alongX ? 'z' : 'x', c, a, b, y + 0.08, y + 1.0, 1);
    const box = (s0, s1, y0, y1, h, k, col) => (alongX ? fx(s0, y0, c - h, s1, y1, c + h, k, col) : fx(c - h, y0, s0, c + h, y1, s1, k, col));
    box(a, b, y, y + 0.08, 0.04, 'vcS', ALU);
    box(a - 0.02, b + 0.02, y + 1.0, y + 1.07, 0.04, 'wood');
    alongX ? hit(a, c - 0.04, b, c + 0.04, y, y + 1.1) : hit(c - 0.04, a, c + 0.04, b, y, y + 1.1);
  };
  guard(XV, VZ0, XV, VZ1);
  guard(XV, VZ0 - 0.05, SEND, VZ0 - 0.05);
  guard(SEND, GZ, XF, GZ);
  guard(XF, GZ, XF, BZ0);
  guard(BX0, BZ0, XF, BZ0);
  guard(BX0, BZ0, BX0, VZ1);
  guard(XV, VZ1, BX0, VZ1);

  // ---------------------------------------------------------------- the stair (void left edge) with glass guards both sides
  if (!dry) {
    K.stairs({ x: STX, z: STZ, dir: [1, 0], width: STW, y0: FL, rise: L2 - FL, tread: TREAD, maxStep: 0.18, rails: false, mat: 'terr', riserMat: 'white', stringerMat: 'panel' });
    // painted-steel stringer plate (0.35 m, its top 3 cm over the nosings) on both cheeks with a light edge band
    // (polish: the cheek read as a flat wedge)
    const V = B('vcS'), tS = FL + SH + 0.03, xe = SEND - TREAD, tE = L2 + 0.03, x1 = STX + ((0.35 - SH - 0.03) / SH) * TREAD;
    for (const [z, n] of [[STZ - STW / 2 - 0.006, -1], [STZ + STW / 2 + 0.006, 1]]) {
      qn(V, [STX, FL, z], [x1, FL, z], [xe, tE - 0.35, z], [xe, tE, z], [0, 0, n], undefined, DST);
      tn(V, [STX, FL, z], [xe, tE, z], [STX, tS, z], [0, 0, n], undefined, undefined, undefined, DST);
      qn(V, [xe, tE - 0.35, z], [SEND, tE - 0.35, z], [SEND, tE, z], [xe, tE, z], [0, 0, n], undefined, DST);
      const zb = z + n * 0.004;
      qn(V, [STX, tS - 0.04, zb], [xe, tE - 0.04, zb], [xe, tE, zb], [STX, tS, zb], [0, 0, n], undefined, ALU);
      qn(V, [xe, tE - 0.04, zb], [SEND, tE - 0.04, zb], [SEND, tE, zb], [xe, tE, zb], [0, 0, n], undefined, ALU);
    }
  } else {
    K.stairs({ x: STX, z: STZ, dir: [1, 0], width: STW, y0: FL, rise: L2 - FL, tread: TREAD, maxStep: 0.18, rails: false });
  }
  { const top = (x) => FL + SH * ((x - STX) / TREAD + 1) + 1.0;
    for (const [z, n, clip] of [[VZ0 + 0.03, -1, true], [GZ - 0.03, 1, false]]) {
      for (let i = 0; i < NST; i++) {
        const xa = STX + i * TREAD, xb = xa + TREAD, yb = FL + (i + 1) * SH;
        const ya = clip ? Math.min(top(xa), CE - 0.01) : top(xa), yb2 = clip ? Math.min(top(xb), CE - 0.01) : top(xb);
        if (ya > yb + 0.05) QN('frost', [xa, yb, z], [xb, yb, z], [xb, yb2, z], [xa, ya, z], [0, 0, n]);
        hit(xa, z - 0.03, xb, z + 0.03, 0, yb + 1.0);
      }
      if (!clip) { beam('wood', [STX, top(STX) + 0.03, z], [SEND, top(SEND) + 0.03, z], 0.07); beam('vcS', [STX, FL + SH, z], [SEND, L2, z], 0.08, ALU); }
      else { const xc = STX + ((CE - 1.0 - FL) / SH - 1) * TREAD; beam('wood', [STX, top(STX) + 0.03, z], [xc, CE - 0.04, z], 0.07); }
    }
  }

  // ---------------------------------------------------------------- skylight shaft: white walls, dark L3 windows, frame, glass gable
  if (!dry) {
    const Wt = B('white'), V = B('vc');
    wallRect(Wt, 'x', HX0, HZ0, HZ1, CE2, SHT, [[137.2, 9.0, 139.6, 11.6], [142.4, 9.0, 144.8, 11.6]], 1);
    wallRect(Wt, 'x', HX1, HZ0, HZ1, CE2, SHT, [[137.2, 9.0, 139.6, 11.6], [142.4, 9.0, 144.8, 11.6]], -1);
    wallRect(Wt, 'z', HZ0, HX0, HX1, CE2, SHT, [[12.6, 9.0, 15.4, 11.6]], 1);
    wallRect(Wt, 'z', HZ1, HX0, HX1, CE2, SHT, [[12.6, 9.0, 15.4, 11.6]], -1);
    for (const [x, n] of [[HX0, 1], [HX1, -1]]) for (const [a, b] of [[137.2, 139.6], [142.4, 144.8]]) { aq(V, 'x', x - n * 0.12, a, b, 9.0, 11.6, n, undefined, c3(0x5b636b)); aq(V, 'z', a, x - n * 0.12, x, 9.0, 11.6, 1, undefined, WH); aq(V, 'z', b, x - n * 0.12, x, 9.0, 11.6, -1, undefined, WH); aq(V, 'y', 9.0, x - n * 0.12, x, a, b, 1, undefined, WH); aq(V, 'y', 11.6, x - n * 0.12, x, a, b, -1, undefined, WH); for (const z of [(a + b) / 2]) aq(V, 'x', x - n * 0.11, z - 0.02, z + 0.02, 9.0, 11.6, n, undefined, DST); }
    for (const [z, n] of [[HZ0, 1], [HZ1, -1]]) { aq(V, 'z', z - n * 0.12, 12.6, 15.4, 9.0, 11.6, n, undefined, c3(0x5b636b)); aq(V, 'x', 12.6, z - n * 0.12, z, 9.0, 11.6, 1, undefined, WH); aq(V, 'x', 15.4, z - n * 0.12, z, 9.0, 11.6, -1, undefined, WH); aq(V, 'y', 9.0, 12.6, 15.4, Math.min(z, z - n * 0.12), Math.max(z, z - n * 0.12), 1, undefined, WH); aq(V, 'z', z - n * 0.11, 13.98, 14.02, 9.0, 11.6, n, undefined, DST); }
    for (const y of [10.4]) { aq(V, 'x', HX0 + 0.005, HZ0, HZ1, y - 0.04, y + 0.04, 1, undefined, c3(0xd8d6cf)); aq(V, 'x', HX1 - 0.005, HZ0, HZ1, y - 0.04, y + 0.04, -1, undefined, c3(0xd8d6cf)); }
    aq(V, 'x', HX0, HZ0, HZ1, SHT, UP, 1, undefined, DST); aq(V, 'x', HX1, HZ0, HZ1, SHT, UP, -1, undefined, DST);
    aq(V, 'z', HZ0, HX0, HX1, SHT, UP, 1, undefined, DST); aq(V, 'z', HZ1, HX0, HX1, SHT, UP, -1, undefined, DST);
    // glazed gable over s 11..21 (me.js draws the same gable opaque on the roof; its veil hides it while this shows)
    const G = B('glass'), xa = HX0, xb = XF;
    qn(G, [xa, UP, HZ0], [xb, UP, HZ0], [xb, RID, HZM], [xa, RID, HZM], [0, -1, 1]);
    qn(G, [xa, UP, HZ1], [xb, UP, HZ1], [xb, RID, HZM], [xa, RID, HZM], [0, -1, -1]);
    tn(G, [xa, UP, HZ0], [xa, UP, HZ1], [xa, RID, HZM], [1, 0, 0]);
    tn(G, [xb, UP, HZ0], [xb, UP, HZ1], [xb, RID, HZM], [-1, 0, 0]);
    tn(Wt, [HX1, UP, HZ0], [HX1, UP, HZ1], [HX1, RID - 0.02, HZM], [-1, 0, 0]);
    for (let k = 1; k < 5; k++) { const x = xa + k * 1.2; K.beam(V, [x, UP + 0.02, HZ0], [x, RID - 0.02, HZM], 0.06, DST); K.beam(V, [x, RID - 0.02, HZM], [x, UP + 0.02, HZ1], 0.06, DST); }
    K.beam(V, [xa, RID - 0.03, HZM], [HX1, RID - 0.03, HZM], 0.08, DST);
  }

  // ---------------------------------------------------------------- the Heavilon Hall clock (1895) on its balcony
  // two brown tube arches (legs from the balcony to the dial centre, half-circle over it)
  const ARZ = [143.0, 145.5], ARR = (ARZ[1] - ARZ[0]) / 2, ARC = (ARZ[0] + ARZ[1]) / 2;
  for (const x of [17.42, 17.78]) {
    for (const z of ARZ) beam('vc', [x, L2, z], [x, DY, z], 0.075, BRN);
    for (let i = 0; i < 14; i++) {
      const a0 = (i / 14) * Math.PI, a1 = ((i + 1) / 14) * Math.PI;
      beam('vc', [x, DY + Math.sin(a0) * ARR, ARC - Math.cos(a0) * ARR], [x, DY + Math.sin(a1) * ARR, ARC - Math.cos(a1) * ARR], 0.075, BRN);
    }
  }
  for (const z of ARZ) beam('vcS', [17.42, DY, z], [17.78, DY, z], 0.05, ALU);
  beam('vcS', [DX, DY, ARZ[0]], [DX, DY, DZ - DR], 0.04, ALU); beam('vcS', [DX, DY, DZ + DR], [DX, DY, ARZ[1]], 0.04, ALU);
  if (!dry) {
    const Dm = B('dial'), n = 40;
    for (let i = 0; i < n; i++) {
      const a0 = (i / n) * Math.PI * 2, a1 = ((i + 1) / n) * Math.PI * 2;
      const P = (a) => [DX, DY + Math.sin(a) * DR, DZ + Math.cos(a) * DR], uv = (a) => [0.5 + Math.cos(a) * 0.5, 0.5 + Math.sin(a) * 0.5];
      tn(Dm, [DX, DY, DZ], P(a0), P(a1), [-1, 0, 0], [0.5, 0.5], uv(a0), uv(a1));
    }
    const S = B('vcS');
    for (let i = 0; i < 32; i++) { const a0 = (i / 32) * Math.PI * 2, a1 = ((i + 1) / 32) * Math.PI * 2; K.beam(S, [DX, DY + Math.sin(a0) * DR, DZ + Math.cos(a0) * DR], [DX, DY + Math.sin(a1) * DR, DZ + Math.cos(a1) * DR], 0.05, ALU); }
    K.beam(S, [DX - 0.02, DY, DZ - DR * 0.58], [DX - 0.02, DY, DZ + DR * 0.58], 0.035, ALU); // bar across the clear centre
    // hands at ~11:58 (seen from -x: up = +y, right = +z), second hand pointing down-right
    const hand = (deg, len, w, col, back = 0.12) => { const a = (deg * Math.PI) / 180, d = [Math.cos(a), Math.sin(a)]; K.beam(B('vc'), [DX - 0.05, DY - d[0] * back, DZ - d[1] * back], [DX - 0.05, DY + d[0] * len, DZ + d[1] * len], w, col); };
    hand(359, DR * 0.55, 0.075, BLK); hand(348, DR * 0.86, 0.055, BLK); hand(165, DR * 0.72, 0.012, ALU, 0.2);
    cyl(B('vc'), DX - 0.06, DZ, 0.05, DY - 0.02, DY + 0.02, 8, BLK);
  }
  // movement: green cast-iron table on curved legs, brass wheels, on a wood plinth (seen through the dial centre)
  { const x0 = 18.0, x1 = 19.1, z0 = 143.55, z1 = 144.95, ty = L2 + 0.95;
    fx(x0 - 0.15, L2, z0 - 0.15, x1 + 0.15, L2 + 0.1, z1 + 0.15, 'wood');
    fx(x0, ty - 0.08, z0, x1, ty, z1, 'vcS', IRON);
    for (const [x, z, sx, sz] of [[x0 + 0.06, z0 + 0.06, -1, -1], [x1 - 0.06, z0 + 0.06, 1, -1], [x0 + 0.06, z1 - 0.06, -1, 1], [x1 - 0.06, z1 - 0.06, 1, 1]]) {
      const pts = [[0, 0], [0.06, 0.25], [0.02, 0.55], [-0.08, 0.85]].map(([o, f]) => [x + sx * o, L2 + 0.1 + f * (ty - 0.08 - L2 - 0.1) / 0.85, z + sz * o]);
      for (let i = 0; i + 1 < pts.length; i++) beam('vcS', pts[i], pts[i + 1], 0.06, IRON);
    }
    if (!dry) {
      const S = B('vcS');
      for (const [x, y, z, r] of [[18.3, ty + 0.25, 144.0, 0.2], [18.75, ty + 0.18, 144.4, 0.14], [18.5, ty + 0.32, 144.7, 0.24], [18.9, ty + 0.12, 143.9, 0.1]]) {
        for (let i = 0; i < 16; i++) { const a0 = (i / 16) * Math.PI * 2, a1 = ((i + 1) / 16) * Math.PI * 2; tn(S, [x, y, z], [x + Math.cos(a0) * r, y + Math.sin(a0) * r, z], [x + Math.cos(a1) * r, y + Math.sin(a1) * r, z], [0, 0, -1], [0, 0], [0, 0], [0, 0], BRASS); }
        K.beam(S, [x, y, z - 0.08], [x, y, z + 0.08], 0.03, BRASS);
      }
      for (const z of [143.75, 144.75]) for (const x of [18.15, 18.95]) K.beam(S, [x, ty, z], [x, ty + 0.5, z], 0.04, IRON);
      K.beam(S, [18.15, ty + 0.5, 143.75], [18.95, ty + 0.5, 143.75], 0.04, IRON); K.beam(S, [18.15, ty + 0.5, 144.75], [18.95, ty + 0.5, 144.75], 0.04, IRON);
      K.beam(S, [DX + 0.05, DY, DZ], [18.5, ty + 0.32, 144.7], 0.025, STEEL); // drive rod to the dial
    }
    hit(x0 - 0.15, z0 - 0.15, x1 + 0.15, z1 + 0.15, L2, ty + 0.6);
  }
  hit(17.3, ARZ[0] - 0.08, 17.9, ARZ[1] + 0.08, L2, CE2); // arches and dial behind the balcony front
  // pendulum: rod through the balcony to a glass case hung under it (metour-clock)
  { const px = 17.9, pz = 144.25, c0 = [17.6, 143.9], c1 = [18.2, 144.6], y0 = 2.8;
    beam('vcS', [px, L2 + 0.95, pz], [px, 3.0, pz], 0.02, STEEL);
    if (!dry) {
      const G = B('glass');
      aq(G, 'x', c0[0], c0[1], c1[1], y0, BS, -1); aq(G, 'x', c1[0], c0[1], c1[1], y0, BS, 1);
      aq(G, 'z', c0[1], c0[0], c1[0], y0, BS, -1); aq(G, 'z', c1[1], c0[0], c1[0], y0, BS, 1);
      const S = B('vcS');
      for (const x of [c0[0], c1[0]]) for (const z of [c0[1], c1[1]]) K.beam(S, [x, y0 - 0.06, z], [x, BS, z], 0.035, ALU);
      for (const y of [y0 - 0.04, y0 + 0.06]) { K.beam(S, [c0[0], y, c0[1]], [c1[0], y, c0[1]], 0.03, ALU); K.beam(S, [c0[0], y, c1[1]], [c1[0], y, c1[1]], 0.03, ALU); K.beam(S, [c0[0], y, c0[1]], [c0[0], y, c1[1]], 0.03, ALU); K.beam(S, [c1[0], y, c0[1]], [c1[0], y, c1[1]], 0.03, ALU); }
      // bob: bronze double cone
      for (let i = 0; i < 12; i++) {
        const a0 = (i / 12) * Math.PI * 2, a1 = ((i + 1) / 12) * Math.PI * 2, r = 0.085, yc = 3.05;
        const p = (a) => [px + Math.cos(a) * r, yc, pz + Math.sin(a) * r];
        tn(S, [px, yc + 0.11, pz], p(a0), p(a1), [Math.cos((a0 + a1) / 2), 0.6, Math.sin((a0 + a1) / 2)], [0, 0], [0, 0], [0, 0], c3(0x3a2e24));
        tn(S, [px, yc - 0.14, pz], p(a0), p(a1), [Math.cos((a0 + a1) / 2), -0.6, Math.sin((a0 + a1) / 2)], [0, 0], [0, 0], [0, 0], c3(0x3a2e24));
      }
    }
  }
  // plaque on the balcony fascia
  SG('x', BX0 - 0.012, 143.75, 144.75, 4.0, 4.5, -1, [0, 128, 256, 256]);

  // ---------------------------------------------------------------- toy cases along the lobby's Z1 wall (Commons toys photo)
  { const n = 6, xs = -3.0, wd = (8.0 - xs) / n, zf = 149.0, zb = Z1 - 0.04, y0 = 0.45, y1 = 2.15;
    for (let i = 0; i < n; i++) {
      const a = xs + i * wd, b = a + wd;
      fx(a, FL, zf, b, y0, zb, 'wood'); fx(a - 0.01, y1, zf - 0.02, b + 0.01, 2.42, zb, 'wood');
      Q('glass', 'z', zf, a + 0.03, b - 0.03, y0, y1, -1);
      Q('toy', 'z', zb - 0.005, a, b, y0, y1, -1, null, TA((i % 2) * 512, 0, (i % 2) * 512 + 512, 512, 'z', -1));
      for (const x of [a + 0.015, (a + b) / 2, b - 0.015]) fx(x - 0.012, y0, zf - 0.012, x + 0.012, y1, zf + 0.012, 'vcS', BRASS);
      for (let s = 1; s < 4; s++) { const y = y0 + ((y1 - y0) * s) / 4; Q('frost', 'y', y, a + 0.04, b - 0.04, zf + 0.02, zb - 0.01, 1); }
      for (const x of [a + wd * 0.25, a + wd * 0.75]) dl(x, (zf + zb) / 2, y1 - 0.01, 0.05);
      for (let s = 0; s < 4; s++) { // a few solid toys at the front of each shelf
        const y = y0 + ((y1 - y0) * s) / 4 + 0.012;
        for (let k = 0; k < 3; k++) { const x = a + 0.2 + k * (wd - 0.4) / 2, h = 0.1 + ((i * 7 + s * 3 + k) % 5) * 0.035; fx(x - 0.07, y, zf + 0.08, x + 0.07, y + h, zf + 0.2, 'vc', [BLUE, RUST, GOLD, TEAL, WH][(i + s + k) % 5]); }
      }
    }
    hit(xs, zf - 0.02, 8.0, Z1, 0, 2.42);
  }

  // ---------------------------------------------------------------- capstone lab glass in the Z0 wall (visual only: the MID solid is behind)
  { const [a, b] = LAB, [y0, y1] = LABY, zb = 127.6;
    Q('vc', 'y', FL, a, b, zb, Z0, 1, c3(0x8a8d8a)); Q('vc', 'y', 3.7, a, b, zb, Z0, -1, WH);
    Q('vc', 'x', a, zb, Z0, FL, 3.7, 1, c3(0xd4d6d2)); Q('vc', 'x', b, zb, Z0, FL, 3.7, -1, c3(0xd4d6d2));
    Q('lab', 'z', zb, a, b, FL, 3.7, 1, null, [[0, 0], [1, 0], [1, 1], [0, 1]]);
    for (const x of [1.0, 3.5, 6.0]) Q('light', 'y', 3.69, x - 0.6, x + 0.6, 128.4, 128.7, -1);
    Q('glass', 'z', Z0 + 0.02, a, b, y0, y1, 1);
    const nm = 6, mw = (b - a) / nm;
    for (let k = 0; k <= nm; k++) { const x = a + k * mw; fx(x - 0.03, y0, Z0 - 0.02, x + 0.03, y1, Z0 + 0.05, 'vcS', DST); }
    for (const y of [y0, 1.0, 2.6, y1]) fx(a, y - 0.03, Z0 - 0.02, b, y + 0.03, Z0 + 0.05, 'vcS', DST);
    SG('z', Z0 + 0.06, 1.0, 6.0, 2.62, 2.98, 1, [0, 64, 512, 128]);
    // benches with student projects behind the glass
    for (const x of [0.6, 3.5, 6.4]) { fx(x - 0.9, 0.85, 128.2, x + 0.9, 0.9, 129.1, 'vc', c3(0x8a7656)); for (const lx of [-0.8, 0.8]) fx(x + lx - 0.03, FL, 128.25, x + lx + 0.03, 0.85, 128.31, 'vcS', DST); fx(x - 0.3, 0.9, 128.4, x + 0.1, 1.15, 128.8, 'vc', [RUST, BLUE, GOLD][Math.round(x) % 3]); }
  }

  // ---------------------------------------------------------------- doors, elevators, storefront
  const doorX = (x, z, n, y = FL, w = 1.0, h = 2.3, label = false) => { // wood door on a plane x = x facing n
    const d = x + n * 0.015;
    Q('wood', 'x', d, z - w / 2, z + w / 2, y, y + h, n);
    const t = (z0, z1, y0, y1) => fx(Math.min(x, d + n * 0.03), y0, z0, Math.max(x, d + n * 0.03), y1, z1, 'vc', c3(0x6e4a30));
    t(z - w / 2 - 0.06, z - w / 2, y, y + h + 0.06); t(z + w / 2, z + w / 2 + 0.06, y, y + h + 0.06); t(z - w / 2 - 0.06, z + w / 2 + 0.06, y + h, y + h + 0.06);
    fx(Math.min(d, d + n * 0.07), y + 1.0, z + w / 2 - 0.16, Math.max(d, d + n * 0.07), y + 1.04, z + w / 2 - 0.06, 'vcS', STEEL);
    if (label) SG('x', x + n * 0.012, z + w / 2 + 0.2, z + w / 2 + 0.55, y + 1.5, y + 1.68, n, [392, 162, 504, 222]);
  };
  const doorZ = (x, z, n, y = FL, w = 1.0, h = 2.3, label = false) => {
    const d = z + n * 0.015;
    Q('wood', 'z', d, x - w / 2, x + w / 2, y, y + h, n);
    const t = (x0, x1, y0, y1) => fx(x0, y0, Math.min(z, d + n * 0.03), x1, y1, Math.max(z, d + n * 0.03), 'vc', c3(0x6e4a30));
    t(x - w / 2 - 0.06, x - w / 2, y, y + h + 0.06); t(x + w / 2, x + w / 2 + 0.06, y, y + h + 0.06); t(x - w / 2 - 0.06, x + w / 2 + 0.06, y + h, y + h + 0.06);
    fx(x + w / 2 - 0.16, y + 1.0, Math.min(d, d + n * 0.07), x + w / 2 - 0.06, y + 1.04, Math.max(d, d + n * 0.07), 'vcS', STEEL);
    if (label) SG('z', z + n * 0.012, x + w / 2 + 0.2, x + w / 2 + 0.55, y + 1.5, y + 1.68, n, [392, 162, 504, 222]);
  };
  // far ground wall: ME 1130 double doors (under the left gallery), three doors and a screen in the void (metour-atrium2)
  doorX(XF, 132.0, -1, FL, 0.95); doorX(XF, 133.0, -1, FL, 0.95);
  SG('x', XF - 0.012, 133.75, 134.25, 1.45, 1.95, -1, [256, 128, 384, 256]);
  doorX(XF, 136.9, -1, FL, 1.0, 2.3, true); doorX(XF, 141.0, -1, FL, 1.0, 2.3, true); doorX(XF, 145.2, -1, FL, 1.0, 2.3, true);
  fx(XF - 0.06, 1.0, 138.6, XF - 0.01, 1.95, 140.2, 'vc', BLK);
  SG('x', XF - 0.065, 138.66, 140.14, 1.06, 1.89, -1, [256, 384, 512, 512]);
  // ground Z0 / Z1 doors, the elevators (ground and L2), L2 doors with nameplates
  doorZ(9.6, Z0, 1); doorZ(18.2, Z0, 1, FL, 1.0, 2.3, true); doorZ(11.0, Z1, -1); doorZ(13.4, Z1, -1, FL, 1.0, 2.3, true); doorZ(17.6, Z1, -1);
  for (const y of [FL, L2]) {
    for (const x0 of [ELV[0], ELV[0] + 1.6]) {
      fx(x0, y, Z0, x0 + 1.4, y + 2.5, Z0 + 0.05, 'vcS', STEEL);
      Q('vcS', 'z', Z0 + 0.055, x0 + 0.1, x0 + 0.69, y, y + 2.35, 1, c3(0xa9adb1)); Q('vcS', 'z', Z0 + 0.055, x0 + 0.71, x0 + 1.3, y, y + 2.35, 1, c3(0xa9adb1));
    }
    fx(ELV[0] + 1.45, y + 1.0, Z0, ELV[0] + 1.55, y + 1.25, Z0 + 0.03, 'vcS', STEEL);
  }
  for (const x of [10.6, 17.8, 20.2]) doorZ(x, Z0, 1, L2, 1.0, 2.3, true);
  for (const x of [11.4, 15.0, 19.6]) doorZ(x, Z1, -1, L2, 1.0, 2.3, true);
  for (const z of [131.6, 140.5, 147.4]) doorX(X1, z, -1, L2, 1.0, 2.3, true);
  doorX(XN, 136.2, 1, L2); doorX(XN, 145.0, 1, L2, 1.0, 2.3, true);
  // office glass on the near-gallery back wall
  for (const [a, b] of [[138.0, 142.6], [131.0, 134.6]]) {
    fx(XN - 0.05, L2, a, XN + 0.02, L2 + 2.6, b, 'vc', c3(0x6e4a30));
    Q('glass', 'x', XN + 0.03, a + 0.06, b - 0.06, L2 + 0.9, L2 + 2.5, 1);
    Q('vc', 'x', XN - 0.04, a, b, L2 + 0.9, L2 + 2.5, 1, c3(0x4a4c50));
  }
  // posters + nameplates on the commons and gallery walls
  for (const [x, px] of [[12.2, [0, 384, 128, 512]], [16.2, [128, 384, 256, 512]], [21.8, [0, 384, 128, 512]]]) {
    SG('z', Z0 + 0.015, x - 0.45, x + 0.45, L2 + 1.0, L2 + 1.9, 1, px); fx(x - 0.48, L2 + 0.97, Z0, x + 0.48, L2 + 1.93, Z0 + 0.012, 'vc', BLK);
  }
  SG('x', X1 - 0.015, 136.0, 138.0, L2 + 1.2, L2 + 2.3, -1, [256, 384, 512, 512]);
  // 3D printing lab storefront: glass, frame, header, lit room with printers behind
  { const [a, b] = SFZ, xb = 23.3;
    Q('glass', 'x', XF + 0.03, a, b, FL, 3.0, -1);
    for (const z of [a, a + (b - a) / 3, a + (2 * (b - a)) / 3, b]) fx(XF - 0.02, FL, z - 0.03, XF + 0.06, 3.0, z + 0.03, 'vcS', DST);
    fx(XF - 0.02, 2.4, a, XF + 0.06, 2.46, b, 'vcS', DST);
    SG('x', XF - 0.025, a + 0.2, b - 0.2, 3.1, 3.7, -1, [0, 256, 512, 384]);
    Q('vc', 'y', FL, XF, xb, a, b, 1, c3(0x9a9c9a)); Q('vc', 'y', 3.0, XF, xb, a, b, -1, WH);
    Q('vc', 'x', xb, a, b, FL, 3.0, -1, c3(0xd8dadc)); Q('vc', 'z', a, XF, xb, FL, 3.0, 1, c3(0x2a4e8a)); Q('vc', 'z', b, XF, xb, FL, 3.0, -1, c3(0xd8dadc));
    Q('light', 'y', 2.99, 21.6, 22.8, a + 0.4, b - 0.4, -1);
    fx(21.8, FL, a + 0.3, 23.2, 0.9, b - 0.3, 'vc', c3(0xe8e8e4));
    for (let k = 0; k < 4; k++) { const z = a + 0.55 + k * 0.6; fx(22.1, 0.9, z - 0.22, 22.6, 1.45, z + 0.22, 'vc', BLK); fx(22.15, 0.95, z - 0.17, 22.55, 1.35, z + 0.17, 'vc', c3(0x5a6a7a)); fx(22.3, 0.95, z - 0.05, 22.4, 1.05, z + 0.05, 'vc', [RUST, BLUE, GOLD, TEAL][k]); }
  }

  // ---------------------------------------------------------------- furniture: company booths, bins, easels, commons lounge
  const booth = (x, z, ry, logo = false) => { // 1.8 m table in a blue cloth, a laptop, a monitor
    rb(x, 0.38, z, 1.85, 0.76, 0.75, ry, 'fab', BLUE);
    const m = L(x, z, ry, 0.5, 0.15); rb(m[0], 0.98, m[1], 0.55, 0.4, 0.04, ry, 'vc', BLK);
    const l = L(x, z, ry, -0.4, 0); rb(l[0], 0.78, l[1], 0.33, 0.02, 0.24, ry, 'vcS', STEEL);
    if (logo) { const p = L(x, z, ry, 0, -0.38); rb(p[0], 0.45, p[1], 0.5, 0.18, 0.005, ry, 'vc', WH); }
    hitR(x, z, 1.9, 0.8, ry, 0, 0.8);
  };
  booth(19.6, 143.0, face(-1, 0), true); booth(19.6, 131.9, face(-1, 0), true); booth(2.6, 147.6, face(0, -1), true);
  const easel = (x, z, ry, px) => {
    for (const lx of [-0.35, 0.35]) { const a = L(x, z, ry, lx, 0.15), b = L(x, z, ry, lx * 0.8, -0.05); beam('vcS', [a[0], FL, a[1]], [b[0], 1.9, b[1]], 0.025, DST); }
    const bk = L(x, z, ry, 0, 0.45), tp = L(x, z, ry, 0, 0); beam('vcS', [bk[0], FL, bk[1]], [tp[0], 1.7, tp[1]], 0.02, DST);
    const c = L(x, z, ry, 0, -0.02);
    if (!dry) { const Sg = B('sign'), cs = Math.cos(ry), sn = Math.sin(ry), P = (lx, y) => [c[0] + lx * cs, y, c[1] - lx * sn];
      const [x0, y0, x1, y1] = px, uv = [[x0 / 512, 1 - y1 / 512], [x1 / 512, 1 - y1 / 512], [x1 / 512, 1 - y0 / 512], [x0 / 512, 1 - y0 / 512]];
      qn(Sg, P(-0.42, 0.9), P(0.42, 0.9), P(0.42, 1.85), P(-0.42, 1.85), [-sn, 0, -cs], uv); }
    hitR(x, z, 0.8, 0.5, ry, 0, 1.9);
  };
  easel(16.4, 142.2, face(-1, 0.3), [0, 384, 128, 512]); easel(16.8, 132.6, face(-1, -0.2), [128, 384, 256, 512]);
  easel(14.0, 133.3, face(0, 1), [0, 384, 128, 512]);
  const bin = (x, z) => { CY('vc', x, z, 0.24, FL, 0.95, 12, BLK); CY('vcS', x, z, 0.25, 0.95, 1.05, 12, STEEL); hitP(ring(x, z, 0.26, 8), 0, 1.05); };
  bin(-0.8, 134.2); bin(6.4, 145.1); bin(9.4, 130.6);
  // polish: lobby density near the centre columns (kept off the door, void, toy-case and lab walk lines)
  const bench = (x, z) => { // 1.8 m maple slab bench on two steel frames, along s
    fx(x - 0.9, 0.42, z - 0.24, x + 0.9, 0.47, z + 0.24, 'wood');
    for (const dx of [-0.7, 0.7]) { fx(x + dx - 0.03, FL, z - 0.22, x + dx + 0.03, 0.42, z - 0.17, 'vcS', DST); fx(x + dx - 0.03, FL, z + 0.17, x + dx + 0.03, 0.42, z + 0.22, 'vcS', DST); fx(x + dx - 0.03, 0.36, z - 0.22, x + dx + 0.03, 0.42, z + 0.22, 'vcS', DST); }
    hit(x - 0.92, z - 0.26, x + 0.92, z + 0.26, 0, 0.47);
  };
  bench(-2.6, 145.9); bench(-2.6, 133.5);
  const htable = (x, z) => { // high round table on a steel pedestal
    CY('wood', x, z, 0.36, 1.02, 1.06, 16); beam('vcS', [x, FL, z], [x, 1.02, z], 0.07, DST); CY('vcS', x, z, 0.26, FL, FL + 0.03, 12, DST);
    hitP(ring(x, z, 0.36, 8), 0, 1.06);
  };
  htable(4.6, 143.5); htable(4.6, 136.5);
  easel(6.4, 134.7, face(-1, 0), [128, 384, 256, 512]);
  // commons lounge on the left gallery (metour-commons): tub chairs round low tables, poster easels
  const chair = (x, z, ry, y = L2) => {
    rb(x, y + 0.24, z, 0.7, 0.3, 0.68, ry, 'fab', TEAL);
    const bk = L(x, z, ry, 0, 0.3); rb(bk[0], y + 0.55, bk[1], 0.72, 0.58, 0.14, ry, 'fab', TEAL);
    for (const s of [-1, 1]) { const p = L(x, z, ry, s * 0.32, 0.02); rb(p[0], y + 0.46, p[1], 0.1, 0.32, 0.62, ry, 'fab', TEAL); }
    hitR(x, z, 0.75, 0.75, ry, y, y + 0.85);
  };
  const ltable = (x, z, y = L2) => { CY('wood', x, z, 0.38, y + 0.42, y + 0.46, 16); beam('vcS', [x, y, z], [x, y + 0.42, z], 0.06, DST); CY('vcS', x, z, 0.22, y, y + 0.02, 10, DST); hitP(ring(x, z, 0.38, 8), y, y + 0.46); };
  for (const [x, z] of [[13.4, 131.5], [19.8, 131.5]]) {
    ltable(x, z);
    chair(x - 0.9, z, face(1, 0)); chair(x + 0.9, z, face(-1, 0)); chair(x, z + 0.95, face(0, -1));
  }
  const cha2 = (x, z, ry) => { rb(x, L2 + 0.45, z, 0.46, 0.05, 0.44, ry, 'vc', CHAIR); const bk = L(x, z, ry, 0, 0.2); rb(bk[0], L2 + 0.75, bk[1], 0.46, 0.5, 0.05, ry, 'vc', CHAIR); beam('vcS', [x, L2, z], [x, L2 + 0.43, z], 0.04, STEEL); };
  for (const [x, z, r] of [[8.4, 131.6, face(0, 1)], [8.4, 147.8, face(0, -1)], [12.8, 148.6, face(0, -1)], [13.6, 148.6, face(0, -1)]]) { cha2(x, z, r); hitR(x, z, 0.5, 0.5, r, L2, L2 + 1.0); }
  // planters at the lobby corners
  for (const [x, z] of [[-5.9, 130.6], [-5.9, 148.8], [9.2, 148.8]]) { CY('vc', x, z, 0.3, FL, 0.55, 12, c3(0x3a3c40)); fx(x - 0.22, 0.55, z - 0.22, x + 0.22, 1.6, z + 0.22, 'fab', c3(0x3f6a34)); hitP(ring(x, z, 0.32, 8), 0, 1.6); }

  // ---------------------------------------------------------------- atrium name on the near fascia
  SG('x', XV + 0.012, 138.5, 142.5, CE + 0.04, L2 - 0.04, 1, [0, 0, 512, 64]);

  // ---------------------------------------------------------------- lights (8), pools
  const lt = (x, y, z, i, d) => K.light(x, y, z, { intensity: i, distance: d, color: 0xffe2c0, decay: 1.6 });
  lt(0, 3.8, 134, 24, 16); lt(0, 3.8, 145, 24, 16); // lobby
  lt(7, 3.8, 140, 20, 15); // lobby east
  lt(15.5, 4.0, 140.5, 24, 15); // void, low
  lt(14, 10, 141, 26, 18); // shaft
  lt(15, 7.6, 132.4, 20, 15); // left gallery / commons
  lt(15.6, 7.6, 144.3, 22, 14); // the clock
  lt(22, 7.6, 141, 18, 14); // far gallery
  for (const [x, z, r, i] of [[0, 134, 3.6, 0.16], [0, 145, 3.6, 0.16], [7, 140, 3.4, 0.14], [15.5, 140.5, 3.6, 0.14], [2.5, 149.0, 2.4, 0.18], [22.2, 147.8, 1.4, 0.2]]) K.lightPool(x, z, r, { y: FL + 0.012, intensity: i });
  for (const [x, z, r, i] of [[15, 132.4, 3.4, 0.12], [19, 144.3, 2.2, 0.14], [22.2, 141, 2.6, 0.12], [13.5, 148, 2.8, 0.1]]) K.lightPool(x, z, r, { y: L2 + 0.012, intensity: i });

  // ---------------------------------------------------------------- roof pieces (the notch leaves the hall open in the MID solid)
  hit(X0, Z0, XN, Z1, CE, 13, fl);
  hit(XN, Z0, HX0, Z1, CE2, 13, fl);
  hit(HX1, Z0, X1, Z1, CE2, 13, fl);
  hit(HX0, Z0, HX1, HZ0, CE2, 13, fl); hit(HX0, HZ1, HX1, Z1, CE2, 13, fl);
  hit(HX0, HZ0, XF, HZ1, 13, RID, fl);

  // ---------------------------------------------------------------- camera containment (4 m cells: the frame is yawed), nav
  const cells = (x0, x1, z0, z1, y0, y1, st = 4) => {
    const nx = Math.max(1, Math.round((x1 - x0) / st)), nz = Math.max(1, Math.round((z1 - z0) / st));
    for (let i = 0; i < nx; i++) for (let j = 0; j < nz; j++) K.interior({ x0: x0 + ((x1 - x0) * i) / nx, z0: z0 + ((z1 - z0) * j) / nz, x1: x0 + ((x1 - x0) * (i + 1)) / nx, z1: z0 + ((z1 - z0) * (j + 1)) / nz }, y0, y1);
  };
  cells(X0, XN, Z0, Z1, 0, CE);
  cells(XN, X1, Z0, Z1, 0, CE2);
  cells(HX0, HX1, HZ0, HZ1, CE2, RID);
  K.interior({ x0: -7.4, z0: tX0(DU[0]), x1: X0, z1: tX0(DU[1]) }, 0, 3.7);
  if (dry) {
    const nav = (ax, az, bx, bz, w) => { const a = K.toW(ax, az), b = K.toW(bx, bz); K.navOpen.push([a[0], a[1], b[0], b[1], w]); };
    const tc = FP(DC, 0)[1];
    nav(-10, tc, -4, tc, 2.0);
    nav(-4, 140, 18.5, 140, 3.0);
    nav(-4, tc, -4, 140, 2.0);
    nav(9.2, STZ, SEND, STZ, 1.3);
    nav(SEND, STZ, 22.2, STZ, 1.3);
    nav(22.2, STZ, 22.2, 148, 1.6);
    nav(22.2, 144.2, 19.6, 144.2, 1.2);
  }
}
