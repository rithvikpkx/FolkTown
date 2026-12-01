// Purdue "World's Largest Drum" (Purdue All-American Marching Band Big Bass Drum, built 1921 by Leedy Mfg. Co., enlarged 1937),
// displayed on the clean scored concrete North Plaza of Marc & Sharon Hagle Hall at (-402.0, 5.0).
// v2 upgrades: repaired high-res Spade-P + "Purdue" + arched "WORLD'S LARGEST DRUM" + Remo Weatherking crown head art,
// metallic Old-Gold 16-panel shell with alternating white/black mother-of-pearl 3-diamond harlequin inlays + central chrome
// turnbuckle lugs + brass maker badge, 2-wheel Ø 0.94 m Ford Model-A 36-spoke gold wire wheels + central differential pumpkin +
// 4 grounded fold-down A-frame parking stands + brass push-bar ball finials + 2 fleece bass drum mallets + clean Hagle plaza pad.
import {
  BoxGeometry, CircleGeometry, ClampToEdgeWrapping, CylinderGeometry, DoubleSide, FrontSide,
  Group, Matrix4, Mesh, MeshStandardMaterial, Quaternion, RingGeometry, SphereGeometry, TorusGeometry, Vector3,
} from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { tex } from './lib/common.js';
import { canvasTex, lodPump, markPlaza } from './lib/g7-extras-kit.js';

const C = [-402.0, 5.0]; // Hagle Hall North Plaza display position
const R = 1.19, Y = 1.98, HW = 0.57; // Ø 2.38 m head, axis y = 1.98 m (top ~3.22 m), shell width 1.14 m
const RODS = 16, WR = 0.47, WZ = 0.76, AY = 0.495; // 16 tension rods; Ø 0.94 m wheels sitting cleanly on y = 0.025 concrete pad
const PAD_Y = 0.025;
const FAR = 200;

const up = new Vector3(0, 1, 0);
function rod(a, b, r, seg = 8, rTop = r) {
  const A = new Vector3(...a), B = new Vector3(...b), d = B.clone().sub(A), L = d.length();
  const g = new CylinderGeometry(rTop, r, L, seg, 1, false);
  g.applyMatrix4(new Matrix4().compose(A.clone().add(B).multiplyScalar(0.5), new Quaternion().setFromUnitVectors(up, d.normalize()), new Vector3(1, 1, 1)));
  return g;
}
const at = (g, x, y, z, rx = 0, ry = 0, rz = 0) => {
  g.rotateX(rx);
  g.rotateY(ry);
  g.rotateZ(rz);
  g.translate(x, y, z);
  return g;
};
const merge = (list) => {
  const g = mergeGeometries(list.map((x) => (x.index ? x.toNonIndexed() : x)), false);
  list.forEach((x) => x.dispose());
  return g;
};

function scoredConcreteTex() {
  return canvasTex(256, 256, (g, w, h) => {
    g.fillStyle = '#cac6bd';
    g.fillRect(0, 0, w, h);
    let s = 41;
    const rnd = () => ((s = (s * 16807) % 2147483647) / 2147483647);
    for (let i = 0; i < 280; i++) {
      g.fillStyle = rnd() > 0.5 ? '#c1bdb3' : '#d3cfc7';
      const sz = 2 + rnd() * 4;
      g.fillRect(rnd() * w, rnd() * h, sz, sz);
    }
    // Control-joint score lines (2x2 slabs per tile)
    g.strokeStyle = '#9f9b92';
    g.lineWidth = 2;
    for (const p of [0, 128]) {
      g.beginPath(); g.moveTo(p, 0); g.lineTo(p, h); g.stroke();
      g.beginPath(); g.moveTo(0, p); g.lineTo(w, p); g.stroke();
    }
  });
}

export async function build(G = {}, zone = {}) {
  const shellT = tex('hifi/g7-extras/drum-shell-v2.jpg');
  shellT.repeat.set(RODS / 2, 1);
  shellT.offset.set(0.25 / (RODS / 2), 0);

  const headT = tex('hifi/g7-extras/drum-head-v2.jpg');
  headT.wrapS = headT.wrapT = ClampToEdgeWrapping;
  const headFarT = tex('hifi/g7-extras/drum-head-v2-far.jpg');
  headFarT.wrapS = headFarT.wrapT = ClampToEdgeWrapping;

  const concT = scoredConcreteTex();
  concT.repeat.set(5, 4);

  const M = {
    shell: new MeshStandardMaterial({ map: shellT, color: 0xf6e6b8, metalness: 0.62, roughness: 0.28, envMapIntensity: 1.35, side: DoubleSide }),
    head: new MeshStandardMaterial({ map: headT, color: 0xd8d6d0, emissiveMap: headT, emissive: 0x9c9990, roughness: 0.48, side: FrontSide }),
    black: new MeshStandardMaterial({ color: 0x151618, roughness: 0.30, metalness: 0.28 }),
    chrome: new MeshStandardMaterial({ color: 0xecf0f5, roughness: 0.13, metalness: 0.88, envMapIntensity: 1.6 }),
    gold: new MeshStandardMaterial({ color: 0xd8a83c, roughness: 0.30, metalness: 0.68, envMapIntensity: 1.3 }),
    rubber: new MeshStandardMaterial({ color: 0x1c1d1f, roughness: 0.86, metalness: 0.05 }),
    wood: new MeshStandardMaterial({ color: 0xc29258, roughness: 0.52, metalness: 0.05 }),
    fleece: new MeshStandardMaterial({ color: 0xf4efe2, roughness: 0.95, metalness: 0.0 }),
    plaza: new MeshStandardMaterial({ map: concT, roughness: 0.88 }),
  };
  M.shell.userData.campusProbe = true;
  M.chrome.userData.campusProbe = true;
  M.gold.userData.campusProbe = true;

  const P = { shell: [], head: [], black: [], chrome: [], gold: [], rubber: [], wood: [], fleece: [], plaza: [] };

  // ---- 0. Clean Scored Concrete Hagle North Plaza Apron (prevents grass tufts around carriage wheels!) ----
  P.plaza.push(at(new BoxGeometry(16.0, PAD_Y, 12.6), 0, PAD_Y * 0.5, 1.2));
  // Subtle north curb edge bordering 3rd St cycle/promenade apron
  P.plaza.push(at(new BoxGeometry(16.0, 0.055, 0.24), 0, 0.0275, -5.0));

  // ---- 1. Drum Shell, North & South Heads, Gloss-Black Counter-Hoops, 16 Chrome Tension Rods & Lugs ----
  P.shell.push(at(new CylinderGeometry(R, R, 2 * HW, 96, 1, true), 0, Y, 0, Math.PI / 2, 0, Math.PI / 2));
  for (const s of [-1, 1]) {
    const z = s * (HW + 0.006);
    P.head.push(at(new CircleGeometry(R * 0.996, 96), 0, Y, z, 0, s < 0 ? Math.PI : 0, 0));
    // Deep gloss-black wooden counter-hoops (width ~0.085 m, radial thickness ~0.038 m)
    P.black.push(at(new RingGeometry(R * 0.976, R + 0.044, 96, 1), 0, Y, z + s * 0.014, 0, s < 0 ? Math.PI : 0, 0));
    P.black.push(at(new RingGeometry(R * 0.985, R + 0.044, 96, 1), 0, Y, s * (HW - 0.042), 0, s > 0 ? Math.PI : 0, 0));
    P.black.push(at(new CylinderGeometry(R + 0.044, R + 0.044, 0.095, 96, 1, true), 0, Y, s * (HW + 0.005), Math.PI / 2));
    P.chrome.push(at(new TorusGeometry(R + 0.045, 0.009, 6, 96), 0, Y, s * (HW + 0.052)));
  }

  for (let i = 0; i < RODS; i++) {
    const q = (i / RODS) * Math.PI * 2, c = Math.cos(q), sn = Math.sin(q), rr = R + 0.056;
    // Long continuous chrome tension rod spanning counter-hoop to counter-hoop (04)
    P.chrome.push(rod([c * rr, Y + sn * rr, -HW - 0.052], [c * rr, Y + sn * rr, HW + 0.052], 0.0085, 8));
    // Central chrome turnbuckle / sleeve lug mounted on shell midline (style-sheet!)
    const midLug = new CylinderGeometry(0.016, 0.016, 0.095, 8);
    midLug.rotateX(Math.PI / 2);
    midLug.translate(c * rr, Y + sn * rr, 0);
    P.chrome.push(midLug);
    const midPost = new BoxGeometry(0.022, 0.046, 0.036);
    midPost.rotateZ(q - Math.PI / 2);
    midPost.translate(c * (R + 0.028), Y + sn * (R + 0.028), 0);
    P.chrome.push(midPost);

    for (const s of [-1, 1]) {
      // Chrome claw hook gripping outer edge of black counter-hoop + tension nut + shell casing lug (04)
      const claw = new BoxGeometry(0.046, 0.042, 0.068);
      claw.rotateZ(q);
      claw.translate(c * (R + 0.058), Y + sn * (R + 0.058), s * (HW + 0.038));
      P.chrome.push(claw);

      const lug = new BoxGeometry(0.032, 0.034, 0.064);
      lug.rotateZ(q);
      lug.translate(c * (R + 0.026), Y + sn * (R + 0.026), s * (HW - 0.095));
      P.chrome.push(lug);
    }
  }

  // Circular brass Leedy / Purdue Bands maker badge at 12 o'clock + side air-vent grommets (04-shell-gold-diamonds-pab52.jpg!)
  P.gold.push(at(new CylinderGeometry(0.055, 0.055, 0.014, 20), 0, Y + R + 0.004, 0));
  P.chrome.push(at(new CylinderGeometry(0.022, 0.022, 0.018, 14), 0, Y + R + 0.005, 0));
  for (const s of [-0.19, 0.19]) {
    P.gold.push(at(new CylinderGeometry(0.016, 0.016, 0.014, 12), R + 0.004, Y, s, 0, 0, Math.PI / 2));
  }

  // ---- 2. Ford Model-A Live Axle w/ Central Differential "Pumpkin" & Two Ø 0.94 m 36-Spoke Gold Wire Wheels ----
  P.black.push(rod([0, AY, -WZ - 0.06], [0, AY, WZ + 0.06], 0.036, 12));
  // Central Ford Model-A banjo differential housing ("pumpkin") + tapered axle bells (03, 06)
  P.black.push(at(new SphereGeometry(0.115, 16, 12), 0, AY, 0));
  P.black.push(at(new CylinderGeometry(0.125, 0.125, 0.055, 16), 0, AY, 0, 0, 0, Math.PI / 2));
  P.black.push(rod([0, AY, -0.34], [0, AY, 0.34], 0.058, 12));

  for (const s of [-1, 1]) {
    const z = s * WZ;
    // Rounded black pneumatic tire + sidewall shoulders
    P.rubber.push(at(new TorusGeometry(WR - 0.048, 0.050, 12, 56), 0, AY, z));
    P.rubber.push(at(new CylinderGeometry(WR - 0.055, WR - 0.055, 0.082, 48, 1, true), 0, AY, z, Math.PI / 2));
    // Old-Gold steel drop-center rim, brake drum & stepped Ford hubcap
    P.gold.push(at(new TorusGeometry(WR - 0.098, 0.022, 8, 48), 0, AY, z));
    P.gold.push(at(new CylinderGeometry(WR - 0.088, WR - 0.088, 0.058, 48, 1, true), 0, AY, z, Math.PI / 2));
    P.black.push(at(new CylinderGeometry(0.135, 0.135, 0.055, 20), 0, AY, z - s * 0.035, Math.PI / 2)); // inner brake drum
    P.gold.push(at(new CylinderGeometry(0.078, 0.092, 0.16, 18), 0, AY, z + s * 0.02, Math.PI / 2));
    P.gold.push(at(new CylinderGeometry(0.048, 0.064, 0.065, 18), 0, AY, z + s * 0.12, Math.PI / 2));
    P.chrome.push(at(new CylinderGeometry(0.026, 0.026, 0.022, 6), 0, AY, z + s * 0.158, Math.PI / 2));
    // 36 thin tangent-laced gold wire spokes (inner + outer hub flange rings, 01, 03!)
    const SPOKES = 36;
    for (let k = 0; k < SPOKES; k++) {
      const q = (k / SPOKES) * Math.PI * 2, f = k % 2 ? 1 : -1, qh = q + f * 0.38;
      P.gold.push(rod(
        [Math.cos(qh) * 0.072, AY + Math.sin(qh) * 0.072, z + f * 0.056],
        [Math.cos(q) * (WR - 0.098), AY + Math.sin(q) * (WR - 0.098), z + f * 0.010],
        0.0042,
        5,
      ));
    }
  }

  // ---- 3. Gloss-Black Tubular Cradle, Waist-High Push Bars w/ Brass Finials & 4 Fold-Down A-Frame Parking Stands ----
  const T = 0.024, ZR = 0.67, YR = 0.66;
  const shellBottom = (x) => Y - Math.sqrt(Math.max(0.05, R * R - x * x));

  for (const s of [-1, 1]) {
    const z = s * ZR;
    P.black.push(rod([-1.28, YR, z], [1.28, YR, z], T, 8)); // longitudinal side rail
    P.black.push(rod([0, AY, z], [0, YR, z], 0.044, 8)); // axle spring perch
    P.black.push(rod([-0.38, YR, z], [0, AY + 0.02, z], T, 8));
    P.black.push(rod([0.38, YR, z], [0, AY + 0.02, z], T, 8));
    // Curved lower cradle arc hugging the drum shell between x = -0.68..+0.68 (03)
    const arcSegs = 8;
    for (let ia = 0; ia < arcSegs; ia++) {
      const x0 = -0.68 + (1.36 * ia) / arcSegs, x1 = -0.68 + (1.36 * (ia + 1)) / arcSegs;
      P.black.push(rod([x0, shellBottom(x0) - 0.035, z * 0.58], [x1, shellBottom(x1) - 0.035, z * 0.58], T * 0.9, 8));
    }

    for (const e of [-1, 1]) {
      P.black.push(rod([e * 1.28, YR, z], [e * 1.48, 1.05, z], T, 8)); // riser to waist-high push bar (~1.05 m, 03/04)
      P.black.push(rod([e * 0.66, YR, z], [e * 1.48, 1.05, z], T * 0.82, 8)); // diagonal truss brace
      // Fold-down A-frame parking stabilizer leg + diagonal lock strut + rubber foot pad resting on PAD_Y (06!)
      P.black.push(rod([e * 1.22, YR, z], [e * 1.26, PAD_Y + 0.02, z], T * 0.95, 8));
      P.black.push(rod([e * 0.88, YR, z], [e * 1.25, PAD_Y + 0.22, z], T * 0.72, 6));
      P.rubber.push(at(new CylinderGeometry(0.058, 0.066, 0.028, 12), e * 1.26, PAD_Y + 0.014, z));
      P.black.push(rod([e * 0.62, 0.34, z], [e * 0.62, YR, z], T * 0.85, 8));
    }
  }

  for (const e of [-1, 1]) {
    // Full-width waist-high push bar (x = ±1.48 m, y = 1.05 m) + spherical brass end finials (04!)
    P.black.push(rod([e * 1.48, 1.05, -1.16], [e * 1.48, 1.05, 1.16], 0.027, 10));
    for (const s of [-1, 1]) {
      P.rubber.push(at(new CylinderGeometry(0.032, 0.032, 0.18, 10), e * 1.48, 1.05, s * 1.04, Math.PI / 2));
      P.gold.push(at(new SphereGeometry(0.042, 12, 10), e * 1.48, 1.05, s * 1.17));
    }
    P.black.push(rod([e * 0.62, YR, -ZR], [e * 0.62, YR, ZR], T, 8));
    P.black.push(rod([e * 0.62, 0.34, -ZR], [e * 0.62, 0.34, ZR], T, 8));
    P.black.push(rod([e * 1.24, 0.26, -ZR], [e * 1.24, 0.26, ZR], T * 0.78, 8));
    for (const z of [-0.39, 0.39]) {
      const yb = shellBottom(e * 0.62);
      P.black.push(rod([e * 0.62, YR, z], [e * 0.62, yb + 0.008, z], T, 8));
      P.rubber.push(at(new BoxGeometry(0.18, 0.042, 0.11), e * 0.62, yb - 0.008, z, 0, 0, Math.atan2(e * 0.62, Math.sqrt(R * R - 0.384))));
    }
  }

  // ---- 4. Two Signature Purdue AAMB White Fleece-Headed Bass Drum Mallets Hung on Side Cradle Hooks (01, 03!) ----
  for (const [mx, tiltZ] of [[-0.92, 0.14], [-1.08, -0.09]]) {
    const hz = ZR + 0.045, hy = YR + 0.04;
    // Steel J-hook on South side rail + black wrist lanyard
    P.chrome.push(rod([mx, YR, ZR], [mx, hy, hz + 0.02], 0.006, 6));
    P.black.push(at(new TorusGeometry(0.026, 0.005, 6, 12), mx, hy - 0.015, hz + 0.02));
    // Turned hickory shaft hanging slightly canted + puffy white lamb's-wool fleece beater head
    const bx = mx + Math.sin(tiltZ) * 0.44, by = hy - Math.cos(tiltZ) * 0.44, bz = hz + 0.025;
    P.wood.push(rod([mx, hy - 0.02, bz], [bx, by, bz], 0.013, 8, 0.016));
    const headBall = new SphereGeometry(0.072, 14, 12);
    headBall.scale(0.92, 1.18, 0.92);
    headBall.rotateZ(tiltZ);
    headBall.translate(bx + Math.sin(tiltZ) * 0.04, by - Math.cos(tiltZ) * 0.04, bz);
    P.fleece.push(headBall);
  }

  const near = new Group();
  near.name = 'drum-near';
  const groundGrp = new Group();
  groundGrp.name = 'drum-ground';
  let tris = 0;

  for (const [k, list] of Object.entries(P)) {
    if (!list.length) continue;
    const g = merge(list);
    g.translate(C[0], 0, C[1]);
    g.computeBoundingSphere();
    tris += g.attributes.position.count / 3;
    const m = new Mesh(g, M[k]);
    m.castShadow = k !== 'plaza';
    m.receiveShadow = true;
    (k === 'plaza' ? groundGrp : near).add(m);
  }

  // ---- Far LOD: low-seg shell + v2 heads, wheels & frame ----
  const FM = {
    shell: M.shell,
    head: new MeshStandardMaterial({ map: headFarT, color: 0xd8d6d0, emissiveMap: headFarT, emissive: 0x9c9990, roughness: 0.56 }),
    black: M.black,
  };
  const FP = {
    shell: [at(new CylinderGeometry(R, R, 2 * HW, 24, 1, true), 0, Y, 0, Math.PI / 2, 0, Math.PI / 2)],
    head: [],
    black: [],
  };
  for (const s of [-1, 1]) {
    FP.head.push(at(new CircleGeometry(R, 24), 0, Y, s * (HW + 0.02), 0, s < 0 ? Math.PI : 0, 0));
    FP.black.push(at(new CylinderGeometry(R + 0.045, R + 0.045, 0.1, 24, 1, true), 0, Y, s * (HW + 0.015), Math.PI / 2));
    FP.black.push(at(new CylinderGeometry(WR, WR, 0.1, 16), 0, AY, s * WZ, Math.PI / 2));
    FP.black.push(at(new BoxGeometry(2.6, 0.05, 0.05), 0, YR, s * ZR));
  }
  for (const e of [-1, 1]) {
    FP.black.push(
      at(new BoxGeometry(0.06, 0.06, 2.34), e * 1.48, 1.05, 0),
      at(new BoxGeometry(0.05, 0.42, 0.05), e * 1.38, 0.85, 0),
    );
  }
  const far = new Group();
  far.name = 'drum-far';
  far.visible = false;
  let trisFar = 0;
  for (const [k, list] of Object.entries(FP)) {
    const g = merge(list);
    g.translate(C[0], 0, C[1]);
    g.computeBoundingSphere();
    trisFar += g.attributes.position.count / 3;
    const m = new Mesh(g, FM[k]);
    m.castShadow = true;
    far.add(m);
  }

  // Register Hagle North Plaza & adjacent 3rd St promenade strip on zone.areas + clear so ZERO grass tufts or yellow road lines appear!
  const plazaMask = [
    [C[0] - 14.0, C[1] - 15.0],
    [C[0] + 14.0, C[1] - 15.0],
    [C[0] + 14.0, C[1] + 9.0],
    [C[0] - 14.0, C[1] + 9.0],
  ];
  markPlaza(zone, 'props-drum-hagle-plaza', plazaMask);

  const group = new Group();
  group.name = 'props-drum';
  group.add(groundGrp, near, far, lodPump(near, far, C, FAR));

  const solids = [[[C[0] - 1.54, C[1] - 1.22], [C[0] + 1.54, C[1] - 1.22], [C[0] + 1.54, C[1] + 1.22], [C[0] - 1.54, C[1] + 1.22]]];
  return {
    id: 'props-drum',
    group,
    solids,
    clear: [plazaMask],
    stats: { tris, trisFar, draws: groundGrp.children.length + near.children.length, drawsFar: groundGrp.children.length + far.children.length },
    update() {},
  };
}
