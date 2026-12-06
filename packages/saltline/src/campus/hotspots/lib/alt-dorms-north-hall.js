// alt/dorms-north: generator for the three 1958 H-plan men's residence halls (Owen, Tarkington, Wiley).
// Lives in lib/ so the hotspot glob skips it. Builds on the G5 kit (faces, walls, windows, curtain walls, flat roofs, far LOD pump).
//
// Plan (Purdue GIS footprints + ESRI aerials): two long 4-level wings (half-basement in a limestone-panel base + 3 brick storeys),
// a 2-storey commons block between them, and four 2-storey limestone links: two on the lot side (entrance lobbies) and two on the
// courtyard side, with open light courts between each pair. Limestone stair bays project from the outer wing faces.
// Section (local y, 0 = pad grade; the module group sits at the terrain base): see Y below. Measured from the housing photos
// (window pitch 2.55 m against 0.0675 m brick courses, base 2.75 m against people and doors) and the GIS (plan).
//
//   const H = hall(G, SPEC);       // builds the hall; returns helpers for the module's site work
//   ... H.K (kit), H.B / H.F (near / far bufs), H.yAt(x, z) (local ground), H.stair(...), H.lamp(...), H.picnic(...), ...
//   return H.finish({ trees, view, replaces, clear });
import { BoxGeometry, Mesh, MeshBasicMaterial } from 'three';
import { buildWalkTrees } from '../../env/trees.js';
import { std, inPoly, rng } from './common.js';
import { kit, pbr, farTex, cv, ctex, simplify } from './g5-farwest-kit.js';
import { parallaxGlassMaterial } from './glass.js';
import { siteMats, stoneTex, canvasTex, textTex, tube, blob, signQuad, bikeRow, dumpster, shrubLine } from './alt-dorms-north-kit.js';

export const Y = {
  PL: -1.2, BASE: 2.75, BAND: 2.97, SILLS: [2.97, 5.87, 8.77], WH: 2.1, WW: 0.88, PITCH: 2.55, ROOF: 10.9, TOP: 11.45, BAYTOP: 11.85,
  LEDGE: 2.6, UP0: 2.85, SPAN: 3.8, UP1: 5.75, BTOP: 6.95, LTOP: 7.35,
};
const SB = [1 / 1.9, 1 / 0.95]; // bricks085 tile 1.9 x 0.95 m
const PSU = 1 / 2.55, PSV = 1 / 2.75; // base panels: 1.275 x 1.375 m

// ---------------------------------------------------------------- footprint helpers
const dedupe = (r, eps = 0.05) => r.filter((p, i) => { const q = r[(i + 1) % r.length]; return Math.hypot(p[0] - q[0], p[1] - q[1]) > eps; });
const collinear = (r) => {
  let out = r.slice();
  for (let ch = true; ch && out.length > 3;) {
    ch = false;
    for (let i = 0; i < out.length; i++) {
      const a = out[(i + out.length - 1) % out.length], p = out[i], b = out[(i + 1) % out.length];
      if (Math.abs((p[0] - a[0]) * (b[1] - p[1]) - (p[1] - a[1]) * (b[0] - p[0])) < 0.02) { out.splice(i, 1); ch = true; break; }
    }
  }
  return out;
};
// snap a nearly-orthogonal ring to shared x / z lines (chain clusters with gaps <= tol)
export function snapRing(ring, tol = 0.45) {
  const cl = (vals) => {
    const s = [...new Set(vals)].sort((a, b) => a - b), m = new Map(); let g = [s[0]];
    const flush = () => { const v = g.reduce((a, b) => a + b, 0) / g.length; for (const x of g) m.set(x, +v.toFixed(3)); };
    for (let i = 1; i < s.length; i++) { if (s[i] - s[i - 1] > tol) { flush(); g = []; } g.push(s[i]); }
    flush(); return m;
  };
  const r = simplify(ring, 0.25), mx = cl(r.map((p) => p[0])), mz = cl(r.map((p) => p[1]));
  return collinear(dedupe(r.map(([x, z]) => [mx.get(x), mz.get(z)])));
}
export function clipX(r, x0, x1) {
  const clip = (pts, inside, x) => { const out = []; for (let i = 0; i < pts.length; i++) { const a = pts[i], b = pts[(i + 1) % pts.length], ia = inside(a), ib = inside(b); if (ia) out.push(a); if (ia !== ib) { const t = (x - a[0]) / (b[0] - a[0]); out.push([x, a[1] + (b[1] - a[1]) * t]); } } return out; };
  return collinear(dedupe(clip(clip(r, (p) => p[0] >= x0 - 1e-6, x0), (p) => p[0] <= x1 + 1e-6, x1)));
}
export const rectRing = (x0, z0, x1, z1) => [[x0, z0], [x1, z0], [x1, z1], [x0, z1]];
// Tarkington + Wiley share a wall (west wings) and so one terrain pad / base height (padKey 'alt-dn-tw')
export const TW_PAD = rectRing(-616, -433, -510, -180);
const bboxOf = (p) => { let x0 = 1e9, z0 = 1e9, x1 = -1e9, z1 = -1e9; for (const [x, z] of p) { x0 = Math.min(x0, x); z0 = Math.min(z0, z); x1 = Math.max(x1, x); z1 = Math.max(z1, z); } return [x0, z0, x1, z1]; };
// stair bays: an outward 3.4-4.8 m face between two short (< 1.4 m) returns -> its own volume; the ring is straightened behind it
function extractBays(ring, side) {
  let r = ring.slice(); const bays = [];
  for (let found = true; found;) {
    found = false;
    for (let i = 0; i < r.length; i++) {
      const p0 = r[(i + r.length - 1) % r.length], a = r[i], b = r[(i + 1) % r.length], p3 = r[(i + 2) % r.length];
      const L = Math.abs(b[1] - a[1]);
      if (Math.abs(b[0] - a[0]) > 1e-6 || L < 3.4 || L > 4.8) continue;
      if (Math.abs(p0[1] - a[1]) > 1e-6 || Math.abs(p3[1] - b[1]) > 1e-6) continue;
      const r0 = Math.abs(a[0] - p0[0]), r1 = Math.abs(p3[0] - b[0]);
      if (r0 > 1.4 || r1 > 1.4 || r0 < 0.3 || r1 < 0.3 || Math.abs(p0[0] - p3[0]) > 1e-6) continue;
      if ((a[0] - p0[0]) * side <= 0) continue; // must stand out on the outer side
      bays.push({ ring: rectRing(Math.min(a[0], p0[0]), Math.min(a[1], b[1]), Math.max(a[0], p0[0]), Math.max(a[1], b[1])), za: Math.min(a[1], b[1]), zb: Math.max(a[1], b[1]), proj: Math.abs(a[0] - p0[0]) });
      r.splice(i, 2); if (i >= r.length) i = 0; r = collinear(dedupe(r)); found = true; break;
    }
  }
  return { ring: r, bays };
}

// ---------------------------------------------------------------- materials
function hallMats(S) {
  const site = siteMats(); delete site.shrub; // keep the kit's vertex-coloured shrub
  const seed = S.seed ?? 1;
  const decal = canvasTex(1024, 256, (g, w, h) => {
    g.clearRect(0, 0, w, h); g.fillStyle = '#d8b13a'; g.textAlign = 'center'; g.textBaseline = 'middle';
    g.font = 'bold 54px Georgia, serif'; g.fillText('WELCOME TO', w / 2 + 60, 62);
    g.font = 'bold 92px Georgia, serif'; g.fillText(S.name.toUpperCase(), w / 2 + 60, 150, w - 300);
    g.font = '36px Georgia, serif'; g.fillText('PURDUE UNIVERSITY RESIDENCES', w / 2 + 60, 222, w - 300);
    // shield crest at the left
    const cx = 120, cy = 128; g.beginPath(); g.moveTo(cx - 60, cy - 80); g.lineTo(cx + 60, cy - 80); g.lineTo(cx + 60, cy + 10); g.quadraticCurveTo(cx + 55, cy + 70, cx, cy + 100); g.quadraticCurveTo(cx - 55, cy + 70, cx - 60, cy + 10); g.closePath(); g.fill();
    g.fillStyle = '#20232a'; g.font = 'bold 70px Georgia, serif'; g.fillText('P', cx, cy);
  }, { repeat: false });
  const letters = textTex(1024, 128, [{ t: S.name.toUpperCase(), size: 96, color: '#e8e8e4', y: 66, weight: '500', font: '"Optima", "Palatino", Georgia, serif' }]);
  const farBlockTex = (() => {
    const c = cv(64, 128), g = c.getContext('2d'), sy = 128 / Y.BTOP, yy = (m) => 128 - m * sy;
    g.fillStyle = '#cfc6b1'; g.fillRect(0, 0, 64, 128); // stone lower floor
    g.fillStyle = '#38424a'; g.fillRect(10, yy(1.95), 44, (1.95 - 0.75) * sy);
    g.fillStyle = '#e1dccf'; g.fillRect(0, yy(Y.UP0), 64, (Y.UP0 - Y.LEDGE) * sy); // ledge
    g.fillStyle = '#c95a48'; g.fillRect(0, yy(Y.SPAN), 64, (Y.SPAN - Y.UP0) * sy); // coral spandrel
    g.fillStyle = '#4a5a64'; g.fillRect(0, yy(Y.UP1), 64, (Y.UP1 - Y.SPAN) * sy); // glass
    g.fillStyle = '#ece8de'; g.fillRect(0, yy(Y.SPAN + 0.06), 64, 2); g.fillRect(31, yy(Y.UP1), 2, (Y.UP1 - Y.SPAN) * sy);
    g.fillStyle = '#ddd6c6'; g.fillRect(0, 0, 4, 128); g.fillRect(60, 0, 4, yy(Y.LEDGE)); g.fillRect(0, yy(Y.BTOP), 64, (Y.BTOP - Y.UP1) * sy); // piers + fascia
    return ctex(c);
  })();
  return {
    ...site,
    brick: pbr('bricks085', { color: S.brick ?? 0xffb6b4, ns: 0.9 }),
    panel: std({ map: stoneTex({ seed, base: [216, 206, 188], jit: 8, tw: 2.55, th: 2.75, jw: 1.275, jh: 1.375, px: 512, joint: 'rgba(70,64,54,.5)' }), roughness: 0.85 }),
    cream: std({ map: stoneTex({ seed: seed + 3, base: [228, 216, 196], jit: 7, tw: 3.0, th: 1.2, jw: 1.5, jh: 0.6, px: 512, joint: 'rgba(90,80,64,.35)' }), roughness: 0.85 }),
    stone: pbr('concrete034', { color: 0xfff4e2, rough: 0.85, ns: 0.45 }),
    precast: pbr('concrete034', { color: 0xfffaf0, rough: 0.85, ns: 0.4 }),
    coral: std({ color: 0xd8604c, roughness: 0.55 }),
    teal: std({ color: S.spandrel ?? 0x92c6c4, roughness: 0.45 }), // window spandrel panel: Owen teal, Tarkington / Wiley coral (photos)
    coping: std({ color: 0xd6dadd, roughness: 0.3, metalness: 0.55 }), // bright aluminium parapet cap (photos)
    glass: parallaxGlassMaterial({ room: [2.55, 2.9, 4.2], seed, lit: 0.5 }),
    cglass: std({ color: 0xd2e0e6, roughness: 0.05, metalness: 0.2, transparent: true, opacity: 0.16, depthWrite: false }), // S.blockClear panes (empty unless opted in)
    dglass: std({ color: 0x24323a, roughness: 0.05, metalness: 0.5, transparent: true, opacity: 0.4, depthWrite: false }),
    vest: std({ color: 0xd8d0be, roughness: 0.8, emissive: 0x2a2620 }),
    vfloor: std({ color: 0x7d746a, roughness: 0.6 }),
    vceil: std({ color: 0xeeeae2, roughness: 0.9, emissive: 0x3a3630 }),
    slat: std({ color: 0xb4ccd0, roughness: 0.15, metalness: 0.3, transparent: true, opacity: 0.75 }),
    door: std({ color: 0xb9bdc0, roughness: 0.35, metalness: 0.7 }),
    ohd: std({ color: 0xc4bfb2, roughness: 0.6, metalness: 0.3 }),
    bump: std({ color: 0x151515, roughness: 0.9 }),
    yelpost: std({ color: 0xe0b520, roughness: 0.5 }),
    blue: std({ color: 0x3060ff, emissive: 0x2040ff, emissiveIntensity: 0.8 }),
    pole: std({ color: 0xc8c8c4, roughness: 0.5, metalness: 0.4 }),
    agg: std({ color: 0x9a8670, roughness: 0.95 }),
    decal: std({ map: decal, transparent: true, alphaTest: 0.3, roughness: 0.4, metalness: 0.5, polygonOffset: true, polygonOffsetFactor: -2 }),
    letters: std({ map: letters, transparent: true, alphaTest: 0.35, roughness: 0.35, metalness: 0.7, polygonOffset: true, polygonOffsetFactor: -2 }),
    farBase: std({ map: farTex({ wall: '#c9c0ad', win: '#39424a', frame: '#c9c0ad', bay: 2.55, storey: Y.BAND, ww: 1.1, wh: 1.75, sill: 0.55, speckle: false, seed }), roughness: 0.9 }),
    farWing: std({ map: farTex({ wall: '#97523f', win: '#4f7476', frame: '#e2ded4', bay: 2.55, storey: 2.9, ww: 0.88, wh: 2.1, sill: 0.07, seed }), roughness: 0.9 }),
    farBrick: std({ map: farTex({ wall: '#97523f', ww: 0, bay: 3, storey: 2.9, seed }), roughness: 0.9 }),
    farBay: std({ map: farTex({ wall: '#d3cab6', win: '#3c4a54', frame: '#e8e4da', bay: 4.1, storey: Y.BAYTOP, ww: 2.24, wh: 9.6, sill: 1.05, speckle: false }), roughness: 0.9 }),
    farLink: std({ map: farTex({ wall: '#ddd0b8', win: '#3d4a55', frame: '#ddd0b8', bay: 3.4, storey: 3.6, ww: 1.4, wh: 1.6, sill: 1.0, speckle: false }), roughness: 0.9 }),
    farBlock: std({ map: farBlockTex, roughness: 0.9 }),
  };
}

// ---------------------------------------------------------------- the generator
export function hall(G, S) {
  const T = G?.terrain && typeof G.terrain.heightAt === 'function' && !G.terrain.flat ? G.terrain : null;
  const K = kit(S.id, hallMats(S), { FAR: 250 });
  const { B, F } = K, R = rng(S.seed ?? 7);
  const ring = snapRing(S.ring);
  const [rx0, rz0, rx1, rz1] = bboxOf(ring);
  const pad = S.pad ?? rectRing(rx0 - 7, rz0 - 7, rx1 + 7, rz1 + 7);
  const baseY = T ? T.liftBase(S.padKey ?? 'alt-dn-' + S.id, pad) : 0;
  if (T) T.flattenPoly(pad, baseY, 6);
  const yAt = (x, z) => (T ? T.heightAt(x, z) - baseY : 0);
  const boxes = [], extraSolids = [];
  const addBox = (f, s0, y0, s1, y1, o0, o1, surface = 'concrete') => {
    const a = f.P(s0, 0, o0), b = f.P(s1, 0, o1);
    boxes.push({ min: [Math.min(a[0], b[0]), baseY + y0, Math.min(a[2], b[2])], max: [Math.max(a[0], b[0]), baseY + y1, Math.max(a[2], b[2])], surface, noNav: true });
  };

  // ---------- volumes ----------
  const vols = [];
  const V = (kind, r, top, extra = {}) => { const v = { kind, ring: r, top, ...extra }; vols.push(v); return v; };
  const wings = [];
  for (const [side, x0, x1] of [[-1, -1e9, S.xW], [1, S.xE, 1e9]]) {
    const { ring: wr, bays } = extractBays(clipX(ring, x0, x1), side);
    const w = V('wing', wr, Y.TOP, { side }); wings.push(w);
    const zc = (bboxOf(wr)[1] + bboxOf(wr)[3]) / 2;
    const mid = bays.reduce((m, b) => (!m || Math.abs((b.za + b.zb) / 2 - zc) < Math.abs((m.za + m.zb) / 2 - zc) ? b : m), null);
    for (const b of bays) V('bay', b.ring, Y.BAYTOP, { side, mid: b === mid, proj: b.proj });
  }
  const [bx0, bz0, bx1, bz1] = S.block;
  V('block', rectRing(bx0, bz0, bx1, bz1), Y.BTOP);
  for (const L of S.links) {
    for (const [xa, xb, wx] of [[S.xW, bx0, S.xW], [bx1, S.xE, S.xE]]) V('link', rectRing(xa, L.z0, xb, L.z1), Y.LTOP, { lobby: L.lobby, wx });
  }
  for (const a of S.annex ?? []) V('annex', rectRing(a.x0, a.z0, a.x1, a.z1), a.top ?? 4.4, { out: a.out, doors: a.doors ?? 1, style: a.style, canopy: a.canopy });

  // ---------- coverage: which parts of a face are hidden by a neighbouring volume, and up to what height ----------
  const ivsOf = (self, f) => {
    const cuts = new Set([0, f.L]);
    for (const v of vols) if (v !== self) for (const [x, z] of v.ring) { const s = f.at(x, z); if (s > 0.01 && s < f.L - 0.01) cuts.add(s); }
    const cs = [...cuts].sort((a, b) => a - b), out = [];
    for (let i = 0; i + 1 < cs.length; i++) {
      const m = (cs[i] + cs[i + 1]) / 2, p = f.P(m, 0, 0.3); let h = null;
      for (const v of vols) if (v !== self && inPoly(p[0], p[2], v.ring)) h = Math.max(h ?? -1e9, v.top);
      const last = out[out.length - 1];
      if (last && last.h === h) last.s1 = cs[i + 1]; else out.push({ s0: cs[i], s1: cs[i + 1], h });
    }
    return out;
  };
  const lo = (iv) => iv.h ?? -1e9;
  // D: { layers: [{buf, y0, y1, su, sv, o}], open: [{r: [s0,y0,s1,y1], fn}], bands: [{buf, y0, y1, o1, s0?, s1?}], items: [{s0, s1, y0, y1, fn(yb)}], far: [{buf, y0, y1, su, sv}] }
  const drawFace = (self, f, top, D, ivsIn) => {
    const ivs = (ivsIn ?? ivsOf(self, f)).filter((iv) => lo(iv) < top - 0.01);
    const opens = (D.open ?? []).filter((o) => ivs.some((iv) => iv.s0 - 0.01 <= o.r[0] && o.r[2] <= iv.s1 + 0.01 && lo(iv) <= o.r[1] + 0.01));
    const holes = opens.map((o) => o.r);
    for (const iv of ivs) {
      for (const L of D.layers ?? []) { const y0 = Math.max(L.y0, lo(iv)); if (y0 < L.y1 - 0.005) K.wall(L.buf, f, iv.s0, y0, iv.s1, L.y1, L.o ? (L.holes ?? []) : holes, L.su ?? 1, L.sv ?? 1, L.o ?? 0); }
      for (const b of D.bands ?? []) {
        if (lo(iv) > b.y0 + 0.01) continue;
        const a = Math.max(iv.s0, b.s0 ?? -1e9), c = Math.min(iv.s1, b.s1 ?? 1e9); if (c - a < 0.02) continue;
        K.blk(b.buf, f, a - (a < 0.01 && b.s0 === undefined ? b.o1 : 0), b.y0, c, b.y1, 0, b.o1, b.su ?? 1, b.sv ?? 1);
      }
      for (const fl of D.far ?? []) { const y0 = Math.max(fl.y0, lo(iv)); if (y0 < fl.y1) K.quad(fl.buf, f, iv.s0, y0, iv.s1, fl.y1, 0, fl.su ?? 1, fl.sv ?? 1); }
    }
    for (const o of opens) o.fn();
    for (const it of D.items ?? []) {
      const over = ivs.filter((iv) => iv.s1 > it.s0 + 0.01 && iv.s0 < it.s1 - 0.01);
      let cov = 0; for (const iv of over) cov += Math.min(iv.s1, it.s1) - Math.max(iv.s0, it.s0);
      if (cov < it.s1 - it.s0 - 0.02) continue;
      const yb = Math.max(it.y0 ?? -1e9, ...over.map(lo)); if (yb < (it.y1 ?? 1e9) - 0.05) it.fn(yb);
    }
    return ivs;
  };
  const runsOf = (ivs, below) => { const out = []; for (const iv of ivs) { if (lo(iv) >= below) continue; const l = out[out.length - 1]; if (l && Math.abs(l[1] - iv.s0) < 0.01) l[1] = iv.s1; else out.push([iv.s0, iv.s1]); } return out; };
  const cols = (a, b, L, pitch, mEnd = 1.1, mIn = 0.9) => { const m0 = a < 0.01 ? mEnd : mIn, m1 = b > L - 0.01 ? mEnd : mIn, av = b - a - m0 - m1; if (av < 0) return []; const n = Math.floor(av / pitch) + 1, st = a + m0 + (av - (n - 1) * pitch) / 2; return Array.from({ length: n }, (_, i) => st + i * pitch); };

  // ---------- details ----------
  const rev = (buf, f, s0, y0, s1, y1, d, su = 1, sv = 1) => { const P = f.P; buf.q(P(s0, y0, 0), P(s0, y0, -d), P(s0, y1, -d), P(s0, y1, 0), su, sv); buf.q(P(s1, y0, -d), P(s1, y0, 0), P(s1, y1, 0), P(s1, y1, -d), su, sv); buf.q(P(s0, y1, 0), P(s0, y1, -d), P(s1, y1, -d), P(s1, y1, 0), su, sv); buf.q(P(s0, y0, -d), P(s0, y0, 0), P(s1, y0, 0), P(s1, y0, -d), su, sv); };
  // dorm-room window: teal infill panel below, glass above, flat white frame; some with open jalousie louvres
  const dormWin = (f, c, y0) => {
    const s0 = c - Y.WW / 2, s1 = c + Y.WW / 2, y1 = y0 + Y.WH, d = 0.14, yp = y0 + Y.WH * 0.42, P = f.P, fw = 0.05, o = -d + 0.04;
    rev(B.brick, f, s0, y0, s1, y1, d, SB[0], SB[1]);
    K.quad(B.teal, f, s0, y0, s1, yp, -d); K.quad(B.glass, f, s0, yp, s1, y1, -d);
    K.quad(B.white, f, s0, y0, s1, y0 + fw, o); K.quad(B.white, f, s0, y1 - fw, s1, y1, o); K.quad(B.white, f, s0, y0, s0 + fw, y1, o); K.quad(B.white, f, s1 - fw, y0, s1, y1, o); K.quad(B.white, f, s0, yp - 0.025, s1, yp + 0.025, o);
    if (R() < (S.hopper ?? 0.3)) for (let y = yp + 0.1; y < y1 - 0.1; y += 0.13) B.slat.q(P(s0 + fw, y - 0.05, 0.04), P(s1 - fw, y - 0.05, 0.04), P(s1 - fw, y + 0.05, -d + 0.03), P(s0 + fw, y + 0.05, -d + 0.03), 1, 1);
    else if (R() < 0.08) K.quad(B.white, f, s0 + fw, y1 - 0.35, s1 - fw, y1 - fw, -d + 0.01); // drawn blind
  };
  const baseWin = (f, s0, y0, s1, y1) => K.win(f, s0, y0, s1, y1, { dep: 0.12, reveal: B.stone, frame: B.frame, fw: 0.05, flatFrame: true, rows: [y0 + (y1 - y0) / 3, y0 + (2 * (y1 - y0)) / 3], blinds: 0.25 });
  // storefront (aluminium, see-through glass) with a lit vestibule box behind it, interior-ready: doors = [[s0, s1], ...] leaves
  // open: an enterable storefront (the module draws the room behind it): no vestibule box, no glass or bottom rail in the door
  // gap, the leaves swung 90 degrees inward against the jambs
  const store = (f, s0, s1, y0, y1, { xs = [], ys = [], doors = [], dep = 0.18, vest = 2.6, revBuf = B.stone, decal = null, open = false } = {}) => {
    const P = f.P, ob = -dep - vest;
    rev(revBuf, f, s0, y0, s1, y1, dep, 0.4, 0.4);
    const mw = 0.045, a0 = -dep - 0.03, a1 = -dep + 0.07;
    if (open && doors.length) {
      const dA = Math.min(...doors.flat()), dB = Math.max(...doors.flat()), head = ys[0] ?? y0 + 2.3, dc = (dA + dB) / 2;
      K.quad(B.dglass, f, s0, y0, dA, y1, -dep); K.quad(B.dglass, f, dB, y0, s1, y1, -dep); K.quad(B.dglass, f, dA, head, dB, y1, -dep);
      for (const x of [s0 + mw, ...xs, s1 - mw]) K.blk(B.door, f, x - mw, y0, x + mw, y1, a0, a1);
      for (const y of [...ys, y1 - mw]) K.blk(B.door, f, s0, y - mw, s1, y + mw, a0, a1);
      K.blk(B.door, f, s0, y0, dA, y0 + 2 * mw, a0, a1); K.blk(B.door, f, dB, y0, s1, y0 + 2 * mw, a0, a1);
      for (const [a, b] of doors) { // leaf: hinge at the outer jamb, 5 cm thick, reaching (b - a) into the room
        const out = Math.abs(a - dc) > Math.abs(b - dc), h0 = out ? a : b - 0.05, h1 = h0 + 0.05, o1 = a0, o0 = a0 - (b - a) + 0.02, yh = Math.min(head, y0 + 2.4) - 0.02;
        K.blk(B.door, f, h0, y0 + 0.01, h1, y0 + 0.13, o0, o1); K.blk(B.door, f, h0, yh - 0.1, h1, yh, o0, o1);
        K.blk(B.door, f, h0, y0 + 0.01, h1, yh, o0, o0 + 0.1); K.blk(B.door, f, h0, y0 + 0.01, h1, yh, o1 - 0.1, o1);
        const hm = (h0 + h1) / 2; B.dglass.q(P(hm, y0 + 0.13, o1 - 0.1), P(hm, y0 + 0.13, o0 + 0.1), P(hm, yh - 0.1, o0 + 0.1), P(hm, yh - 0.1, o1 - 0.1), 1, 1);
        tube(B.steel, P(hm + (out ? 0.06 : -0.06), y0 + 1.0, o0 + 0.16), P(hm + (out ? 0.06 : -0.06), y0 + 1.0, o1 - 0.3), 0.018, 5);
      }
      if (decal) signQuad(B.decal, f, decal[0], decal[1], decal[2], decal[3], -dep + 0.075);
      return;
    }
    K.quad(B.vest, f, s0, y0, s1, y1, ob); // back wall (seen through the glass)
    B.vest.q(P(s0, y0, -dep), P(s0, y0, ob), P(s0, y1, ob), P(s0, y1, -dep), 0.5, 0.5); B.vest.q(P(s1, y0, ob), P(s1, y0, -dep), P(s1, y1, -dep), P(s1, y1, ob), 0.5, 0.5);
    B.vceil.q(P(s0, y1 - 0.01, -dep), P(s0, y1 - 0.01, ob), P(s1, y1 - 0.01, ob), P(s1, y1 - 0.01, -dep), 0.5, 0.5);
    B.vfloor.q(P(s0, y0 + 0.01, ob), P(s0, y0 + 0.01, -dep), P(s1, y0 + 0.01, -dep), P(s1, y0 + 0.01, ob), 0.5, 0.5);
    K.quad(B.dglass, f, s0, y0, s1, y1, -dep);
    for (const x of [s0 + mw, ...xs, s1 - mw]) K.blk(B.door, f, x - mw, y0, x + mw, y1, a0, a1);
    for (const y of [y0 + mw, ...ys, y1 - mw]) K.blk(B.door, f, s0, y - mw, s1, y + mw, a0, a1);
    for (const [a, b] of doors) {
      K.blk(B.door, f, a, y0, a + 0.1, y0 + 2.2, a0, a1); K.blk(B.door, f, b - 0.1, y0, b, y0 + 2.2, a0, a1); K.blk(B.door, f, a, y0, b, y0 + 0.24, a0, a1);
      tube(B.steel, P(a + 0.12, y0 + 1.0, -dep + 0.13), P(b - 0.12, y0 + 1.0, -dep + 0.13), 0.02, 5);
    }
    if (decal) signQuad(B.decal, f, decal[0], decal[1], decal[2], decal[3], -dep + 0.075);
  };
  // concrete stair from a landing at yb (local) out along the face normal; boxes for walk/physics
  const stair = (f, s0, s1, yb, o = {}) => {
    const land = o.land ?? 1.6, [a, b] = o.steps ?? [s0, s1], n = Math.max(1, Math.round(yb / 0.165)), r = yb / n, tr = 0.31, P = f.P;
    K.blk(B.precast, f, s0, -0.4, s1, yb, 0, land); addBox(f, s0, -0.4, s1, yb, 0, land);
    for (let i = 1; i < n; i++) { const y = yb - i * r, o0 = land + (i - 1) * tr, o1 = land + i * tr; K.blk(B.precast, f, a, -0.4, b, y, o0, o1); addBox(f, a, -0.4, b, y, o0, o1); }
    const end = land + (n - 1) * tr;
    if (o.cheek !== false) for (const [c0, c1] of [[a - 0.25, a], [b, b + 0.25]]) { K.blk(B.precast, f, c0, -0.4, c1, yb + 0.15, 0, land); for (let i = 1; i < n; i++) K.blk(B.precast, f, c0, -0.4, c1, yb - i * r + 0.15, land + (i - 1) * tr, land + i * tr); }
    const railAt = (x) => { const pts = [P(x, yb + 1.0, 0.25), P(x, yb + 1.0, land), P(x, r + 1.0, end), P(x, 1.0, end + 0.3)]; for (let i = 0; i + 1 < pts.length; i++) tube(B.steel, pts[i], pts[i + 1], 0.024, 6); for (const p of pts.slice(1)) tube(B.steel, [p[0], p[1] - 1.0 + (o.cheek !== false ? 0.15 : 0), p[2]], p, 0.022, 5); };
    for (const x of o.rails ?? [a - 0.12, b + 0.12]) railAt(x);
    return end;
  };
  // stair bays (photos): a landing in front of the doors, the flight running along the wall beside the bay (along = +-1 in s),
  // tucked against the wing face (oIn < 0 reaches back past the bay's projection); cheek wall + pipe rails on the open side
  const sideStair = (f, s0, s1, yb, { land = 1.7, along = 1, oIn = -1.3 } = {}) => {
    const n = Math.max(1, Math.round(yb / 0.165)), r = yb / n, tr = 0.3, P = f.P, e = along > 0 ? s1 : s0;
    K.blk(B.precast, f, s0 - 0.25, -0.4, s1 + 0.25, yb, 0, land); addBox(f, s0 - 0.25, -0.4, s1 + 0.25, yb, 0, land);
    K.blk(B.precast, f, along > 0 ? s0 - 0.25 : s0 - 0.25, yb - 0.01, s1 + 0.25, yb + 0.15, land, land + 0.22); // curb lip at the landing front
    const sA = (i) => e + along * (0.25 + i * tr);
    for (let i = 0; i < n - 1; i++) { const y = yb - (i + 1) * r, a = sA(i), b = sA(i + 1); K.blk(B.precast, f, Math.min(a, b), -0.4, Math.max(a, b), y, oIn, land); addBox(f, Math.min(a, b), -0.4, Math.max(a, b), y, oIn, land); }
    const sEnd = sA(n - 1);
    // cheek wall on the open (outer) side, stepping down with the flight
    for (let i = 0; i < n - 1; i++) { const a = sA(i), b = sA(i + 1); K.blk(B.precast, f, Math.min(a, b), -0.4, Math.max(a, b), yb - (i + 1) * r + 0.18, land, land + 0.22); }
    // rails: landing front, then down the flight on both sides
    const rf = (pts) => { for (let i = 0; i + 1 < pts.length; i++) tube(B.steel, pts[i], pts[i + 1], 0.024, 6); for (const p of pts) tube(B.steel, [p[0], p[1] - 0.92, p[2]], p, 0.02, 5); };
    rf([P(s0 - 0.15, yb + 1.0, land + 0.1), P(e - along * 0.1, yb + 1.0, land + 0.1), P(sA(0), yb + 1.0, land + 0.1), P(sEnd, r + 1.0, land + 0.1), P(sEnd + along * 0.3, 1.0, land + 0.1)]);
    rf([P(sA(0), yb + 1.0, oIn + 1.45), P(sEnd, r + 1.0, oIn + 1.45), P(sEnd + along * 0.3, 1.0, oIn + 1.45)]);
    return { s: sEnd + along * 0.2, o: (land + oIn + 1.3) / 2 };
  };

  // ---------- face styles ----------
  const SIGNS = [];
  const wingFace = (v, f) => {
    const ivs = ivsOf(v, f), longFace = Math.abs(f.n[0]) > 0.9, outer = longFace && Math.sign(f.n[0]) === v.side;
    const D = { layers: [{ buf: B.panel, y0: Y.PL, y1: Y.BASE, su: PSU, sv: PSV }, { buf: B.brick, y0: Y.BAND, y1: Y.TOP, su: SB[0], sv: SB[1] }], open: [], items: [],
      bands: [{ buf: B.stone, y0: Y.BASE, y1: Y.BAND, o1: 0.07 }, ...Y.SILLS.slice(1).map((s) => ({ buf: B.stone, y0: s - 0.1, y1: s, o1: 0.045 }))],
      far: [{ buf: F.farBase, y0: 0, y1: Y.BAND, su: PSU, sv: 1 / Y.BAND }, { buf: longFace ? F.farWing : F.farBrick, y0: Y.BAND, y1: Y.TOP, su: 1 / 2.55, sv: 1 / 2.9 }] };
    if (longFace && f.L > 2.4) {
      for (const [a, b] of runsOf(ivs, Y.TOP)) for (const c of cols(a, b, f.L, Y.PITCH, 1.1, 0.95)) {
        for (const y0 of Y.SILLS) D.open.push({ r: [c - Y.WW / 2, y0, c + Y.WW / 2, y0 + Y.WH], fn: () => dormWin(f, c, y0) });
        D.open.push({ r: [c - 0.55, 0.5, c + 0.55, 2.3], fn: () => baseWin(f, c - 0.55, 0.5, c + 0.55, 2.3) });
      }
    }
    if (!longFace && f.L > 8 && f.L < 20) { // wing end (photos): one window strip off-centre, toward the outer corner
      const toOut = Math.sign(f.e[0]) === v.side, c = toOut ? f.L * 0.66 : f.L * 0.34;
      if (ivs.every((iv) => lo(iv) < 0)) { for (const y0 of Y.SILLS) D.open.push({ r: [c - Y.WW / 2, y0, c + Y.WW / 2, y0 + Y.WH], fn: () => dormWin(f, c, y0) }); D.open.push({ r: [c - 0.55, 0.5, c + 0.55, 2.3], fn: () => baseWin(f, c - 0.55, 0.5, c + 0.55, 2.3) }); }
      if (S.sign && Math.sign(f.n[1]) === -S.lot) { // small aluminium serif letters just above the second-floor band, between the corner and the strip
        const sc = toOut ? f.L * 0.3 : f.L * 0.7, w = 3.3; D.items.push({ s0: sc - w / 2, s1: sc + w / 2, y0: 6.0, y1: 6.44, fn: () => signQuad(B.letters, f, sc - w / 2, 6.0, sc + w / 2, 6.44, 0.03) });
        SIGNS.push(f.P(sc, 6.2, 0));
      }
    }
    if (S.skipFace?.(f)) return;
    drawFace(v, f, Y.TOP, D, ivs);
    void outer;
  };
  const bayFace = (v, f) => {
    const outer = Math.abs(f.n[0]) > 0.9 && Math.sign(f.n[0]) === v.side;
    const D = { layers: [{ buf: B.panel, y0: Y.PL, y1: Y.BAYTOP, su: PSU, sv: PSV }], open: [], items: [], far: [{ buf: outer ? F.farBay : F.farBase, y0: 0, y1: Y.BAYTOP, su: 1 / f.L, sv: 1 / Y.BAYTOP }] };
    if (outer) {
      const c = f.L / 2, hw = 1.12, yd = v.mid ? 1.05 : 0.9, yt = yd + 2.3, top = 10.6;
      D.open.push({ r: [c - hw, yd, c + hw, top], fn: () => {
        store(f, c - hw, c + hw, yd, yt, { xs: [c - 0.9, c + 0.9], doors: [[c - 0.9, c], [c, c + 0.9]], vest: 2.2, revBuf: B.stone });
        K.curtain(f, c - hw, yt, c + hw, top, { xs: [c - hw, c - hw / 3, c + hw / 3, c + hw], rows: [yt + 0.6, 4.35, 4.85, 7.25, 7.75, 10.1], spandrel: [1, 3, 5], sbuf: B.teal, mbuf: B.door, mw: 0.06, md: 0.08, dep: 0.18, reveal: B.stone, blinds: 0 });
      } });
      const along = S.stairAlong ? S.stairAlong(f, v) : (f.P(1, 0, 0)[2] - f.P(0, 0, 0)[2] < 0 ? 1 : -1); // flights run north unless told otherwise
      D.items.push({ s0: c - 1.6, s1: c + 1.6, y0: -1, fn: () => { const e = sideStair(f, c - hw - 0.1, c + hw + 0.1, yd, { land: v.mid ? 2.0 : 1.7, along, oIn: -(v.proj ?? 1.1) - 0.15 }); SITE.bayFeet.push({ f, c: e.s, out: e.o, mid: v.mid }); } });
      if (v.mid) D.items.push({ s0: 0, s1: f.L, y0: -1, fn: () => { const p = f.P(c - along * 3.4, 0, 4.4); picnic(p[0], p[2], Math.atan2(f.n[1], f.n[0])); } });
    }
    drawFace(v, f, Y.BAYTOP, D);
  };
  const linkFace = (v, f) => {
    const toLot = Math.abs(f.n[1]) > 0.9 && Math.sign(f.n[1]) === S.lot, toCourt = Math.abs(f.n[1]) > 0.9 && !toLot;
    const D = { layers: [{ buf: B.cream, y0: Y.PL, y1: Y.LTOP, su: 1 / 3, sv: 1 / 1.2 }], open: [], items: [], bands: [], far: [{ buf: F.farLink, y0: 0, y1: Y.LTOP, su: 1 / 3.4, sv: 1 / 3.6 }] };
    const sw = f.at(v.wx, v.ring[0][1]) < f.L / 2 ? 0 : f.L; // s of the wing end
    if (toLot && v.lobby) { // entrance lobby: 2-storey storefront with gold decal, steps, shrubs
      const c = f.L / 2, gw = Math.min(5.6, f.L - 3.2), g0 = c - gw / 2, g1 = c + gw / 2, yd = 0.85, yt = 5.75;
      D.open.push({ r: [g0, yd, g1, yt], fn: () => store(f, g0, g1, yd, yt, { xs: [c - 0.95, c + 0.95], ys: [yd + 2.4, yd + 2.62, yd + 3.95], doors: [[c - 0.95, c], [c, c + 0.95]], vest: 4.2, revBuf: B.cream, decal: [g0 + 0.3, yd + 2.75, g1 - 0.3, yd + 3.85], open: !!S.openLobby?.(v) }) });
      D.bands.push({ buf: B.cream, y0: yt + 0.05, y1: yt + 0.3, o1: 0.05, s0: g0 - 0.25, s1: g1 + 0.25 });
      D.items.push({ s0: g0, s1: g1, y0: -1, fn: () => { const e = stair(f, g0 - 0.2, g1 + 0.2, yd, { land: 1.8, steps: [c - 1.7, c + 1.7], rails: [c - 1.0, c + 1.0], cheek: false }); SITE.lobbyFeet.push({ f, c, out: e }); for (const s of [g0 - 0.9, g1 + 0.9]) { const p = f.P(s, 0, 1.2); K.shrubs([[p[0], p[2]], [...(() => { const q = f.P(s + (s < c ? -1.3 : 1.3), 0, 1.0); return [q[0], q[2]]; })()]], 0.75, 1.0); } } });
    } else if (toCourt && !v.lobby) { // courtyard link: glazed stair strip at the wing end with a door at grade, punched windows elsewhere
      const g0 = sw ? f.L - 0.6 - 2.4 : 0.6, g1 = g0 + 2.4;
      D.open.push({ r: [g0, 0.1, g1, 6.6], fn: () => { store(f, g0, g1, 0.1, 2.5, { xs: [g0 + 0.3, g1 - 0.3], doors: [[g0 + 0.3, g1 - 0.3]], vest: 2.2, revBuf: B.cream }); K.curtain(f, g0, 2.5, g1, 6.6, { xs: [g0, (g0 + g1) / 2, g1], rows: [3.2, 3.7, 6.0], spandrel: [1], sbuf: B.teal, mbuf: B.door, mw: 0.06, md: 0.08, dep: 0.18, reveal: B.cream, blinds: 0 }); } });
      D.items.push({ s0: g0, s1: g1, y0: -1, fn: () => { const p0 = f.P(g0 - 0.2, 0.03, 0), p1 = f.P(g1 + 0.2, 0.03, 2.4); K.fillPoly(B.conc, rectRing(Math.min(p0[0], p1[0]), Math.min(p0[2], p1[2]), Math.max(p0[0], p1[0]), Math.max(p0[2], p1[2])), 0.04, 0.3); } });
      const rest = sw ? [0.8, g0 - 0.8] : [g1 + 0.8, f.L - 0.8];
      for (const c of cols(rest[0], rest[1], 1e9, 3.0, 0, 0)) for (const y of [1.1, 4.5]) D.open.push({ r: [c - 0.7, y, c + 0.7, y + 1.55], fn: () => K.win(f, c - 0.7, y, c + 0.7, y + 1.55, { dep: 0.16, reveal: B.cream, frame: B.white, fw: 0.05, flatFrame: true, cols: 2, sill: { buf: B.stone, h: 0.08, o: 0.05, ext: 0.05 } }) });
    } else if (Math.abs(f.n[1]) > 0.9) { // light-court faces: two windows per floor
      for (const c of cols(0.8, f.L - 0.8, 1e9, 3.6, 0, 0)) for (const y of [1.1, 4.5]) D.open.push({ r: [c - 0.7, y, c + 0.7, y + 1.55], fn: () => K.win(f, c - 0.7, y, c + 0.7, y + 1.55, { dep: 0.16, reveal: B.cream, frame: B.white, fw: 0.05, flatFrame: true, cols: 2, sill: { buf: B.stone, h: 0.08, o: 0.05, ext: 0.05 } }) });
    }
    waterTable(D);
    drawFace(v, f, Y.LTOP, D);
  };
  const blockFace = (v, f) => {
    const ivs = ivsOf(v, f), n = Math.max(1, Math.round(f.L / 3.66)), p = f.L / n, xs = Array.from({ length: n + 1 }, (_, k) => k * p);
    const clear = []; // S.blockClear bays: holes in the recessed stone backing behind their clear glass
    const D = { layers: [{ buf: B.panel, y0: Y.PL, y1: Y.LEDGE, su: PSU, sv: PSV }, { buf: B.stone, y0: Y.UP0, y1: Y.UP1, o: -0.3, su: 0.4, sv: 0.4, holes: clear }], open: [], items: [],
      bands: [{ buf: B.precast, y0: Y.LEDGE, y1: Y.UP0, o1: 0.42, su: 0.35, sv: 0.35 }, { buf: B.precast, y0: Y.UP1, y1: Y.BTOP, o1: 0.34, su: 0.35, sv: 0.35 }],
      far: [{ buf: F.farBlock, y0: 0, y1: Y.BTOP, su: 1 / p, sv: 1 / Y.BTOP }] };
    // court entrance (centre of the court face): recessed aluminium door pair under a precast canopy on steel posts
    const court = S.blockEntry !== false && Math.abs(f.n[1]) > 0.9 && Math.sign(f.n[1]) === -S.lot && f.L > 20, ce = f.L / 2, EW = 2.1;
    for (let k = 0; k < n; k++) {
      const c = (k + 0.5) * p, w = Math.min(2.3, p - 1.1);
      if (!(S.blockNoLower?.(f, c)) && !(court && Math.abs(c - ce) < EW + w / 2 + 0.3)) D.open.push({ r: [c - w / 2, 0.75, c + w / 2, 1.95], fn: () => K.win(f, c - w / 2, 0.75, c + w / 2, 1.95, { dep: 0.14, reveal: B.stone, frame: B.white, fw: 0.05, flatFrame: true, cols: 3, blinds: 0.3 }) });
      const a = xs[k] + (k ? 0.21 : 0.25), b = xs[k + 1] - (k + 1 < n ? 0.21 : 0.25);
      if (S.blockClear?.(f, a, b)) clear.push([a, Y.SPAN + 0.06, b, Y.UP1]);
      D.items.push({ s0: a, s1: b, y0: Y.UP0, y1: Y.UP1, fn: (yb) => {
        if (yb < Y.SPAN - 0.1) { K.quad(B.coral, f, a, yb, b, Y.SPAN, 0); K.blk(B.white, f, a, Y.SPAN - 0.05, b, Y.SPAN + 0.06, 0, 0.07); for (const s of [a + (b - a) / 3, a + (2 * (b - a)) / 3]) K.blk(B.white, f, s - 0.02, yb, s + 0.02, Y.SPAN, 0, 0.04); }
        const g0 = Math.max(yb, Y.SPAN + 0.06); K.quad(S.blockClear?.(f, a, b) ? B.cglass : B.glass, f, a, g0, b, Y.UP1, -0.02); K.blk(B.white, f, (a + b) / 2 - 0.035, g0, (a + b) / 2 + 0.035, Y.UP1, -0.02, 0.05);
      } });
    }
    if (court) {
      D.open.push({ r: [ce - EW, 0.1, ce + EW, 2.5], fn: () => store(f, ce - EW, ce + EW, 0.1, 2.5, { xs: [ce - 0.95, ce + 0.95], ys: [2.32], doors: [[ce - 0.95, ce], [ce, ce + 0.95]], dep: 1.3, vest: 2.6, revBuf: B.stone }) });
      D.items.push({ s0: ce - 3.4, s1: ce + 3.4, y0: -1, fn: () => courtFront(f, ce) });
    }
    waterTable(D);
    for (let k = 0; k <= n; k++) { const a = k === 0 ? -0.32 : k === n ? f.L - 0.25 : xs[k] - 0.21, b = k === 0 ? 0.25 : k === n ? f.L : xs[k] + 0.21; D.items.push({ s0: Math.max(0, a), s1: b, y0: Y.UP0, y1: Y.UP1, fn: (yb) => K.blk(B.precast, f, a, yb, b, Y.UP1, 0, 0.3, 0.35, 0.35) }); }
    drawFace(v, f, Y.BTOP, D, ivs);
  };
  // precast water table at grade (block, links, annexes), broken at openings that reach the ground
  const waterTable = (D, y1 = 0.45, o1 = 0.06) => {
    const cuts = D.open.filter((o) => o.r[1] < y1).map((o) => [o.r[0] - 0.02, o.r[2] + 0.02]).sort((a, b) => a[0] - b[0]);
    let s = 0;
    for (const [a, b] of [...cuts, [1e8, 1e8]]) {
      if (a - s > 0.05) D.bands.push({ buf: B.precast, y0: -0.35, y1, o1, ...(s > 0 ? { s0: s } : {}), ...(a < 1e7 ? { s1: a } : {}), su: 0.35, sv: 0.35 });
      s = Math.max(s, b);
    }
  };
  // court entrance: canopy slab + posts, landing, mulch beds with clipped shrubs either side, benches, a bike rack
  const courtFront = (f, ce) => {
    const P = f.P, cy = 2.62, d = 2.7;
    K.blk(B.precast, f, ce - 3.2, cy, ce + 3.2, cy + 0.28, 0.42, d, 0.35, 0.35);
    K.blk(B.coping, f, ce - 3.24, cy + 0.28, ce + 3.24, cy + 0.33, 0.42, d + 0.04);
    for (const s of [ce - 2.2, ce, ce + 2.2]) K.blk(B.lampglass, f, s - 0.2, cy - 0.01, s + 0.2, cy, d - 1.0, d - 0.6);
    for (const s of [ce - 2.95, ce + 2.95]) { K.blk(B.steel, f, s - 0.06, 0.08, s + 0.06, cy, d - 0.3, d - 0.18); K.blk(B.precast, f, s - 0.16, 0.0, s + 0.16, 0.14, d - 0.4, d - 0.08); }
    K.blk(B.precast, f, ce - 3.4, -0.4, ce + 3.4, 0.09, 0, d + 0.3, 0.35, 0.35); addBox(f, ce - 3.4, -0.4, ce + 3.4, 0.09, 0, d + 0.3);
    SITE.courtFeet.push({ f, c: ce, out: d + 0.3 });
    const toXZ = (s, o) => { const q = P(s, 0, o); return [q[0], q[2]]; };
    for (const [a, b] of [[0.45, ce - 3.9], [ce + 3.9, f.L - 0.45]]) {
      const p0 = P(a, 0, 0), p1 = P(b, 0, 1.8);
      K.fillPoly(B.mulch, rectRing(Math.min(p0[0], p1[0]), Math.min(p0[2], p1[2]), Math.max(p0[0], p1[0]), Math.max(p0[2], p1[2])), 0.05, 0.5);
      K.blk(B.precast, f, a - 0.12, -0.2, b + 0.12, 0.1, 1.8, 1.92); // concrete mowing strip at the bed edge
      shrubLine(B, [toXZ(a + 0.3, 1.0), toXZ(b - 0.3, 1.0)], yAt, R, { gap: 1.25, r: 0.55, mats: [B.yew, B.shrub2, B.yew] });
      for (const s of [a + 0.6, b - 0.6]) { const q = toXZ(s, 0.9); blob(B.yew, [q[0], yAt(q[0], q[1]) + 0.7, q[1]], 0.62, 0.78, 0.62, R); }
    }
    const ang = Math.atan2(f.e[1], f.e[0]);
    for (const s of [ce - 4.8, ce + 4.8]) { const q = toXZ(s, 3.4); K.bench(q[0], q[1], ang, 1.8); }
    const r0 = toXZ(ce + 6.6, 3.1), r1 = toXZ(ce + 12.4, 3.1), pa = toXZ(ce + 6.1, 2.3), pb = toXZ(ce + 12.9, 3.9);
    K.fillPoly(B.conc, rectRing(Math.min(pa[0], pb[0]), Math.min(pa[1], pb[1]), Math.max(pa[0], pb[0]), Math.max(pa[1], pb[1])), 0.045, 0.3);
    racks(r0[0], r0[1], r1[0], r1[1], 0.6);
    const t = toXZ(ce - 3.0, 3.4); trash(t[0], t[1]);
  };
  const annexFace = (v, f) => {
    const out = Math.abs(f.n[1]) > 0.9 && Math.sign(f.n[1]) === v.out;
    const D = { layers: [{ buf: B.panel, y0: Y.PL, y1: v.top, su: PSU, sv: PSV }], open: [], items: [], bands: [{ buf: B.precast, y0: v.top - 0.45, y1: v.top, o1: 0.08 }], far: [{ buf: F.farBase, y0: 0, y1: v.top, su: PSU, sv: 1 / v.top }] };
    if (out && v.style === 'glass') { // one-storey lounge: aluminium storefront between precast piers, a door pair, a flat canopy
      const n = Math.max(1, Math.round((f.L - 0.8) / 3.0)), p = (f.L - 0.8) / n, yd = 0.15, yt = v.top - 0.65, dk = Math.floor(n / 2);
      for (let k = 0; k < n; k++) {
        const a = 0.4 + k * p + 0.2, b = 0.4 + (k + 1) * p - 0.2, c = (a + b) / 2, door = k === dk;
        D.open.push({ r: [a, yd, b, yt], fn: () => (door ? store(f, a, b, yd, yt, { xs: [c - 0.9, c + 0.9], ys: [yd + 2.3], doors: [[c - 0.9, c], [c, c + 0.9]], vest: 3.2, revBuf: B.precast }) : K.win(f, a, yd, b, yt, { dep: 0.15, reveal: B.precast, frame: B.door, fw: 0.05, cols: 2, rows: [yd + 0.5], blinds: 0.15 })) });
      }
      D.items.push({ s0: 0, s1: f.L, y0: -1, fn: () => { const y = yt + 0.2, d = v.canopy ?? 1.8; K.blk(B.white, f, -0.2, y, f.L + 0.2, y + 0.3, 0, d); K.blk(B.coping, f, -0.2, y + 0.3, f.L + 0.2, y + 0.36, 0, d + 0.02); } });
    } else if (out) {
      const nd = v.doors, dw = 3.0, gap = (f.L - nd * dw) / (nd + 1), yd = 1.15;
      for (let i = 0; i < nd; i++) {
        const s0 = gap + i * (dw + gap), s1 = s0 + dw;
        D.open.push({ r: [s0, yd, s1, yd + 2.7], fn: () => { rev(B.stone, f, s0, yd, s1, yd + 2.7, 0.2, 0.4, 0.4); K.quad(B.ohd, f, s0, yd, s1, yd + 2.7, -0.2); for (let y = yd + 0.54; y < yd + 2.65; y += 0.54) K.blk(B.frame, f, s0, y - 0.015, s1, y + 0.015, -0.2, -0.17); } });
        D.items.push({ s0, s1, y0: -1, fn: () => { for (const s of [s0 + 0.2, s1 - 0.4]) K.blk(B.bump, f, s, 0.75, s + 0.2, 1.1, 0, 0.12); K.blk(B.precast, f, s0 - 0.6, -0.4, s1 + 0.6, yd - 0.02, 0, 0.35); K.fillPoly(B.asph, rectRing(...(() => { const a = f.P(s0 - 1.5, 0, 0.35), b = f.P(s1 + 1.5, 0, 14); return [Math.min(a[0], b[0]), Math.min(a[2], b[2]), Math.max(a[0], b[0]), Math.max(a[2], b[2])]; })()), 0.035, 0.3); } });
      }
      D.items.push({ s0: 0, s1: f.L, y0: -1, fn: () => { // steel canopy over the dock face
        const y = v.top - 0.55, d = 2.2; K.blk(B.steel, f, -0.3, y, f.L + 0.3, y + 0.25, 0, d); K.blk(B.frame, f, -0.3, y + 0.25, f.L + 0.3, y + 0.3, 0, d);
        for (const s of [0.2, f.L - 0.2]) { const a = f.P(s, y + 0.25, d - 0.1), b = f.P(s, v.top + 1.4, 0.05); tube(B.iron, a, b, 0.025, 5); }
      } });
    }
    if (v.style !== 'glass') waterTable(D);
    drawFace(v, f, v.top, D);
  };
  const SITE = { bayFeet: [], lobbyFeet: [], courtFeet: [] };

  // ---------- site props (local y = ground) ----------
  const picnic = (x, z, a) => {
    const y = yAt(x, z), c = Math.cos(a), s = Math.sin(a);
    K.obox(B.dark, x, z, a, 0.38, 0.95, y + 0.72, y + 0.77); // top (long axis across a)
    for (const v of [-0.62, 0.62]) K.obox(B.dark, x + c * v, z + s * v, a, 0.14, 0.95, y + 0.42, y + 0.46);
    for (const w of [-0.7, 0.7]) { const px = x - s * w, pz = z + c * w; K.obox(B.iron, px, pz, a, 0.75, 0.04, y + 0.38, y + 0.42); K.obox(B.iron, px, pz, a, 0.04, 0.04, y, y + 0.72); }
  };
  const poleLight = (x, z, h = 7.5, a = 0) => { const y = yAt(x, z); K.box(B.pole, x - 0.08, y, z - 0.08, x + 0.08, y + h, z + 0.08); const c = Math.cos(a), s = Math.sin(a); K.obox(B.pole, x + c * 0.45, z + s * 0.45, a, 0.55, 0.16, y + h - 0.12, y + h + 0.06); K.obox(B.lampglass, x + c * 0.55, z + s * 0.55, a, 0.38, 0.12, y + h - 0.14, y + h - 0.12); };
  const lamp = (x, z, h = 4.2) => { const y = yAt(x, z); K.cyl(B.iron, x, z, 0.13, y, y + 0.5, 8, 0.1); K.cyl(B.iron, x, z, 0.065, y + 0.5, y + h - 0.7, 8, 0.05); K.cyl(B.iron, x, z, 0.12, y + h - 0.75, y + h - 0.6, 8); K.cyl(B.lampglass, x, z, 0.16, y + h - 0.6, y + h - 0.05, 6, 0.22); K.cyl(B.iron, x, z, 0.25, y + h - 0.05, y + h + 0.12, 6, 0.04); };
  const callBox = (x, z) => { const y = yAt(x, z); K.box(B.yelpost, x - 0.17, y, z - 0.17, x + 0.17, y + 2.5, z + 0.17); K.box(B.blue, x - 0.13, y + 2.5, z - 0.13, x + 0.13, y + 2.75, z + 0.13); K.box(B.dark, x - 0.12, y + 1.25, z - 0.18, x + 0.12, y + 1.6, z + 0.18); };
  const trash = (x, z) => { const y = yAt(x, z); K.cyl(B.agg, x, z, 0.32, y, y + 0.95, 10); K.cyl(B.dark, x, z, 0.34, y + 0.95, y + 1.05, 10, 0.2); };
  const chainPosts = (pts, h = 0.9) => { for (let i = 0; i < pts.length; i++) { const [x, z] = pts[i], y = yAt(x, z); K.cyl(B.iron, x, z, 0.055, y, y + h, 8); K.cyl(B.iron, x, z, 0.075, y + h, y + h + 0.1, 8, 0.02); if (i + 1 < pts.length) { const [x1, z1] = pts[i + 1], y1 = yAt(x1, z1), N = 6; for (let k = 0; k < N; k++) { const t0 = k / N, t1 = (k + 1) / N, sag = (t) => 0.28 * 4 * t * (1 - t); tube(B.iron, [x + (x1 - x) * t0, y + (y1 - y) * t0 + h - 0.08 - sag(t0), z + (z1 - z) * t0], [x + (x1 - x) * t1, y + (y1 - y) * t1 + h - 0.08 - sag(t1), z + (z1 - z) * t1], 0.012, 3); } } } };
  const walk = (pts, w = 2.0, buf = B.conc) => K.ribbon(buf, pts, w, 0.05, 0.3);
  const plaza = (r, buf = B.conc, y = 0.045) => K.fillPoly(buf, r, y, 0.3);
  const racks = (x0, z0, x1, z1, fill = 0.55) => bikeRow(B, x0, z0, x1, z1, yAt, R, fill, [B.black, B.bikeR, B.bikeB, B.metal, B.bikeG]);
  const bench = (x, z, a, len = 1.8) => K.bench(x, z, a, len);
  const shrubs = (pts, r = 0.6, h = 0.8) => K.shrubs(pts, r, h);
  const dumpsters = (x, z, a, n = 2) => { for (let i = 0; i < n; i++) dumpster(B, x + Math.cos(a) * i * 2.2, 0, z + Math.sin(a) * i * 2.2, a, B.bikeG); };

  // ---------- build every volume ----------
  for (const v of vols) {
    const faces = K.ringFaces(v.ring, 0.05);
    for (const f of faces) (v.kind === 'wing' ? wingFace : v.kind === 'bay' ? bayFace : v.kind === 'link' ? linkFace : v.kind === 'block' ? blockFace : annexFace)(v, f);
    const ph = v.kind === 'wing' ? Y.TOP - Y.ROOF : v.kind === 'bay' ? 0.3 : v.kind === 'block' ? 0.45 : 0.4;
    K.flatRoof(v.ring, v.top - ph, { ph, t: v.kind === 'bay' ? 0.2 : 0.3, copO: v.kind === 'block' ? 0 : 0.05 });
  }
  // wing roofs: stair hatches over every bay, vent stacks, a few exhaust fans
  for (const v of vols.filter((q) => q.kind === 'bay')) { const [x0, z0, x1, z1] = bboxOf(v.ring), zc = (z0 + z1) / 2, xi = v.side < 0 ? x1 + 1.2 : x0 - 3.2; K.box(B.precast, xi, Y.ROOF, zc - 1.4, xi + 2.0, Y.ROOF + 1.5, zc + 1.4); K.box(B.coping, xi - 0.05, Y.ROOF + 1.5, zc - 1.45, xi + 2.05, Y.ROOF + 1.6, zc + 1.45); }
  for (const w of wings) { const [x0, z0, x1, z1] = bboxOf(w.ring), xc = (x0 + x1) / 2; for (let z = z0 + 6; z < z1 - 4; z += 9.5) { const x = xc + (R() - 0.5) * 3; K.cyl(B.coping, x, z, 0.12, Y.ROOF, Y.ROOF + 0.7, 6); if (R() < 0.3) K.box(B.coping, x + 1.5, Y.ROOF, z - 0.5, x + 2.5, Y.ROOF + 0.6, z + 0.5); } }
  for (const [x0, z0, x1, z1, h, buf] of S.roofUnits ?? []) { const yb = Y.BTOP - 0.45; K.box(buf === 'stone' ? B.precast : B.coping, x0, yb, z0, x1, yb + h, z1); K.box(F.membrane, x0, yb, z0, x1, yb + h, z1); }

  const finish = ({ trees = [], view, replaces = [], clear = [], species, stats = {} } = {}) => {
    const C = [(rx0 + rx1) / 2, (rz0 + rz1) / 2];
    const res = K.finish({ solids: [], centre: C, trees: [], stats });
    const group = res.group; group.position.y = baseY;
    if (trees.length) {
      const tg = buildWalkTrees({ species, trees: trees.map(([x, z, sp, scale]) => ({ x, z, y: yAt(x, z), ...(sp ? { sp } : {}), ...(scale ? { scale } : {}) })) });
      tg.name = 'props'; group.add(tg);
      const pump = new Mesh(new BoxGeometry(0.01, 0.01, 0.01), new MeshBasicMaterial({ colorWrite: false, depthWrite: false })); pump.frustumCulled = false;
      pump.onBeforeRender = (r, sc, camera) => tg.update(camera); group.add(pump);
    }
    const solids = [...vols.map((v) => ({ poly: v.ring, baseY: baseY - 1.5, topY: baseY + v.top, surface: v.kind === 'wing' ? 'brick' : 'concrete' })), ...extraSolids];
    return { id: S.id, group, solids, boxes, terrainAware: true, view, replaces, clear, update() {}, stats: { ...res.stats, trees: trees.length, baseY: +baseY.toFixed(2), vols: vols.length } };
  };

  return { K, B, F, R, Y, vols, wings, ring, baseY, yAt, boxes, extraSolids, SITE, SIGNS, addBox, stair, store, picnic, poleLight, lamp, callBox, trash, chainPosts, walk, plaza, racks, bench, shrubs, dumpsters, finish, bboxOf, inVol: (x, z, m = 0) => vols.some((v) => { const [a, b, c, d] = bboxOf(v.ring); return x > a - m && x < c + m && z > b - m && z < d + m && (m > 0 || inPoly(x, z, v.ring)); }) };
}
