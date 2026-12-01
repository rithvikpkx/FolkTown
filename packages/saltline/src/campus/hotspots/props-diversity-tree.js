// Purdue Diversity / Dedication Tree (`props-diversity-tree`): mature American Sycamore (`Platanus occidentalis`) at (-70.9, 138.4)
// in the broad scored light-grey concrete pedestrian plaza immediately South of Class of 1950 Lecture Hall (CL50).
// v2 upgrades:
//  1. Expansive scored light-grey concrete CL50 South Plaza slab + zone.areas plaza mask so ZERO grass grows inside the mulch ring
//     or around the bench octagon (fixing v1's lawn meadow!).
//  2. Rich dark shredded-bark mulch bed inside a smooth light-grey concrete circular curb.
//  3. 8 outward-facing black powder-coated steel benches built with open 3D vertical flat-bar strap-steel slats (25 vertical ribs
//     per backrest & seat — completely see-through to the lower painted trunk!).
//  4. diversity-trunk-v2.jpg mural (I-barred Θ in Δ Σ Θ + full-height 1 9 1 3 on East crimson face, Ζ Φ Β / 1920, Σ Γ Ρ, Κ Α Ψ,
//     Φ Β Σ, Ω Ψ Φ, Α Φ Α) + pale cream/olive exfoliating sycamore scaffold limbs + airy palmate canopy clearing y >= 4.35 m.
//  5. Angled dark-bronze Purdue Arboretum heritage/species plaque on a short post + cylindrical campus poster kiosk to the ESE.
import {
  BoxGeometry, BufferGeometry, CircleGeometry, ClampToEdgeWrapping, ConeGeometry, CylinderGeometry,
  DoubleSide, Float32BufferAttribute, Group, Mesh, MeshStandardMaterial, RingGeometry, Vector2, Vector3,
} from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { tex, rng } from './lib/common.js';
import { canvasTex, lodPump, markPlaza } from './lib/g7-extras-kit.js';

const T = [-70.9, 138.4]; // Diversity Tree trunk centre (CL50 South Plaza)
const FAR = 200;
const PAINT_H = 4.0; // diversity-trunk-v2.jpg covers 0..4.0 m (paint to ~3.55 m, pale sycamore bark above)

function taper(pts, radii, seg, ku = 1, vScale = 1 / 1.2, v0 = 0) {
  const pos = [], uv = [], idx = [];
  let n = new Vector3(), prevT = null, acc = v0;
  for (let i = 0; i < pts.length; i++) {
    const t = new Vector3().subVectors(pts[Math.min(i + 1, pts.length - 1)], pts[Math.max(i - 1, 0)]).normalize();
    if (!prevT) {
      n = Math.abs(t.y) < 0.9 ? new Vector3(0, 1, 0).cross(t).normalize() : new Vector3(1, 0, 0).cross(t).normalize();
    } else {
      n.sub(t.clone().multiplyScalar(n.dot(t))).normalize();
    }
    prevT = t;
    const b = new Vector3().crossVectors(t, n);
    if (i > 0) acc += pts[i].distanceTo(pts[i - 1]) * vScale;
    for (let j = 0; j <= seg; j++) {
      const q = (j / seg) * Math.PI * 2, c = Math.cos(q) * radii[i], s = Math.sin(q) * radii[i];
      pos.push(pts[i].x + n.x * c + b.x * s, pts[i].y + n.y * c + b.y * s, pts[i].z + n.z * c + b.z * s);
      uv.push((j / seg) * ku, acc);
    }
  }
  for (let i = 0; i + 1 < pts.length; i++) {
    for (let j = 0; j < seg; j++) {
      const a = i * (seg + 1) + j, b = a + seg + 1;
      idx.push(a, a + 1, b, a + 1, b + 1, b);
    }
  }
  const g = new BufferGeometry();
  g.setAttribute('position', new Float32BufferAttribute(pos, 3));
  g.setAttribute('uv', new Float32BufferAttribute(uv, 2));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}

const ni = (g) => (g.index ? g.toNonIndexed() : g);
const merge = (list) => {
  const g = mergeGeometries(list.map(ni), false);
  list.forEach((x) => x.dispose());
  return g;
};

function makePlazaConcreteTex() {
  return canvasTex(256, 256, (g, w, h) => {
    g.fillStyle = '#c8c4bc';
    g.fillRect(0, 0, w, h);
    let s = 1950;
    const rnd = () => ((s = (s * 16807) % 2147483647) / 2147483647);
    for (let i = 0; i < 300; i++) {
      g.fillStyle = rnd() > 0.5 ? '#bfbbb2' : '#d2cec6';
      const sz = 2 + rnd() * 4;
      g.fillRect(rnd() * w, rnd() * h, sz, sz);
    }
    // Crisp 2.4 m expansion / control joints across CL50 south plaza (03, 04)
    g.strokeStyle = '#9b978e';
    g.lineWidth = 2;
    for (const p of [0, 128]) {
      g.beginPath(); g.moveTo(p, 0); g.lineTo(p, h); g.stroke();
      g.beginPath(); g.moveTo(0, p); g.lineTo(w, p); g.stroke();
    }
  });
}

function makeBarkMulchTex() {
  return canvasTex(128, 128, (g, w, h) => {
    g.fillStyle = '#432b1b';
    g.fillRect(0, 0, w, h);
    const cols = ['#331f12', '#573924', '#2a180d', '#68452c', '#4d321f'];
    let s = 73;
    const rnd = () => ((s = (s * 16807) % 2147483647) / 2147483647);
    for (let i = 0; i < 360; i++) {
      g.strokeStyle = cols[(rnd() * cols.length) | 0];
      g.lineWidth = 1.6 + rnd() * 1.8;
      const x = rnd() * w, y = rnd() * h, ang = rnd() * Math.PI, L = 4 + rnd() * 7;
      g.beginPath();
      g.moveTo(x, y);
      g.lineTo(x + Math.cos(ang) * L, y + Math.sin(ang) * L);
      g.stroke();
    }
  });
}

function makeArboretumPlaqueTex() {
  const t = canvasTex(384, 256, (g, w, h) => {
    g.fillStyle = '#251c15';
    g.fillRect(0, 0, w, h);
    g.strokeStyle = '#c4a464';
    g.lineWidth = 5;
    g.strokeRect(10, 10, w - 20, h - 20);
    g.textAlign = 'center';
    g.fillStyle = '#dec082';
    g.font = 'bold 21px Georgia, serif';
    g.fillText('PURDUE ARBORETUM', w / 2, 46);
    g.fillStyle = '#f2e4c4';
    g.font = 'bold 28px Georgia, serif';
    g.fillText('DIVERSITY TREE', w / 2, 86);
    g.fillStyle = '#d4c39f';
    g.font = 'italic 20px Georgia, serif';
    g.fillText('Platanus occidentalis', w / 2, 122);
    g.font = '16px Georgia, serif';
    g.fillText('American Sycamore / Planetree', w / 2, 148);
    g.strokeStyle = '#8b7448';
    g.lineWidth = 1.5;
    g.beginPath(); g.moveTo(54, 166); g.lineTo(w - 54, 166); g.stroke();
    g.fillStyle = '#cab792';
    g.font = '14.5px Georgia, serif';
    g.fillText('Honoring National Pan-Hellenic Council', w / 2, 192);
    g.fillText('& Multicultural Greek Council Organizations', w / 2, 214);
  }, { repeat: false });
  t.wrapS = t.wrapT = ClampToEdgeWrapping;
  return t;
}

function makeKioskPosterTex() {
  return canvasTex(256, 128, (g, w, h) => {
    g.fillStyle = '#5c5852';
    g.fillRect(0, 0, w, h);
    const flyers = [
      [12, 18, 34, 46, '#ebd89e', '#1a1a1a'],
      [54, 24, 38, 50, '#d94b38', '#ffffff'],
      [100, 16, 32, 44, '#3668b0', '#f4f0e6'],
      [140, 26, 40, 48, '#f2efe9', '#222222'],
      [188, 18, 30, 42, '#cfb991', '#111111'],
      [224, 24, 24, 46, '#6e3b8c', '#f5d469'],
      [30, 74, 42, 38, '#f5f2eb', '#9e2a2b'],
      [116, 72, 36, 40, '#e8b93c', '#181818'],
      [196, 70, 38, 42, '#eef2f6', '#1e4d8c'],
    ];
    for (const [x, y, fw, fh, bg, fg] of flyers) {
      g.fillStyle = bg;
      g.fillRect(x, y, fw, fh);
      g.fillStyle = fg;
      g.fillRect(x + 4, y + 5, fw - 8, 7);
      g.fillRect(x + 4, y + 16, fw - 12, 3);
      g.fillRect(x + 4, y + 23, fw - 10, 3);
    }
  });
}

export async function build(G = {}, zone = {}) {
  const R = rng(1950);
  const barkT = tex('hifi/props-diversity-tree/bark.jpg');
  const paintT = tex('hifi/g7-extras/diversity-trunk-v2.jpg');
  paintT.wrapT = ClampToEdgeWrapping;
  const leafT = tex('hifi/props-diversity-tree/leaves.png');
  const nrmT = tex('hifi/props-diversity-tree/bark-normal.jpg', { srgb: false });
  nrmT.repeat.set(1, PAINT_H / 2.4);
  const nrmB = tex('hifi/props-diversity-tree/bark-normal.jpg', { srgb: false });

  const plazaT = makePlazaConcreteTex();
  plazaT.repeat.set(7, 6);
  const mulchT = makeBarkMulchTex();
  mulchT.repeat.set(5, 5);

  const M = {
    paint: new MeshStandardMaterial({ map: paintT, normalMap: nrmT, normalScale: new Vector2(1.45, 1.45), roughness: 0.84 }),
    // Pale cream/olive mottled Platanus occidentalis sycamore upper limbs (01, 03!)
    bark: new MeshStandardMaterial({ map: barkT, normalMap: nrmB, normalScale: new Vector2(1.1, 1.1), color: 0xd8d3c5, roughness: 0.86 }),
    leaf: new MeshStandardMaterial({ map: leafT, alphaTest: 0.45, side: DoubleSide, roughness: 0.74, color: 0xf4f8ec }),
    plaza: new MeshStandardMaterial({ map: plazaT, roughness: 0.88 }),
    mulch: new MeshStandardMaterial({ map: mulchT, roughness: 0.98 }),
    curb: new MeshStandardMaterial({ color: 0xc2bdb3, roughness: 0.85 }),
    steel: new MeshStandardMaterial({ color: 0x191b1d, roughness: 0.42, metalness: 0.48 }),
    plaque: new MeshStandardMaterial({ map: makeArboretumPlaqueTex(), roughness: 0.34, metalness: 0.65 }),
    kiosk: new MeshStandardMaterial({ map: makeKioskPosterTex(), roughness: 0.80 }),
  };

  const P = { paint: [], bark: [], leaf: [], plaza: [], mulch: [], curb: [], steel: [], plaque: [], kiosk: [] };

  // ---- 1. Scored Light-Grey Concrete CL50 South Crossroads Plaza Pad (02, 03, 04 — eliminates grass meadow!) ----
  const PLAZA_W = 33.0, PLAZA_D = 27.0, PLAZA_Y = 0.022;
  P.plaza.push(new BoxGeometry(PLAZA_W, PLAZA_Y, PLAZA_D).translate(T[0] + 1.8, PLAZA_Y * 0.5, T[1] - 0.6));
  const plazaMask = [
    [T[0] - 15.5, T[1] - 14.5],
    [T[0] + 19.0, T[1] - 14.5],
    [T[0] + 19.0, T[1] + 13.5],
    [T[0] - 15.5, T[1] + 13.5],
  ];
  markPlaza(zone, 'props-diversity-tree-cl50-plaza', plazaMask);

  // ---- 2. Organically Fluted Sycamore Trunk + Painted 360° NPHC/MGC Mural (0..4.0 m) ----
  const TS = 32, rings = [0, 0.08, 0.2, 0.4, 0.7, 1.0, 1.4, 1.9, 2.4, 2.9, 3.3, 3.7, 4.0];
  const rAt = (h, q) =>
    (0.46 - 0.014 * h + 0.31 * Math.exp(-h / 0.35)) *
    (1 + 0.20 * Math.max(0, Math.cos(5 * q + 0.7)) * Math.exp(-h / 0.35)) *
    (1 + 0.025 * Math.sin(3 * q + h * 2));
  {
    const pos = [], uv = [], idx = [];
    for (const h of rings) {
      for (let j = 0; j <= TS; j++) {
        const u = j / TS, q = 2 * Math.PI * u + Math.PI, r = rAt(h, q), lean = h * 0.015; // u = 0.5 -> +x (East hero face!)
        pos.push(T[0] + Math.cos(q) * r + lean, h, T[1] - Math.sin(q) * r);
        uv.push(u, h / PAINT_H);
      }
    }
    for (let i = 0; i + 1 < rings.length; i++) {
      for (let j = 0; j < TS; j++) {
        const a = i * (TS + 1) + j, b = a + TS + 1;
        idx.push(a, a + 1, b, a + 1, b + 1, b);
      }
    }
    const g = new BufferGeometry();
    g.setAttribute('position', new Float32BufferAttribute(pos, 3));
    g.setAttribute('uv', new Float32BufferAttribute(uv, 2));
    g.setIndex(idx);
    g.computeVertexNormals();
    P.paint.push(g);
  }

  const top = new Vector3(T[0] + 0.06, 4.0, T[1]);
  P.bark.push(taper([top, new Vector3(T[0] + 0.07, 4.45, T[1] + 0.02), new Vector3(T[0] + 0.08, 4.95, T[1] + 0.03)], [rAt(4.0, 0), 0.38, 0.35], 20, 2));

  // ---- 3. Pale Mottled Sycamore Scaffold Limbs & Lush Airy Palmate Canopy (clearing y >= 4.35 m!) ----
  const tips = [], leafPts = [];
  const limb = (o, az, el, L, r0, r1, seg, bend = 0.15) => {
    const d = new Vector3(Math.cos(az) * Math.cos(el), Math.sin(el), Math.sin(az) * Math.cos(el));
    const pts = [], rs = [];
    const side = new Vector3(-Math.sin(az), 0, Math.cos(az)), wig = (R() - 0.5) * 0.6;
    const K = 7;
    for (let i = 0; i <= K; i++) {
      const t = i / K, p = o.clone().addScaledVector(d, L * t);
      p.y += Math.sin(t * Math.PI) * L * bend * (el < 0.5 ? -0.20 : 0.38) + (el < 0.5 ? t * t * L * 0.20 : 0);
      p.addScaledVector(side, Math.sin(t * 3 + wig * 5) * 0.25 * t * L * 0.1);
      pts.push(p);
      rs.push(r0 + (r1 - r0) * Math.pow(t, 0.8));
    }
    P.bark.push(taper(pts, rs, seg, Math.max(1, Math.round(r0 * 8))));
    return pts;
  };

  const fork = new Vector3(T[0] + 0.08, 4.85, T[1] + 0.03);
  const leaders = [
    [0.35, 0.95, 7.6, 0.30], [2.45, 0.90, 7.3, 0.29], [4.30, 1.00, 8.1, 0.28], [3.40, 1.35, 9.1, 0.25],
    [1.45, 0.44, 6.2, 0.22], [5.35, 0.46, 5.8, 0.21],
  ];
  for (const [az0, el, L, r0] of leaders) {
    const az = az0 + (R() - 0.5) * 0.28;
    const o = fork.clone().add(new Vector3(Math.cos(az) * 0.15, el < 0.5 ? -0.45 : 0, Math.sin(az) * 0.15));
    const pts = limb(o, az, el, L, r0, 0.055, 12);
    pts.slice(4).forEach((p) => leafPts.push(p));
    tips.push(pts[pts.length - 1]);
    for (const t of [0.36, 0.56, 0.74, 0.88]) {
      const i = Math.round(t * (pts.length - 1)), p = pts[i];
      for (const sd of [-1, 1]) {
        if (R() < 0.18) continue;
        const az2 = az + sd * (0.5 + R() * 0.68), el2 = 0.14 + R() * 0.58, L2 = 2.1 + R() * 1.8;
        const q = limb(p, az2, el2, L2, r0 * 0.36 * (1 - t * 0.5), 0.022, 6, 0.10);
        q.slice(3).forEach((pt) => leafPts.push(pt));
        tips.push(q[q.length - 1]);
      }
    }
  }

  const CC = new Vector3(T[0], 9.8, T[1]);
  const lp = [], ln = [], luv = [];
  const card = (c, s) => {
    const yaw = R() * Math.PI, tilt = (R() - 0.5) * 0.85;
    for (const k of [0, 1]) {
      const a = yaw + (k * Math.PI) / 2;
      const ax = new Vector3(Math.cos(a), 0, Math.sin(a));
      const ay = new Vector3(-Math.sin(a) * Math.sin(tilt), Math.cos(tilt), Math.cos(a) * Math.sin(tilt));
      const nrm = c.clone().sub(CC).multiply(new Vector3(1, 1.4, 1)).normalize().add(new Vector3(0, 0.6, 0)).normalize();
      const v = [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([x, y]) => c.clone().addScaledVector(ax, (x * s) / 2).addScaledVector(ay, (y * s) / 2));
      for (const [i, uvv] of [[0, [0, 0]], [1, [1, 0]], [2, [1, 1]], [0, [0, 0]], [2, [1, 1]], [3, [0, 1]]]) {
        lp.push(v[i].x, v[i].y, v[i].z);
        ln.push(nrm.x, nrm.y, nrm.z);
        luv.push(...uvv);
      }
    }
  };
  let clusters = 0;
  for (const p of leafPts) {
    for (let k = 0; k < 3; k++) {
      const c = p.clone().add(new Vector3((R() - 0.5) * 1.8, (R() - 0.42) * 1.3, (R() - 0.5) * 1.8));
      if (c.y < 4.55 || (Math.hypot(c.x - T[0], c.z - T[1]) < 1.6 && c.y < 7.0)) continue;
      card(c, 1.15 + R() * 0.85);
      clusters++;
    }
  }
  for (const p of tips) {
    for (let k = 0; k < 5; k++) {
      const c = p.clone().add(new Vector3((R() - 0.5) * 1.6, (R() - 0.5) * 1.4, (R() - 0.5) * 1.6));
      if (c.y < 4.55) continue;
      card(c, 1.2 + R() * 0.9);
      clusters++;
    }
  }
  {
    const g = new BufferGeometry();
    g.setAttribute('position', new Float32BufferAttribute(lp, 3));
    g.setAttribute('normal', new Float32BufferAttribute(ln, 3));
    g.setAttribute('uv', new Float32BufferAttribute(luv, 2));
    P.leaf.push(g);
  }

  // ---- 4. Dark Shredded-Bark Mulch Tree Well + Smooth Light-Grey Concrete Circular Curb (01, 03) ----
  const MR = 3.32, CR = 3.50;
  P.mulch.push(new CircleGeometry(MR, 48).rotateX(-Math.PI / 2).translate(T[0], 0.045, T[1]));
  P.curb.push(new RingGeometry(MR, CR, 48, 1).rotateX(-Math.PI / 2).translate(T[0], 0.115, T[1]));
  P.curb.push(new CylinderGeometry(CR, CR, 0.095, 48, 1, true).translate(T[0], 0.068, T[1]));
  P.curb.push(new CylinderGeometry(MR, MR, 0.072, 48, 1, true).translate(T[0], 0.079, T[1]));

  const solids = [];
  {
    const ring = [];
    for (let i = 0; i < 12; i++) {
      const q = (i / 12) * Math.PI * 2;
      ring.push([T[0] + Math.cos(q) * 0.65, T[1] + Math.sin(q) * 0.65]);
    }
    solids.push(ring);
  }

  // ---- 5. 8 Outward-Facing Open Vertical-Slat Strap-Steel Benches on Concrete Plaza (01 — see-through backrests!) ----
  const BL = 1.76, AP = 3.82; // benches bolted to the concrete plaza just outside the r = 3.50 m curb, facing OUTWARD!
  const SLATS = 25;
  for (let k = 0; k < 8; k++) {
    const q = (k / 8) * Math.PI * 2 + Math.PI / 8;
    const cx = T[0] + Math.cos(q) * AP, cz = T[1] + Math.sin(q) * AP;
    const ez = [Math.cos(q), Math.sin(q)], ex = [ez[1], -ez[0]]; // ez points OUTWARD into the plaza!
    const yaw = Math.atan2(-ex[1], ex[0]);
    const W = (x, y, z) => [cx + ex[0] * x + ez[0] * z, y, cz + ex[1] * x + ez[1] * z];
    const place = (g, x, y, z, rx = 0) => {
      if (rx) g.rotateX(rx);
      g.rotateY(yaw);
      const p = W(x, y, z);
      g.translate(p[0], p[1], p[2]);
      return g;
    };

    // Top backrest rail, mid spine rail, front rolled seat nose rail & rear seat rail
    P.steel.push(place(new BoxGeometry(BL + 0.04, 0.028, 0.028), 0, 0.89, -0.29));
    P.steel.push(place(new BoxGeometry(BL + 0.04, 0.024, 0.024), 0, 0.46, -0.20));
    P.steel.push(place(new BoxGeometry(BL + 0.04, 0.028, 0.032), 0, 0.45, 0.24));

    // 25 open vertical flat-bar strap-steel slats (14 mm wide × 6 mm thick -> ~80% open air gap to see trunk mural!)
    for (let is = 0; is < SLATS; is++) {
      const sx = -BL * 0.48 + (BL * 0.96 * is) / (SLATS - 1);
      // Backrest vertical strap slat (leaning back ~12 deg from y = 0.46, z = -0.20 up to y = 0.89, z = -0.29)
      P.steel.push(place(new BoxGeometry(0.014, 0.44, 0.006), sx, 0.675, -0.245, -0.205));
      // Seat horizontal/front-to-back strap slat (from z = -0.20 to z = +0.24 at y = 0.455)
      P.steel.push(place(new BoxGeometry(0.014, 0.006, 0.44), sx, 0.455, 0.02));
    }

    // 3 structural cast/tubular leg frames + 3 curved strap armrests (left, center divider, right — matching 01!)
    for (const x of [-BL / 2, 0, BL / 2]) {
      P.steel.push(place(new BoxGeometry(0.036, 0.43, 0.036), x, 0.235, 0.20));  // front leg bolted to concrete
      P.steel.push(place(new BoxGeometry(0.036, 0.88, 0.036), x, 0.46, -0.245, -0.09)); // rear leg + upright
      P.steel.push(place(new BoxGeometry(0.032, 0.030, 0.46), x, 0.435, -0.01)); // under-seat cross-member
      // Curved/looped steel armrest + front vertical armrest post (01 shows middle armrest loops too!)
      P.steel.push(place(new BoxGeometry(0.038, 0.020, 0.48), x, 0.65, -0.02));
      P.steel.push(place(new BoxGeometry(0.028, 0.20, 0.028), x, 0.55, 0.21));
    }

    const hw = BL / 2 + 0.04, d0 = -0.32, d1 = 0.27;
    solids.push([W(-hw, 0, d0), W(hw, 0, d0), W(hw, 0, d1), W(-hw, 0, d1)].map((p) => [p[0], p[2]]));
  }

  // ---- 6. Angled Dark-Bronze Purdue Arboretum Plaque on Short Post (East edge of mulch bed, facing walk) ----
  {
    const px = T[0] + 2.86, pz = T[1] + 0.82;
    P.steel.push(new CylinderGeometry(0.026, 0.030, 0.56, 10).translate(px, 0.28, pz));
    const back = new BoxGeometry(0.24, 0.018, 0.34);
    back.rotateZ(-0.68); // tilted 39 deg facing East (+X) toward plaza pedestrians!
    back.translate(px + 0.01, 0.57, pz);
    P.steel.push(back);

    const face = new BoxGeometry(0.22, 0.006, 0.32);
    // Top face UVs already 0..1; rotate so top face (+Y) tilts toward +X (East)
    face.rotateY(-Math.PI / 2);
    face.rotateZ(-0.68);
    face.translate(px + 0.018, 0.58, pz);
    P.plaque.push(face);
  }

  // ---- 7. Cylindrical Campus Poster / Flyer Kiosk on East CL50 Concrete Plaza (03, 04!) ----
  {
    const kx = T[0] + 11.4, kz = T[1] + 2.4;
    P.curb.push(new CylinderGeometry(0.50, 0.52, 0.36, 20).translate(kx, 0.20, kz));
    P.kiosk.push(new CylinderGeometry(0.45, 0.45, 1.88, 24, 1, true).translate(kx, 1.32, kz));
    P.curb.push(new CylinderGeometry(0.54, 0.48, 0.14, 24).translate(kx, 2.33, kz));
    P.steel.push(new ConeGeometry(0.62, 0.34, 24).translate(kx, 2.57, kz));
    solids.push([[kx - 0.55, kz - 0.55], [kx + 0.55, kz - 0.55], [kx + 0.55, kz + 0.55], [kx - 0.55, kz + 0.55]]);
  }

  const near = new Group();
  near.name = 'tree-near';
  const groundGrp = new Group();
  groundGrp.name = 'tree-ground';
  let tris = 0;

  for (const [k, list] of Object.entries(P)) {
    if (!list.length) continue;
    const g = merge(list);
    g.computeBoundingSphere();
    tris += g.attributes.position.count / 3;
    const m = new Mesh(g, M[k]);
    const isGround = k === 'plaza' || k === 'mulch' || k === 'curb';
    m.castShadow = !isGround;
    m.receiveShadow = true;
    (isGround ? groundGrp : near).add(m);
  }

  // ---- Far LOD: painted trunk, pale sycamore limbs & crossed leaf-cluster crown ----
  const FR = rng(7), fp = [], fn = [], fu = [];
  for (let k = 0; k < 60; k++) {
    const q = FR() * Math.PI * 2, ph = Math.acos(1 - 2 * FR() * 0.9), rr = 0.55 + FR() * 0.45;
    const c = new Vector3(T[0] + Math.sin(ph) * Math.cos(q) * 7 * rr, 10.2 + Math.cos(ph) * 4.8 * rr, T[1] + Math.sin(ph) * Math.sin(q) * 7 * rr);
    const s2 = 3.2 + FR() * 1.5, a = FR() * Math.PI;
    const nrm = c.clone().sub(CC).normalize().add(new Vector3(0, 0.6, 0)).normalize();
    for (const k2 of [0, 1]) {
      const ax = new Vector3(Math.cos(a + (k2 * Math.PI) / 2), 0, Math.sin(a + (k2 * Math.PI) / 2));
      const v = [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([x, y]) => c.clone().addScaledVector(ax, (x * s2) / 2).add(new Vector3(0, (y * s2) / 2, 0)));
      for (const [i, uvv] of [[0, [0, 0]], [1, [1, 0]], [2, [1, 1]], [0, [0, 0]], [2, [1, 1]], [3, [0, 1]]]) {
        fp.push(v[i].x, v[i].y, v[i].z);
        fn.push(nrm.x, nrm.y, nrm.z);
        fu.push(...uvv);
      }
    }
  }
  const fLeaf = new BufferGeometry();
  fLeaf.setAttribute('position', new Float32BufferAttribute(fp, 3));
  fLeaf.setAttribute('normal', new Float32BufferAttribute(fn, 3));
  fLeaf.setAttribute('uv', new Float32BufferAttribute(fu, 2));
  const fTrunk = new CylinderGeometry(0.38, 0.60, 4.9, 8, 1, true).translate(T[0], 2.45, T[1]);
  const fBark = merge([
    new CylinderGeometry(0.08, 0.2, 6, 5, 1, true).rotateZ(0.6).translate(T[0] - 1.6, 6.8, T[1]),
    new CylinderGeometry(0.08, 0.2, 6, 5, 1, true).rotateZ(-0.6).translate(T[0] + 1.6, 6.8, T[1]),
    new CylinderGeometry(0.08, 0.2, 6, 5, 1, true).rotateX(0.6).translate(T[0], 6.8, T[1] + 1.6),
  ]);
  const far = new Group();
  far.name = 'tree-far';
  far.visible = false;
  far.add(new Mesh(fTrunk, M.paint), new Mesh(fBark, M.bark), new Mesh(fLeaf, M.leaf));
  far.children.forEach((m) => { m.castShadow = true; });
  const trisFar = fp.length / 9 + fTrunk.index.count / 3 + fBark.attributes.position.count / 3;

  const group = new Group();
  group.name = 'props-diversity-tree';
  group.add(groundGrp, near, far, lodPump(near, far, T, FAR));
  return {
    id: 'props-diversity-tree',
    group,
    solids,
    clear: [plazaMask],
    stats: { tris, trisFar, draws: groundGrp.children.length + near.children.length, drawsFar: groundGrp.children.length + far.children.length, clusters },
    update() {},
  };
}
