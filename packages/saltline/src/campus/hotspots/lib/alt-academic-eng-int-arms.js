// Neil Armstrong Hall of Engineering: walk-in main atrium (team alt/academic-eng). Lazy interior (hifi/hotspots.js "Lazy
// interiors": colliders eager, meshes lazy): armsInterior(ctx) runs plan() once on a DRY interior kit (colliders,
// interiorBoxes, navOpen, light descriptors) and returns build(), which re-runs plan() on a MESH-ONLY kit with the real
// materials the first time the camera comes near. plan() is deterministic.
// Frame: kit origin [0, 0], yaw 0 (local = world x/z). The dry kit is at the module's world baseY (colliders in world y);
// the mesh kit is at 0 because the loader parents the group under arms.js's group (at baseY). Lights are re-based to it.
// Space (reference/alt/arms/interior/: the CC0 Commons capsule photo + two Flickr photos, sources.txt): the NW corner of the
// bar, a full-height glass atrium under the copper-red roof frame. The Apollo command module replica hangs apex-up on four
// cables under a skylight that shows the frame's red "A" plane; white ladder trusses stand inside the west and north glass,
// the east side is the reflective interior glazing of the offices with dark spandrels, the south side a white panel wall
// with a grey panel vestibule (glass doors, exit sign) and a louvre strip. An open steel stair climbs north along the east
// glazing to a landing in the NE corner (inferred: no plan found). Polished grey floor, a bench by the west glass.
import { LatheGeometry, Mesh, MeshStandardMaterial, Path, Shape, ShapeGeometry, Vector2 } from 'three';
import { createInterior } from './interior-kit.js';
import { std, tex, rng } from './common.js';
import { clearArchGlassMaterial, parallaxGlassMaterial } from './glass.js';
import { canvasTex } from './g7-extras-kit.js';

// heights above the module ground: floor, glass top (arms.js ATR_TOP), ceiling deck, roof collider top, stair landing
const FL = 0.15, TOP = 16.6, DECK = 17.9, ROOF = 18.3, LAND = 4.8;
const SKY = [-141.5, -428.5, -130.5, -418.5]; // skylight under the roof frame's NW "A" hole (red plane + soffit above)
const CAP = [-137.6, 7.2, -424.6], TILT = 0.12; // command module: heat-shield centre, tilt about x
// open stair along the east glazing, climbing north (-z) to the NE landing
const SX0 = -130.05, SX1 = -128.05, NST = 23, SH = (LAND - FL) / NST, TR = 0.29, ZB = -421.53, ZT = ZB - NST * TR;
const LX0 = -131.8, LZ0 = -431.95;

// ---------------------------------------------------------------- materials (build only: no textures load before)
function panelTex() { // white metal panels 1.2 x 1.5 m with fine shadow joints; canvas = 2.4 x 3.0 m
  return canvasTex(512, 512, (g, w, h) => {
    const R = rng(2007);
    g.fillStyle = '#eceeed'; g.fillRect(0, 0, w, h);
    for (let i = 0; i < 2; i++) for (let j = 0; j < 2; j++) {
      const x = i * 256, y = j * 256, l = 236 + R() * 8;
      const gr = g.createLinearGradient(x, y, x + 256, y + 256); gr.addColorStop(0, `rgb(${l},${l + 1},${l})`); gr.addColorStop(1, `rgb(${l - 5},${l - 4},${l - 5})`);
      g.fillStyle = gr; g.fillRect(x + 3, y + 3, 250, 250);
    }
    g.fillStyle = '#b4b8b8'; for (const p of [0, 256]) { g.fillRect(p, 0, 2, h); g.fillRect(0, p, w, 2); }
    g.fillStyle = 'rgba(255,255,255,0.6)'; for (const p of [2, 258]) { g.fillRect(p, 0, 1, h); g.fillRect(0, p, w, 1); }
  });
}
function concreteTex() { // polished grey concrete: soft large mottle + faint saw-cut joints; canvas = 6 x 6 m (joints every 3 m)
  return canvasTex(512, 512, (g, w, h) => {
    const R = rng(1930);
    g.fillStyle = '#c8c9c9'; g.fillRect(0, 0, w, h);
    for (let i = 0; i < 90; i++) { const x = R() * w, y = R() * h, r = 30 + R() * 90, l = 186 + R() * 30, gr = g.createRadialGradient(x, y, 0, x, y, r);
      gr.addColorStop(0, `rgba(${l},${l + 1},${l + 2},0.22)`); gr.addColorStop(1, `rgba(${l},${l + 1},${l + 2},0)`); g.fillStyle = gr; g.fillRect(x - r, y - r, 2 * r, 2 * r); }
    for (let i = 0; i < 2500; i++) { const l = 150 + R() * 80; g.fillStyle = `rgba(${l},${l},${l},0.12)`; g.fillRect(R() * w, R() * h, 1, 1); }
    g.fillStyle = 'rgba(110,112,112,0.45)'; for (const p of [0, 256]) { g.fillRect(p, 0, 1.5, h); g.fillRect(0, p, w, 1.5); }
  });
}
function capsuleTex() { // Apollo CM replica skin: u around (0.5 faces north), v = profile arc fraction (0 heat shield .. 1 apex)
  return canvasTex(1024, 1024, (g, w, h) => {
    const R = rng(1969), Y = (v) => (1 - v) * h;
    g.fillStyle = '#c4c6c6'; g.fillRect(0, 0, w, h);
    const sh = g.createLinearGradient(0, Y(0), 0, Y(0.38)); sh.addColorStop(0, '#9a9a95'); sh.addColorStop(1, '#a9aaa6'); // heat shield
    g.fillStyle = sh; g.fillRect(0, Y(0.38), w, Y(0) - Y(0.38));
    for (let i = 0; i < 400; i++) { g.fillStyle = `rgba(60,58,52,${0.03 + R() * 0.05})`; g.fillRect(R() * w, Y(0.38) + R() * (Y(0) - Y(0.38)), 2 + R() * 10, 1 + R() * 4); }
    g.fillStyle = '#9fa2a2'; g.fillRect(0, Y(0.415), w, 5); // shoulder ring
    g.strokeStyle = 'rgba(80,84,86,0.55)'; g.lineWidth = 2; // radial panel lines on the cone + rings
    for (let k = 0; k < 12; k++) { const x = (k / 12) * w + 0.5; g.beginPath(); g.moveTo(x, Y(0.42)); g.lineTo(x, Y(0.9)); g.stroke(); }
    for (const v of [0.52, 0.64, 0.9]) { g.beginPath(); g.moveTo(0, Y(v)); g.lineTo(w, Y(v)); g.stroke(); }
    g.fillStyle = '#8e9192'; g.fillRect(0, Y(1), w, Y(0.9) - Y(1)); // docking tunnel
    for (let i = 0; i < 1600; i++) { const l = 150 + R() * 70; g.fillStyle = `rgba(${l},${l + 2},${l + 2},0.18)`; g.fillRect(R() * w, Y(0.9) + R() * (Y(0.42) - Y(0.9)), 1 + R() * 6, 1 + R() * 2); }
    // windows: the two rendezvous windows either side of the hatch and the two side windows
    g.fillStyle = '#1b2026';
    for (const [u, v, ww, hh] of [[0.455, 0.83, 22, 16], [0.545, 0.83, 22, 16], [0.38, 0.79, 26, 22], [0.62, 0.79, 26, 22]]) { g.beginPath(); g.ellipse(u * w, Y(v), ww / 2, hh / 2, 0, 0, Math.PI * 2); g.fill(); }
    g.strokeStyle = '#5c6062'; g.lineWidth = 3; g.strokeRect(0.5 * w - 34, Y(0.815), 68, Y(0.765) - Y(0.815)); // hatch outline above the lettering
    // UNITED / STATES + flag (north face, under the hatch)
    g.fillStyle = '#16181b'; g.font = 'bold 26px Arial, Helvetica, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
    g.fillText('UNITED', 0.5 * w, Y(0.75)); g.fillText('STATES', 0.5 * w, Y(0.728));
    { const fw = 46, fh = 26, fx = 0.5 * w - fw / 2, fy = Y(0.708) - fh / 2;
      for (let s = 0; s < 7; s++) { g.fillStyle = s % 2 ? '#f2f2ee' : '#b22234'; g.fillRect(fx, fy + (s * fh) / 7, fw, fh / 7 + 0.5); }
      g.fillStyle = '#3c3b6e'; g.fillRect(fx, fy, fw * 0.42, fh * 0.55); }
    g.fillStyle = '#7d8183'; // RCS thruster quads
    for (const u of [0.125, 0.375, 0.625, 0.875]) { g.fillRect(u * w - 14, Y(0.6) - 12, 28, 24); g.fillStyle = '#3a3d40'; g.fillRect(u * w - 4, Y(0.6) - 4, 8, 8); g.fillStyle = '#7d8183'; }
  });
}
function materials() {
  const rep = (t, x, y = x) => { t.repeat.set(x, y); return t; };
  const pt = panelTex();
  return {
    floor: std({ map: rep(concreteTex(), 1 / 6), color: 0xc6c8ca, roughness: 0.16, metalness: 0.05, envMapIntensity: 0.8, emissive: 0x242526 }),
    panel: std({ map: rep(pt, 1 / 2.4, 1 / 3.0), roughness: 0.6, emissive: 0x2c2c2a }),
    vest: std({ map: rep(pt.clone(), 1 / 2.4, 1 / 3.0), color: 0xc4c2bc, roughness: 0.6, metalness: 0.05, emissive: 0x3c3b38 }),
    glaze: parallaxGlassMaterial({ color: 0x7c9698, room: [4, 4.4, 6], lit: 0.5, seed: 21, strength: 0.4, fresnel: 2.4, metalness: 0.55, envMapIntensity: 2.4, roughness: 0.03, name: 'arms_int_glaze' }),
    glass: clearArchGlassMaterial({ name: 'arms_int_glass' }),
    steel: std({ color: 0xe2e4e4, roughness: 0.45, metalness: 0.35 }),
    dark: std({ color: 0x2a2d31, roughness: 0.55, metalness: 0.35 }),
    capsule: (() => { const t = capsuleTex(); return std({ map: t, emissiveMap: t, roughness: 0.45, metalness: 0.1, envMapIntensity: 1.0, emissive: 0xffffff, emissiveIntensity: 0.4 }); })(), // emissive: the underside reads light grey in shade, as in the photos
    ceiling: std({ color: 0xd6d8d8, roughness: 0.9, emissive: 0x262626 }),
    light: new MeshStandardMaterial({ name: 'arms_int_downlight', color: 0xffffff, emissive: 0xfff3e0, emissiveIntensity: 2.0, roughness: 0.4 }),
    wood: std({ map: rep(tex('hotspots/academic-eng/maple.jpg'), 0.8), color: 0xd9b48a, roughness: 0.5 }),
    exit: new MeshStandardMaterial({ name: 'arms_int_exit', color: 0xff3a2a, emissive: 0xff2010, emissiveIntensity: 1.6 }),
    lit: new MeshStandardMaterial({ name: 'arms_int_lit', color: 0xd8d4cc, emissive: 0x8a8780, emissiveIntensity: 1.0, roughness: 0.8 }),
  };
}

// ---------------------------------------------------------------- geometry helpers
/** flat polygon (with holes) at y into bucket B, facing up (or down), uv = metres */
function fillShape(B, ring, holes, y, down = false) {
  const sh = new Shape(ring.map(([x, z]) => new Vector2(x, -z)));
  for (const h of holes || []) sh.holes.push(new Path(h.map(([x, z]) => new Vector2(x, -z))));
  const g = new ShapeGeometry(sh), p = g.attributes.position, ix = g.index.array;
  for (let i = 0; i < ix.length; i += 3) {
    const v = [0, 1, 2].map((k) => [p.getX(ix[i + k]), y, -p.getY(ix[i + k])]);
    const e1 = [v[1][0] - v[0][0], v[1][2] - v[0][2]], e2 = [v[2][0] - v[0][0], v[2][2] - v[0][2]], up = e1[1] * e2[0] - e1[0] * e2[1] > 0;
    const [a, b, c] = up !== down ? v : [v[0], v[2], v[1]];
    B.tri(a, b, c, [a[0], a[2]], [b[0], b[2]], [c[0], c[2]]);
  }
  g.dispose();
}
/** vertical quad a->b ([x,z]) from y0 to y1 facing n ([nx, nz]), uv metres (u from u0) */
const wq = (B, a, b, y0, y1, n, u0 = 0) => {
  const L = Math.hypot(b[0] - a[0], b[1] - a[1]), ok = -(b[1] - a[1]) * n[0] + (b[0] - a[0]) * n[1] > 0, [p, q] = ok ? [a, b] : [b, a];
  B.q([p[0], y0, p[1]], [q[0], y0, q[1]], [q[0], y1, q[1]], [p[0], y1, p[1]], 1, 1, [[u0, y0], [u0 + L, y0], [u0 + L, y1], [u0, y1]]);
};
/** planar polygon of 3D points, both faces */
const poly2 = (B, pts) => {
  for (let i = 1; i + 1 < pts.length; i++) {
    const a = pts[0], b = pts[i], c = pts[i + 1], uv = (p) => [p[2], p[1]];
    B.tri(a, b, c, uv(a), uv(b), uv(c)); B.tri(a, c, b, uv(a), uv(c), uv(b));
  }
};
/** wall face line A->B: u along, n = inward normal (left of A->B), P(s, d) = point s along, d inward */
function face(A, B) {
  const L = Math.hypot(B[0] - A[0], B[1] - A[1]), u = [(B[0] - A[0]) / L, (B[1] - A[1]) / L], n = [-u[1], u[0]];
  return { A, B, L, u, n, P: (s, d = 0) => [A[0] + u[0] * s + n[0] * d, A[1] + u[1] * s + n[1] * d] };
}
/** intersection of face f offset d with face g offset e */
function isect(f, d, g, e) {
  const p = f.P(0, d), q = g.P(0, e), den = f.u[0] * g.u[1] - f.u[1] * g.u[0];
  const t = ((q[0] - p[0]) * g.u[1] - (q[1] - p[1]) * g.u[0]) / den;
  return [p[0] + f.u[0] * t, p[1] + f.u[1] * t];
}
const sOn = (f, p) => (p[0] - f.A[0]) * f.u[0] + (p[1] - f.A[1]) * f.u[1];
/** capsule profile [r, y] (y from the heat-shield centre), resampled evenly by arc length so v = arc fraction */
function capsuleProfile(n = 40) {
  const Rs = 4.2417, cy = -0.42 + Rs, pts = [];
  for (let i = 0; i <= 10; i++) { const f = (i / 10) * 0.4805; pts.push([Rs * Math.sin(f), cy - Rs * Math.cos(f)]); }
  pts.push([1.99, 0.12], [1.97, 0.18], [1.86, 0.24], [0.52, 2.45], [0.4, 2.62], [0.22, 2.75], [0, 2.8]);
  const acc = [0]; for (let i = 1; i < pts.length; i++) acc.push(acc[i - 1] + Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]));
  const T = acc[acc.length - 1], out = [];
  for (let k = 0, j = 0; k <= n; k++) {
    const s = (k / n) * T; while (j < pts.length - 2 && acc[j + 1] < s) j++;
    const t = (s - acc[j]) / (acc[j + 1] - acc[j] || 1);
    out.push(new Vector2(pts[j][0] + (pts[j + 1][0] - pts[j][0]) * t, pts[j][1] + (pts[j + 1][1] - pts[j][1]) * t));
  }
  return out;
}
const capPt = (x, y, z) => { const c = Math.cos(TILT), s = Math.sin(TILT); return [CAP[0] + x, CAP[1] + y * c - z * s, CAP[2] + y * s + z * c]; };

/**
 * @param ctx { baseY: module ground (world y), O, L, K: arms.js bar corners, KC: end of the atrium on K->J, ZS: atrium south
 *   line (z), doors: [s1, s2] door centres along O->L }
 * @returns build-result fields: { solids, boxes, interiorBoxes, lights, navOpen, interior }
 */
export function armsInterior(ctx) {
  const o = { origin: [0, 0], yaw: 0, name: 'arms_interior', surface: 'concrete' };
  const D = createInterior({ ...o, baseY: ctx.baseY, dry: true });
  plan(D, true, ctx);
  const res = D.finish();
  for (const l of res.lights) l.position.y -= ctx.baseY; // parentless lights join arms.js's group (at baseY)
  const W = face(ctx.O, ctx.L);
  const interior = {
    anchor: [-137, -425], radius: 120, show: 40,
    entrances: ctx.doors.map((s) => [...W.P(s, 0), ctx.baseY + 1.5]),
    build: () => {
      const K = createInterior({ ...o, baseY: 0, meshOnly: true, materials: materials() });
      plan(K, false, ctx);
      const { tris } = K.finish();
      const lg = new LatheGeometry(capsuleProfile(40), 48);
      lg.rotateX(TILT); lg.translate(CAP[0], CAP[1], CAP[2]);
      const cm = new Mesh(lg, K.mat('capsule')); cm.name = 'arms_int_capsule';
      K.group.add(cm);
      K.group.userData.tris = tris + lg.index.count / 3;
      K.group.traverse((m) => { if (m.isMesh) m.castShadow = false; }); // the shell shades it; interior meshes in the sun cascades only cost draws outside
      interior.built = K.group;
      return { group: K.group };
    },
  };
  return { solids: res.solids, boxes: res.boxes, interiorBoxes: res.interiorBoxes, lights: res.lights, navOpen: res.navOpen, interior };
}

function plan(K, dry, c) {
  const B = (k) => K.buf(k);
  const box = (x0, z0, x1, z1, y0, y1, op = {}) => K.collide([[x0, z0], [x1, z0], [x1, z1], [x0, z1]], y0, y1, op);
  const fx = (x0, y0, z0, x1, y1, z1, k) => { if (!dry) K.box(B(k), (x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2, x1 - x0, y1 - y0, z1 - z0); };
  const beam = (k, p, q, w) => { if (!dry) K.beam(B(k), p, q, w); };
  const XE = c.KC[0], ZS = c.ZS;
  const W = face(c.O, c.L), N1 = face(c.L, c.K), N2 = face(c.K, c.KC), E = face([XE, ZS], [XE, ZS + 1]), S = face([XE, ZS], [XE - 1, ZS]);
  const ring = (d) => [isect(W, d, S, 0), [XE, ZS], isect(N2, d, E, 0), isect(N1, d, N2, d), isect(W, d, N1, d)];
  const ATRI = ring(0.2), ATRF = ring(-0.06);
  const sWS = sOn(W, ATRI[0]), sN2E = sOn(N2, ATRI[2]), zN = ATRI[2][1];
  const quadOn = (f, s0, s1, d0, d1) => [f.P(s0, d0), f.P(s1, d0), f.P(s1, d1), f.P(s0, d1)];
  const metal = { surface: 'metal' }, fl = { noNav: true, surface: 'concrete' };

  // ---------------------------------------------------------------- floor, deck, skylight
  const SKYR = [[SKY[0], SKY[1]], [SKY[2], SKY[1]], [SKY[2], SKY[3]], [SKY[0], SKY[3]]];
  if (!dry) {
    fillShape(B('floor'), ATRI, [], FL);
    fillShape(B('ceiling'), ATRI, [SKYR], DECK, true);
    const Cg = B('ceiling'); // skylight well
    wq(Cg, SKYR[0], SKYR[1], DECK, ROOF - 0.06, [0, 1]); wq(Cg, SKYR[2], SKYR[3], DECK, ROOF - 0.06, [0, -1]);
    wq(Cg, SKYR[1], SKYR[2], DECK, ROOF - 0.06, [-1, 0]); wq(Cg, SKYR[3], SKYR[0], DECK, ROOF - 0.06, [1, 0]);
    fillShape(B('glass'), SKYR, [], ROOF - 0.08, true);
    for (let x = SKY[0]; x <= SKY[2] + 0.01; x += (SKY[2] - SKY[0]) / 6) beam('steel', [x, ROOF - 0.1, SKY[1]], [x, ROOF - 0.1, SKY[3]], 0.07);
    for (let z = SKY[1]; z <= SKY[3] + 0.01; z += (SKY[3] - SKY[1]) / 5) beam('steel', [SKY[0], ROOF - 0.1, z], [SKY[2], ROOF - 0.1, z], 0.07);
  }
  K.collide(ATRF, -0.3, FL, fl);
  K.collide(ATRF, TOP, ROOF, fl);
  K.trussBay({ x0: -144.8, z0: -431.9, x1: -128.1, z1: -417.5 }, 16.55, { depth: 1.2, spacing: 3, mat: 'steel', member: 0.14 });

  // ---------------------------------------------------------------- glass: west (doors), north; colliders split at the doors
  const doors = c.doors.map((s) => [s - 1.25, s + 1.25]);
  if (!dry) {
    const Gl = B('glass');
    let s = sWS;
    for (const [a, b] of doors) {
      wq(Gl, W.P(s, 0.2), W.P(a, 0.2), FL, TOP, W.n);
      wq(Gl, W.P(a, 0.2), W.P(b, 0.2), FL + 2.5, TOP, W.n);
      s = b;
    }
    wq(Gl, W.P(s, 0.2), W.P(W.L + 1, 0.2), FL, TOP, W.n);
    wq(Gl, N1.P(-1, 0.2), N1.P(N1.L + 1, 0.2), FL, TOP, N1.n);
    wq(Gl, N2.P(-1, 0.2), N2.P(sN2E, 0.2), FL, TOP, N2.n);
  }
  for (const s of c.doors) K.doubleGlassDoors(W.P(s + 1.25, 0.2), W.P(s - 1.25, 0.2), { y0: FL, y1: FL + 2.5, thick: 0.12, frameMat: 'steel' });
  { let s = -0.3;
    for (const [a, b] of doors) { K.collide(quadOn(W, s, a, -0.06, 0.3), 0, ROOF, metal); K.collide(quadOn(W, a, b, -0.06, 0.3), FL + 2.5, ROOF, { ...metal, noNav: true }); s = b; }
    K.collide(quadOn(W, s, W.L + 0.3, -0.06, 0.3), 0, ROOF, metal);
    K.collide(quadOn(N1, -0.3, N1.L + 0.3, -0.06, 0.3), 0, ROOF, metal);
    K.collide(quadOn(N2, -0.3, sN2E + 0.3, -0.06, 0.3), 0, ROOF, metal);
    if (dry) for (const s2 of c.doors) K.navOpen.push([...W.P(s2, -2.5), ...W.P(s2, 3.0), 2]);
  }
  // white ladder trusses standing inside the glass (photos: west + north walls)
  const ladder = (f, s) => {
    const a = f.P(s, 0.35), b = f.P(s, 1.0);
    beam('steel', [a[0], FL, a[1]], [a[0], TOP, a[1]], 0.12); beam('steel', [b[0], FL, b[1]], [b[0], TOP, b[1]], 0.12);
    for (let y = FL + 0.65, k = 0; y < TOP - 0.4; y += 1.3, k++) {
      beam('steel', [a[0], y, a[1]], [b[0], y, b[1]], 0.06);
      const [p, q] = k % 2 ? [a, b] : [b, a];
      if (y + 1.3 < TOP - 0.4) beam('steel', [p[0], y, p[1]], [q[0], y + 1.3, q[1]], 0.045);
    }
    K.collide(quadOn(f, s - 0.08, s + 0.08, 0.3, 1.05), 0, TOP, metal);
  };
  for (const s of [1.53, 7.67, 13.8]) ladder(W, s);
  ladder(N1, 2.93);
  for (const s of [1.54, 4.63, 7.72]) ladder(N2, s);

  // ---------------------------------------------------------------- east: reflective office glazing, spandrels, mullions
  if (!dry) {
    const zA = zN, zS = ZS;
    wq(B('glaze'), [XE, zA], [XE, zS], FL, DECK, [-1, 0]);
    for (const [y0, y1] of [[4.5, 4.95], [8.9, 9.35], [13.3, 13.75]]) wq(B('dark'), [XE - 0.01, zA], [XE - 0.01, zS], y0, y1, [-1, 0]);
    for (let z = zA + 0.75; z < zS - 0.1; z += 1.5) K.box(B('steel'), XE - 0.04, (FL + DECK) / 2, z, 0.08, DECK - FL, 0.06);
    // landing door into the 2nd-floor corridor (decorative): dark frame + leaves
    fx(XE - 0.05, LAND, -430.95, XE - 0.005, LAND + 2.35, -430.85, 'dark'); fx(XE - 0.05, LAND, -429.15, XE - 0.005, LAND + 2.35, -429.05, 'dark');
    fx(XE - 0.05, LAND + 2.25, -430.95, XE - 0.005, LAND + 2.35, -429.05, 'dark');
    wq(B('dark'), [XE - 0.02, -430.85], [XE - 0.02, -429.15], LAND, LAND + 2.25, [-1, 0]);
    fx(XE - 0.08, LAND + 0.95, -430.1, XE - 0.03, LAND + 1.05, -429.9, 'steel');
  }

  // ---------------------------------------------------------------- south: white panel wall, louvre strip, grey vestibule
  if (!dry) {
    wq(B('panel'), [ATRI[0][0], ZS], [XE, ZS], FL, DECK, [0, -1]);
    wq(B('dark'), [-129.1, ZS - 0.01], [-128.4, ZS - 0.01], 1.2, 15.8, [0, -1]);
    for (let y = 1.3; y < 15.75; y += 0.25) K.box(B('steel'), -128.75, y, ZS - 0.06, 0.66, 0.04, 0.09);
  }
  { const x0 = -141.8, x1 = -136.6, zf = -419.8, yt = FL + 3.0, d0 = -139.3, d1 = -137.5;
    if (!dry) {
      const V = B('vest');
      wq(V, [x0, zf], [x0, ZS], FL, yt, [-1, 0]); wq(V, [x1, zf], [x1, ZS], FL, yt, [1, 0]);
      fillShape(V, [[x0, zf], [x1, zf], [x1, ZS], [x0, ZS]], [], yt);
      wq(V, [x0, zf], [-139.8, zf], FL, yt, [0, -1]); wq(V, [-137.0, zf], [x1, zf], FL, yt, [0, -1]);
      wq(V, [-139.8, zf], [-137.0, zf], FL + 2.4, yt, [0, -1]);
      wq(B('lit'), [-139.8, zf + 0.6], [-137.0, zf + 0.6], FL, FL + 2.4, [0, -1]); // lit lobby beyond the glass
      wq(B('ceiling'), [-139.8, zf], [-139.8, zf + 0.6], FL, FL + 2.4, [1, 0]); wq(B('ceiling'), [-137.0, zf], [-137.0, zf + 0.6], FL, FL + 2.4, [-1, 0]);
      wq(B('glass'), [-139.8, zf + 0.04], [-137.0, zf + 0.04], FL, FL + 2.4, [0, -1]);
      for (const x of [-139.8, d0, (d0 + d1) / 2, d1, -137.0]) fx(x - 0.03, FL, zf - 0.02, x + 0.03, FL + 2.4, zf + 0.06, 'steel');
      fx(-139.8, FL + 2.34, zf - 0.02, -137.0, FL + 2.4, zf + 0.06, 'steel'); fx(-139.8, FL, zf - 0.02, -137.0, FL + 0.08, zf + 0.06, 'steel');
      for (const x of [(d0 + d1) / 2 - 0.18, (d0 + d1) / 2 + 0.18]) fx(x - 0.015, FL + 0.8, zf - 0.08, x + 0.015, FL + 1.7, zf - 0.04, 'steel'); // pulls
      fx(-139.05, FL + 2.52, zf - 0.07, -138.65, FL + 2.7, zf - 0.01, 'exit');
    }
    box(x0, zf, x1, ZS, 0, yt, { surface: 'metal' });
  }

  // ---------------------------------------------------------------- bench by the west glass, plaque stand
  fx(-143.9, FL + 0.4, -421.4, -143.4, FL + 0.46, -419.6, 'wood');
  for (const z of [-421.2, -419.8]) fx(-143.85, FL, z - 0.03, -143.45, FL + 0.4, z + 0.03, 'steel');
  box(-143.9, -421.4, -143.4, -419.6, 0, FL + 0.46, { surface: 'wood', noNav: true });
  fx(-140.85, FL, -421.25, -140.75, FL + 1.0, -421.15, 'dark');
  if (!dry) K.box(B('dark'), -140.8, FL + 1.05, -421.2, 0.5, 0.03, 0.36, 0);
  fx(-141.0, FL, -421.4, -140.6, FL + 0.03, -421.0, 'dark');
  box(-141.0, -421.4, -140.6, -421.0, 0, FL + 1.07, { surface: 'metal', noNav: true });

  // ---------------------------------------------------------------- open stair (thin treads, open risers) to the NE landing
  const yU = (z) => Math.min(LAND + 0.06, FL + SH + ((ZB - z) / TR) * SH + 0.06); // stringer top line (tread nosings + 0.06)
  const z22 = ZB - (NST - 1) * TR;
  for (let i = 0; i < NST; i++) {
    const top = FL + (i + 1) * SH, zA = ZB - i * TR, zB = zA - TR;
    fx(SX0 + 0.02, top - 0.06, zB, SX1 - 0.02, top, zA + 0.03, 'floor');
    box(SX0, zB, SX1, zA, top - Math.min(0.3, SH + 0.1), top, { surface: 'concrete', noNav: true });
    box(-130.12, zB, -130.02, zA, top, top + 1.0, { surface: 'metal', noNav: true });
  }
  if (!dry) {
    const Dk = B('dark'), zf0 = ZB - (0.42 - (FL + SH + 0.06 - FL)) / SH * TR;
    for (const x of [SX0 - 0.01, SX1 + 0.01]) {
      poly2(Dk, [[x, FL, ZB], [x, yU(ZB), ZB], [x, LAND + 0.06, z22], [x, LAND + 0.06 - 0.42, z22], [x, FL, zf0]]);
      poly2(Dk, [[x, LAND + 0.06 - 0.42, z22], [x, LAND + 0.06, z22], [x, LAND + 0.06, ZT], [x, LAND + 0.06 - 0.42, ZT]]);
    }
    const gx = -130.07; // glass guard on the open (west) side + handrail; wall handrail on the east
    poly2(B('glass'), [[gx, yU(ZB), ZB], [gx, LAND + 0.06, z22], [gx, LAND + 1.0, z22], [gx, yU(ZB) + 0.94, ZB]]);
    poly2(B('glass'), [[gx, LAND + 0.06, z22], [gx, LAND + 0.06, ZT], [gx, LAND + 1.0, ZT], [gx, LAND + 1.0, z22]]);
    beam('steel', [gx, yU(ZB) + 1.0, ZB], [gx, LAND + 1.06, z22], 0.05); beam('steel', [gx, LAND + 1.06, z22], [gx, LAND + 1.06, ZT], 0.05);
    beam('steel', [-128.12, yU(ZB) + 0.9, ZB], [-128.12, LAND + 0.96, z22], 0.04);
  }
  K.slab({ x0: LX0, z0: LZ0, x1: XE, z1: ZT }, LAND, { thick: 0.35, mat: 'floor', soffit: 'ceiling', edge: 'steel' });
  K.railing([LX0, ZT], [LX0, LZ0], { y0: LAND, glass: true, mat: 'steel' });
  K.railing([LX0, ZT], [SX0, ZT], { y0: LAND, glass: true, mat: 'steel' });
  for (const z of [-428.45, -431.6]) K.column(-131.55, z, { r: 0.15, seg: 12, y0: 0, y1: LAND - 0.35, mat: 'steel', surface: 'metal' });

  // ---------------------------------------------------------------- capsule cables (the CM mesh is added in build())
  for (let k = 0; k < 4; k++) {
    const a = Math.PI / 4 + (k * Math.PI) / 2, p = capPt(Math.sin(a) * 1.62, 0.5, Math.cos(a) * 1.62);
    beam('dark', p, [CAP[0] + Math.sin(a) * 2.6, 16.5, CAP[2] + Math.cos(a) * 2.6], 0.025);
  }

  // ---------------------------------------------------------------- downlights (landing soffit, deck rim), lights (8), pools
  if (!dry) {
    const Lt = B('light'), disc = (x, z, y, r = 0.13) => { for (let i = 0; i < 8; i++) { const a0 = (i / 8) * Math.PI * 2, a1 = ((i + 1) / 8) * Math.PI * 2; Lt.tri([x, y, z], [x + Math.sin(a0) * r, y, z + Math.cos(a0) * r], [x + Math.sin(a1) * r, y, z + Math.cos(a1) * r], [0, 0], [0, 0], [0, 0]); } };
    for (const x of [-131.0, -129.6]) for (const z of [-431.2, -429.9, -428.8]) disc(x, z, LAND - 0.356);
    for (let x = -143.5; x < -128.5; x += 2.5) for (const z of [-430.9, -419.0]) if (x < -131.5 || z > -425) disc(x, z, DECK - 0.006, 0.16);
    for (const z of [-428.5, -426, -423.5, -421]) disc(-133.0, z, DECK - 0.006, 0.16);
    disc(-138.4, -419.0, FL + 2.99);
  }
  const lt = (x, y, z, i, d, col = 0xfff2e2) => K.light(x, y, z, { intensity: i, distance: d, color: col, decay: 1.6 });
  lt(-137.6, 12.5, -424.6, 30, 24);
  lt(-143, 14, -429, 20, 22); lt(-143, 14, -420, 20, 22); lt(-132, 14, -429, 20, 22); lt(-132, 14, -420, 20, 22);
  lt(-130, 3.9, -430, 8, 8); lt(-139.2, 2.8, -419.0, 10, 8); lt(-130, 7.5, -430, 12, 12);
  for (const [x, z, r] of [[-137.6, -424.6, 4.5], [-142.5, -428.5, 3], [-142.5, -420.5, 3], [-133, -421, 3], [-130.4, -430.1, 2.2], [-139, -418.9, 2]]) K.lightPool(x, z, r, { y: FL + 0.012, intensity: 0.2 });
  K.lightPool(-129.9, -430.1, 1.6, { y: LAND + 0.012, intensity: 0.18 });

  // ---------------------------------------------------------------- camera containment, nav
  K.interior({ x0: -145.2, z0: -425, x1: XE, z1: ZS }, 0, ROOF);
  K.interior({ x0: -146.0, z0: -432.4, x1: XE, z1: -425 }, 0, ROOF);
  if (dry) K.navOpen.push([-144, -425, -131, -425, 12]);
}
