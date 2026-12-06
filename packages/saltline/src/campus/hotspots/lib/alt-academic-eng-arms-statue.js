// Neil Armstrong statue (Chas Fagan, dedicated October 2007) in Kirk Plaza, in front of Neil Armstrong Hall of Engineering.
// 125%-scale bronze of Armstrong as a 1950s Purdue undergraduate (windbreaker, open-collar shirt, slacks, penny loafers) sitting on
// the edge of a two-block Indiana limestone plinth, right hand on his books and slide rule, left hand on his knee, head turned to
// his left. Figure: MakeHuman CC0 mesh + CC0 clothes posed in numpy (tools/alt-academic-eng/armstrong-statue.py), packed by
// tools/alt-academic-eng/armstrong-statue-pack.mjs into public/campus/hifi/arms/statue.glb (near) + statue-far.glb (far).
// Plinth (in code): lower block on a dark recessed base band, upper block offset toward the figure's left, plug-and-feather drill
// grooves on the front faces of the figure's right-hand ends, engraved inscription at the left-hand end of the upper block.
// Notes, measurements, sources: docs/alt/academic-eng/arms-statue.md.
//
// buildArmstrongStatue(G, { x, z, y = 0, yaw = 0, farDist = 120 }) -> { group, near, far, solids, stats }
//   Model frame: metres, y up, the figure faces local +z, his left = local +x, origin = ground centre of the lower block.
//   group.position = (x, y, z), group.rotation.y = yaw (three.js convention: local +z -> world (sin yaw, cos yaw)).
//   group: holds `near` = plinth + inscription + figure with its own near/far figure swap at farDist (default 120 m); enough on
//   its own. far: plain plinth + far figure, NOT in `group` - for callers with a building LOD that re-parent `near` into their
//   near group and `far` into their far group (near/far carry the baked placement, so they can be re-parented as they are).
//   solids: { poly: [[x, z]...] world, baseY, topY } relative to y (lower block, upper block, figure torso, hanging legs).
import { BoxGeometry, Group, Mesh, MeshBasicMaterial, MeshStandardMaterial, DoubleSide, PlaneGeometry, Vector3 } from 'three';
import { BASE, Buf, std } from './common.js';
import { canvasTex } from './g7-extras-kit.js';
import { takeAhead } from '../../hifi/ahead.js';

// plinth (metres, model frame). Measured from the Flickr close-ups (figure seated height 1.16 m at 125% scale as the yardstick):
// lower block 2.23 x 0.74 x 0.92 on a recessed dark base strip, upper block 2.15 x 0.30 x 0.85 shifted toward the figure's
// left so it overhangs the lower block's +x end by ~0.2 m (the lower block runs ~0.3 m past its -x end), seat at 1.12 m.
export const ARMS_PLINTH = {
  band: { x: [-1.1, 1.03], y: [-0.6, 0.08], z: [-0.45, 0.38] },
  lower: { x: [-1.15, 1.08], y: [0.08, 0.82], z: [-0.5, 0.47] },
  upper: { x: [-0.85, 1.3], y: [0.82, 1.12], z: [-0.36, 0.37] },   // front face set back 0.1 m behind the lower block's; the knees (z 0.54) overhang it (photos 764715, add7fe)
  grooves: [0.12, 0.27, 0.48],   // m from the -x (figure's right) end of each block
};

async function loadGlb(url) {
  const [{ GLTFLoader }, { MeshoptDecoder }] = await Promise.all([import('three/examples/jsm/loaders/GLTFLoader.js'), import('three/examples/jsm/libs/meshopt_decoder.module.js')]);
  const ld = new GLTFLoader(); ld.setMeshoptDecoder(MeshoptDecoder);
  const bytes = takeAhead(url); // asked for when the builds started (hifi/ahead.js), not only now
  if (bytes) { try { return (await ld.parseAsync(await bytes, url.slice(0, url.lastIndexOf('/') + 1))).scene; } catch { /* the ordinary load */ } }
  return (await ld.loadAsync(url)).scene;
}

const GLB = BASE + 'hifi/arms/'; // hotspots/arms.js asks for the two models ahead by these addresses (its `ahead`)

// deterministic hash noise in [-1, 1]
const hn = (a, b, c = 0) => { const s = Math.sin(a * 127.1 + b * 311.7 + c * 74.7) * 43758.5453; return (s - Math.floor(s)) * 2 - 1; };

// one limestone block. Front (+z) face carries the drill grooves near the -x end (half-round channels from the top edge down
// `gLen` metres); the two end faces (+-x) are rough split faces (displaced grid). Vertex colours: soiling toward the ground.
function block(buf, b, gLen, grooves = ARMS_PLINTH.grooves, r = 0.032) {
  const [x0, x1] = b.x, [y0, y1] = b.y, [z0, z1] = b.z;
  const soil = (y) => { const t = Math.min(1, Math.max(0, (y - 0.0) / 0.9)); const k = 0.8 + 0.2 * t; return [k, k * 0.985, k * 0.96]; };
  const Q = (a, bb, c, d, su = 0.6, sv = 0.6) => {
    const ys = [a[1], bb[1], c[1], d[1]], col = soil(ys.reduce((p, q) => p + q, 0) / 4);
    buf.q(a, bb, c, d, su, sv, undefined, col);
  };
  // top (notched open over each channel so the chisel slots read from above) + back
  const gx = grooves.map((d) => x0 + d), yg = y1 - gLen;
  Q([x0, y1, z1 - r], [x1, y1, z1 - r], [x1, y1, z0], [x0, y1, z0]);
  { let xa = x0; for (const c of gx) { Q([xa, y1, z1], [c - r, y1, z1], [c - r, y1, z1 - r], [xa, y1, z1 - r]); xa = c + r; } Q([xa, y1, z1], [x1, y1, z1], [x1, y1, z1 - r], [xa, y1, z1 - r]); }
  Q([x1, y0, z0], [x0, y0, z0], [x0, y1, z0], [x1, y1, z0]);
  // front face split into columns around the grooves
  let xa = x0;
  for (const c of gx) {
    Q([xa, y0, z1], [c - r, y0, z1], [c - r, y1, z1], [xa, y1, z1]);
    Q([c - r, y0, z1], [c + r, y0, z1], [c + r, yg, z1], [c - r, yg, z1]);   // below the channel
    // channel: half-round recess, 5 segments, open at the top edge
    const N = 5; let pp = null;
    for (let i = 0; i <= N; i++) {
      const t = Math.PI * (i / N), px = c - Math.cos(t) * r, pz = z1 - Math.sin(t) * r;
      if (pp) {
        const dk = 0.66 + 0.1 * Math.abs(Math.cos(t));
        buf.q([pp[0], yg, pp[1]], [px, yg, pz], [px, y1, pz], [pp[0], y1, pp[1]], 0.6, 0.6, undefined, [dk, dk * 0.98, dk * 0.95]);
        buf.tri([pp[0], yg, pp[1]], [c, yg, z1], [px, yg, pz], [0, 0], [0, 0], [0, 0], [0.64, 0.63, 0.6]);   // channel floor (faces up)
      }
      pp = [px, pz];
    }
    xa = c + r;
  }
  Q([xa, y0, z1], [x1, y0, z1], [x1, y1, z1], [xa, y1, z1]);
  // rough split end faces: displaced 7 x 5 grid
  for (const [xe, s] of [[x0, -1], [x1, 1]]) {
    const NZ = 7, NY = 5, P = [];
    for (let j = 0; j <= NY; j++) for (let i = 0; i <= NZ; i++) {
      const z = z0 + (z1 - z0) * (i / NZ), y = y0 + (y1 - y0) * (j / NY), edge = i === 0 || i === NZ || j === 0 || j === NY;
      P.push([xe + (edge ? 0 : s * 0.014 * hn(z * 3, y * 3, xe)), y, z]);
    }
    for (let j = 0; j < NY; j++) for (let i = 0; i < NZ; i++) {
      const a = P[j * (NZ + 1) + i], bq = P[j * (NZ + 1) + i + 1], c = P[(j + 1) * (NZ + 1) + i + 1], d = P[(j + 1) * (NZ + 1) + i];
      const k = 0.9 + 0.06 * hn(i, j, xe), sc = soil((a[1] + c[1]) / 2).map((v) => v * k);
      const uv = (p) => [p[2] * 0.6, p[1] * 0.6];
      if (s > 0) { buf.tri(a, bq, c, uv(a), uv(bq), uv(c), sc); buf.tri(a, c, d, uv(a), uv(c), uv(d), sc); }
      else { buf.tri(bq, a, d, uv(bq), uv(a), uv(d), sc); buf.tri(bq, d, c, uv(bq), uv(d), uv(c), sc); }
    }
  }
}

function boxBuf(buf, b, col = [1, 1, 1], top = true) {
  const [x0, x1] = b.x, [y0, y1] = b.y, [z0, z1] = b.z;
  buf.q([x0, y0, z1], [x1, y0, z1], [x1, y1, z1], [x0, y1, z1], 1, 1, undefined, col);
  buf.q([x1, y0, z0], [x0, y0, z0], [x0, y1, z0], [x1, y1, z0], 1, 1, undefined, col);
  buf.q([x1, y0, z1], [x1, y0, z0], [x1, y1, z0], [x1, y1, z1], 1, 1, undefined, col);
  buf.q([x0, y0, z0], [x0, y0, z1], [x0, y1, z1], [x0, y1, z0], 1, 1, undefined, col);
  if (top) buf.q([x0, y1, z1], [x1, y1, z1], [x1, y1, z0], [x0, y1, z0], 1, 1, undefined, col);
}

function inscription() {
  const t = canvasTex(1024, 320, (g, w, h) => {
    g.clearRect(0, 0, w, h);
    g.fillStyle = 'rgba(96, 84, 66, 0.82)'; g.textAlign = 'center'; g.textBaseline = 'middle';
    g.font = 'italic 92px "Times New Roman", Georgia, serif'; g.fillText('Neil Armstrong', w / 2, 80);
    g.font = '50px "Times New Roman", Georgia, serif'; g.fillText('BS Aeronautical Engineering 1955', w / 2, 185);
    g.fillText('Honorary Doctorate 1970', w / 2, 255);
  }, { repeat: false });
  const m = new MeshBasicMaterial({ map: t, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, toneMapped: true });
  m.color.setRGB(0.85, 0.82, 0.78);
  const u = ARMS_PLINTH.upper, mesh = new Mesh(new PlaneGeometry(0.6, 0.188), m);
  mesh.position.set(u.x[1] - 0.3, (u.y[0] + u.y[1]) / 2 + 0.01, u.z[1] + 0.002); mesh.name = 'arms-statue-inscription';
  return mesh;
}

export function bronzeMaterial() {
  // base colour = the lightest (rubbed) bronze; the GLB vertex colours (0.15..1) darken folds and the general patina
  return new MeshStandardMaterial({ color: 0x6e6556, vertexColors: true, metalness: 0.55, roughness: 0.3, envMapIntensity: 1.0, side: DoubleSide, name: 'arms_bronze' });
}

export async function buildArmstrongStatue(G = {}, { x = 0, z = 0, y = 0, yaw = 0, farDist = 120 } = {}) {
  const group = new Group(); group.name = 'arms-statue';
  group.position.set(x, y, z); group.rotation.y = yaw;
  const near = new Group(), far = new Group(); near.name = 'arms-statue-near'; far.name = 'arms-statue-far';
  group.add(near);

  // the real blocks are smooth sawn warm-cream Indiana limestone: no speckled map, just a cream base with vertex soiling/variation
  const lime = std({ color: 0xe6d3b2, roughness: 0.88, vertexColors: true, name: 'arms_limestone' });
  const steel = std({ color: 0x2c2a27, roughness: 0.6, metalness: 0.35, name: 'arms_plinth_band' });
  const bronze = bronzeMaterial();
  const P = ARMS_PLINTH;

  // --- near plinth
  const bl = new Buf(lime, true);
  block(bl, P.lower, 0.3);
  block(bl, P.upper, 0.3);
  const bs = new Buf(steel); boxBuf(bs, P.band, undefined, false);
  const mL = bl.mesh(), mS = bs.mesh(); mL.name = 'arms-plinth'; mS.name = 'arms-plinth-band';
  near.add(mL, mS, inscription());
  // --- far plinth: two plain boxes
  const fl = new Buf(lime, true); boxBuf(fl, P.lower, [0.92, 0.91, 0.88]); boxBuf(fl, P.upper, [0.95, 0.94, 0.91]);
  const fS = new Buf(steel); boxBuf(fS, P.band, undefined, false);
  far.add(fl.mesh(), fS.mesh());

  // --- the bronze figure
  const prep = (scene) => { let n = 0; scene.traverse((o) => { if (o.isMesh) { o.material = bronze; o.castShadow = o.receiveShadow = true; const g = o.geometry; if (!g.attributes.normal) g.computeVertexNormals(); n += (g.index ? g.index.count : g.attributes.position.count) / 3; } }); return n; };
  let trisFig = 0, trisFigFar = 0, source = 'glb';
  const figNear = new Group(), figFar = new Group(); figNear.name = 'arms-statue-fig-near'; figFar.name = 'arms-statue-fig-far'; figFar.visible = false;
  try {
    const [sn, sf] = await Promise.all([loadGlb(GLB + 'statue.glb'), loadGlb(GLB + 'statue-far.glb')]);
    trisFig = prep(sn); trisFigFar = prep(sf);
    figNear.add(sn); figFar.add(sf);
    far.add(sf.clone());
  } catch (e) {
    console.warn('[arms-statue] GLB unavailable, using a stand-in block:', e?.message || e);
    source = 'stand-in';
    const m = new Mesh(new BoxGeometry(0.5, 1.15, 0.45), bronze); m.position.set(0.3, 1.12 + 0.58, 0.1); figNear.add(m); far.add(m.clone()); trisFig = trisFigFar = 12;
  }
  near.add(figNear, figFar);
  // figure LOD inside `near`: swap at farDist from the camera (hysteresis 8 m); ?far=1 forces the far figure
  const pump = new Mesh(new BoxGeometry(0.01, 0.01, 0.01), new MeshBasicMaterial({ colorWrite: false, depthWrite: false }));
  pump.frustumCulled = false; pump.name = 'arms-statue-lod-pump'; pump.position.set(0.3, 1.5, 0);
  const force = typeof location !== 'undefined' && /[?&]far=1/.test(location.search), wp = new Vector3();
  pump.onBeforeRender = (r, sc, cam) => {
    pump.getWorldPosition(wp);
    const d = Math.hypot(cam.position.x - wp.x, cam.position.z - wp.z), f = force || d > farDist + (figFar.visible ? -8 : 0);
    figFar.visible = f; figNear.visible = !f;
  };
  near.add(pump);

  // --- solids (world xz polygons, heights relative to y)
  const c = Math.cos(yaw), s = Math.sin(yaw), W = (u, v) => [x + u * c + v * s, z - u * s + v * c];
  const rect = (bx, bz) => [W(bx[0], bz[0]), W(bx[1], bz[0]), W(bx[1], bz[1]), W(bx[0], bz[1])];
  const solids = [
    { poly: rect(P.lower.x, P.lower.z), baseY: 0, topY: P.lower.y[1], surface: 'concrete' },
    { poly: rect(P.upper.x, P.upper.z), baseY: 0, topY: P.upper.y[1], surface: 'concrete' },
    { poly: rect([0.02, 0.6], [-0.3, 0.45]), baseY: 0, topY: 2.3, surface: 'metal', noNav: true },      // seated torso + head
    { poly: rect([0.0, 0.62], [0.45, 0.78]), baseY: 0.45, topY: 1.3, surface: 'metal', noNav: true },   // hanging legs
  ];

  const trisPlinth = bl.tris + bs.tris + 2;
  const stats = { tris: trisPlinth + trisFig, trisFigFarInNear: trisPlinth + trisFigFar, trisFar: fl.tris + fS.tris + trisFigFar, draws: 5, drawsFar: 3, source };
  // bake the transform into near/far so a caller can re-parent them into its own groups without losing the placement
  group.updateMatrixWorld(true);
  for (const o of [near, far]) { o.applyMatrix4(group.matrix); }
  group.position.set(0, 0, 0); group.rotation.set(0, 0, 0); group.updateMatrixWorld(true);
  return { group, near, far, solids, stats };
}
