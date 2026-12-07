// Class of 1950 Lecture Hall: walk-in curved U-concourse + tiered Lecture Hall 224 (474 seats) + upper lobby (team alt/academic-eng).
// Lazy interior (hifi/hotspots.js "Lazy interiors": colliders eager, meshes lazy). cl50Interior(ctx) runs plan() once on a DRY
// interior kit (colliders, interiorBoxes, navOpen, light descriptors) and returns build(), which re-runs plan() on a MESH-ONLY
// kit with the real materials the first time the camera comes near. plan() is deterministic.
// Frame: kit origin [0, 0], yaw 0 (local = world x/z), baseY 0 (cl50.js module ground). +z is south, the colonnade faces south.
// Spaces (reference/hifi-v2/interiors/cl50/lobby-notes.md, plan-cl50-exits.png, local-cl50-lecture-hall-224.jpg,
// docs/alt/academic-eng/interiors.md):
//  - the curved concourse (1H02) behind the recessed ground storefront: SW + SE lobbies inside the two glass door banks, a row of
//    round columns on the colonnade's pier lines, offices 121/125/129 between the door banks, and the two side corridors running
//    north along the hall to its lower front doors (dark wood pairs in the splayed front walls);
//  - Lecture Hall 224: stage + lectern + demo bench at the north wall, chalkboards and a screen, 14 tiered rows in the centre and
//    8 in each side block (474 blue seats behind long walnut desks, kit seatRows), split-face tan CMU walls with the galaxy /
//    Earth / shuttle panels, a proscenium soffit and a coffered ceiling with downlights;
//  - two stairs at the SW / SE corridor ends up to the 2nd-floor lobby behind the curved bronze curtain wall, which opens into
//    the top rear doors of the hall.
import { Path, Shape, ShapeGeometry, Vector2, MeshStandardMaterial } from 'three';
import { createInterior, runPlan } from './interior-kit.js';
import { std, tex, rng } from './common.js';
import { clearArchGlassMaterial } from './glass.js';
import { canvasTex } from './g7-extras-kit.js';

// heights (module ground 0; FL clears the memorial-mall pad, which lifts the terrain 0.28 m over the module base in the
// west half): concourse floor + ceiling, exterior arcade soffit, upper lobby floor + ceiling, stage soffit, hall
// ceiling, roof top (cl50.js Y_COP0)
const FL = 0.34, CC = 3.7, SOFF = 4.0, UP = 4.6, UC = 7.9, SOFT = 7.8, HC = 9.4, TOP = 10.45;
// radii about the colonnade centre O: ground storefront (cl50.js R - D_GF), its inner face, office front, upper glass
const RG = 42.4, RI = 42.08, RO = 38.2, RU = 45.2, RUC = 45.15;
const XWI = -105.0, XEI = -62.5; // inner faces of the exterior side walls (XW -105.3, XE -62.2)
const TREAD = 1.05, RISE = 0.345, Z0 = 95.9; // seat tiers: first row front edge

// ---------------------------------------------------------------- materials (build only: no textures load before)
function cmuTex() { // split-face tan block, 0.4 x 0.2 m, running bond; canvas = 0.8 x 0.8 m
  return canvasTex(256, 256, (g, w, h) => {
    const R = rng(1950);
    g.fillStyle = '#8c8475'; g.fillRect(0, 0, w, h);
    for (let r = 0; r < 4; r++) {
      const off = (r % 2) * 64;
      for (let k = -1; k < 3; k++) {
        const x = k * 128 + off, y = r * 64, l = 168 + R() * 22;
        g.fillStyle = `rgb(${l | 0},${(l - 8) | 0},${(l - 26) | 0})`; g.fillRect(x + 2, y + 2, 124, 60);
      }
    }
    for (let i = 0; i < 9000; i++) { // split-face grain
      const x = R() * w, y = R() * h, a = R();
      g.fillStyle = a < 0.5 ? `rgba(70,60,45,${0.1 + R() * 0.15})` : `rgba(255,248,230,${0.08 + R() * 0.14})`;
      g.fillRect(x, y, 1 + R() * 2.5, 1 + R() * 2);
    }
    g.fillStyle = 'rgba(0,0,0,0.18)'; for (let r = 0; r < 4; r++) g.fillRect(0, r * 64 + 61, w, 2);
  });
}
function spaceTex() { // three framed panels, left to right: spiral galaxy, Earth from orbit, the Space Shuttle over the Earth limb
  return canvasTex(1024, 288, (g, w, h) => {
    const R = rng(224), pw = w / 3;
    const stars = (x0, n) => { for (let i = 0; i < n; i++) { g.fillStyle = `rgba(255,255,255,${0.3 + R() * 0.7})`; g.fillRect(x0 + R() * pw, R() * h, R() < 0.9 ? 1 : 2, R() < 0.9 ? 1 : 2); } };
    for (let p = 0; p < 3; p++) { g.fillStyle = '#04060c'; g.fillRect(p * pw, 0, pw, h); stars(p * pw, 260); }
    // galaxy
    { const cx = pw * 0.5, cy = h * 0.5;
      const gr = g.createRadialGradient(cx, cy, 2, cx, cy, 70); gr.addColorStop(0, 'rgba(255,240,205,1)'); gr.addColorStop(0.3, 'rgba(230,190,140,0.55)'); gr.addColorStop(1, 'rgba(60,70,140,0)');
      g.fillStyle = gr; g.fillRect(0, 0, pw, h);
      for (let arm = 0; arm < 2; arm++) for (let i = 0; i < 1600; i++) {
        const t = R() * 4.2, a = t * 1.25 + arm * Math.PI, rr = 10 + t * 26 + (R() - 0.5) * 14;
        const x = cx + Math.cos(a) * rr * 1.25, y = cy + Math.sin(a) * rr * 0.62;
        g.fillStyle = R() < 0.25 ? `rgba(255,170,190,${0.4 + R() * 0.4})` : `rgba(170,200,255,${0.25 + R() * 0.5})`;
        g.fillRect(x, y, 1.5, 1.5);
      } }
    // Earth
    { const cx = pw * 1.5, cy = h * 0.52, r = 112;
      const gr = g.createRadialGradient(cx - 35, cy - 35, 10, cx, cy, r); gr.addColorStop(0, '#5aa0e6'); gr.addColorStop(0.75, '#1d4f9a'); gr.addColorStop(1, '#0b2147');
      g.save(); g.beginPath(); g.arc(cx, cy, r, 0, Math.PI * 2); g.fillStyle = gr; g.fill(); g.clip();
      for (let i = 0; i < 14; i++) { g.fillStyle = R() < 0.6 ? '#4f7a3a' : '#9b8758'; g.beginPath(); g.ellipse(cx - 70 + R() * 140, cy - 70 + R() * 140, 12 + R() * 30, 8 + R() * 18, R() * 3, 0, Math.PI * 2); g.fill(); }
      g.strokeStyle = 'rgba(255,255,255,0.75)'; g.lineCap = 'round';
      for (let i = 0; i < 22; i++) { g.lineWidth = 2 + R() * 6; g.beginPath(); const y = cy - r + R() * 2 * r, x = cx - r + R() * r; g.moveTo(x, y); g.quadraticCurveTo(x + 40 + R() * 40, y - 20 + R() * 40, x + 90 + R() * 80, y + (R() - 0.5) * 30); g.stroke(); }
      g.restore();
      g.strokeStyle = 'rgba(120,180,255,0.6)'; g.lineWidth = 4; g.beginPath(); g.arc(cx, cy, r + 2, 0, Math.PI * 2); g.stroke(); }
    // shuttle over the limb
    { const x0 = pw * 2;
      const gr = g.createRadialGradient(x0 + pw / 2, h + 520, 520, x0 + pw / 2, h + 520, 600); gr.addColorStop(0, '#2f6fc0'); gr.addColorStop(0.9, '#9cc8ff'); gr.addColorStop(1, 'rgba(10,20,40,0)');
      g.fillStyle = gr; g.fillRect(x0, 0, pw, h);
      g.save(); g.translate(x0 + pw * 0.5, h * 0.42); g.rotate(-0.35);
      g.fillStyle = '#f2f2ee'; g.beginPath(); g.moveTo(-95, -12); g.lineTo(70, -12); g.quadraticCurveTo(100, 0, 70, 12); g.lineTo(-95, 12); g.closePath(); g.fill();
      g.beginPath(); g.moveTo(-60, 10); g.lineTo(30, 10); g.lineTo(-40, 55); g.lineTo(-80, 55); g.closePath(); g.fill();
      g.beginPath(); g.moveTo(-60, -10); g.lineTo(30, -10); g.lineTo(-40, -55); g.lineTo(-80, -55); g.closePath(); g.fill();
      g.fillStyle = '#26282c'; g.fillRect(-98, -9, 8, 18); g.beginPath(); g.moveTo(-90, -12); g.lineTo(-70, -12); g.lineTo(-92, -42); g.closePath(); g.fill();
      g.fillRect(-55, -7, 80, 14); g.fillStyle = '#d8d8d2'; g.fillRect(-50, -6, 70, 12); g.restore(); }
    // brushed aluminium frames
    g.strokeStyle = '#a9adb2'; g.lineWidth = 8; for (let p = 0; p < 3; p++) g.strokeRect(p * pw + 4, 4, pw - 8, h - 8);
  }, { repeat: false });
}
function floorTex() { // sealed concrete: faint trowel mottle, canvas = 3 x 3 m (cheap: ~260 soft blobs)
  return canvasTex(256, 256, (g, w, h) => {
    const R = rng(51);
    g.fillStyle = '#e2e2e2'; g.fillRect(0, 0, w, h);
    for (let i = 0; i < 260; i++) {
      const x = R() * w, y = R() * h, r = 8 + R() * 34, l = R() < 0.5 ? 175 : 245;
      g.fillStyle = `rgba(${l},${l},${l},${0.05 + R() * 0.06})`;
      for (const [ox, oy] of [[0, 0], [w, 0], [-w, 0], [0, h], [0, -h]]) { g.beginPath(); g.ellipse(x + ox, y + oy, r, r * (0.5 + R() * 0.5), R() * 3, 0, Math.PI * 2); g.fill(); }
    }
  });
}
// wayfinding + slide atlas (1024 x 512): title plaque, two hanging corridor signs, an exit sign, room plaques, the screen slide
const SIGN = {
  title: [0, 0, 1024, 128], sw: [0, 128, 512, 256], se: [512, 128, 1024, 256], exit: [0, 256, 512, 384],
  r121: [0, 384, 128, 512], r125: [128, 384, 256, 512], r129: [256, 384, 384, 512], r224: [384, 384, 512, 512], slide: [512, 256, 1024, 512],
};
function signTex() {
  return canvasTex(1024, 512, (g) => {
    const txt = (s, x, y, px, col = '#f4f1ea', al = 'center', wt = 600) => { g.font = `${wt} ${px}px Helvetica, Arial, sans-serif`; g.fillStyle = col; g.textAlign = al; g.textBaseline = 'middle'; g.fillText(s, x, y); };
    // title plaque: brushed bronze, cream letters
    g.fillStyle = '#4a3a2c'; g.fillRect(0, 0, 1024, 128); g.fillStyle = '#6a5440'; g.fillRect(6, 6, 1012, 116); g.fillStyle = '#4a3a2c'; g.fillRect(12, 12, 1000, 104);
    txt('CLASS OF 1950 LECTURE HALL', 512, 66, 62, '#efe2c4', 'center', 500);
    // hanging signs: charcoal, white text, Purdue gold arrows
    for (const [x0, l, r] of [[0, '\u25C0  STAIRS', 'HALL 224  \u25B2'], [512, 'HALL 224  \u25B2', 'STAIRS  \u25B6']]) {
      g.fillStyle = '#26292e'; g.fillRect(x0, 128, 512, 128); g.fillStyle = '#cfb991'; g.fillRect(x0, 236, 512, 8);
      txt(l, x0 + 22, 186, 34, '#ffffff', 'left'); txt(r, x0 + 490, 186, 34, '#ffffff', 'right');
    }
    g.fillStyle = '#26292e'; g.fillRect(0, 256, 512, 128); g.fillStyle = '#cfb991'; g.fillRect(0, 364, 512, 8);
    txt('\u25B2  EXIT  \u00B7  ROOMS 121\u2013129', 256, 314, 40, '#ffffff');
    // room plaques
    [['121', 0], ['125', 128], ['129', 256], ['224', 384]].forEach(([n, x0]) => { g.fillStyle = '#26292e'; g.fillRect(x0, 384, 128, 128); g.fillStyle = '#cfb991'; g.fillRect(x0 + 10, 492, 108, 6); txt(n, x0 + 64, 440, 54, '#ffffff', 'center', 700); });
    // slide: title slide on the projection screen
    { const gr = g.createLinearGradient(0, 256, 0, 512); gr.addColorStop(0, '#f6f7f9'); gr.addColorStop(1, '#dfe4ea'); g.fillStyle = gr; g.fillRect(512, 256, 512, 256);
      g.fillStyle = '#000000'; g.fillRect(512, 256, 512, 38); g.fillStyle = '#cfb991'; g.fillRect(512, 294, 512, 6);
      txt('PURDUE UNIVERSITY', 532, 276, 20, '#cfb991', 'left', 700);
      txt('PHYS 17200', 768, 352, 44, '#1d1f24', 'center', 700); txt('Modern Mechanics', 768, 398, 30, '#30343b', 'center', 400);
      txt('Lecture 14: Angular Momentum', 768, 446, 22, '#4b525c', 'center', 400); }
  }, { repeat: false });
}
// world: each canvas painted once (interior.warm paints them one per slice while the camera approaches)
const TEXW = [floorTex, spaceTex, signTex];
const TEXC = new Map(), tx = (f) => { if (!TEXC.has(f)) TEXC.set(f, f()); return TEXC.get(f); };
function materials() {
  const rep = (t, k) => { t.repeat.set(k, k); return t; };
  const fl = rep(tx(floorTex), 1 / 3), sp = tx(spaceTex), sg = tx(signTex);
  const bm = rep(tex('walk/walc/brick-hifi.jpg'), 1 / 2.438), bn = rep(tex('walk/walc/brick-n.jpg', { srgb: false }), 1 / 2.438);
  return {
    floor: std({ map: fl, color: 0xdcc6a2, roughness: 0.3, envMapIntensity: 0.4, emissive: 0x20170c }), // concourse + upper lobby: sealed light-taupe concrete
    hfloor: std({ map: fl, color: 0xcdb48a, roughness: 0.22, envMapIntensity: 0.6, emissive: 0x18130b }), // hall: smooth tan sealed concrete (the photo)
    brick: std({ map: bm, normalMap: bn, color: 0xf2d6c8, roughness: 0.9, emissive: 0x1e140f }),
    sign: std({ map: sg, emissiveMap: sg, emissive: 0xffffff, emissiveIntensity: 0.35, roughness: 0.5 }),
    desk: std({ map: rep(tex('hotspots/academic-eng/walnut.jpg'), 0.9), color: 0x8e5236, roughness: 0.62, envMapIntensity: 0.35, emissive: 0x140804 }),
    cmu: std({ map: rep(cmuTex(), 1 / 0.8), color: 0xf2e9d8, roughness: 0.95, emissive: 0x15120d }),
    plaster: std({ color: 0xf0e4d0, roughness: 0.92, emissive: 0x2c261d }),
    ceiling: std({ color: 0xf8f0e2, roughness: 0.95, emissive: 0x5a4c3c }),
    cceil: std({ color: 0xfaf0e0, roughness: 0.95, emissive: 0x8c7658 }), // concourse + upper lobby ceilings: warm bounce from the cans
    trim: std({ color: 0xb4ab9b, roughness: 0.8 }),
    walnut: std({ map: rep(tex('hotspots/academic-eng/walnut.jpg'), 0.9), color: 0xc29a7c, roughness: 0.5 }),
    wood: std({ color: 0x4a3324, roughness: 0.55 }),
    fabric: std({ color: 0x1a2440, roughness: 0.9 }),
    steel: std({ color: 0xb8bcc0, roughness: 0.35, metalness: 0.8 }),
    bronze: std({ color: 0x3a2e25, roughness: 0.38, metalness: 0.58 }),
    dark: std({ color: 0x2a2c30, roughness: 0.7 }),
    board: std({ color: 0x2b3a33, roughness: 0.85 }),
    screen: std({ color: 0xe6e6e2, roughness: 0.9, emissive: 0x3c3c3a }),
    space: std({ map: sp, roughness: 0.6, emissive: 0xffffff, emissiveMap: sp, emissiveIntensity: 0.3 }),
    light: new MeshStandardMaterial({ name: 'cl50_downlight', color: 0xffffff, emissive: 0xfff3e0, emissiveIntensity: 2.0, roughness: 0.4 }),
    glass: clearArchGlassMaterial({ name: 'cl50_clear_glass' }),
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
/** vertical quad a->b ([x,z]) from y0 to y1, uv metres */
const vq = (B, a, b, y0, y1) => { const L = Math.hypot(b[0] - a[0], b[1] - a[1]); B.q([a[0], y0, a[1]], [b[0], y0, b[1]], [b[0], y1, b[1]], [a[0], y1, a[1]], 1, 1, [[0, y0], [L, y0], [L, y1], [0, y1]]); };
/** vertical strip along a polyline */
const vstrip = (B, pts, y0, y1) => { let s = 0; for (let i = 0; i + 1 < pts.length; i++) { const a = pts[i], b = pts[i + 1], L = Math.hypot(b[0] - a[0], b[1] - a[1]); B.q([a[0], y0, a[1]], [b[0], y0, b[1]], [b[0], y1, b[1]], [a[0], y1, a[1]], 1, 1, [[s, y0], [s + L, y0], [s + L, y1], [s, y1]]); s += L; } };
const inPoly = (x, z, poly) => { let c = false; for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) { const [xi, zi] = poly[i], [xj, zj] = poly[j]; if ((zi > z) !== (zj > z) && x < ((xj - xi) * (z - zi)) / (zj - zi) + xi) c = !c; } return c; };

/**
 * @param ctx { O: colonnade centre, thA, thB: ground wall ends (rad, at r RG), n: its segment count, doors: [[th0, th1]] door ranges }
 * @returns build-result fields: { solids, boxes, interiorBoxes, lights, navOpen, interior, seats }
 */
export function cl50Interior(ctx) {
  const o = { baseY: 0, origin: [0, 0], yaw: 0, name: 'cl50_interior', surface: 'concrete' };
  const D = createInterior({ ...o, dry: true });
  const seats = runPlan(plan(D, true, ctx)); // world: unsliced (colliders now)
  let warmM = null, building = null;
  const res = D.finish();
  const ap = (th, r) => [ctx.O[0] + r * Math.sin(th), ctx.O[1] + r * Math.cos(th)];
  const interior = {
    anchor: [-84, 106], radius: 120, show: 40,
    entrances: [[...ap(-0.253, RG - 0.6), 1.2], [...ap(0.1914, RG - 0.6), 1.2]],
    // world: canvases one per slice, then the materials, while approaching; the build in ~6 ms slices, once (re-entry: same promise)
    warm: [...TEXW.map((f) => () => tx(f)), () => { warmM ??= materials(); }],
    build: () => (building ??= (async () => {
      const K = createInterior({ ...o, meshOnly: true, materials: warmM ?? materials() });
      warmM = null; await runPlan(plan(K, false, ctx), 6);
      const { tris } = K.finish();
      K.group.userData.tris = tris;
      K.group.traverse((m) => { if (m.isMesh) { m.castShadow = false; m.receiveShadow = false; } }); // no sun shadow inside (collider-only shell) // the shell shades it; interior meshes in the sun cascades only cost draws outside
      interior.built = K.group;
      return { group: K.group };
    })()),
  };
  return { solids: res.solids, boxes: res.boxes, interiorBoxes: res.interiorBoxes, lights: res.lights, navOpen: res.navOpen, interior, seats };
}

function* plan(K, dry, c) { // world: a generator (yields between sections), so the mesh pass is built ~6 ms a frame
  const B = (k) => K.buf(k);
  const box = (x0, z0, x1, z1, y0, y1, op = {}) => K.collide([[x0, z0], [x1, z0], [x1, z1], [x0, z1]], y0, y1, op);
  const ap = (th, r) => [c.O[0] + r * Math.sin(th), c.O[1] + r * Math.cos(th)];
  // atlas quad (SIGN rect) on a vertical face a->b ([x,z]; a on the viewer's left), y0..y1
  const signQ = (a, b, y0, y1, [px0, py0, px1, py1]) => { if (dry) return; const u0 = px0 / 1024, u1 = px1 / 1024, vt = 1 - py0 / 512, vb = 1 - py1 / 512;
    B('sign').q([a[0], y0, a[1]], [b[0], y0, b[1]], [b[0], y1, b[1]], [a[0], y1, a[1]], 1, 1, [[u0, vb], [u1, vb], [u1, vt], [u0, vt]]); };
  const thX = (x, r) => Math.asin((x - c.O[0]) / r);
  const arcT = (r, t0, t1, n) => Array.from({ length: n + 1 }, (_, i) => ap(t0 + ((t1 - t0) * i) / n, r));
  const W = { surface: 'concrete', noProxy: true }, WP = { surface: 'concrete' }, fl = { noNav: true, surface: 'concrete' };
  const fx = (x0, y0, z0, x1, y1, z1, k) => { if (!dry) K.box(B(k), (x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2, x1 - x0, y1 - y0, z1 - z0); };

  // ground storefront segments (same split as cl50.js nearKit): door banks W + E, offices between them
  const segs = [];
  for (let i = 0; i < c.n; i++) {
    const ta = c.thA + ((c.thB - c.thA) * i) / c.n, tb = c.thA + ((c.thB - c.thA) * (i + 1)) / c.n, tm = (ta + tb) / 2;
    segs.push({ ta, tb, tm, door: c.doors.some(([d0, d1]) => tm > d0 && tm < d1) });
  }
  const dW = segs.filter((s) => s.door && s.tm < 0), dE = segs.filter((s) => s.door && s.tm > 0);
  const tOW = dW[dW.length - 1].tb, tOE = dE[0].ta; // office block between the door banks
  const tWi = thX(XWI, RI), tEi = thX(XEI, RI), zWi = ap(tWi, RI)[1], zEi = ap(tEi, RI)[1];

  // ---------------------------------------------------------------- concourse floor + ceiling (U round the hall), colliders
  const ground = (notch) => [
    [XWI, 95.8], [-97.0, 95.8], [-98.7, 99.1], [-98.7, 110.9], [-70.7, 110.9], [-70.7, 99.1], [-76.0, 95.8], [XEI, 95.8],
    ...(notch ? [[XEI, 103.8], [-64.3, 103.8], [-64.3, 110.9], [XEI, 110.9]] : []),
    ...arcT(RI, tEi, tOE, 10), ...arcT(RO, tOE, tOW, 8), ...arcT(RI, tOW, tWi, 10),
    ...(notch ? [[XWI, 110.9], [-103.2, 110.9], [-103.2, 103.8], [XWI, 103.8]] : []),
  ];
  const CEILG = ground(true);
  const HALLF = [[-96.85, 91], [-76.15, 91], [-76.15, 95.8], [-70.85, 99.1], [-70.85, 110.75], [-98.55, 110.75], [-98.55, 99.1], [-96.85, 95.8]];
  if (!dry) {
    fillShape(B('floor'), ground(false), [], FL);
    fillShape(B('hfloor'), HALLF, [], FL);
    fillShape(B('cceil'), CEILG, [], CC, true);
  }
  K.collide([[XWI - 0.3, 95.5], [XEI + 0.3, 95.5], ...arcT(RG, thX(XEI + 0.3, RG), thX(XWI - 0.3, RG), 16)], -0.3, FL, fl);
  box(-97, 91, -76, 95.5, -0.3, FL, fl);

  yield;
  // ---------------------------------------------------------------- curved storefront wall: inner faces, glass door banks
  for (const s of segs) {
    if (s.tm > tOW && s.tm < tOE) continue; // the offices' own colliders
    const a = ap(s.ta, RI), b = ap(s.tb, RI);
    if (!s.door) {
      if (!dry) vq(B('brick'), a, b, FL, CC);
      K.collide([a, b, ap(s.tb, RG + 0.02), ap(s.ta, RG + 0.02)], 0, SOFF, WP);
      continue;
    }
    // chord frame of the exterior opening (cl50.js: u 0.05..L-0.05, v 0.03..3.45, reveal depth 0.32)
    const A = ap(s.ta, RG), Bp = ap(s.tb, RG), L = Math.hypot(Bp[0] - A[0], Bp[1] - A[1]), t = [Math.cos(s.tm), -Math.sin(s.tm)], n = [Math.sin(s.tm), Math.cos(s.tm)];
    const P = (u, d) => [A[0] + t[0] * u + n[0] * d, A[1] + t[1] * u + n[1] * d];
    if (!dry) {
      const Pl = B('plaster');
      vq(Pl, P(0, -0.32), P(L, -0.32), 3.45, CC); vq(Pl, P(0, -0.32), P(0.05, -0.32), FL, 3.45); vq(Pl, P(L - 0.05, -0.32), P(L, -0.32), FL, 3.45);
      vq(B('glass'), P(0.05, -0.3), P(L - 0.05, -0.3), 2.56, 3.45); // clear transom (the opaque parallax pane is in cl50.js's veil)
      const th = [P(0.05, -0.32), P(L - 0.05, -0.32), P(L - 0.05, 0), P(0.05, 0)]; // threshold at floor level
      vq(B('floor'), P(0.05, 0), P(L - 0.05, 0), 0, FL); // threshold riser up from the plaza paving
      B('floor').q([th[0][0], FL, th[0][1]], [th[1][0], FL, th[1][1]], [th[2][0], FL, th[2][1]], [th[3][0], FL, th[3][1]], 1, 1, th.map((p) => [p[0], p[1]]));
    }
    K.doubleGlassDoors(P(0.08, -0.2), P(L - 0.08, -0.2), { y0: FL, y1: 2.5, thick: 0.12, frameMat: 'bronze' });
    K.collide([P(0, -0.32), P(L, -0.32), P(L, 0.02), P(0, 0.02)], 2.5, SOFF, W);
    if (dry) K.navOpen.push([...ap(s.tm, 44), ...ap(s.tm, 40), 1.3]);
  }

  yield;
  // ---------------------------------------------------------------- offices 121 / 125 / 129 between the door banks
  { const front = arcT(RO, tOW, tOE, 8);
    if (!dry) {
      vstrip(B('brick'), front, FL, CC);
      vq(B('brick'), ap(tOW, RO), ap(tOW, RI), FL, CC); vq(B('brick'), ap(tOE, RO), ap(tOE, RI), FL, CC);
      for (let k = 0; k < 3; k++) { // closed wood doors + a dark frame + a room plaque on the latch side
        const tm = tOW + ((tOE - tOW) * (k + 0.5)) / 3, d = 0.5 / RO;
        vq(B('dark'), ap(tm - d - 0.04 / RO, RO - 0.015), ap(tm + d + 0.04 / RO, RO - 0.015), FL, FL + 2.22);
        vq(B('wood'), ap(tm - d, RO - 0.025), ap(tm + d, RO - 0.025), FL, FL + 2.15);
        const tp = tm - d - 0.4 / RO, w = 0.13 / RO; // viewer (in the concourse, facing out) has -th on the right
        signQ(ap(tp + w, RO - 0.03), ap(tp - w, RO - 0.03), FL + 1.38, FL + 1.64, SIGN[['r129', 'r125', 'r121'][k]]);
      }
    }
    for (let i = 0; i < 8; i++) { const t0 = tOW + ((tOE - tOW) * i) / 8, t1 = tOW + ((tOE - tOW) * (i + 1)) / 8; K.collide([ap(t0, RO), ap(t1, RO), ap(t1, RG + 0.02), ap(t0, RG + 0.02)], 0, SOFF, WP); }
  }

  yield;
  // ---------------------------------------------------------------- columns on the colonnade pier lines (SW + SE lobbies)
  { const a0 = -0.46443, st = 0.102371; // cl50.js pier angles
    for (const k of [1, 2, 7, 8]) { const [x, z] = ap(a0 + k * st, 39.6); K.column(x, z, { r: 0.3, seg: 16, y0: FL, y1: CC, mat: 'plaster', surface: 'concrete' }); fx(x - 0.36, CC - 0.12, z - 0.36, x + 0.36, CC, z + 0.36, 'trim'); }
  }

  yield;
  // ---------------------------------------------------------------- perimeter + corridor walls, stair wells, colliders
  if (!dry) {
    const Pl = B('brick');
    for (const [x, zg] of [[XWI, zWi], [XEI, zEi]]) {
      vq(Pl, [x, 95.8], [x, 103.8], FL, CC); vq(Pl, [x, 103.8], [x, 110.9], FL, UC);
      vq(Pl, [x, 110.9], [x, zg], FL, CC); vq(Pl, [x, 110.9], [x, ap(thX(x, RU), RU)[1]], UP, UC);
    }
    vq(Pl, [XWI, 95.8], [-97.0, 95.8], FL, CC); vq(Pl, [-76.0, 95.8], [XEI, 95.8], FL, CC);
    for (const [xw, xo] of [[-103.2, XWI], [-64.3, XEI]]) {
      vq(Pl, [xw, 103.8], [xw, 110.9], CC, UC); vq(Pl, [xo, 103.8], [xw, 103.8], CC, UC);
      fillShape(B('ceiling'), [[xo, 103.8], [xw, 103.8], [xw, 110.9], [xo, 110.9]], [], UC, true);
    }
    vq(Pl, [-103.2, 110.9], [-98.7, 110.9], UP, UC); vq(Pl, [-70.7, 110.9], [-64.3, 110.9], UP, UC);
    // skirting along the concourse walls
    vq(B('dark'), [XWI + 0.01, 95.8], [XWI + 0.01, 103.8], FL, FL + 0.1); vq(B('dark'), [XEI - 0.01, 95.8], [XEI - 0.01, 103.8], FL, FL + 0.1);
  }
  box(XWI - 0.3, 95.5, XWI, 118.2, 0, TOP, WP); box(XEI, 95.5, XEI + 0.3, 118.2, 0, TOP, WP); // exterior side walls
  box(XWI - 0.3, 95.5, -97.0, 95.8, 0, TOP, WP); box(-76.0, 95.5, XEI + 0.3, 95.8, 0, TOP, WP); // corridor N walls (wings beyond)
  // closed mass over the corridors (2nd-floor rooms), the stair wells' tops, the wedges over the splayed hall walls
  box(XWI - 0.3, 95.5, -98.7, 103.8, CC, TOP, WP); box(-103.2, 103.8, -98.7, 110.9, CC, TOP, WP); box(XWI - 0.3, 103.8, -103.2, 110.9, UC, TOP, WP);
  box(-70.7, 95.5, XEI + 0.3, 103.8, CC, TOP, WP); box(-70.7, 103.8, -64.3, 110.9, CC, TOP, WP); box(-64.3, 103.8, XEI + 0.3, 110.9, UC, TOP, WP);
  K.collide([[-98.7, 95.5], [-96.9, 95.5], [-98.7, 99.1]], CC, TOP, { ...WP, noNav: true });
  K.collide([[-76.1, 95.5], [-70.7, 95.5], [-70.7, 99.1]], CC, TOP, { ...WP, noNav: true });
  // stage house + backstage (the rear block)
  box(-97, 86, -76, 91, 0, TOP, WP); box(-97, 91, -96.7, 95.8, 0, TOP, WP); box(-76.3, 91, -76, 95.8, 0, TOP, WP);
  box(-98.7, 91, -70.7, 110.9, HC, TOP, WP); // hall roof

  yield;
  // ---------------------------------------------------------------- stairs to the upper lobby
  const st = { width: 1.6, tread: 0.3, maxStep: 0.21, mat: 'trim', riserMat: 'plaster', stringerMat: 'plaster', railMat: 'steel', surface: 'concrete' };
  K.stairs({ ...st, x: -104.2, z: 104.3, dir: 0, y0: FL, rise: UP - FL });
  K.stairs({ ...st, x: -63.3, z: 104.3, dir: 0, y0: FL, rise: UP - FL });

  yield;
  // ---------------------------------------------------------------- upper lobby behind the curtain wall
  const tWu = thX(XWI, RU), tEu = thX(XEI, RU);
  const UPR = [[XWI, 110.9], [XEI, 110.9], ...arcT(RU, tEu, tWu, 18)];
  if (!dry) {
    fillShape(B('floor'), UPR, [], UP); fillShape(B('cceil'), UPR, [], UC, true);
    const G = arcT(RU, tWu, tEu, 18);
    vstrip(B('glass'), G, 4.82, UC); vstrip(B('bronze'), G, UP, 4.82);
  }
  { const P = [[XWI, 110.9], [XEI, 110.9], ...arcT(RUC, thX(XEI, RUC), thX(XWI, RUC), 18)];
    K.collide(P, SOFF, UP, fl); K.collide(P, UC, TOP, WP); }
  for (const th of [-0.27, 0, 0.27]) { // benches along the glass
    const [x, z] = ap(th, 43.7), t = [Math.cos(th), -Math.sin(th)], n = [Math.sin(th), Math.cos(th)], hl = 1.2, hd = 0.25;
    const q = [[x - t[0] * hl - n[0] * hd, z - t[1] * hl - n[1] * hd], [x + t[0] * hl - n[0] * hd, z + t[1] * hl - n[1] * hd], [x + t[0] * hl + n[0] * hd, z + t[1] * hl + n[1] * hd], [x - t[0] * hl + n[0] * hd, z - t[1] * hl + n[1] * hd]];
    if (!dry) {
      K.box(B('walnut'), x, UP + 0.42, z, 2.4, 0.06, 0.5, Math.atan2(t[0], t[1]) - Math.PI / 2);
      for (const s of [-0.95, 0.95]) K.box(B('steel'), x + t[0] * s, UP + 0.2, z + t[1] * s, 0.06, 0.4, 0.42, Math.atan2(t[0], t[1]) - Math.PI / 2);
    }
    K.collide(q, UP, UP + 0.45, { surface: 'wood', noNav: true });
  }

  yield;
  // ---------------------------------------------------------------- Lecture Hall 224: walls (CMU), front doors, rear doors
  const hw = { y0: FL, y1: HC, thick: 0.3, mat: 'cmu', revealMat: 'trim', caps: false, surface: 'concrete' };
  const DW = [[-96.85, 95.8], [-98.55, 99.1]], DE = [[-76.15, 95.8], [-70.85, 99.1]], RW = [[-98.7, 110.75], [-70.7, 110.75]];
  K.wallWithOpenings(DW[0], DW[1], { ...hw, doors: [{ width: 1.8, y0: FL, y1: FL + 2.4 }] });
  K.wallWithOpenings(DE[0], DE[1], { ...hw, doors: [{ width: 1.8, y0: FL, y1: FL + 2.4 }] });
  K.wallWithOpenings([-98.55, 99.1], [-98.55, 110.75], hw);
  K.wallWithOpenings([-70.85, 99.1], [-70.85, 110.75], hw);
  K.wallWithOpenings(RW[0], RW[1], { ...hw, doors: [{ u: 98.7 - 92.75, width: 1.3, y0: UP, y1: UP + 2.3 }, { u: 98.7 - 76.65, width: 1.3, y0: UP, y1: UP + 2.3 }] });
  // dark wood leaves standing open (perpendicular to the wall, on side sg of a->b), dark frames, door thresholds
  const leaves = (a, b, u, wd, y0, y1, sg) => {
    if (dry) return;
    const L = Math.hypot(b[0] - a[0], b[1] - a[1]), ux = (b[0] - a[0]) / L, uz = (b[1] - a[1]) / L, nx = -uz * sg, nz = ux * sg, lw = wd / 2 - 0.02;
    const ry = Math.atan2(nx, nz) - Math.PI / 2, ryw = Math.atan2(ux, uz) - Math.PI / 2;
    for (const e of [-1, 1]) {
      const j = [a[0] + ux * (u + (e * wd) / 2), a[1] + uz * (u + (e * wd) / 2)], cx = j[0] + nx * (0.15 + lw / 2) - ux * e * 0.03, cz = j[1] + nz * (0.15 + lw / 2) - uz * e * 0.03;
      K.box(B('wood'), cx, (y0 + y1) / 2, cz, lw, y1 - y0 - 0.02, 0.05, ry);
      const f = [j[0] + nx * 0.16 + ux * e * 0.04, j[1] + nz * 0.16 + uz * e * 0.04];
      K.box(B('dark'), f[0], (y0 + y1) / 2, f[1], 0.08, y1 - y0, 0.04, ryw);
    }
    const m = [a[0] + ux * u, a[1] + uz * u];
    K.box(B('dark'), m[0] + nx * 0.16, y1 + 0.04, m[1] + nz * 0.16, wd + 0.16, 0.08, 0.04, ryw);
    K.box(B('floor'), m[0], y0 + 0.002, m[1], wd, 0.004, 0.3, ryw);
  };
  { const LD = Math.hypot(DW[1][0] - DW[0][0], DW[1][1] - DW[0][1]), LE = Math.hypot(DE[1][0] - DE[0][0], DE[1][1] - DE[0][1]);
    leaves(DW[0], DW[1], LD / 2, 1.8, FL, FL + 2.4, 1); leaves(DE[0], DE[1], LE / 2, 1.8, FL, FL + 2.4, -1);
    leaves(RW[0], RW[1], 98.7 - 92.75, 1.3, UP, UP + 2.3, 1); leaves(RW[0], RW[1], 98.7 - 76.65, 1.3, UP, UP + 2.3, 1); }

  yield;
  // ---------------------------------------------------------------- stage, front wall (boards + screen), proscenium soffit
  fx(-96.7, FL, 91, -76.3, FL + 0.2, 93, 'wood');
  box(-96.7, 91, -76.3, 93, FL, FL + 0.2, { surface: 'wood', noNav: true });
  if (!dry) {
    vq(B('cmu'), [-96.7, 91.0], [-76.3, 91.0], FL, SOFT); vq(B('cmu'), [-96.7, 91], [-96.7, 95.87], FL, SOFT); vq(B('cmu'), [-76.3, 91], [-76.3, 95.93], FL, SOFT);
    vq(B('dark'), [-95.6, 91.012], [-77.4, 91.012], 1.12, 2.62); vq(B('board'), [-95.5, 91.02], [-77.5, 91.02], 1.2, 2.55);
    vq(B('steel'), [-95.5, 91.03], [-77.5, 91.03], 1.12, 1.18);
    vq(B('dark'), [-91.6, 91.012], [-81.4, 91.012], 3.05, 3.15); vq(B('screen'), [-91.5, 91.02], [-81.5, 91.02], 3.15, 7.2);
    signQ([-90.6, 91.03], [-82.4, 91.03], 3.55, 6.8, SIGN.slide); // the projected slide (viewer faces -z: +x on the right)
    fx(-91.65, 7.2, 90.98, -81.35, 7.42, 91.25, 'dark'); // roller-screen housing
    const SOFP = [[-96.7, 91], [-76.3, 91], [-76.3, 95.93], [-75.15, 96.6], [-97.1, 96.6], [-96.72, 95.87]];
    fillShape(B('plaster'), SOFP, [], SOFT, true); vq(B('plaster'), [-97.1, 96.6], [-75.15, 96.6], SOFT, HC);
  }
  // lectern + demo bench on the stage
  // lectern: walnut body, sloped-reading-top stand-in (dark cap), a monitor on an arm, a gooseneck mic
  fx(-88.75, FL + 0.2, 91.95, -87.75, FL + 1.3, 92.65, 'desk'); fx(-88.82, FL + 1.3, 91.9, -87.68, FL + 1.35, 92.72, 'dark');
  fx(-88.8, FL + 0.2, 92.63, -87.7, FL + 0.32, 92.7, 'dark');
  fx(-88.62, FL + 1.35, 92.08, -88.56, FL + 1.52, 92.14, 'dark'); fx(-88.9, FL + 1.52, 92.06, -88.28, FL + 1.9, 92.1, 'dark');
  fx(-87.98, FL + 1.35, 92.5, -87.95, FL + 1.75, 92.53, 'steel');
  box(-88.82, 91.9, -87.68, 92.72, FL + 0.2, FL + 1.35, { surface: 'wood', noNav: true });
  fx(-84.6, FL + 0.2, 91.55, -80.4, FL + 1.1, 92.35, 'walnut'); fx(-84.65, FL + 1.1, 91.5, -80.35, FL + 1.14, 92.4, 'dark');
  box(-84.65, 91.5, -80.35, 92.4, FL + 0.2, FL + 1.14, { surface: 'wood', noNav: true });

  yield;
  // ---------------------------------------------------------------- seating: 14 centre rows + 8 per side block (474), walnut desks
  const sr = { dir: '+z', tread: TREAD, rise: RISE, pitch: 0.55, mat: 'hfloor', riserMat: 'trim', seatMat: 'fabric', frameMat: 'desk' };
  const ySide = FL + 6 * RISE, zSide = Z0 + 6 * TREAD, zBack = Z0 + 14 * TREAD;
  const cR = K.seatRows({ x0: -93.3, z0: Z0, x1: -76.1, z1: zBack }, { ...sr, rows: 14, y0: FL, aisles: [0.55, 16.65], aisle: 1.1 });
  yield; // world: the three blocks in separate slices
  const wR = K.seatRows({ x0: -98.4, z0: zSide, x1: -93.3, z1: zBack }, { ...sr, rows: 8, y0: ySide, aisles: [0.8], aisle: 1.6 });
  yield;
  const eR = K.seatRows({ x0: -76.1, z0: zSide, x1: -71.0, z1: zBack }, { ...sr, rows: 8, y0: ySide, aisles: [5.1 - 0.8], aisle: 1.6 });
  for (const [x0, x1] of [[-98.4, -93.3], [-76.1, -71.0]]) { // raised bases under the side blocks
    fx(x0, FL, zSide, x1, ySide - 0.02, zBack, 'trim'); fx(x0, ySide - 0.02, zSide, x1, ySide, zBack, 'hfloor');
    box(x0, zSide, x1, zBack, FL, ySide, { surface: 'concrete' });
  }
  if (!dry) {
    // continuous tablet desk per row: 0.05 slab over the kit's modesty panel + a 0.12 front lip (one 'desk' mesh with the panels)
    const desk = (x0, x1, i, y0) => { const d0 = Z0 + i * TREAD, top = y0 + i * RISE, Dk = B('desk');
      K.box(Dk, (x0 + x1) / 2, top + 0.825, d0 + 0.17, x1 - x0 + 0.04, 0.05, 0.46); K.box(Dk, (x0 + x1) / 2, top + 0.76, d0 - 0.045, x1 - x0 + 0.04, 0.12, 0.03); };
    for (let i = 0; i < 14; i++) desk(-92.2, -77.2, i, FL);
    for (let i = 6; i < 14; i++) { desk(-96.8, -93.3, i, FL); desk(-76.1, -72.6, i, FL); }
  }

  yield;
  // ---------------------------------------------------------------- hall ceiling: coffer + downlights; space panels on the E wall
  const HCP = [[-97.1, 96.6], [-75.15, 96.6], [-71.0, 99.23], [-71.0, 110.6], [-98.4, 110.6], [-98.4, 99.17]];
  const COF = [[-94.5, 99.6], [-75.0, 99.6], [-75.0, 109.4], [-94.5, 109.4]];
  if (!dry) {
    fillShape(B('ceiling'), HCP, [COF], HC - 0.5, true); fillShape(B('ceiling'), COF, [], HC, true);
    vstrip(B('plaster'), [...COF, COF[0]], HC - 0.5, HC);
    const Lt = B('light'), disc = (x, z, y, r = 0.14) => { for (let i = 0; i < 8; i++) { const a1 = (i / 8) * Math.PI * 2, a0 = ((i + 1) / 8) * Math.PI * 2; Lt.tri([x, y, z], [x + Math.sin(a0) * r, y, z + Math.cos(a0) * r], [x + Math.sin(a1) * r, y, z + Math.cos(a1) * r], [0, 0], [0, 0], [0, 0]); } };
    // rows of recessed cans: a 1.6 m grid in the coffer, a ring of them round it on the lower ceiling
    for (let x = -97.3; x < -71.2; x += 1.6) for (let z = 97.3; z < 110.4; z += 1.6) {
      if (!inPoly(x, z, HCP)) continue;
      const inC = x > -94.3 && x < -75.2 && z > 99.8 && z < 109.2, nearC = x > -94.9 && x < -74.6 && z > 99.2 && z < 109.8;
      if (inC) disc(x, z, HC - 0.006, 0.16); else if (!nearC) disc(x, z, HC - 0.506, 0.16);
    }
    for (let x = -95.4; x < -77; x += 2.3) { disc(x, 93.3, SOFT - 0.006); disc(x, 95.4, SOFT - 0.006); }
    // concourse + upper lobby downlights
    for (let x = -104.2; x < -63; x += 1.8) for (let z = 96.9; z < 118.6; z += 1.8) {
      if (inPoly(x, z, CEILG) && inPoly(x + 0.5, z + 0.5, CEILG) && inPoly(x - 0.5, z - 0.5, CEILG)) disc(x, z, CC - 0.006, 0.12);
      if (z > 111.6 && inPoly(x, z, UPR) && inPoly(x + 0.6, z + 0.6, UPR) && inPoly(x - 0.6, z + 0.6, UPR)) disc(x, z, UC - 0.006, 0.12);
    }
    // galaxy / Earth / shuttle panels (atlas thirds) high on the front of the E wall (the photo, taken from the front-east corner
    // looking SSW: the panel wall is on its left, the big galaxy nearest the front, the Earth beside it, the shuttle lower down);
    // u runs towards +z as seen from the hall
    const Sp = B('space'), xe = -71.03;
    [[99.4, 102.0, 5.6, 7.8], [102.4, 104.0, 6.2, 7.55], [104.2, 106.2, 4.75, 6.45]].forEach(([za, zb, y0, y1], k) => {
      Sp.q([xe, y0, za], [xe, y0, zb], [xe, y1, zb], [xe, y1, za], 1, 1, [[k / 3, 0], [(k + 1) / 3, 0], [(k + 1) / 3, 1], [k / 3, 1]]);
      fx(xe + 0.015, y0 - 0.06, za - 0.06, xe + 0.025, y1 + 0.06, zb + 0.06, 'dark'); // standoff backer reveal
    });
    // wayfinding: title over the hall's rear wall (concourse side), hanging corridor signs at the lobby ends, exit signs back
    signQ([-88.6, 110.93], [-80.6, 110.93], 2.45, 3.45, SIGN.title);
    for (const [x, kS] of [[-101.2, 'sw'], [-67.6, 'se']]) {
      const z = 113.0, hw = 1.2;
      fx(x - hw, 2.78, z - 0.03, x + hw, 3.4, z + 0.03, 'dark');
      signQ([x - hw, z + 0.035], [x + hw, z + 0.035], 2.8, 3.38, SIGN[kS]); // seen from the lobby (facing -z)
      signQ([x + hw, z - 0.035], [x - hw, z - 0.035], 2.8, 3.38, SIGN.exit); // seen from the corridor (facing +z)
      for (const s of [-0.9, 0.9]) fx(x + s - 0.008, 3.4, z - 0.008, x + s + 0.008, CC, z + 0.008, 'steel');
    }
    // hall front doors: a 224 plaque on the corridor face beside each door pair
    { const pl = (a, b, sg) => { const L = Math.hypot(b[0] - a[0], b[1] - a[1]), ux = (b[0] - a[0]) / L, uz = (b[1] - a[1]) / L, nx = -uz * sg, nz = ux * sg, u = L / 2 + 1.25;
        const c0 = [a[0] + ux * u + nx * 0.17, a[1] + uz * u + nz * 0.17], e = sg > 0 ? 1 : -1;
        signQ([c0[0] - ux * 0.13 * e, c0[1] - uz * 0.13 * e], [c0[0] + ux * 0.13 * e, c0[1] + uz * 0.13 * e], FL + 1.38, FL + 1.64, SIGN.r224); };
      pl(DW[0], DW[1], 1); pl(DE[0], DE[1], -1); }
  }

  yield;
  // ---------------------------------------------------------------- corridor benches
  for (const [x0, x1, z0, z1] of [[-104.95, -104.45, 97.0, 99.4], [-63.05, -62.55, 97.0, 99.4]]) {
    fx(x0, FL + 0.4, z0, x1, FL + 0.46, z1, 'walnut'); fx(x0 + 0.05, FL, z0 + 0.1, x1 - 0.05, FL + 0.4, z0 + 0.16, 'steel'); fx(x0 + 0.05, FL, z1 - 0.16, x1 - 0.05, FL + 0.4, z1 - 0.1, 'steel');
    box(x0, z0, x1, z1, FL, FL + 0.46, { surface: 'wood', noNav: true });
  }

  yield;
  // ---------------------------------------------------------------- lights (8) + fake fill pools
  const lt = (x, y, z, i, d, color = 0xfff2e2) => K.light(x, y, z, { intensity: i, distance: d, color, decay: 1.6 });
  lt(-90.5, HC - 1.3, 100.0, 24, 20); lt(-78.8, HC - 1.3, 100.0, 24, 20); lt(-84.6, HC - 1.3, 107.0, 26, 22);
  lt(-86.5, SOFT - 0.8, 94.4, 18, 14);
  const WARM = 0xffdcb2; // concourse + upper lobby: warm 3000 K cans
  lt(-95.2, CC - 0.4, 113.8, 16, 14, WARM); lt(-74.4, CC - 0.4, 114.0, 16, 14, WARM);
  lt(-94.5, UC - 0.5, 114.6, 15, 15, WARM); lt(-74.5, UC - 0.5, 114.6, 15, 15, WARM);
  for (const [x, z, r] of [[-101.85, 98.6, 2.6], [-101.85, 103.6, 2.6], [-66.85, 98.6, 2.6], [-66.85, 103.6, 2.6], [-84.6, 113.0, 3.0], [-90.6, 112.8, 2.2], [-78.6, 112.8, 2.2], [-100.6, 111.9, 2.0], [-68.4, 111.9, 2.0]]) K.lightPool(x, z, r, { y: FL + 0.012, intensity: 0.26, color: WARM });
  for (const x of [-100, -91, -84, -77, -68]) K.lightPool(x, 113.4, 2.6, { y: UP + 0.012, intensity: 0.22, color: WARM });
  for (const x of [-92.5, -86.5, -80.5]) K.lightPool(x, 94.4, 2.2, { y: FL + 0.012, intensity: 0.2, sz: 0.6 }); // cans over the front floor

  yield;
  // ---------------------------------------------------------------- camera containment boxes, nav
  K.interior({ x0: -98.7, z0: 91, x1: -70.7, z1: 110.9 }, 0, HC);
  K.interior({ x0: XWI, z0: 95.8, x1: -98.7, z1: 113 }, 0, CC); K.interior({ x0: -70.7, z0: 95.8, x1: XEI, z1: 113 }, 0, CC);
  K.interior({ x0: XWI, z0: 103.8, x1: -103.2, z1: 110.9 }, CC, UC); K.interior({ x0: -64.3, z0: 103.8, x1: XEI, z1: 110.9 }, CC, UC);
  K.interior({ x0: XWI, z0: 110.9, x1: XEI, z1: 114.5 }, 0, CC); K.interior({ x0: -98, z0: 114.5, x1: -70, z1: 116.1 }, 0, CC);
  K.interior({ x0: -93, z0: 116.1, x1: -75, z1: 117.6 }, 0, CC); K.interior({ x0: -89, z0: 117.6, x1: -79, z1: 118.3 }, 0, CC);
  K.interior({ x0: XWI, z0: 110.9, x1: XEI, z1: 116.3 }, SOFF, UC); K.interior({ x0: -100, z0: 116.3, x1: -67, z1: 118.6 }, SOFF, UC);
  K.interior({ x0: -92, z0: 118.6, x1: -75, z1: 120.9 }, SOFF, UC);
  if (dry) {
    K.navOpen.push([-101.85, 96.6, -101.85, 112, 3.6], [-66.6, 96.6, -66.6, 112, 3.6], [-101.85, 112.2, -66.6, 112.2, 1.8], [-95, 94.4, -78, 94.4, 2.4]);
    K.navDisc(-95, 114, 2.4); K.navDisc(-74.4, 114.2, 2.4);
  }
  return cR.seats + wR.seats + eR.seats;
}
