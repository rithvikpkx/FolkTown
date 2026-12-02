// Football Performance Complex: Mollenkopf Athletic Center + Kozuch Football Performance Complex — alt/athletics.
// build(G, zone) -> { id, group, terrainAware, solids, clear, replaces, footprints, view, stats, update }.
// One OSM building (way 128488700, "Purdue Football Performance Complex"), an L on the flattened 6.6 m pad north-east of
// Ross-Ade. Read from the purduesports Mollenkopf photo (ps-mollenkopf-p00): a three-storey block in light grey vertical
// metal panel with two dark ribbon-window bands (the upper one shaded under a projecting top band), a low charcoal
// entrance pavilion with dark red brick piers, a brick sill wall and big dark glazing, white MOLLENKOPF / ATHLETIC
// CENTER caps on the fascia; behind it the indoor practice field under a light grey gabled metal roof.
// Built in a frame turned 0.0517 rad so the north wall runs along local x.
import { DoubleSide, Group, MeshStandardMaterial } from 'three';
import { Buf, rng, std } from './lib/common.js';
import { canvasTex, lodPump, sumTris } from './lib/g7-extras-kit.js';
import { blockText, boxL, brickTex, concreteTex, drapeRect, fillRing, frame, hex, panelTex, qn, ringArea, tn, wall } from './lib/alt-athletics-kit.js';
import data from './data/athletics-bldgs.json';

const ID = 'kozuch';
const RAW = data.polys['way/128488700'];
const C = [-230.0, -930.0];
const F = frame(C, Math.atan2(9, 174));
// pieces (local metres)
const LEG = [[-35, -37.2], [36.1, -37.2], [35.9, 13.5], [35.6, 70.5], [26.1, 70.4], [26.1, 93.5], [-25.3, 93.5], [-25.2, 70.5], [-35, 70.4]];
const HL = 15.6; // three-storey office / locker block
const PAV = { x0: -17.2, x1: 26.1, z0: 93.5, z1: 101.8, h: 6.8 }; // entrance pavilion (south)
const BARN = { x0: -34, x1: 90.1, z0: -92.6, z1: -37.2, eave: 15, ridge: 26 }; // indoor practice field
const ANX = { x0: -84.5, x1: -34, z0: -92.9, z1: -59.5, h: 9.6 }; // west annex

function slabTex(base = '#d6d1c6') { // warm light broom-finished concrete, tile split 2 x 2 by sawn control joints
  return canvasTex(256, 256, (g, w, h) => {
    const R = rng(29); g.fillStyle = base; g.fillRect(0, 0, w, h);
    for (let y = 0; y < h; y += 2) { g.fillStyle = `rgba(90,85,75,${0.015 + R() * 0.03})`; g.fillRect(0, y, w, 1); } // broom lines
    for (let i = 0; i < 900; i++) { const v = 170 + R() * 70 | 0; g.fillStyle = `rgba(${v},${v - 2},${v - 8},.10)`; g.fillRect(R() * w, R() * h, 1 + R() * 2, 1 + R() * 2); }
    for (const t of [0, w / 2]) {
      g.fillStyle = 'rgba(70,66,60,.55)'; g.fillRect(t, 0, 2, h); g.fillRect(0, t, w, 2);
      g.fillStyle = 'rgba(255,255,250,.25)'; g.fillRect(t + 2, 0, 1, h); g.fillRect(0, t + 2, w, 1);
    }
  });
}
function ribTex(base, ribs = 13) { // ribbed metal cladding, 4 m tile: lit crest, shadowed flank, flat pan
  return canvasTex(256, 256, (g, w, h) => {
    g.fillStyle = base; g.fillRect(0, 0, w, h);
    const p = w / ribs;
    for (let i = 0; i < ribs; i++) {
      const x = i * p;
      g.fillStyle = "rgba(255,255,255,.22)"; g.fillRect(x, 0, p * 0.12, h);
      g.fillStyle = "rgba(0,0,0,.20)"; g.fillRect(x + p * 0.12, 0, p * 0.14, h);
      g.fillStyle = "rgba(0,0,0,.06)"; g.fillRect(x + p * 0.26, 0, p * 0.5, h);
    }
    g.fillStyle = "rgba(0,0,0,.25)"; g.fillRect(0, 0, w, 1);
  });
}
function ribbonTex() { // dark ribbon glazing, 1.5 m mullion bay, one band high
  return canvasTex(128, 128, (g, w, h) => {
    const gr = g.createLinearGradient(0, 0, 0, h); gr.addColorStop(0, '#2a3440'); gr.addColorStop(1, '#151b22');
    g.fillStyle = gr; g.fillRect(0, 0, w, h);
    g.fillStyle = 'rgba(190,205,220,.10)'; g.beginPath(); g.moveTo(w * 0.2, 0); g.lineTo(w * 0.6, 0); g.lineTo(w * 0.25, h); g.lineTo(0, h); g.fill();
    g.fillStyle = '#3c4148'; g.fillRect(0, 0, 6, h); g.fillRect(0, 0, w, 5); g.fillRect(0, h - 5, w, 5);
  });
}
function transTex() { // translucent polycarbonate clerestory (indoor field daylight band)
  return canvasTex(128, 128, (g, w, h) => {
    g.fillStyle = '#c9d2d6'; g.fillRect(0, 0, w, h);
    g.fillStyle = 'rgba(120,135,145,.35)'; for (let x = 0; x < w; x += 16) g.fillRect(x, 0, 2, h);
    g.fillStyle = '#7b8288'; g.fillRect(0, 0, 4, h); g.fillRect(0, 0, w, 4); g.fillRect(0, h - 4, w, 4);
  });
}
function signTex() {
  return canvasTex(1024, 256, (g) => {
    g.clearRect(0, 0, 1024, 256);
    const white = { fill: '#f4f4f2', strokes: [], spacing: 6 };
    blockText(g, 'MOLLENKOPF', 512, 80, 980, 120, white);
    blockText(g, 'ATHLETIC CENTER', 512, 195, 600, 52, white);
  }, { repeat: false });
}

export async function build(G = {}) {
  const T = G.terrain && !G.terrain.flat ? G.terrain : null;
  const Y0 = T ? T.footprintBaseY(RAW) : 6.6;
  const ter = (x, z) => { if (!T) return -0.4; const [X, Z] = F.w(x, z); return T.heightAt(X, Z) - Y0; };
  const W = (p) => F.w(p[0], p[1]);
  // entrance forecourt: the pavilion opens on a level plaza at floor height (ps-mollenkopf-p00), not under a berm
  // west of local x -1 the ground belongs to the Boilermaker statue plaza (props-statue, lifted to its own base), so the court stops there
  const COURT = [[-1, PAV.z1], [PAV.x1 + 6, PAV.z1], [PAV.x1 + 6, PAV.z1 + 16], [-1, PAV.z1 + 16]];
  if (T && T.flattenPoly) T.flattenPoly(COURT.map(W), Y0, 6);

  const M = {
    panel: std({ map: ribTex('#c3c9ce'),  vertexColors: true, roughness: 0.55, metalness: 0.15 }),
    char: std({ map: ribTex('#3e4145', 16),  vertexColors: true, roughness: 0.6, metalness: 0.2 }),
    brick: std({ map: brickTex(31, [118, 44, 36]), vertexColors: true, roughness: 0.9 }),
    conc: std({ map: concreteTex(9, '#c9c6bf'), vertexColors: true, roughness: 0.9 }),
    slab: std({ map: slabTex(), vertexColors: true, roughness: 0.88 }),
    ribbon: std({ map: ribbonTex(), roughness: 0.15, metalness: 0.5 }),
    trans: std({ map: transTex(), roughness: 0.5, emissive: 0x30363a, emissiveIntensity: 0.35 }),
    roof: std({ map: panelTex('#bfc4c7', 0.5), vertexColors: true, roughness: 0.5, metalness: 0.2, side: DoubleSide }),
    flat: std({ map: concreteTex(4, '#a7a9aa'), vertexColors: true, roughness: 0.95 }),
    glass: std({ color: 0x1a2027, roughness: 0.1, metalness: 0.6 }),
    plant: std({ vertexColors: true, roughness: 0.9, side: DoubleSide }),
    mulch: std({ map: concreteTex(17, '#4a3a2c'), vertexColors: true, roughness: 1 }),
    sign: new MeshStandardMaterial({ map: signTex(), transparent: true, alphaTest: 0.4, roughness: 0.5, side: DoubleSide, emissive: 0x222222, emissiveIntensity: 0.5 }),
  };
  const NB = {}, FB = {};
  for (const k of Object.keys(M)) NB[k] = new Buf(M[k], !['ribbon', 'trans', 'glass', 'sign'].includes(k));
  for (const k of ['panel', 'roof', 'char', 'flat']) FB[k] = new Buf(M[k], true);
  const c = { w: hex('#ffffff'), d: hex('#c4c6c7'), cap: hex('#55595d'), soff: hex('#6d7074'), roof: hex('#ffffff'), flat: hex('#ffffff'), unit: hex('#e6e7e7') };
  const solids = [];
  const yLow = Math.min(-0.6, ...RAW.map(([X, Z]) => (T ? T.heightAt(X, Z) - Y0 : 0) - 0.4));

  const outN = (ring) => { const cw = ringArea(ring) < 0; return (a, b) => { const dx = b[0] - a[0], dz = b[1] - a[1], L = Math.hypot(dx, dz); return cw ? [-dz / L, dx / L] : [dz / L, -dx / L]; }; };
  const off = (p, n, d) => [p[0] + n[0] * d, p[1] + n[1] * d];
  const along = (a, b, s) => { const L = Math.hypot(b[0] - a[0], b[1] - a[1]); return [a[0] + ((b[0] - a[0]) * s) / L, a[1] + ((b[1] - a[1]) * s) / L]; };
  const Q = (buf, a, b, y0, y1, n, uv, col) => qn(buf, [a[0], y0, a[1]], [b[0], y0, b[1]], [b[0], y1, b[1]], [a[0], y1, a[1]], [n[0], 0, n[1]], uv, col);
  // projecting horizontal band (front face, underside, top) from s0..s1 along a->b, out by d
  const band = (buf, a, b, n, y0, y1, d, col, k = 0.25) => {
    const t = [b[0] - a[0], b[1] - a[1]], L = Math.hypot(...t), u = [t[0] / L, t[1] / L];
    const ea = [a[0] - u[0] * d, a[1] - u[1] * d], eb = [b[0] + u[0] * d, b[1] + u[1] * d];
    wall(buf, off(ea, n, d), off(eb, n, d), y0, y1, n, k, col);
    qn(buf, [ea[0], y0, ea[1]], [eb[0], y0, eb[1]], [off(eb, n, d)[0], y0, off(eb, n, d)[1]], [off(ea, n, d)[0], y0, off(ea, n, d)[1]], [0, -1, 0], undefined, c.soff);
    qn(buf, [off(ea, n, d)[0], y1, off(ea, n, d)[1]], [off(eb, n, d)[0], y1, off(eb, n, d)[1]], [eb[0], y1, eb[1]], [ea[0], y1, ea[1]], [0, 1, 0], undefined, col);
    for (const [p, q] of [[ea, a], [eb, b]]) { // end caps
      const s = p === ea ? -1 : 1;
      qn(buf, [p[0], y0, p[1]], [off(p, n, d)[0], y0, off(p, n, d)[1]], [off(p, n, d)[0], y1, off(p, n, d)[1]], [p[0], y1, p[1]], [u[0] * s, 0, u[1] * s], undefined, col);
      void q;
    }
  };
  const ribbon = (a, b, n, y0, y1, inset = 1.6) => {
    const L = Math.hypot(b[0] - a[0], b[1] - a[1]); if (L < inset * 2 + 3) return;
    const pa = off(along(a, b, inset), n, 0.03), pb = off(along(a, b, L - inset), n, 0.03), nb = Math.round((L - 2 * inset) / 1.5);
    Q(NB.ribbon, pa, pb, y0, y1, n, [[0, 0], [nb, 0], [nb, 1], [0, 1]]);
  };

  // ---- three-storey block: panel shell, two ribbon bands, projecting top band, dark cap
  {
    const on = outN(LEG);
    for (let i = 0; i < LEG.length; i++) {
      const a = LEG[i], b = LEG[(i + 1) % LEG.length], n = on(a, b), L = Math.hypot(b[0] - a[0], b[1] - a[1]);
      const internal = Math.abs(a[1] + 37.2) < 0.1 && Math.abs(b[1] + 37.2) < 0.1; // against the practice-field hall
      const underPav = Math.abs(a[1] - 93.5) < 0.1 && Math.abs(b[1] - 93.5) < 0.1; // south wall, pavilion in front (part)
      const y0 = internal ? BARN.eave - 1 : yLow;
      wall(NB.panel, a, b, y0, 12.5, n, 0.25, c.w);
      wall(FB.panel, a, b, yLow, HL, n, 0.25, c.w);
      band(NB.panel, a, b, n, 12.5, HL, 0.45, c.w);
      band(NB.char, off(a, n, 0.45), off(b, n, 0.45), n, HL - 0.05, HL + 0.25, 0.06, c.cap);
      if (internal) continue;
      wall(NB.conc, off(a, n, 0.04), off(b, n, 0.04), yLow, 0.45, n, 0.5, c.d);
      ribbon(a, b, n, 10.7, 12.4, 0.9);
      if (L > 14) ribbon(a, b, n, 5.5, 7.3, 2.4);
      if (!underPav && L > 40) { // ground-floor doors with small canopies
        for (const f of [0.3, 0.72]) {
          const s = L * f, pa = off(along(a, b, s - 1.8), n, 0.04), pb = off(along(a, b, s + 1.8), n, 0.04);
          Q(NB.glass, pa, pb, 0, 3.0, n);
          band(NB.char, along(a, b, s - 2.4), along(a, b, s + 2.4), n, 3.3, 3.6, 1.6, c.cap);
        }
      }
    }
    fillRing(NB.flat, LEG, HL - 0.02, c.flat, false, 0.25);
    fillRing(FB.flat, LEG, HL, c.flat, false, 0.25);
    // rooftop air handlers
    for (const [x, z, w, d, h] of [[-12, 10, 14, 6, 2.6], [12, 30, 9, 5, 2.2], [-20, 55, 6, 6, 1.8], [18, -15, 12, 7, 2.8], [0, 75, 8, 4, 1.6]]) {
      boxL(NB.panel, x - w / 2, x + w / 2, HL, HL + h, z - d / 2, z + d / 2, c.unit, 0.25);
    }
    solids.push({ poly: LEG.map(W), topY: Y0 + HL });
  }

  // ---- entrance pavilion: charcoal fascia, dark brick piers, brick sill wall, big dark glazing, sign
  {
    const { x0, x1, z0, z1, h } = PAV;
    boxL(NB.char, x0, x1, 4.6, h, z0, z1, c.w, 0.25, { sides: 'swe' });
    boxL(FB.char, x0, x1, yLow, h, z0, z1, c.w, 0.25, { sides: 'swe' });
    boxL(NB.char, x0 - 0.1, x1 + 0.1, h, h + 0.2, z0, z1 + 0.1, c.cap, 0.25);
    // south face as ps-mollenkopf-p00: a charcoal metal box; one brick pier by the doors, the big glazed front on a brick
    // sill wall, and a wide brick pier at the east corner under the projecting charcoal fascia. West of the doors the
    // face is plain charcoal (the Boilermaker statue plaza hill rises against it).
    const xd0 = -1.0, xd1 = 1.4, xg0 = 5.4, xc = x1 - 4.6;
    boxL(NB.char, x0, xd0, yLow, 4.6, z1 - 0.1, z1, c.w, 0.25, { sides: "s" });
    for (const [pa, pb, top] of [[xd0, xd1, 4.6], [xc, x1 + 0.05, 5.4]]) boxL(NB.brick, pa, pb, yLow, top, z1 - 0.2, z1 + 0.35, c.w, 0.5);
    // doors: recessed glass pair under a dark soffit
    boxL(NB.char, xd1, xg0, 3.0, 4.6, z1 - 0.15, z1 - 0.05, c.cap, 0.25, { sides: "s" });
    boxL(NB.glass, xd1, xg0, 0, 3.0, z1 - 0.9, z1 - 0.8, c.w, 0.5, { top: false });
    qn(NB.char, [xd1, 3.0, z1 - 0.9], [xg0, 3.0, z1 - 0.9], [xg0, 3.0, z1], [xd1, 3.0, z1], [0, -1, 0], undefined, c.soff);
    boxL(NB.char, xg0 - 0.12, xg0, 0, 3.0, z1 - 0.9, z1, c.cap, 0.25);
    for (const x of [xd1 + 1.0, (xd1 + xg0) / 2, xg0 - 1.0]) boxL(NB.char, x - 0.05, x + 0.05, 0, 3.0, z1 - 0.8, z1 - 0.7, c.cap, 0.25);
    // big glazing on the brick sill wall, wide mullion bays and one transom
    boxL(NB.brick, xg0, xc, yLow, 0.75, z1 - 0.2, z1 + 0.15, c.w, 0.5);
    Q(NB.glass, [xg0, z1 - 0.1], [xc, z1 - 0.1], 0.75, 4.6, [0, 1]);
    const nm = Math.max(2, Math.round((xc - xg0) / 3.4));
    for (let k = 0; k <= nm; k++) { const x = xg0 + ((xc - xg0) * k) / nm; boxL(NB.char, x - 0.07, x + 0.07, 0.75, 4.6, z1 - 0.12, z1 - 0.0, c.cap, 0.25); }
    boxL(NB.char, xg0, xc, 3.15, 3.27, z1 - 0.12, z1, c.cap, 0.25);
    // projecting charcoal fascia across the whole front, wrapping the east end
    boxL(NB.char, x0, x1 + 0.4, 4.6, h, z1, z1 + 0.4, c.w, 0.25, { sides: "swe" });
    qn(NB.char, [x0, 4.6, z1], [x1 + 0.4, 4.6, z1], [x1 + 0.4, 4.6, z1 + 0.4], [x0, 4.6, z1 + 0.4], [0, -1, 0], undefined, c.soff);
    fillRing(NB.slab, COURT, 0.03, c.w, false, 0.25); // forecourt paving: warm light concrete, 2 m slabs
    // west and east ends: brick lower, charcoal above
    for (const [x, nx] of [[x0, -1], [x1, 1]]) {
      wall(NB.brick, [x, z1], [x, z0], yLow, nx > 0 ? 5.4 : 4.6, [nx, 0], 0.5, c.w);
      if (nx < 0) Q(NB.glass, [x - 0.03, z1 - 1.5], [x - 0.03, z0 + 1.2], 0.75, 4.2, [-1, 0]);
    }
    fillRing(NB.flat, [[x0, z0], [x1, z0], [x1, z1], [x0, z1]], h + 0.18, c.flat, false, 0.25);
    // white caps on the fascia above the doors and the west end of the glazing (as the photo)
    const sx = 6.5, sw = 10.5, zs = z1 + 0.46;
    qn(NB.sign, [sx - sw / 2, 4.75, zs], [sx + sw / 2, 4.75, zs], [sx + sw / 2, 6.55, zs], [sx - sw / 2, 6.55, zs], [0, 0, 1], [[0, 0], [1, 0], [1, 1], [0, 1]]);
    // landscaped bed with ornamental grasses west of the doors, rising toward the statue plaza (photo left)
    {
      const bx0 = -13, bx1 = -1.6, bz0 = z1 + 0.5, bz1 = z1 + 6.5;
      drapeRect(NB.mulch, F, T, bx0, bx1, bz0, bz1, 1.0, 0.06 - Y0, c.w, 0.5);
      boxL(NB.conc, bx1, bx1 + 0.25, Math.min(0, ter(bx1, bz0)) - 0.3, Math.max(0.35, ter(bx1, bz0) + 0.2), bz0, bz1, c.d, 0.5);
      let sd = 7; const R = () => ((sd = (sd * 16807) % 2147483647) / 2147483647);
      const tan = [0.72, 0.64, 0.42], grn = [0.45, 0.5, 0.28];
      for (let x = bx0 + 0.6; x < bx1 - 0.4; x += 1.05) for (let z = bz0 + 0.5; z < bz1 - 0.3; z += 1.1) {
        const cx = x + (R() - 0.5) * 0.5, cz = z + (R() - 0.5) * 0.5, gy = ter(cx, cz) + 0.05, H = 0.9 + R() * 0.5;
        for (let b = 0; b < 8; b++) {
          const a = (b / 8) * Math.PI * 2 + R() * 0.6, lean = 0.2 + R() * 0.25, t = R();
          const col = tan.map((v, i) => Math.pow(v * t + grn[i] * (1 - t), 2.2));
          const ca = Math.cos(a), sa = Math.sin(a), px = -sa * 0.07, pz = ca * 0.07;
          tn(NB.plant, [cx + px, gy, cz + pz], [cx - px, gy, cz - pz], [cx + ca * lean, gy + H * (0.85 + R() * 0.3), cz + sa * lean], [0, 0, 1], col);
        }
      }
    }
    // entrance plaza slab
    fillRing(NB.slab, [[x0 - 6, z1 + 0.3], [x1 + 2, z1 + 0.3], [x1 + 2, z1 + 9], [x0 - 6, z1 + 9]], Math.max(0.02, ter(4, z1 + 4) + 0.02), c.w, false, 0.25);
    solids.push({ poly: [[x0, z0], [x1, z0], [x1, z1], [x0, z1]].map(W), topY: Y0 + h });
  }

  // ---- west annex (two storeys)
  {
    const { x0, x1, z0, z1, h } = ANX;
    const R = [[x0, z0], [x1, z0], [x1, z1], [x0, z1]], on = outN(R);
    for (let i = 0; i < 4; i++) {
      const a = R[i], b = R[(i + 1) % 4], n = on(a, b);
      if (i === 1) continue; // east side is the practice-field hall
      wall(NB.panel, a, b, yLow, h, n, 0.25, c.w);
      wall(FB.panel, a, b, yLow, h, n, 0.25, c.w);
      band(NB.char, a, b, n, h - 0.05, h + 0.25, 0.08, c.cap);
      wall(NB.conc, off(a, n, 0.04), off(b, n, 0.04), yLow, 0.45, n, 0.5, c.d);
      ribbon(a, b, n, 5.6, 7.4, 2.0);
      ribbon(a, b, n, 1.4, 3.0, 4.0);
    }
    fillRing(NB.flat, R, h, c.flat, false, 0.25);
    fillRing(FB.flat, R, h, c.flat, false, 0.25);
    solids.push({ poly: R.map(W), topY: Y0 + h });
  }

  // ---- indoor practice field: panel walls, translucent clerestory, gabled light grey metal roof, overhead doors
  {
    const { x0, x1, z0, z1, eave, ridge } = BARN, zm = (z0 + z1) / 2;
    for (const [B, full] of [[NB, true], [FB, false]]) {
      // long walls (north, south)
      for (const [z, nz] of [[z0, -1], [z1, 1]]) {
        wall(B.panel, [x0, z], [x1, z], yLow, eave, [0, nz], 0.25, c.w);
        if (full) {
          Q(NB.trans, [x0 + 3, z + nz * 0.04], [x1 - 3, z + nz * 0.04], 10.2, 13.6, [0, nz], [[0, 0], [Math.round((x1 - x0 - 6) / 2), 0], [Math.round((x1 - x0 - 6) / 2), 1], [0, 1]]);
          wall(NB.conc, [x0, z + nz * 0.04], [x1, z + nz * 0.04], yLow, 0.45, [0, nz], 0.5, c.d);
        }
      }
      // gable ends (west, east)
      for (const [x, nx] of [[x0, -1], [x1, 1]]) {
        wall(B.panel, [x, z1], [x, z0], yLow, eave, [nx, 0], 0.25, c.w);
        tn(B.panel, [x, eave, z0], [x, eave, z1], [x, ridge, zm], [nx, 0, 0], c.w, [[z0 * 0.25, eave * 0.25], [z1 * 0.25, eave * 0.25], [zm * 0.25, ridge * 0.25]]);
        if (full) {
          // rake trim
          for (const [za, zb] of [[z0, zm], [zm, z1]]) {
            const ya = za === z0 ? eave : ridge, yb = zb === z1 ? eave : ridge;
            qn(NB.char, [x + nx * 0.06, ya - 0.5, za], [x + nx * 0.06, yb - 0.5, zb], [x + nx * 0.06, yb + 0.15, zb], [x + nx * 0.06, ya + 0.15, za], [nx, 0, 0], undefined, c.cap);
          }
        }
      }
      // roof slopes with eave overhang
      for (const [za, zb] of [[z0 - 0.8, zm], [zm, z1 + 0.8]]) {
        const ya = za < zm ? eave - 0.3 : ridge, yb = zb > zm ? eave - 0.3 : ridge, sl = Math.hypot(zm - z0, ridge - eave);
        qn(B.roof, [x0 - 0.5, ya, za], [x1 + 0.5, ya, za], [x1 + 0.5, yb, zb], [x0 - 0.5, yb, zb], [0, 1, za < zm ? -0.4 : 0.4], [[x0 / 4, 0], [x1 / 4, 0], [x1 / 4, sl / 4], [x0 / 4, sl / 4]], c.roof);
      }
    }
    // eave fascia and gutters
    for (const [z, nz] of [[z0 - 0.8, -1], [z1 + 0.8, 1]]) wall(NB.char, [x0 - 0.5, z], [x1 + 0.5, z], eave - 0.65, eave - 0.2, [0, nz], 0.25, c.cap);
    // overhead doors on the east gable, man doors on the north wall
    for (const zc of [zm - 12, zm + 12]) boxL(NB.char, x1, x1 + 0.12, 0, 6.0, zc - 3.2, zc + 3.2, c.d, 0.25, { top: false });
    for (const xc of [x0 + 20, x0 + 62, x1 - 18]) Q(NB.glass, [xc - 1, z0 - 0.04], [xc + 1, z0 - 0.04], 0, 2.6, [0, -1]);
    solids.push({ poly: [[x0, z0], [x1, z0], [x1, z1], [x0, z1]].map(W), topY: Y0 + ridge - 3 });
  }

  // ---- assemble
  const near = new Group(), far = new Group();
  for (const b of Object.values(NB)) if (b.tris) near.add(b.mesh());
  for (const b of Object.values(FB)) if (b.tris) { const m = b.mesh(); m.castShadow = false; far.add(m); }
  far.visible = false;
  const group = new Group(); group.name = ID;
  const inner = new Group(); inner.position.set(C[0], Y0, C[1]); inner.rotation.y = F.yaw;
  inner.add(near, far); group.add(inner);
  group.add(lodPump(near, far, C, 320));
  const vx = -262, vz = -790, tx = -226, tz = -846;
  return {
    id: ID, group, terrainAware: true, solids, noGrass: [COURT.map(W)], // team world: forecourt paving keeps the grass tufts off
    clear: [RAW, COURT.map(W)], footprints: [RAW], replaces: ['way/128488700'],
    view: { x: vx, z: vz, yaw: Math.atan2(-(tx - vx), -(tz - vz)) },
    update() {},
    stats: { tris: sumTris(NB), trisFar: sumTris(FB), draws: near.children.length, drawsFar: far.children.length, solids: solids.length, Y0, centre: C },
  };
}
