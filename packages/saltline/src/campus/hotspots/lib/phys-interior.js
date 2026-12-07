// Physics Building (phys.js): walk-in ground floor behind the SE-wing door (bay 7): the entrance stair hall, the first-floor
// corridor and the two tiered lecture halls off it. Built from the official Purdue floor plan (1st floor) plus the
// registrar's seating charts for the two halls. Layout and tags are in reference/hifi-v2/interiors/phys/layout-spec.md.
// Lazy interior (hifi/hotspots.js "Lazy interiors": colliders eager, meshes lazy): physInterior() runs plan() once on a DRY kit
// (colliders, interiorBoxes, navOpen, light descriptors) and returns build(), which re-runs plan() on a MESH-ONLY kit, a few ms
// a frame, the first time the camera comes near. plan() is deterministic (seeded rng only).
// Frame: kit origin (0, 0), yaw so that local x = s and local z = t of the st frame (lib/alt-academic-eng-phys-kit.js W(s, t)),
// baseY 0. phys.js cuts the rooms out of its HR / LOW solids (physCut) and hides the bronze door texture (its veil) while the
// interior is shown.
//
// Plan (st metres; walls on their centre lines):
//   stair hall: s 155.88 (inner face of the SE wall, 156.0) .. 164.5, t 234.65 .. 239.1. Exterior door t 235.75 .. 237.55
//     (the model's bay-7 doorway; the plan opening is t 235.8 .. 238.5), window above it. Up flight 1 (5 risers) s 157.0 .. 158.4,
//     mid landing to 161.3 (the double doors on its SE side lead DN to the ground floor: closed here), up flight 2 (5 risers)
//     to 162.7, upper landing to the corridor wall.
//   corridor: s 164.5 .. 167.6 (clear 164.65 .. 167.33), t 213 .. 249. Room doors on the SE side (closed), hall doors on
//     the NW side (open). Its ends (a cross corridor and a stair to the SW, a corridor to the NE) are closed double doors.
//   halls HS (SW, t 214.8 .. 230.5) and HN (NE, t 231.9 .. 247.2): back wall s 167.6 (0.55 thick, a chase), front wall s 187.2 with
//     chamfered front corners, 14 tiered rows A..N (row A front edge s 182.2, 0.83 pitch), blocks of 5 | 11 | 5 seats with
//     two aisles, the outer block's rows G..K left open (wheelchair spaces), a back cross-aisle with one (HS) or two (HN)
//     risers up from the door landings (plan "UP" marks).
// Heights (INFERRED; the plan gives no levels): door and stair hall at grade (0.04, the plan's exterior steps are omitted),
// first floor 1.75 (10 risers), corridor ceiling 4.95, stair-hall ceiling 6.4 (the window over the door lights it), hall pits
// at grade, back cross-aisles 1.92 (HS) and 2.09 (HN), rows rising evenly between, hall ceilings 7.6 (LOW roof 8.3).
import { Color, MeshStandardMaterial, RepeatWrapping } from 'three';
import { createInterior, runPlan } from './interior-kit.js';
import { std, tex, rng } from './common.js';
import { canvasTex } from './g7-extras-kit.js';
import { U, V } from './alt-academic-eng-phys-kit.js';

// ---------------------------------------------------------------- constants (local x = s, z = t)
const FL0 = 0.04, FL1 = 1.75, NR = 10, RH = (FL1 - FL0) / NR, TREAD = 0.28, LAND = FL0 + (NR / 2) * RH;
// stair hall
const AX0 = 155.88, AXF = 156.0, AX1 = 164.5, AZ0 = 234.65, AZ1 = 239.1, AC = 236.65, ACE = 6.4;
const F1X = 157.0, F1E = F1X + (NR / 2) * TREAD, F2X = 161.3, F2E = F2X + (NR / 2) * TREAD;
const DOOR = [235.75, 237.55]; // exterior doorway (phys.js doorway(): c +- 0.9, 2.9 high)
// corridor
const CX0 = 164.5, CX1 = 167.6, CXF0 = 164.65, CXF1 = 167.325, CZ0 = 213, CZ1 = 249, CCE = 4.95;
// halls
const HX0 = CX1, HXF = 167.875, HXR = 182.2, HX1 = 187.2, HXF1 = 187.05, ROWT = 0.83, ROWS = 14, FLP = 0.04, HCE = 7.6;
const BACK = HXR - ROWS * ROWT; // back edge of row N
const HS = {
  key: 'sw', zo: 214.8, zi: 230.5, chamO: [[184.46, 214.8], [187.2, 217.75]], chamI: [[187.2, 228.24], [182.55, 230.5]],
  sec: [[214.925, 218.27, 5, true], [219.49, 226.31, 11, false], [227.54, 230.375, 5, false]], // [t0, t1, seats, outer block]
  aisles: [[218.27, 219.49], [226.31, 227.54]], doors: [220.3, 229.55], YN: FL1 + 0.17,
  zones: [[214.925, 227.7, FL1 + 0.17], [227.7, 230.375, FL1]], // back cross-aisle levels (plan: one riser at t 227.7)
};
const HN = {
  key: 'ne', zo: 247.2, zi: 231.9, chamO: [[187.2, 244.5], [182.55, 247.2]], chamI: [[182.55, 231.9], [187.2, 234.0]],
  sec: [[232.025, 234.9, 5, false], [236.1, 242.9, 11, false], [243.97, 247.075, 5, true]],
  aisles: [[234.9, 236.1], [242.9, 243.97]], doors: [233.1, 245.98], YN: FL1 + 0.34,
  zones: [[232.025, 234.3, FL1], [234.3, 234.9, FL1 + 0.17], [234.9, 244.15, FL1 + 0.34], [244.15, 244.8, FL1 + 0.17], [244.8, 247.075, FL1]],
};
const GAP = [6, 10]; // rows G..K of the outer block: open (wheelchair spaces, plan + seating charts)

/** the rooms cut out of phys.js's solids: a coarse rectangle (corridor + both halls) and the stair-hall keyhole (st) */
export const PHYS_CUT = { x0: CX0, x1: HX1, z0: CZ0, z1: CZ1, door: DOOR, hall: [AX0, AX1, AZ0, AZ1] };

const UV01 = [[0, 0], [1, 0], [1, 1], [0, 1]];
const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const crs = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
/** quad with an outward normal (flips the winding when needed) */
const qn = (B, a, b, c, d, n, uvs) => {
  if (dot(crs(sub(b, a), sub(c, a)), n) >= 0) B.q(a, b, c, d, 1, 1, uvs);
  else B.q(a, d, c, b, 1, 1, uvs && [uvs[0], uvs[3], uvs[2], uvs[1]]);
};

// ---------------------------------------------------------------- materials (lazy: made in build())
function chalkTex() { // two sliding boards' worth of green slate with chalk work (1024 x 512)
  return canvasTex(1024, 512, (g, w, h) => {
    const R = rng(172);
    g.fillStyle = '#2c4536'; g.fillRect(0, 0, w, h);
    for (let i = 0; i < 260; i++) { // eraser smudges
      g.fillStyle = `rgba(200,215,205,${0.02 + R() * 0.04})`;
      g.beginPath(); g.ellipse(R() * w, R() * h, 30 + R() * 90, 8 + R() * 22, R() * 0.5 - 0.25, 0, Math.PI * 2); g.fill();
    }
    g.fillStyle = 'rgba(238,240,232,0.85)'; g.strokeStyle = 'rgba(238,240,232,0.8)'; g.lineWidth = 3;
    g.font = 'italic 40px serif';
    const lines = [
      [40, 70, 'F = dp/dt'], [40, 130, 'p = \u03b3mv'], [40, 190, 'E = \u03b3mc\u00b2'], [300, 70, '\u0394K = W = \u222b F\u00b7dr'],
      [300, 130, 'U = -GMm/r'], [300, 190, 'v = \u221a(GM/r)'], [560, 70, 'E = (1/4\u03c0\u03b5\u2080) q/r\u00b2'], [560, 130, '\u2207\u00b7E = \u03c1/\u03b5\u2080'],
      [40, 330, '\u03c9 = \u221a(k/m)'], [40, 390, 'x(t) = A cos(\u03c9t + \u03c6)'], [560, 330, '\u0394V = -\u222b E\u00b7dl'], [560, 390, 'B = \u03bc\u2080I / 2\u03c0r'],
    ];
    for (const [x, y, t] of lines) g.fillText(t, x, y);
    // a spring-mass sketch and a field-line sketch
    g.beginPath(); g.moveTo(330, 270); for (let i = 0; i < 12; i++) g.lineTo(350 + i * 12, 270 + (i % 2 ? -14 : 14)); g.lineTo(510, 270); g.stroke();
    g.strokeRect(510, 248, 44, 44); g.beginPath(); g.moveTo(320, 240); g.lineTo(320, 300); g.stroke();
    g.beginPath(); g.arc(880, 300, 10, 0, Math.PI * 2); g.stroke();
    for (let k = 0; k < 8; k++) { const a = (k / 8) * Math.PI * 2; g.beginPath(); g.moveTo(880 + Math.cos(a) * 16, 300 + Math.sin(a) * 16); g.lineTo(880 + Math.cos(a) * 70, 300 + Math.sin(a) * 70); g.stroke(); }
    g.fillStyle = 'rgba(240,226,140,0.8)'; g.font = 'italic 34px serif'; g.fillText('r\u0302', 950, 250);
    g.fillStyle = 'rgba(0,0,0,0.25)'; g.fillRect(0, h / 2 - 3, w, 6); // the joint between the two boards
  }, { repeat: false });
}
function screenTex() { // the projected slide (1024 x 576): a dipole's field lines
  return canvasTex(1024, 576, (g, w, h) => {
    g.fillStyle = '#f4f2ec'; g.fillRect(0, 0, w, h);
    g.fillStyle = '#c4a46a'; g.fillRect(0, 0, w, 14); // gold rule
    g.fillStyle = '#1d1d1f'; g.font = 'bold 54px sans-serif'; g.fillText('Electric field of a dipole', 60, 96);
    g.font = '30px sans-serif'; g.fillStyle = '#3a3a3e';
    g.fillText('superposition: E = E\u208a + E\u208b', 60, 160); g.fillText('far away: |E| \u221d 1 / r\u00b3', 60, 206);
    const cx = 700, cy = 360, d = 70;
    g.strokeStyle = '#2b5c9a'; g.lineWidth = 3;
    for (let k = 1; k <= 5; k++) for (const sy of [-1, 1]) {
      g.beginPath(); g.moveTo(cx - d, cy);
      g.bezierCurveTo(cx - d - 20 * k, cy + sy * 50 * k, cx + d + 20 * k, cy + sy * 50 * k, cx + d, cy); g.stroke();
    }
    for (const [x, c, s] of [[cx - d, '#c0392b', '+'], [cx + d, '#2c3e50', '\u2212']]) {
      g.fillStyle = c; g.beginPath(); g.arc(x, cy, 22, 0, Math.PI * 2); g.fill();
      g.fillStyle = '#fff'; g.font = 'bold 32px sans-serif'; g.fillText(s, x - 10, cy + 11);
    }
  }, { repeat: false });
}

function materials(chalk, scr) {
  const rep = (t, k) => { t.wrapS = t.wrapT = RepeatWrapping; t.repeat.set(k, k); return t; };
  const M = {
    wall: std({ color: 0xe6dfcc, roughness: 0.9 }),
    hall: std({ color: 0xd9cdb4, roughness: 0.92 }),
    trim: std({ color: 0xb9ae98, roughness: 0.8 }),
    floor: std({ map: rep(tex('hotspots/academic-eng/terrazzo.jpg'), 0.3), color: 0xe9e2d4, roughness: 0.45 }),
    carpet: std({ map: rep(tex('hotspots/academic-eng/carpet-blue.jpg'), 0.6), color: 0x8a8f9c, roughness: 0.98 }),
    ceiling: std({ color: 0xf0eee6, roughness: 0.95 }),
    wood: std({ map: rep(tex('hotspots/academic-eng/walnut.jpg'), 0.5), color: 0xc8a888, roughness: 0.6 }),
    dark: std({ color: 0x2b2a28, roughness: 0.6, metalness: 0.3 }),
    bronze: std({ color: 0x5a4632, roughness: 0.4, metalness: 0.6 }),
    fabric: std({ color: 0x3c4658, roughness: 0.95 }),
    chalk: std({ map: chalk, roughness: 0.95 }),
    screen: new MeshStandardMaterial({ map: scr, emissive: new Color(0xffffff), emissiveMap: scr, emissiveIntensity: 0.55, roughness: 0.9 }),
  };
  for (const [k, m] of Object.entries(M)) { m.name = `phys_int_${k}`; m.userData.interior = true; }
  return M;
}

/** @returns build-result fields: { solids, boxes, interiorBoxes, lights, navOpen, interior } */
export function physInterior() {
  const o = { origin: [0, 0], yaw: Math.atan2(V[0], U[0]), name: 'phys_interior', surface: 'concrete', baseY: 0 };
  const D = createInterior({ ...o, dry: true });
  runPlan(plan(D));
  const res = D.finish();
  let building = null;
  const interior = {
    anchor: D.toW(174, 231), radius: 120, show: 25, see: 60,
    entrances: [[...D.toW(155.4, AC), 1.5]],
    build: () => {
      if (building) return building;
      building = (async () => {
        // one canvas per frame: painting both boards and the materials in the caller's frame was a ~17 ms build slice
        await frame();
        const chalk = chalkTex();
        await frame();
        const scr = screenTex();
        await frame();
        const M = materials(chalk, scr);
        await frame();
        const K = createInterior({ ...o, meshOnly: true, materials: M });
        await runPlan(plan(K), 4);
        const { tris } = K.finish();
        K.group.userData.tris = tris;
        interior.built = K.group;
        return { group: K.group };
      })();
      return building;
    },
  };
  return { solids: res.solids, boxes: res.boxes, interiorBoxes: res.interiorBoxes, lights: res.lights, navOpen: res.navOpen, interior };
}

const frame = () => new Promise((ok) => (typeof requestAnimationFrame === 'function' ? requestAnimationFrame(() => ok()) : setTimeout(ok, 16)));

// ---------------------------------------------------------------- plan
function* plan(K) {
  const B = (k) => K.buf(k);
  const hit = (x0, z0, x1, z1, y0, y1, op = {}) => K.collide([[x0, z0], [x1, z0], [x1, z1], [x0, z1]], y0, y1, { surface: 'concrete', ...op });
  const fx = (k, x0, y0, z0, x1, y1, z1) => K.box(B(k), (x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2, Math.abs(x1 - x0), Math.abs(y1 - y0), Math.abs(z1 - z0));
  const nf = { noNav: true };
  /** closed door on a wall face: centre p [x, z] on the face, n the face normal (into the room), width w, sill y0, height h */
  const shutDoor = (p, n, w, y0, h = 2.2, mat = 'wood') => {
    const t = [-n[1], n[0]], ry = Math.atan2(t[0], t[1]) - Math.PI / 2;
    const at = (u, o) => [p[0] + t[0] * u + n[0] * o, p[1] + t[1] * u + n[1] * o];
    let c = at(0, 0.03); K.box(B(mat), c[0], y0 + h / 2, c[1], w, h, 0.05, ry);
    for (const s of [-1, 1]) { c = at(s * (w / 2 + 0.05), 0.04); K.box(B('dark'), c[0], y0 + (h + 0.08) / 2, c[1], 0.1, h + 0.08, 0.07, ry); }
    c = at(0, 0.04); K.box(B('dark'), c[0], y0 + h + 0.04, c[1], w + 0.2, 0.08, 0.07, ry);
    if (w > 1.3) { c = at(0, 0.065); K.box(B('dark'), c[0], y0 + h / 2, c[1], 0.02, h, 0.02, ry); } // meeting stile of a pair
    for (const s of w > 1.3 ? [-1, 1] : [1]) { c = at(s * (w > 1.3 ? 0.12 : w / 2 - 0.12), 0.08); K.box(B('metal'), c[0], y0 + 1.02, c[1], 0.03, 0.03, 0.14, ry); }
  };

  // ================================================================ stair hall
  // SE wall inner leaf: the doorway (open) and the window over it
  K.wallWithOpenings([AX0, AZ0], [AX0, AZ1], {
    y0: 0, y1: ACE, thick: 0.24, mat: 'wall', revealMat: 'trim',
    doors: [{ u: AC - AZ0, width: DOOR[1] - DOOR[0], y0: 0, y1: 2.9 }], windows: [{ u: AC - AZ0, width: 1.55, y0: 4.0, y1: 6.2 }],
  });
  // side walls (the SE one has the closed double doors DN to the ground floor off the mid landing)
  K.wallWithOpenings([AX0, AZ0], [AX1, AZ0], { y0: 0, y1: ACE, thick: 0.25, mat: 'wall' });
  K.wallWithOpenings([AX0, AZ1], [AX1, AZ1], { y0: 0, y1: ACE, thick: 0.25, mat: 'wall' });
  shutDoor([(F1E + F2X) / 2, AZ0 + 0.125], [0, 1], 2.0, LAND, 2.3, 'bronze');
  // floor: threshold + vestibule at grade, the two flights, the landings
  K.slab({ x0: 155.45, z0: DOOR[0], x1: AXF, z1: DOOR[1] }, FL0, { thick: 0.3, mat: 'floor' });
  K.slab({ x0: AXF, z0: AZ0 + 0.125, x1: F1X, z1: AZ1 - 0.125 }, FL0, { thick: 0.3, mat: 'floor' });
  const SW = AZ1 - AZ0 - 0.25 - 0.04;
  K.stairs({ x: F1X, z: (AZ0 + AZ1) / 2, dir: [1, 0], width: SW, y0: FL0, rise: LAND - FL0, tread: TREAD, mat: 'floor', riserMat: 'trim', stringerMat: 'wall', railMat: 'metal' });
  K.slab({ x0: F1E, z0: AZ0 + 0.125, x1: F2X, z1: AZ1 - 0.125 }, LAND, { thick: LAND, mat: 'floor' });
  K.stairs({ x: F2X, z: (AZ0 + AZ1) / 2, dir: [1, 0], width: SW, y0: LAND, rise: FL1 - LAND, tread: TREAD, mat: 'floor', riserMat: 'trim', stringerMat: 'wall', railMat: 'metal' });
  K.slab({ x0: F2E, z0: AZ0 + 0.125, x1: CXF0, z1: AZ1 - 0.125 }, FL1, { thick: FL1, mat: 'floor' });
  // bronze leaves standing open against the inner leaf
  for (const [z0, z1] of [[DOOR[0] - 0.88, DOOR[0] - 0.02], [DOOR[1] + 0.02, DOOR[1] + 0.88]]) fx('bronze', AXF + 0.01, FL0, z0, AXF + 0.06, 2.88, z1);
  // ceiling, lantern, light
  qn(B('ceiling'), [AX0, ACE, AZ0], [AX1, ACE, AZ0], [AX1, ACE, AZ1], [AX0, ACE, AZ1], [0, -1, 0]);
  K.pendants({ x0: 159.0, z0: AC - 0.5, x1: 160.9, z1: AC + 0.5 }, ACE, { every: 2.4, drop: 1.4 });
  K.light(160, ACE - 1.0, AC, { intensity: 9, distance: 12 });
  K.lightPool(159.85, AC, 2.6, { y: LAND + 0.012, intensity: 0.22 });
  K.lightPool(156.6, AC, 1.6, { y: FL0 + 0.012, intensity: 0.16 });
  hit(AX0, AZ0, AX1, AZ1, ACE, 16.4, nf);
  yield;

  // ================================================================ corridor
  K.wallWithOpenings([CX0, CZ0], [CX0, CZ1], {
    y0: 0, y1: ACE, thick: 0.3, mat: 'wall', revealMat: 'trim', doors: [{ u: AC - CZ0, width: 2.0, y0: FL1, y1: FL1 + 2.45 }],
  });
  K.wallWithOpenings([CX1, CZ0], [CX1, CZ1], {
    y0: 0, y1: HCE, thick: 0.55, mat: 'wall', revealMat: 'wood',
    doors: [...HS.doors, ...HN.doors].map((z) => ({ u: z - CZ0, width: 1.5, y0: FL1, y1: FL1 + 2.3 })),
  });
  K.wallWithOpenings([CX0, CZ0], [CX1, CZ0], { y0: 0, y1: ACE, thick: 0.25, mat: 'wall' });
  K.wallWithOpenings([CX0, CZ1], [CX1, CZ1], { y0: 0, y1: ACE, thick: 0.25, mat: 'wall' });
  K.slab({ x0: CXF0, z0: CZ0 + 0.125, x1: CXF1, z1: CZ1 - 0.125 }, FL1, { thick: FL1, mat: 'floor' });
  for (const z of [...HS.doors, ...HN.doors]) fx('floor', CXF1, FL1 - 0.03, z - 0.75, HXF, FL1, z + 0.75); // thresholds (the wall below collides)
  // closed doors: the rooms on the SE side (plan door swings), the corridor ends
  for (const [z, w] of [[217.6, 1.0], [225.4, 1.8], [229.8, 1.0], [241.5, 1.8], [246.6, 1.0]]) shutDoor([CXF0, z], [1, 0], w, FL1, 2.2);
  shutDoor([(CXF0 + CXF1) / 2, CZ0 + 0.125], [0, 1], 1.8, FL1, 2.3, 'bronze');
  shutDoor([(CXF0 + CXF1) / 2, CZ1 - 0.125], [0, -1], 1.8, FL1, 2.3, 'bronze');
  // notice boards and a drinking fountain on the NW side, between the hall doors
  for (const [z0, z1] of [[222.2, 225.6], [237.2, 240.6]]) {
    fx('wood', CXF1 - 0.04, FL1 + 1.0, z0, CXF1, FL1 + 2.2, z1);
    fx('trim', CXF1 - 0.05, FL1 + 1.06, z0 + 0.06, CXF1 - 0.03, FL1 + 2.14, z1 - 0.06);
  }
  fx('metal', CXF1 - 0.42, FL1 + 0.55, 231.0, CXF1, FL1 + 0.95, 231.6);
  K.collide([[CXF1 - 0.42, 231.0], [CXF1, 231.0], [CXF1, 231.6], [CXF1 - 0.42, 231.6]], FL1, FL1 + 0.95, { surface: 'metal' });
  K.ceilingGrid({ x0: CXF0, z0: CZ0 + 0.125, x1: CXF1, z1: CZ1 - 0.125 }, CCE, { lights: false, every: 2.4 });
  K.light((CXF0 + CXF1) / 2, CCE - 0.4, 221.5, { intensity: 8, distance: 13 });
  K.light((CXF0 + CXF1) / 2, CCE - 0.4, 241.0, { intensity: 8, distance: 13 });
  for (let z = 215; z < CZ1 - 1; z += 4.8) K.lightPool((CXF0 + CXF1) / 2, z, 1.8, { y: FL1 + 0.012, intensity: 0.14, sz: 1.4 });
  hit(CX0, CZ0, CX1, CZ1, CCE, 16.4, nf);
  yield;

  // ================================================================ lecture halls HS, HN
  for (const H of [HS, HN]) { yield* hall(K, H, { B, hit, fx, qn, shutDoor, nf }); }

  // the leftovers of the coarse cut (between / beside the halls): solid, to the LOW roof or the main roof
  for (const [z0, z1] of [[CZ0, HS.zo], [HS.zi, HN.zi], [HN.zo, CZ1]]) {
    hit(CX1, z0, 171, z1, 0, 16.4);
    hit(171, z0, HX1, z1, 0, z0 >= 245.5 ? 16.4 : 8.4);
  }

  // ================================================================ camera containment (4 m cells: the frame is yawed), nav
  const cells = (x0, x1, z0, z1, y0, y1, st = 4) => {
    const nx = Math.max(1, Math.round((x1 - x0) / st)), nz = Math.max(1, Math.round((z1 - z0) / st));
    for (let i = 0; i < nx; i++) for (let j = 0; j < nz; j++) K.interior({ x0: x0 + ((x1 - x0) * i) / nx, z0: z0 + ((z1 - z0) * j) / nz, x1: x0 + ((x1 - x0) * (i + 1)) / nx, z1: z0 + ((z1 - z0) * (j + 1)) / nz }, y0, y1);
  };
  cells(AXF, CX0, AZ0, AZ1, 0, ACE);
  cells(CX0, CX1, CZ0, CZ1, 0, CCE);
  cells(CX1, HX1, HS.zo, HS.zi, 0, HCE);
  cells(CX1, HX1, HN.zi, HN.zo, 0, HCE);
  const nav = (ax, az, bx, bz, w) => { const a = K.toW(ax, az), b = K.toW(bx, bz); K.navOpen.push([a[0], a[1], b[0], b[1], w]); };
  nav(152.5, AC, CXF0, AC, 2.0);
  nav((CXF0 + CXF1) / 2, CZ0 + 0.5, (CXF0 + CXF1) / 2, CZ1 - 0.5, 2.0);
  for (const H of [HS, HN]) {
    const z0 = Math.min(H.zo, H.zi) + 0.6, z1 = Math.max(H.zo, H.zi) - 0.6;
    nav((HXF + BACK) / 2, z0, (HXF + BACK) / 2, z1, 2.0);
    nav((HXR + HXF1) / 2, z0 + 1, (HXR + HXF1) / 2, z1 - 1, 3.0);
    for (const [a0, a1] of H.aisles) nav(BACK, (a0 + a1) / 2, HXR, (a0 + a1) / 2, 1.1);
  }
}

/** one tiered lecture hall (HS / HN) */
function* hall(K, H, { B, hit, fx, qn, shutDoor, nf }) {
  // each chamfer runs from a point on its side wall (the back point, z = the side's z) to a point on the front wall (x = HX1)
  const backX = (c, z) => (Math.abs(c[0][1] - z) < 0.01 ? c[0][0] : c[1][0]);
  const frontZ = (c) => (Math.abs(c[0][0] - HX1) < 0.01 ? c[0][1] : c[1][1]);
  const zlo = Math.min(H.zo, H.zi), zhi = Math.max(H.zo, H.zi), flo = zlo + 0.125, fhi = zhi - 0.125;
  const fz0 = Math.min(frontZ(H.chamO), frontZ(H.chamI)), fz1 = Math.max(frontZ(H.chamO), frontZ(H.chamI)), tc = (fz0 + fz1) / 2;
  const inSgn = H.zi > H.zo ? 1 : -1; // +t is the inner side (HS)
  // the side walls (back wall to each chamfer), the chamfered front corners (closed doors to the prep room / vestibule), the front
  K.wallWithOpenings([HX0, H.zo], [backX(H.chamO, H.zo), H.zo], { y0: 0, y1: HCE, thick: 0.25, mat: 'hall' });
  K.wallWithOpenings([HX0, H.zi], [backX(H.chamI, H.zi), H.zi], { y0: 0, y1: HCE, thick: 0.25, mat: 'hall' });
  const cO = H.chamO, cI = H.chamI;
  K.wallWithOpenings(cO[0], cO[1], { y0: 0, y1: HCE, thick: 0.25, mat: 'hall' });
  K.wallWithOpenings(cI[0], cI[1], { y0: 0, y1: HCE, thick: 0.25, mat: 'hall' });
  K.wallWithOpenings([HX1, fz0], [HX1, fz1], { y0: 0, y1: HCE, thick: 0.3, mat: 'hall' });
  for (const [a, b] of [cO, cI]) { // closed door in the middle of each chamfer, facing into the hall
    const L = Math.hypot(b[0] - a[0], b[1] - a[1]), u = [(b[0] - a[0]) / L, (b[1] - a[1]) / L];
    let n = [-u[1], u[0]]; const m = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
    if ((tc - m[1]) * n[1] + (176 - m[0]) * n[0] < 0) n = [-n[0], -n[1]];
    shutDoor([m[0] + n[0] * 0.125, m[1] + n[1] * 0.125], n, 1.0, FLP, 2.2);
  }
  // pit (demonstration floor) at grade
  K.slab({ x0: HXR, z0: flo, x1: HXF1, z1: fhi }, FLP, { thick: 0.3, mat: 'floor' });
  yield;

  // tiers: rows A (k = 0) .. N, carpet tops, riser fronts; aisle half steps; seats (5 | 11 | 5), the outer block's G..K open
  const YA = FLP + 0.14, r = (H.YN - YA) / (ROWS - 1);
  const C = B('carpet'), Ri = B('trim'), St = B('fabric'), Fr = B('dark');
  for (let k = 0; k < ROWS; k++) {
    const xf = HXR - k * ROWT, xb = xf - ROWT, y = YA + k * r, yp = k ? YA + (k - 1) * r : FLP;
    qn(C, [xb, y, flo], [xf, y, flo], [xf, y, fhi], [xb, y, fhi], [0, 1, 0], [[xb, flo], [xf, flo], [xf, fhi], [xb, fhi]]);
    qn(Ri, [xf, yp, flo], [xf, yp, fhi], [xf, y, fhi], [xf, y, flo], [1, 0, 0]);
    hit(xb, flo, xf, fhi, FLP, y, { noNav: k > 1 });
    for (const [a0, a1] of H.aisles) { // aisle: back half of the tread a half riser up
      if (k + 1 >= ROWS) break;
      K.box(C, xb + ROWT / 4, y + r / 4, (a0 + a1) / 2, ROWT / 2, r / 2, a1 - a0);
      hit(xb, a0, xb + ROWT / 2, a1, FLP, y + r / 2, nf);
    }
    for (const [t0, t1, n, outer] of H.sec) {
      if (outer && k >= GAP[0] && k <= GAP[1]) continue;
      const pitch = (t1 - t0) / n, sc = xf - ROWT * 0.55;
      fx('dark', xf - 0.12, y, t0 + 0.05, xf - 0.08, y + 0.84, t1 - 0.05); // modesty panel / writing-tablet rail
      hit(sc - 0.3, t0 + 0.05, xf - 0.08, t1 - 0.05, y, y + 0.84, { surface: 'wood', noNav: true }); // the seat block: walk the aisles
      for (let i = 0; i <= n; i++) {
        const z = t0 + i * pitch;
        K.box(Fr, sc - 0.05, y + 0.32, Math.min(t1 - 0.03, Math.max(t0 + 0.03, z)), 0.56, 0.64, 0.05);
        if (i === n) break;
        const zc = z + pitch / 2;
        K.box(St, sc + 0.02, y + 0.44, zc, 0.46, 0.08, pitch - 0.07);
        K.box(St, sc - 0.24, y + 0.67, zc, 0.07, 0.5, pitch - 0.07);
      }
    }
    if (k % 4 === 3) yield;
  }
  // back cross-aisle: solid blocks at each zone's level, the faces of row N where the aisle is lower
  for (const [z0, z1, y] of H.zones) {
    fx('trim', HXF, FLP, z0, BACK, y - 0.004, z1);
    qn(C, [HXF, y, z0], [BACK, y, z0], [BACK, y, z1], [HXF, y, z1], [0, 1, 0], [[HXF, z0], [BACK, z0], [BACK, z1], [HXF, z1]]);
    hit(HXF, z0, BACK, z1, FLP, y, nf);
    if (y < H.YN - 0.01) qn(Ri, [BACK, y, z0], [BACK, y, z1], [BACK, H.YN, z1], [BACK, H.YN, z0], [-1, 0, 0]);
  }
  for (let i = 1; i < H.zones.length; i++) { // a nosing strip on each riser in the cross-aisle
    const z = H.zones[i][0], y = Math.max(H.zones[i][2], H.zones[i - 1][2]);
    fx('metal', HXF, y - 0.02, z - 0.03, BACK, y + 0.004, z + 0.03);
  }
  yield;

  // front: two tiers of sliding chalkboards, the projection screen lowered in front, the demonstration bench, a lectern
  const bw = Math.min(10.0, fz1 - fz0 - 0.6), bx = HXF1 - 0.035, Ch = B('chalk');
  for (const [y0, y1, v0] of [[FLP + 0.95, FLP + 2.25, 0], [FLP + 2.35, FLP + 3.65, 0.5]]) {
    for (let i = 0; i < 3; i++) {
      const z0 = tc - bw / 2 + (i * bw) / 3 + 0.04, z1 = tc - bw / 2 + ((i + 1) * bw) / 3 - 0.04, u0 = (i % 2) * 0.5;
      qn(Ch, [bx, y0, z0], [bx, y0, z1], [bx, y1, z1], [bx, y1, z0], [-1, 0, 0], [[u0, v0], [u0 + 0.5, v0], [u0 + 0.5, v0 + 0.5], [u0, v0 + 0.5]]);
      fx('metal', bx - 0.02, y0 - 0.04, z0 - 0.03, HXF1, y0, z1 + 0.03);
      fx('metal', bx - 0.02, y1, z0 - 0.03, HXF1, y1 + 0.04, z1 + 0.03);
    }
  }
  fx('metal', bx - 0.1, FLP + 0.88, tc - bw / 2, HXF1, FLP + 0.92, tc + bw / 2); // chalk tray
  const sw = 7.2, sh = 4.05, sy1 = HCE - 0.2, sx = HXF1 - 0.4;
  // the audience looks along +x, so the image's left edge (u 0) is at the low-z end
  qn(B('screen'), [sx, sy1 - sh, tc - sw / 2], [sx, sy1 - sh, tc + sw / 2], [sx, sy1, tc + sw / 2], [sx, sy1, tc - sw / 2], [-1, 0, 0], UV01);
  fx('dark', sx - 0.02, sy1 - sh - 0.06, tc - sw / 2 - 0.05, sx + 0.02, sy1 - sh, tc + sw / 2 + 0.05); // bottom bar
  fx('dark', sx - 0.1, sy1, tc - sw / 2 - 0.2, sx + 0.12, sy1 + 0.16, tc + sw / 2 + 0.2); // roller case
  // demonstration bench (walnut top, dark body, apparatus) and the lectern with the document camera on the inner side
  const dx0 = 183.6, dx1 = 184.55, dz0 = tc - 3.4, dz1 = tc + 3.4;
  fx('dark', dx0 + 0.05, FLP, dz0 + 0.05, dx1 - 0.05, FLP + 0.9, dz1 - 0.05);
  fx('wood', dx0, FLP + 0.9, dz0, dx1, FLP + 0.96, dz1);
  hit(dx0, dz0, dx1, dz1, FLP, FLP + 0.96, { surface: 'wood' });
  const top = FLP + 0.96;
  K.beam(B('metal'), [184.1, top, tc - 2.2], [184.1, top + 1.1, tc - 2.2], 0.04); // pendulum stand
  K.beam(B('metal'), [184.1, top, tc - 1.2], [184.1, top + 1.1, tc - 1.2], 0.04);
  K.beam(B('metal'), [184.1, top + 1.1, tc - 2.25], [184.1, top + 1.1, tc - 1.15], 0.04);
  K.beam(B('dark'), [184.1, top + 1.1, tc - 1.7], [184.1, top + 0.35, tc - 1.62], 0.008);
  fx('bronze', 184.02, top + 0.26, tc - 1.68, 184.18, top + 0.38, tc - 1.52);
  K.column(184.1, tc + 1.6, { r: 0.09, y0: top, y1: top + 0.95, mat: 'metal' }); // Van de Graaff column and its dome
  fx('metal', 183.88, top + 0.95, tc + 1.38, 184.32, top + 1.3, tc + 1.82);
  fx('dark', 183.9, top, tc + 0.2, 184.3, top + 0.3, tc + 0.8); // power supply
  const lz = tc + inSgn * 5.75; // clear of the aisle foot, in front of the inner chamfer
  fx('wood', 183.3, FLP, lz - 0.45, 183.95, FLP + 1.05, lz + 0.45);
  fx('dark', 183.25, FLP + 1.05, lz - 0.5, 184.0, FLP + 1.1, lz + 0.5);
  K.beam(B('dark'), [183.65, FLP + 1.1, lz + 0.3], [183.55, FLP + 1.55, lz + 0.3], 0.03);
  hit(183.3, lz - 0.45, 183.95, lz + 0.45, FLP, FLP + 1.1, { surface: 'wood' });
  // walnut acoustic panels on the side walls, a clock over the back aisle
  for (let i = 0; i < 4; i++) {
    const x0 = 171.2 + i * 2.7, x1 = x0 + 2.4;
    fx('wood', x0, 3.2, flo, x1, 6.6, flo + 0.05);
    fx('wood', x0, 3.2, fhi - 0.05, x1, 6.6, fhi);
  }
  fx('dark', HXF, 4.6, tc - 0.25, HXF + 0.06, 5.1, tc + 0.25);
  // ceiling, light strips, two lights, pools
  qn(B('ceiling'), [HX0, HCE, zlo], [HX1, HCE, zlo], [HX1, HCE, zhi], [HX0, HCE, zhi], [0, -1, 0]);
  for (let x = 169.4; x < HX1 - 1; x += 2.6) K.fixtureStrip([x, flo + 1.2], [x, fhi - 1.2], HCE, { w: 0.16 });
  K.light(176.5, HCE - 0.9, tc, { intensity: 14, distance: 18 });
  K.light(184.6, HCE - 1.2, tc, { intensity: 11, distance: 13 });
  K.lightPool(185.3, tc, 3.6, { y: FLP + 0.012, intensity: 0.2, sz: 1.5 });
  K.lightPool((HXF + BACK) / 2, tc, 2.0, { y: H.YN + 0.012, intensity: 0.12, sz: 3.0 });
  // roof over the hall: to the LOW roof, to the main roof where the hall runs under the high ring
  hit(HX0, zlo, HX1, zhi, HCE, 8.4, nf);
  hit(HX0, zlo, 171, zhi, 8.4, 16.4, nf);
  if (zhi > 245.5) hit(171, 245.5, HX1, zhi, 8.4, 16.4, nf);
  yield;
}
