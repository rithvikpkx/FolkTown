// Purdue "World's Largest Drum" (Purdue All-American Marching Band big bass drum), rolled out on the plaza north of Hagle Hall.
// build(G, zone) -> { id, group, solids, update, stats }. World coords, sits on y = 0.
// Real dimensions (Wikipedia "Purdue Big Bass Drum"; Purdue Bands): built 1921 at 7 ft 3 in x 3 ft 9 in, enlarged "several inches" in 1937
// -> head Ø 2.38 m, shell 1.14 m wide; "over 10 ft tall" on its carriage (head top 3.17 m); wheels Ø 0.94 m (~40% of the head, as in the tour photo); drum 315 lb + carriage 250 lb.
// Carriage: Ford Model A back axle with steel wire-spoke rims (2 wheels, one outboard of each head), black tubular frame with a push bar
// at hand height fore and aft (photos pab51/pab52 in reference/hifi/props-drum/). Heads face north/south; the cart rolls east-west.
// Head art: textures baked by reference/hifi/props-drum/bake-head.py from a frontal 2017 photo (logo colour-keyed + Optima lettering).
import { CircleGeometry, CylinderGeometry, Group, Matrix4, Mesh, MeshStandardMaterial, Quaternion, RingGeometry, TorusGeometry, Vector3, DoubleSide, FrontSide, BoxGeometry } from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { tex } from './lib/common.js';
import { lodPump } from './lib/g7-extras-kit.js';

const C = [-402, 5]; // drum centre on the ground (plaza north of Hagle Hall, between the 3rd St bike path and the Hagle footway)
const R = 1.19, Y = 1.98, HW = 0.57; // head radius (Ø 2.38 m ≈ 7 ft 10 in: 7 ft 3 in + the 1937 enlargement; published estimates 7.5–8 ft), drum axis height, half shell width
const RODS = 16, WR = 0.47, WZ = 0.76, AY = 0.47; // tension rods; wheel radius, wheel z offset, axle height
const FAR = 200;

const up = new Vector3(0, 1, 0);
// cylinder between two local points
function rod(a, b, r, seg = 8) {
  const A = new Vector3(...a), B = new Vector3(...b), d = B.clone().sub(A), L = d.length();
  const g = new CylinderGeometry(r, r, L, seg, 1, false);
  g.applyMatrix4(new Matrix4().compose(A.clone().add(B).multiplyScalar(0.5), new Quaternion().setFromUnitVectors(up, d.normalize()), new Vector3(1, 1, 1)));
  return g;
}
const at = (g, x, y, z, rx = 0, ry = 0, rz = 0) => { g.rotateX(rx); g.rotateY(ry); g.rotateZ(rz); g.translate(x, y, z); return g; };
const merge = (list) => { const g = mergeGeometries(list.map((x) => (x.index ? x.toNonIndexed() : x)), false); list.forEach((x) => x.dispose()); return g; };

export async function build(G = {}, zone = {}) {
  const shellT = tex('hifi/props-drum/shell.jpg'); shellT.repeat.set(RODS / 2, 1); shellT.offset.set(0.25 / (RODS / 2), 0);
  const headT = tex('hifi/props-drum/head.jpg'); headT.wrapS = headT.wrapT = 1001; // ClampToEdge
  const headFarT = tex('hifi/props-drum/head-far.jpg'); headFarT.wrapS = headFarT.wrapT = 1001;
  const M = {
    shell: new MeshStandardMaterial({ map: shellT, color: 0xd6cfba, metalness: 0.15, roughness: 0.42, side: DoubleSide }),
    head: new MeshStandardMaterial({ map: headT, color: 0xcccccc, emissiveMap: headT, emissive: 0xb0b0b0, roughness: 0.55, side: FrontSide }), // emissive lift: the Mylar head reads bright white in every photo, even shaded
    black: new MeshStandardMaterial({ color: 0x141414, roughness: 0.42, metalness: 0.2 }),
    chrome: new MeshStandardMaterial({ color: 0xe4e6ea, roughness: 0.18, metalness: 0.75 }),
    gold: new MeshStandardMaterial({ color: 0xc89a3c, roughness: 0.38, metalness: 0.55 }),
    rubber: new MeshStandardMaterial({ color: 0x1b1b1b, roughness: 0.9 }),
  };
  const P = { shell: [], head: [], black: [], chrome: [], gold: [], rubber: [] };

  // ---- drum: shell (open cylinder along z), two heads, black counter-hoops with chrome edges, tension rods + claw lugs ----
  P.shell.push(at(new CylinderGeometry(R, R, 2 * HW, 96, 1, true), 0, Y, 0, Math.PI / 2, 0, Math.PI / 2));
  for (const s of [-1, 1]) {
    const z = s * (HW + 0.006);
    // head membrane: south head faces +z; north head faces -z (rotated pi about y so the lettering reads left-to-right from the north)
    P.head.push(at(new CircleGeometry(R * 0.995, 96), 0, Y, z, 0, s < 0 ? Math.PI : 0, 0));
    // counter-hoop: flat black ring over the membrane edge + a band around it
    P.black.push(at(new RingGeometry(R * 0.978, R + 0.045, 96, 1), 0, Y, z + s * 0.012, 0, s < 0 ? Math.PI : 0, 0));
    P.black.push(at(new CylinderGeometry(R + 0.045, R + 0.045, 0.1, 96, 1, true), 0, Y, s * (HW + 0.015), Math.PI / 2));
    P.chrome.push(at(new TorusGeometry(R + 0.045, 0.012, 6, 96), 0, Y, s * (HW + 0.065)));
    P.chrome.push(at(new TorusGeometry(R + 0.04, 0.008, 5, 96), 0, Y, s * (HW - 0.035)));
  }
  for (let i = 0; i < RODS; i++) {
    const q = (i / RODS) * Math.PI * 2, c = Math.cos(q), sn = Math.sin(q), rr = R + 0.055;
    P.chrome.push(rod([c * rr, Y + sn * rr, -HW - 0.05], [c * rr, Y + sn * rr, HW + 0.05], 0.009, 6));
    for (const s of [-1, 1]) {
      // claw lug hooked over the hoop + tension nut block on the rod
      const g = new BoxGeometry(0.05, 0.045, 0.07); g.rotateZ(q); g.translate(c * (R + 0.06), Y + sn * (R + 0.06), s * (HW + 0.04)); P.chrome.push(g);
      const n = new BoxGeometry(0.03, 0.03, 0.05); n.rotateZ(q); n.translate(c * rr, Y + sn * rr, s * (HW - 0.09)); P.chrome.push(n);
    }
  }

  // ---- carriage: Model A axle, two wire-spoke wheels (gold rims/spokes/hubs, black tyres) outboard of the heads ----
  P.black.push(rod([0, AY, -WZ - 0.05], [0, AY, WZ + 0.05], 0.035, 10));
  for (const s of [-1, 1]) {
    const z = s * WZ;
    P.rubber.push(at(new TorusGeometry(WR - 0.045, 0.048, 10, 48), 0, AY, z));
    P.gold.push(at(new TorusGeometry(WR - 0.1, 0.022, 6, 48), 0, AY, z));
    P.gold.push(at(new CylinderGeometry(WR - 0.085, WR - 0.085, 0.05, 48, 1, true), 0, AY, z, Math.PI / 2));
    P.gold.push(at(new CylinderGeometry(0.075, 0.09, 0.16, 16), 0, AY, z + s * 0.02, Math.PI / 2));
    P.gold.push(at(new CylinderGeometry(0.05, 0.065, 0.06, 16), 0, AY, z + s * 0.12, Math.PI / 2));
    for (let k = 0; k < 32; k++) {
      // laced spokes: alternate hub flanges (inner/outer), tangential offset like a real wire wheel
      const q = (k / 32) * Math.PI * 2, f = k % 2 ? 1 : -1, qh = q + f * 0.35;
      P.gold.push(rod([Math.cos(qh) * 0.07, AY + Math.sin(qh) * 0.07, z + f * 0.055], [Math.cos(q) * (WR - 0.1), AY + Math.sin(q) * (WR - 0.1), z], 0.0045, 4));
    }
  }
  // ---- black tubular frame: side rails, axle hangers, cradle with saddle posts under the shell, push bars fore and aft, lower rails, rest legs ----
  const T = 0.024, ZR = 0.67, YR = 0.64;
  const shellBottom = (x) => Y - Math.sqrt(R * R - x * x);
  for (const s of [-1, 1]) {
    const z = s * ZR;
    P.black.push(rod([-1.22, YR, z], [1.22, YR, z], T, 8)); // side rail
    P.black.push(rod([0, AY, z], [0, YR, z], 0.045, 8)); // axle hanger (spring perch)
    P.black.push(rod([-0.35, YR, z], [0, AY + 0.02, z], T, 8)); P.black.push(rod([0.35, YR, z], [0, AY + 0.02, z], T, 8));
    for (const e of [-1, 1]) {
      P.black.push(rod([e * 1.22, YR, z], [e * 1.32, 1.02, z * 1.0], T, 8)); // riser to the push bar
      P.black.push(rod([e * 0.62, YR, z], [e * 1.32, 1.02, z], T * 0.8, 8)); // diagonal brace
      P.black.push(rod([e * 1.18, YR, z], [e * 1.18, 0.03, z], T, 8)); // parking leg
      P.black.push(at(new BoxGeometry(0.12, 0.03, 0.12), e * 1.18, 0.015, z));
      P.black.push(rod([e * 0.6, 0.3, z], [e * 0.6, YR, z], T * 0.8, 8));
    }
  }
  for (const e of [-1, 1]) {
    P.black.push(rod([e * 1.32, 1.02, -1.18], [e * 1.32, 1.02, 1.18], 0.028, 10)); // push bar (wider than the track; held at both ends)
    for (const s of [-1, 1]) P.chrome.push(at(new CylinderGeometry(0.034, 0.034, 0.16, 10), e * 1.32, 1.02, s * 1.1, Math.PI / 2)); // grips
    P.black.push(rod([e * 0.6, YR, -ZR], [e * 0.6, YR, ZR], T, 8)); // cradle cross tube
    P.black.push(rod([e * 0.6, 0.3, -ZR], [e * 0.6, 0.3, ZR], T, 8)); // lower rail
    P.black.push(rod([e * 1.18, 0.25, -ZR], [e * 1.18, 0.25, ZR], T * 0.8, 8)); // leg tie
    for (const z of [-0.38, 0.38]) {
      const yb = shellBottom(e * 0.6);
      P.black.push(rod([e * 0.6, YR, z], [e * 0.6, yb + 0.01, z], T, 8)); // saddle post
      P.black.push(at(new BoxGeometry(0.16, 0.04, 0.1), e * 0.6, yb - 0.005, z, 0, 0, Math.atan2(e * 0.6, Math.sqrt(R * R - 0.36)) * -1 * -1));
    }
  }

  const near = new Group(); near.name = 'drum-near';
  let tris = 0;
  for (const [k, list] of Object.entries(P)) {
    if (!list.length) continue;
    const g = merge(list); g.translate(C[0], 0, C[1]); g.computeBoundingSphere();
    tris += g.attributes.position.count / 3;
    const m = new Mesh(g, M[k]); m.castShadow = m.receiveShadow = true; near.add(m);
  }

  // ---- far LOD: low-seg shell + heads (256 px art), wheel discs, push bars: 3 draws, ~600 tris ----
  const FM = { shell: M.shell, head: new MeshStandardMaterial({ map: headFarT, color: 0xcccccc, emissiveMap: headFarT, emissive: 0xb0b0b0, roughness: 0.62 }), black: M.black };
  const FP = { shell: [at(new CylinderGeometry(R, R, 2 * HW, 24, 1, true), 0, Y, 0, Math.PI / 2, 0, Math.PI / 2)], head: [], black: [] };
  for (const s of [-1, 1]) {
    FP.head.push(at(new CircleGeometry(R, 24), 0, Y, s * (HW + 0.02), 0, s < 0 ? Math.PI : 0, 0));
    FP.black.push(at(new CylinderGeometry(R + 0.045, R + 0.045, 0.1, 24, 1, true), 0, Y, s * (HW + 0.015), Math.PI / 2));
    FP.black.push(at(new CylinderGeometry(WR, WR, 0.1, 16), 0, AY, s * WZ, Math.PI / 2));
    FP.black.push(at(new BoxGeometry(2.5, 0.05, 0.05), 0, YR, s * ZR));
  }
  for (const e of [-1, 1]) FP.black.push(at(new BoxGeometry(0.06, 0.06, 2.36), e * 1.32, 1.02, 0), at(new BoxGeometry(0.05, 0.4, 0.05), e * 1.27, 0.83, 0));
  const far = new Group(); far.name = 'drum-far'; far.visible = false;
  let trisFar = 0;
  for (const [k, list] of Object.entries(FP)) {
    const g = merge(list); g.translate(C[0], 0, C[1]); g.computeBoundingSphere(); trisFar += g.attributes.position.count / 3;
    const m = new Mesh(g, FM[k]); m.castShadow = true; far.add(m);
  }

  const group = new Group(); group.name = 'props-drum';
  group.add(near, far, lodPump(near, far, C, FAR));
  // solid: carriage footprint (push bars x ±1.36, track/push-bar ends z ±1.2)
  const solids = [[[C[0] - 1.36, C[1] - 1.2], [C[0] + 1.36, C[1] - 1.2], [C[0] + 1.36, C[1] + 1.2], [C[0] - 1.36, C[1] + 1.2]]];
  return { id: 'props-drum', group, solids, stats: { tris, trisFar, draws: near.children.length, drawsFar: far.children.length }, update() {} };
}
