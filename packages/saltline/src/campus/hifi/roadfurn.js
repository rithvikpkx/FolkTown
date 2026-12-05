// Road-network street furniture for the extended hifi map (team world): prototypes + an emitter that bakes transformed
// copies into a tile's vertex-coloured buffers (one lit mesh + one unlit "glow" mesh per tile; see roads.js).
// Local frame of every prototype: origin at the foot, +y up, +x toward the road, faces (lenses, sign faces) on -z, so with
// Z = X x Y = the direction of travel on the right-hand side, faces look back at the approaching driver.
//   acorn   Purdue's black cast acorn post lamp (campus streets and walks)
//   cobra   galvanised cobra-head street light on a 9 m pole with a 2.6 m arm (arterials / town streets)
//   mast    signal mast arm: pole + arm of length L with a 3-lens head over each inbound lane (+ a name blade)
//   stop    R1-1 stop sign with two street name blades
import { BoxGeometry, Color, CylinderGeometry, LatheGeometry, Matrix4, Vector2, Vector3 } from 'three';
import { state as NIGHT } from './night.js';

// Street lamp globes and cobra lenses always go to the tile's lamp mesh (night.js lampMaterial: a frosted lit surface by day,
// warm emissive when the lamps are on, flipped live by the day/night toggle with uniforms only). ?lamps=1 / ?lamps=0 force
// them on / off. Signal lenses stay lit by day, as real ones are.
export const LAMPS_ON = NIGHT.lamps; // at load (night.js state.lamps is the live value)

export const FC = {
  black: new Color(0.03, 0.03, 0.035), dark: new Color(0.1, 0.1, 0.11), galv: new Color(0.55, 0.56, 0.56), conc: new Color(0.62, 0.6, 0.56),
  red: new Color(0.6, 0.03, 0.03), white: new Color(0.92, 0.92, 0.9), green: new Color(0.02, 0.32, 0.14), glass: new Color(1.0, 0.95, 0.84), frost: new Color(0.7, 0.69, 0.65),
  lensR: new Color(1.0, 0.12, 0.05), lensY: new Color(1.0, 0.62, 0.05), lensG: new Color(0.1, 1.0, 0.55),
  offR: new Color(0.18, 0.03, 0.02), offY: new Color(0.2, 0.13, 0.02), offG: new Color(0.02, 0.14, 0.08),
};

// a part: non-indexed positions + normals, a colour, glow (unlit buffer) flag or 'lamp' (lamp glass buffer)
const part = (g, col, glow = false) => { const n = g.index ? g.toNonIndexed() : g; return { p: n.attributes.position.array, n: n.attributes.normal.array, col, glow: glow === true, lamp: glow === 'lamp' }; };
const at = (g, x, y, z) => g.translate(x, y, z);

const ACORN = (() => {
  const globe = new LatheGeometry([[0.0, 0], [0.12, 0.02], [0.22, 0.14], [0.27, 0.36], [0.25, 0.56], [0.17, 0.74], [0.07, 0.84], [0, 0.86]].map(([r, y]) => new Vector2(r, y)), 12);
  return [
    part(at(new CylinderGeometry(0.17, 0.24, 0.75, 10), 0, 0.375, 0), FC.black),
    part(at(new CylinderGeometry(0.06, 0.075, 3.3, 8, 1, true), 0, 2.4, 0), FC.black),
    part(at(new CylinderGeometry(0.15, 0.09, 0.2, 10), 0, 4.15, 0), FC.black),
    part(at(globe, 0, 4.25, 0), FC.frost, 'lamp'),
    part(at(new CylinderGeometry(0.03, 0.16, 0.16, 10), 0, 5.14, 0), FC.black),
  ];
})();

const COBRA = [
  part(at(new CylinderGeometry(0.28, 0.32, 0.5, 8), 0, 0.25, 0), FC.conc),
  part(at(new CylinderGeometry(0.08, 0.13, 9, 8, 1, true), 0, 4.5, 0), FC.galv),
  part(at(new BoxGeometry(2.5, 0.07, 0.07).rotateZ(0.08), 1.25, 8.85, 0), FC.galv),
  part(at(new BoxGeometry(0.85, 0.17, 0.36), 2.75, 8.98, 0), FC.galv),
  part(at(new BoxGeometry(0.62, 0.03, 0.26), 2.75, 8.88, 0), FC.frost, 'lamp'),
];

// name blades (lettered by signs.js): [0] runs along the approach (long in local z), [1] across it (long in local x)
export const STOP_BLADES = [{ y: 2.78, len: 1.1, h: 0.2, t: 0.02 }, { y: 2.98, len: 1.1, h: 0.2, t: 0.02 }];
const STOP_BASE = [
  part(at(new CylinderGeometry(0.03, 0.03, 3.05, 6), 0, 1.52, 0), FC.galv),
  part(at(new CylinderGeometry(0.4, 0.4, 0.015, 8).rotateX(Math.PI / 2).rotateZ(Math.PI / 8), 0, 2.15, -0.045), FC.white),
  part(at(new CylinderGeometry(0.37, 0.37, 0.015, 8).rotateX(Math.PI / 2).rotateZ(Math.PI / 8), 0, 2.15, -0.055), FC.red),
];
const BLADE_A = part(at(new BoxGeometry(STOP_BLADES[0].t, STOP_BLADES[0].h, STOP_BLADES[0].len), 0, STOP_BLADES[0].y, 0), FC.green);
const BLADE_B = part(at(new BoxGeometry(STOP_BLADES[1].len, STOP_BLADES[1].h, STOP_BLADES[1].t), 0, STOP_BLADES[1].y, 0), FC.green);
// variants by which blades carry a name (bit 0: along, bit 1: across); a nameless street gets no blank blade
const STOPS = [0, 1, 2, 3].map((b) => [...STOP_BASE, ...(b & 1 ? [BLADE_A] : []), ...(b & 2 ? [BLADE_B] : [])]);
const STOP = STOPS[3];

// signal head (3 lenses facing -z) at local (x, y): lit = 0 red, 1 amber, 2 green
function head(x, y, lit) {
  const out = [part(at(new BoxGeometry(0.36, 1.02, 0.26), x, y, 0), FC.dark), part(at(new BoxGeometry(0.56, 1.24, 0.02), x, y, 0.14), FC.black)];
  const cols = [[FC.lensR, FC.offR], [FC.lensY, FC.offY], [FC.lensG, FC.offG]];
  for (let k = 0; k < 3; k++) {
    const yy = y + 0.33 - k * 0.33, on = k === lit;
    out.push(part(at(new CylinderGeometry(0.115, 0.115, 0.02, 12).rotateX(Math.PI / 2), x, yy, -0.14), on ? cols[k][0] : cols[k][1], on));
    out.push(part(at(new BoxGeometry(0.28, 0.03, 0.14), x, yy + 0.15, -0.19), FC.dark)); // visor
  }
  return out;
}
const mastCache = new Map();
export const MAST_BLADE = { y: 7.0, len: 1.5, h: 0.32, t: 0.03 };
export const mastBladeX = (L) => Math.min(L - 1, 2.6);
function MAST(L, heads, lit, blade = true) { // heads: distances from the pole along +x
  const k = L.toFixed(1) + '|' + heads.map((h) => h.toFixed(1)).join(',') + '|' + lit + '|' + blade;
  let m = mastCache.get(k);
  if (m) return m;
  m = [
    part(at(new CylinderGeometry(0.42, 0.42, 0.4, 10), 0, 0.2, 0), FC.conc),
    part(at(new CylinderGeometry(0.13, 0.18, 7.2, 10, 1, true), 0, 3.6, 0), FC.dark),
    part(at(new CylinderGeometry(0.06, 0.12, L, 8, 1, true).rotateZ(-Math.PI / 2), L / 2, 6.6, 0), FC.dark),
    ...(blade ? [part(at(new BoxGeometry(MAST_BLADE.len, MAST_BLADE.h, MAST_BLADE.t), mastBladeX(L), MAST_BLADE.y, 0), FC.green)] : []),
    ...heads.flatMap((x) => head(x, 6.0, lit)),
    ...head(-0.32, 3.1, lit).map((p) => p), // pole-mounted head for the near lane
  ];
  mastCache.set(k, m);
  return m;
}

export const PROTOS = { acorn: ACORN, cobra: COBRA, stop: STOP };
export function protoFor(f) { return f.kind === 'mast' ? MAST(f.len, f.heads, f.lit, f.cross !== '') : f.kind === 'stop' && f.blades !== undefined ? STOPS[f.blades] : PROTOS[f.kind]; }

const MX = new Matrix4(), VX = new Vector3(), VY = new Vector3(0, 1, 0), VZ = new Vector3();
/** light pool under a lamp (night.js poolGeometry spot), or null for furniture without a lamp */
export function poolSpot(f) {
  // radii sized so neighbouring pools along a street overlap a little (continuous lighting, not islands)
  if (f.kind === 'acorn') return { x: f.x, z: f.z, r: 9, k: 1 };
  if (f.kind !== 'cobra') return null;
  const l = Math.hypot(f.dx, f.dz) || 1;
  return { x: f.x + (f.dx / l) * 3.2, z: f.z + (f.dz / l) * 3.2, r: 15, k: 0.85 };
}
/** halo sprite at the lamp head (night.js haloGeometry spot), or null for furniture without a lamp */
export function haloSpot(f) {
  if (f.kind === 'acorn') return { x: f.x, y: f.y + 4.62, z: f.z, k: 0.8 };
  if (f.kind !== 'cobra') return null;
  const l = Math.hypot(f.dx, f.dz) || 1;
  return { x: f.x + (f.dx / l) * 2.75, y: f.y + 8.8, z: f.z + (f.dz / l) * 2.75, k: 1 };
}

/** bake prototype `parts` at (x, y, z) with local +x = (dx, dz) into F (lit) / L (glow) / Lm (lamp glass) Buf-like objects */
export function emit(F, L, parts, x, y, z, dx, dz, Lm = F) {
  const l = Math.hypot(dx, dz) || 1; dx /= l; dz /= l;
  VX.set(dx, 0, dz); VZ.set(-dz, 0, dx); // Z = X x Y
  MX.makeBasis(VX, VY, VZ);
  const e = MX.elements;
  for (const q of parts) {
    const B = q.glow ? L : q.lamp ? Lm : F, P = q.p, N = q.n;
    for (let i = 0; i < P.length; i += 3) {
      const px = P[i], py = P[i + 1], pz = P[i + 2], nx = N[i], ny = N[i + 1], nz = N[i + 2];
      B.v(x + e[0] * px + e[4] * py + e[8] * pz, y + e[1] * px + e[5] * py + e[9] * pz, z + e[2] * px + e[6] * py + e[10] * pz,
        e[0] * nx + e[4] * ny + e[8] * nz, e[1] * nx + e[5] * ny + e[9] * nz, e[2] * nx + e[6] * ny + e[10] * nz, 0, 0, q.col);
    }
  }
}
