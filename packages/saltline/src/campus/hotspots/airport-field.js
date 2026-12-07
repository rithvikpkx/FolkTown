// Purdue University Airport (KLAF) airfield: runways 10/28 and 5/23, taxiways, aprons, FAA markings, lights, signs,
// PAPI, MALSR, ILS antennas, windsock, beacon, fuel farm, perimeter fence and gates (team alt/airport).
// Geometry: OSM aeroways (data/airport.json, ODbL) refit to the IGIO 2023 0.3 m ortho (CC0); pavement coverage,
// concrete/asphalt split and wear tone baked from the ortho into public/campus/hifi/airport-field/field.png
// (tools/alt-airport-bake.py). The pavement is one draped mesh (6 m cells) with a runtime colour bake, world-space
// concrete/asphalt detail and procedural slab joints; markings are vector geometry (crisp near, readable from the air).
// Landside roads and car parks are not drawn here (the building modules draw their own parking).
import { BoxGeometry, BufferAttribute, BufferGeometry, CanvasTexture, Color, CylinderGeometry, DoubleSide, Group, LinearMipmapLinearFilter, Mesh, MeshBasicMaterial, MeshStandardMaterial, RepeatWrapping, SRGBColorSpace, SphereGeometry, Texture } from 'three';
import data from './data/airport.json';
import { BASE, inPoly } from './lib/common.js';
import { FIELD, PAVE_LIFT, GB, Surf, col, cTex, imageData, instances, maskGrass, pump, terrainOf } from './lib/alt-airport-kit.js';

const FT = 0.3048;
const WHITE = col(0xf2f2ec), YEL = col(0xe8b923), RED = col(0xb3121f), BLK = col(0x141414);
const LANES = [-1910, 1160, -1712, 1335]; // T-hangar taxilanes (10.7 m)
// hand-placed features (ortho-measured)
const FUEL = { x: -2040, z: 1330 }; // fuel farm (horizontal tanks in a containment), IGIO ortho
const COMPASS = { x: -1718, z: 1520, r: 6.1 }; // compass calibration pad painted on the taxiway
const WINDSOCK = { x: -1560, z: 1586 }; // lighted windsock + segmented circle, infield north of 10/28
// landside strip cut out of the aerodrome (north edge = building fronts / airside fence line)
const LANDSIDE = [[-1898, 1060], [-1040, 1060], [-1040, 1197], [-1460, 1197], [-1460, 1214], [-1580, 1214], [-1580, 1180], [-1898, 1180]];
const LAND_EDGE = LANDSIDE.slice(2).reverse(); // west -> east along the cut: (-1898,1180) ... (-1040,1197)
function airsideClear(aero) {
  const i0 = aero.findIndex((p) => Math.abs(p[0] + 1898) < 2 && Math.abs(p[1] - 1156) < 2);
  if (i0 < 2 || Math.abs(aero[0][0] + 1045) > 2) return aero;
  return [...aero.slice(2, i0 + 1), ...LAND_EDGE];
}
// world team (perf lead): the field takes ~2 s to build, 2–3 km from the campus core, so it is built after the load, the first
// time the camera comes within 1.1 km of it (LOD / streaming contract at the top of campus/hifi/hotspots.js); `clear` is the
// same polygon build() returns, so trees, grass and street markings stay off the airside from the start.
export const lod = { defer: true, centre: [FIELD.X0 + FIELD.W / 2, FIELD.Z0 + FIELD.H / 2], radius: Math.hypot(FIELD.W, FIELD.H) / 2, clear: [airsideClear(data.aerodrome)] };

export async function build(G, zone) {
  const { T, h } = terrainOf(G);
  const group = new Group(); group.name = 'airport-field';
  const S = new Surf(h, FIELD.X0, FIELD.Z0, FIELD.W, FIELD.H, 6);
  const py = (x, z) => S.at(x, z) + PAVE_LIFT; // pavement surface height
  const D = data.design;

  // ---------- field raster ----------
  const img = await imageData(BASE + 'hifi/airport-field/field.png');
  const FW = img.w, FH = img.h, px = img.data;
  // landside strip (Aviation Dr, car parks, terminal curb): no field pavement there, and it stays out of `clear` so the
  // world's draped roads / parking are drawn (the terminal module draws its own Earhart curb and new car park)
  // team world (perf): this module is built late, during play, so the per-pixel loops yield every ~8 ms (no 1.4 s hitch)
  let tY = performance.now();
  // frame-aware: a bare setTimeout(0) does not let a frame render, so the chunks still landed in one 500 ms frame;
  // wait for the next animation frame (100 ms timeout fallback for hidden tabs), then a macrotask after it
  const nextF = () => new Promise((r) => { let d = 0; const go = () => { if (!d) { d = 1; setTimeout(r, 0); } }; requestAnimationFrame(go); setTimeout(go, 100); });
  const yieldS = async () => { if (performance.now() - tY > 6) { await nextF(); tY = performance.now(); } };
  for (let j = 0; j < FH; j++) { await yieldS(); for (let i = 0; i < FW; i++) { const x = FIELD.X0 + i, z = FIELD.Z0 + j; if (z < 1215 && x > -1899 && x < -1040 && inPoly(x, z, LANDSIDE)) px[(j * FW + i) * 4] = 0; } }
  const R8 = (x, z) => { const i = Math.round(x - FIELD.X0), j = Math.round(z - FIELD.Z0); return i < 0 || j < 0 || i >= FW || j >= FH ? 0 : px[(j * FW + i) * 4] / 255; };
  const G8 = (x, z) => { const i = Math.round(x - FIELD.X0), j = Math.round(z - FIELD.Z0); return i < 0 || j < 0 || i >= FW || j >= FH ? 0 : px[(j * FW + i) * 4 + 1] / 255; };
  // no grass blades through the field pavement: paved raster pixels -> the shared ground mask (blue)
  {
    const mc = document.createElement('canvas'); mc.width = FW; mc.height = FH;
    const mx = mc.getContext('2d'), md = mx.createImageData(FW, FH);
    for (let k = 0; k < FW * FH; k++) if (px[k * 4] > 60) { md.data[k * 4 + 2] = 255; md.data[k * 4 + 3] = 255; }
    mx.putImageData(md, 0, 0);
    maskGrass(zone, (c) => c.drawImage(mc, FIELD.X0 - 0.5, FIELD.Z0 - 0.5, FW, FH));
  }

  await nextF(); tY = performance.now();
  // ---------- runway frames ----------
  const RW = D.rw.map((r) => {
    const L = Math.hypot(r.b[0] - r.a[0], r.b[1] - r.a[1]), d = [(r.b[0] - r.a[0]) / L, (r.b[1] - r.a[1]) / L], rt = [-d[1], d[0]];
    const ends = [0, 1].map((i) => ({
      i, name: r.ends[i], O: i ? r.b : r.a, D: i ? [-d[0], -d[1]] : d, R: i ? [-rt[0], -rt[1]] : rt,
      thr: i ? r.thrB : r.thrA, pad: i ? r.endB : r.endA,
    }));
    ends.forEach((e) => { e.P = (s, o) => [e.O[0] + e.D[0] * s + e.R[0] * o, e.O[1] + e.D[1] * s + e.R[1] * o]; });
    const so = (x, z) => [(x - r.a[0]) * d[0] + (z - r.a[1]) * d[1], (x - r.a[0]) * rt[0] + (z - r.a[1]) * rt[1]];
    return { ...r, L, d, rt, ends, so };
  });
  const inRunway = (x, z, pad = 0) => RW.some((r) => { const [s, o] = r.so(x, z); return Math.abs(o) < r.w / 2 + pad && s > r.endA - pad && s < r.L - r.endB + pad; });
  const taxiW = (t) => (t.pts.every(([x, z]) => x > LANES[0] && x < LANES[2] && z > LANES[1] && z < LANES[3]) ? D.laneW : D.taxiW);

  await nextF(); tY = performance.now();
  // ---------- pavement colour bake (runtime canvas) ----------
  const CAN = [186, 183, 174], ASP = [96, 96, 93];
  const cv = document.createElement('canvas'); cv.width = FW; cv.height = FH;
  const cx = cv.getContext('2d'); const out = cx.createImageData(FW, FH), o8 = out.data;
  const gD = new Float32Array(FW * FH); // concrete flag, carried into uncovered edge pixels (no dark fringe under alphaTest)
  for (let j = 0; j < FH; j++) {
    let last = 1;
    for (let i = 0; i < FW; i++) { const k = j * FW + i; if (px[k * 4] > 8) last = px[k * 4 + 1] / 255; gD[k] = px[k * 4] > 8 ? last : last; }
  }
  const hash = (x, y) => { const s = Math.sin(x * 127.1 + y * 311.7) * 43758.5453; return s - Math.floor(s); };
  const vnoise = (x, y) => { const i = Math.floor(x), j = Math.floor(y), u = x - i, v = y - j, a = hash(i, j), b = hash(i + 1, j), c = hash(i, j + 1), e = hash(i + 1, j + 1); const su = u * u * (3 - 2 * u), sv = v * v * (3 - 2 * v); return a + (b - a) * su + (c - a) * sv + (a - b - c + e) * su * sv; };
  for (let j = 0; j < FH; j++) { await yieldS(); for (let i = 0; i < FW; i++) {
    const k = j * FW + i, x = FIELD.X0 + i, z = FIELD.Z0 + j;
    const g = gD[k], tone = (px[k * 4 + 2] / 255 - 0.5) * 0.36 + 1;
    let r = ASP[0] + (CAN[0] - ASP[0]) * g, gg = ASP[1] + (CAN[1] - ASP[1]) * g, b = ASP[2] + (CAN[2] - ASP[2]) * g;
    let f = tone * (0.96 + 0.08 * vnoise(x / 9, z / 9));
    // rubber deposits in the touchdown zones (streaks along the runway)
    for (const R of RW) {
      const [s, o] = R.so(x, z); if (Math.abs(o) > 11) continue;
      for (const e of R.ends) {
        const se = e.i ? R.L - s : s, a = se - e.thr; if (a < 120 || a > 760) continue;
        const k1 = Math.min(1, (a - 120) / 80) * Math.min(1, (760 - a) / 260) * (1 - Math.abs(o) / 11) ** 0.7;
        const st = vnoise(o * 1.7, a / 40) * 0.6 + vnoise(o * 0.5, a / 9) * 0.4;
        f *= 1 - (g > 0.5 ? 0.42 : 0.3) * k1 * st;
      }
    }
    o8[k * 4] = Math.min(255, r * f); o8[k * 4 + 1] = Math.min(255, gg * f); o8[k * 4 + 2] = Math.min(255, b * f); o8[k * 4 + 3] = px[k * 4];
  } }
  // coverage -> alpha with a small separable blur so the alphaTest contour is smooth instead of 1 m stair steps
  { const A0 = new Float32Array(FW * FH), A1 = new Float32Array(FW * FH);
    for (let k = 0; k < FW * FH; k++) A0[k] = px[k * 4];
    for (let pass = 0; pass < 2; pass++) {
      for (let j = 0; j < FH; j++) { if (!(j & 63)) await yieldS(); for (let i = 1; i < FW - 1; i++) { const k = j * FW + i; A1[k] = (A0[k - 1] + A0[k] * 2 + A0[k + 1]) / 4; } }
      for (let j = 1; j < FH - 1; j++) { if (!(j & 63)) await yieldS(); for (let i = 0; i < FW; i++) { const k = j * FW + i; A0[k] = (A1[k - FW] + A1[k] * 2 + A1[k + FW]) / 4; } }
    }
    for (let k = 0; k < FW * FH; k++) o8[k * 4 + 3] = A0[k];
  }
  cx.putImageData(out, 0, 0);
  const paveTex = new Texture(cv); paveTex.colorSpace = SRGBColorSpace; paveTex.anisotropy = 8; paveTex.minFilter = LinearMipmapLinearFilter; paveTex.needsUpdate = true;

  // ---------- pavement mesh: 6 m cells where paved, per-cell slab frame ----------
  const taxSegs = [];
  for (const t of data.taxiways) { const w = taxiW(t); for (let i = 0; i + 1 < t.pts.length; i++) taxSegs.push({ a: t.pts[i], b: t.pts[i + 1], w, ref: t.ref }); }
  const nearSeg = (x, z, segs, maxD) => {
    let best = null, bd = maxD;
    for (const g of segs) {
      const dx = g.b[0] - g.a[0], dz = g.b[1] - g.a[1], L2 = dx * dx + dz * dz || 1, t = Math.max(0, Math.min(1, ((x - g.a[0]) * dx + (z - g.a[1]) * dz) / L2));
      const dd = Math.hypot(x - g.a[0] - dx * t, z - g.a[1] - dz * t); if (dd < bd) { bd = dd; best = g; }
    }
    return best ? { g: best, d: bd } : null;
  };
  const C = 6, NX = Math.ceil(FIELD.W / C), NZ = Math.ceil(FIELD.H / C);
  const pos = [], uv = [], frm = [], slab = [];
  for (let cj = 0; cj < NZ; cj++) { await yieldS(); for (let ci = 0; ci < NX; ci++) {
    let any = false;
    for (let j = cj * C - 1; j <= cj * C + C + 1 && !any; j++) for (let i = ci * C - 1; i <= ci * C + C + 1; i++) { if (i >= 0 && j >= 0 && i < FW && j < FH && px[(j * FW + i) * 4] > 0) { any = true; break; } }
    if (!any) continue;
    const x0 = FIELD.X0 + ci * C, z0 = FIELD.Z0 + cj * C, mx = x0 + C / 2, mz = z0 + C / 2;
    // slab frame: runway axis, else nearest taxiway, else apron grid (world axes)
    let F = [0, 0, 1, 0], Sl = [6.1, 6.1];
    const conc = G8(mx, mz) > 0.5 || R8(mx, mz) < 0.1;
    const rw = RW.find((r) => { const [s, o] = r.so(mx, mz); return Math.abs(o) < r.paved / 2 + 1 && s > r.endA - 3 && s < r.L - r.endB + 3; });
    if (rw) { F = [rw.a[0], rw.a[1], rw.d[0], rw.d[1]]; Sl = [7.62, 6.1]; }
    else {
      const ts = nearSeg(mx, mz, taxSegs, 13);
      if (ts && !data.aprons.some((a) => inPoly(mx, mz, a.pts)) || (ts && ts.d < ts.g.w / 2 + 2)) {
        const g = ts.g, L = Math.hypot(g.b[0] - g.a[0], g.b[1] - g.a[1]) || 1; F = [g.a[0], g.a[1], (g.b[0] - g.a[0]) / L, (g.b[1] - g.a[1]) / L]; Sl = [g.w / 2, 6.1];
      }
    }
    if (!conc) Sl = [0, 0];
    const P = [[x0, z0], [x0 + C, z0], [x0 + C, z0 + C], [x0, z0 + C]];
    for (const k of [0, 2, 1, 0, 3, 2]) { // a-c-b, a-d-c (counter-clockwise from above in x-east/z-south)
      const [x, z] = P[k]; pos.push(x, py(x, z), z); uv.push((x - FIELD.X0) / FIELD.W, 1 - (z - FIELD.Z0) / FIELD.H); frm.push(...F); slab.push(...Sl);
    }
  } }
  await yieldS();
  const pgeo = new BufferGeometry(); pgeo.setAttribute('position', new BufferAttribute(new Float32Array(pos), 3));
  pgeo.setAttribute('uv', new BufferAttribute(new Float32Array(uv), 2)); pgeo.setAttribute('aFrame', new BufferAttribute(new Float32Array(frm), 4)); pgeo.setAttribute('aSlab', new BufferAttribute(new Float32Array(slab), 2));
  pgeo.computeVertexNormals(); pgeo.computeBoundingSphere();
  const detTex = (f) => { const t = new Texture(); t.wrapS = t.wrapT = RepeatWrapping; t.anisotropy = 8; t.minFilter = LinearMipmapLinearFilter; const im = new Image(); im.onload = () => { t.image = im; t.needsUpdate = true; }; im.src = BASE + 'hifi/airport-field/' + f; return t; };
  const detC = detTex('det-concrete.jpg'), detA = detTex('det-asphalt.jpg'); // ambientCG Concrete042A / Asphalt026C (CC0), grey, mean 0.5
  const paveMat = new MeshStandardMaterial({ map: paveTex, alphaTest: 0.5, roughness: 0.92, metalness: 0, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -2 });
  paveMat.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, { uDetC: { value: detC }, uDetA: { value: detA } });
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nattribute vec4 aFrame; attribute vec2 aSlab; varying vec4 vFrame; varying vec2 vSlab; varying vec3 vWP;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvFrame = aFrame; vSlab = aSlab; vWP = (modelMatrix * vec4(position, 1.0)).xyz;');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nuniform sampler2D uDetC; uniform sampler2D uDetA; varying vec4 vFrame; varying vec2 vSlab; varying vec3 vWP;\nfloat aHash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }')
      .replace('#include <map_fragment>', `#include <map_fragment>
      {
        vec2 wp = vWP.xz; float conc = step(0.5, vSlab.x);
        float pxm = length(fwidth(wp));
        float near = 1.0 - smoothstep(0.25, 2.5, pxm);
        float dc = texture2D(uDetC, wp / 4.1).r * texture2D(uDetC, wp / 23.0 + 0.37).r * 4.0;
        float da = texture2D(uDetA, wp / 3.2).r * 2.0 * mix(1.0, texture2D(uDetA, wp / 29.0 + 0.61).r * 2.0, 0.5);
        float det = mix(da, dc, conc);
        diffuseColor.rgb *= mix(1.0, clamp(det, 0.55, 1.5), 0.85 * near);
        if (conc > 0.5) {
          vec2 rel = wp - vFrame.xy; vec2 dr = vFrame.zw;
          vec2 q = vec2(dot(rel, vec2(-dr.y, dr.x)), dot(rel, dr));
          vec2 cell = floor(q / vSlab + 0.5);
          diffuseColor.rgb *= 1.0 + (aHash(cell) - 0.5) * 0.09 * near; // slab-to-slab tone (pours, patches)
          vec2 g = abs(fract(q / vSlab + 0.5) - 0.5) * vSlab;
          vec2 fw = max(fwidth(q), vec2(1e-4));
          vec2 ln = clamp((0.5 * fw + 0.008 - g) / fw, 0.0, 1.0) * min(vec2(1.0), 0.016 / fw);
          diffuseColor.rgb *= 1.0 - 0.38 * max(ln.x, ln.y);
        }
      }`);
  };
  const pave = new Mesh(pgeo, paveMat); pave.receiveShadow = true; pave.name = 'pavement'; group.add(pave);

  await nextF(); tY = performance.now();
  // ---------- markings ----------
  const LIFT = 0.025;
  const bold = new GB(), fine = new GB();
  // quad on the surface from four [x,z] corners (counter-clockwise from above), subdivided so it follows the drape
  const decal = (buf, A, B, Cc, Dd, c, n = 1, m = 1) => {
    const L = (p, q, t) => [p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t];
    for (let a = 0; a < n; a++) for (let b = 0; b < m; b++) {
      const q = (u, v) => { const p0 = L(A, B, u), p1 = L(Dd, Cc, u), p = L(p0, p1, v); return [p[0], py(p[0], p[1]) + LIFT, p[1]]; };
      const u0 = a / n, u1 = (a + 1) / n, v0 = b / m, v1 = (b + 1) / m;
      buf.quad(q(u0, v0), q(u0, v1), q(u1, v1), q(u1, v0), c);
    }
  };
  // rectangle in an end frame: s0..s1 along, o0..o1 across
  const rectSO = (buf, e, s0, s1, o0, o1, c) => {
    const n = Math.max(1, Math.ceil(Math.abs(s1 - s0) / 6)), m = Math.max(1, Math.ceil(Math.abs(o1 - o0) / 6));
    // counter-clockwise from above depends on the frame handedness: R = rotate(D) so (s,o) is a left-handed pair in x/z
    decal(buf, e.P(s0, o0), e.P(s1, o0), e.P(s1, o1), e.P(s0, o1), c, n, m);
  };
  // stroke a polyline given in (s, o) of a frame
  const strokeSO = (buf, e, pts, w, c) => {
    for (let i = 0; i + 1 < pts.length; i++) {
      const [s0, o0] = pts[i], [s1, o1] = pts[i + 1], L = Math.hypot(s1 - s0, o1 - o0) || 1, ts = (s1 - s0) / L, to = (o1 - o0) / L, ex = w / 2;
      const a = [s0 - ts * ex, o0 - to * ex], b = [s1 + ts * ex, o1 + to * ex], ns = -to * w / 2, no = ts * w / 2;
      const n = Math.max(1, Math.ceil(L / 6));
      decal(buf, e.P(a[0] - ns, a[1] - no), e.P(b[0] - ns, b[1] - no), e.P(b[0] + ns, b[1] + no), e.P(a[0] + ns, a[1] + no), c, n, 1);
    }
  };
  // stroke a world polyline [[x,z]...]
  const strokeXZ = (buf, pts, w, c, ext = 0) => {
    for (let i = 0; i + 1 < pts.length; i++) {
      const [x0, z0] = pts[i], [x1, z1] = pts[i + 1], L = Math.hypot(x1 - x0, z1 - z0); if (L < 1e-3) continue;
      const tx = (x1 - x0) / L, tz = (z1 - z0) / L, nx = -tz * w / 2, nz = tx * w / 2, e = ext;
      const a = [x0 - tx * e, z0 - tz * e], b = [x1 + tx * e, z1 + tz * e];
      decal(buf, [a[0] - nx, a[1] - nz], [b[0] - nx, b[1] - nz], [b[0] + nx, b[1] + nz], [a[0] + nx, a[1] + nz], c, Math.max(1, Math.ceil(L / 6)), 1);
    }
  };
  // FAA runway designator digits: polylines in a 3 x 9 box (u across to the pilot's right, v forward), stroke 0.75
  const arc = (cu, cv, ru, rv, a0, a1, n = 10) => Array.from({ length: n + 1 }, (_, i) => { const a = ((a0 + (a1 - a0) * (i / n)) * Math.PI) / 180; return [cu + Math.cos(a) * ru, cv + Math.sin(a) * rv]; });
  const DIG = {
    0: [[...arc(1.5, 6.6, 1.125, 2.025, 180, 0), ...arc(1.5, 2.4, 1.125, 2.025, 0, -180), [0.375, 6.6]]],
    1: [[[1.5, 0.375], [1.5, 8.625]], [[1.5, 8.625], [0.75, 7.6]]],
    2: [[...arc(1.5, 6.75, 1.125, 1.875, 165, -40), [0.375, 0.375], [2.625, 0.375]]],
    3: [[...arc(1.5, 6.75, 1.125, 1.875, 160, -90)], [...arc(1.5, 2.625, 1.125, 2.25, 90, -160)]],
    5: [[[2.625, 8.625], [0.45, 8.625], [0.45, 5.1]], [...arc(1.5, 2.85, 1.125, 2.475, 118, -155, 14)]],
    8: [[...arc(1.5, 6.85, 0.95, 1.775, 0, 360, 18)], [...arc(1.5, 2.725, 1.125, 2.35, 0, 360, 18)]],
  };
  const designator = (buf, e, s0, text, H = 60 * FT) => {
    const k = H / 9, dw = 3 * k, gap = 15 * FT * (H / (60 * FT)) * 0.6, n = text.length, tot = n * dw + (n - 1) * gap;
    [...text].forEach((ch, i) => {
      const u0 = -tot / 2 + i * (dw + gap);
      for (const pl of DIG[ch]) strokeSO(buf, e, pl.map(([u, v]) => [s0 + v * k, u0 + u * k]), 0.75 * k, WHITE);
    });
  };

  // runway markings
  const thrBars = [];
  for (const R of RW) {
    const W = R.w, prec = R.precision, startCL = [];
    for (const e of R.ends) {
      let s = e.thr;
      if (prec) {
        rectSO(bold, e, s, s + 10 * FT, -W / 2, W / 2, WHITE); thrBars.push([e, s]);
        for (const sg of [-1, 1]) for (let k = 0; k < 6; k++) { const o0 = 1.75 + k * 3.5; rectSO(bold, e, s + 20 * FT, s + 20 * FT + 150 * FT, sg * o0, sg * (o0 + 1.75), WHITE); }
        const sD = s + 20 * FT + 150 * FT + 40 * FT; designator(bold, e, sD, e.name); startCL.push(sD + 60 * FT + 40 * FT);
        // touchdown zone + aiming point (inner edges 72 ft apart)
        const io = 36 * FT;
        const tdz = (d, nb) => { for (const sg of [-1, 1]) for (let k = 0; k < nb; k++) { const o0 = io + k * 11 * FT; rectSO(bold, e, s + d, s + d + 75 * FT, sg * o0, sg * (o0 + 6 * FT), WHITE); } };
        tdz(500 * FT, 3); tdz(1500 * FT, 2); tdz(2000 * FT, 2); tdz(2500 * FT, 1); tdz(3000 * FT, 1);
        for (const sg of [-1, 1]) rectSO(bold, e, s + 1020 * FT, s + 1170 * FT, sg * io, sg * (io + 30 * FT), WHITE);
        // blast pad chevrons (yellow, apex toward the threshold)
        for (let c0 = s - 5; c0 > e.pad + 2; c0 -= 100 * FT) {
          for (const sg of [-1, 1]) {
            let oEnd = W / 2, sEnd = c0 - W / 2; if (sEnd < e.pad + 1) { sEnd = e.pad + 1; oEnd = c0 - sEnd; }
            strokeSO(bold, e, [[c0, 0], [sEnd, sg * oEnd]], 3 * FT, YEL);
          }
        }
      } else if (e.thr > 20) {
        // displaced threshold: arrows on the centreline, arrowheads, threshold bar
        rectSO(bold, e, s, s + 10 * FT, -W / 2, W / 2, WHITE); thrBars.push([e, s]);
        for (const oc of [-11.4, -3.8, 3.8, 11.4]) strokeSO(bold, e, [[s - 1.5 - 45 * FT, oc - 3.2], [s - 1.5, oc], [s - 1.5 - 45 * FT, oc + 3.2]], 3 * FT, WHITE);
        for (let a = s - 1.5 - 45 * FT - 30; a - 120 * FT > e.pad + 3; a -= 200 * FT) {
          strokeSO(bold, e, [[a - 120 * FT, 0], [a, 0]], 3 * FT, WHITE);
          strokeSO(bold, e, [[a - 9, -2.4], [a, 0], [a - 9, 2.4]], 3 * FT, WHITE);
        }
        const sD = s + 10 * FT + 20 * FT; designator(bold, e, sD, e.name); startCL.push(sD + 60 * FT + 40 * FT);
      } else {
        const sD = s + 6; designator(bold, e, sD, e.name); startCL.push(sD + 60 * FT + 40 * FT);
      }
    }
    // centreline stripes (120 ft stripes, 80 ft gaps)
    const e0 = R.ends[0], cw = prec ? 3 * FT : 1.5 * FT, s0 = startCL[0], s1 = R.L - startCL[1];
    const n = Math.floor((s1 - s0 + 80 * FT) / (200 * FT)), sh = (s1 - s0 - (n * 200 * FT - 80 * FT)) / 2;
    for (let k = 0; k < n; k++) { const a = s0 + sh + k * 200 * FT; rectSO(bold, e0, a, a + 120 * FT, -cw / 2, cw / 2, WHITE); }
    // edge stripes on 10/28, gapped at taxiway entrances
    if (prec) {
      for (const sg of [-1, 1]) {
        const oe = sg * (W / 2 - 1.5 * FT), cuts = [];
        for (const t of taxSegs) {
          const [sa, oa] = R.so(...t.a), [sb, ob] = R.so(...t.b);
          if ((oa - oe) * (ob - oe) < 0) { const f = (oe - oa) / (ob - oa), sc = sa + (sb - sa) * f, ang = Math.abs((ob - oa) / Math.hypot(sb - sa, ob - oa)); cuts.push([sc - (t.w / 2 + 14) / Math.max(0.3, ang), sc + (t.w / 2 + 14) / Math.max(0.3, ang)]); }
        }
        cuts.sort((a, b) => a[0] - b[0]);
        let a = e0.thr; const end = R.L - R.ends[1].thr;
        for (const [c0, c1] of [...cuts, [end, end]]) { const b = Math.min(c0, end); if (b - a > 2) rectSO(bold, e0, a, b, oe - 1.5 * FT, oe + 1.5 * FT, WHITE); a = Math.max(a, c1); }
      }
    }
  }
  // compass calibration pad
  { const { x, z, r } = COMPASS, ring = [];
    for (let i = 0; i <= 48; i++) { const a = (i / 48) * Math.PI * 2; ring.push([x + Math.cos(a) * r, z + Math.sin(a) * r]); }
    strokeXZ(bold, ring, 0.3, WHITE, 0.05);
    for (let k = 0; k < 12; k++) { const a = (k / 12) * Math.PI * 2; strokeXZ(bold, [[x + Math.cos(a) * (r - 1.2), z + Math.sin(a) * (r - 1.2)], [x + Math.cos(a) * (r + 0.6), z + Math.sin(a) * (r + 0.6)]], k % 3 ? 0.2 : 0.35, WHITE); }
  }

  // taxiway centrelines (clipped at runways, and where the field raster has no pavement: OSM taxilanes that run on over
  // grass, e.g. the T-hangar lane past the SimCenter at (-1791, 1185), would paint a yellow line across the lawn)
  for (const t of data.taxiways) {
    let run = [];
    const flush = () => { if (run.length > 1) strokeXZ(fine, run, 0.15, YEL, 0.075); run = []; };
    for (let i = 0; i + 1 < t.pts.length; i++) {
      const [x0, z0] = t.pts[i], [x1, z1] = t.pts[i + 1], L = Math.hypot(x1 - x0, z1 - z0), n = Math.max(1, Math.ceil(L / 3));
      for (let k = i ? 1 : 0; k <= n; k++) { const p = [x0 + ((x1 - x0) * k) / n, z0 + ((z1 - z0) * k) / n]; if (inRunway(p[0], p[1], 0.5) || R8(p[0], p[1]) < 0.45) flush(); else run.push(p); }
    }
    flush();
  }

  await nextF(); tY = performance.now();
  // ---------- sign atlas (elevated signs + surface-painted hold signs) ----------
  const AW = 2048, AH = 1024, atl = document.createElement('canvas'); atl.width = AW; atl.height = AH;
  const ax = atl.getContext('2d'); ax.fillStyle = '#1a1a1a'; ax.fillRect(0, 0, AW, AH);
  let cx0 = 0, cy0 = 40; const ROW = 96, FONT = '700 72px "Arial Narrow", Arial, Helvetica, sans-serif';
  const SOLID = { u0: 2 / AW, u1: 30 / AW, v0: 1 - 30 / AH, v1: 1 - 2 / AH }; // dark sign body
  const slots = new Map();
  // panel width from a fixed Arial Narrow Bold advance table (1/1000 em), not measureText: the sign colliders follow the
  // panel width, and font metrics differ between machines (the pure-Node bake must match Chrome's, V-NET-018)
  const ADV = { I: 228, J: 456, M: 683, W: 774, G: 638, O: 638, Q: 638, E: 547, P: 547, S: 547, V: 547, X: 547, Y: 547, F: 501, L: 501, T: 501, Z: 501, '-': 273, ' ': 228, '/': 228, '.': 228, ',': 228 };
  const textW = (s) => Math.ceil([...s].reduce((a, ch) => a + (ADV[ch] ?? (/[0-9]/.test(ch) ? 456 : /[A-Z]/.test(ch) ? 592 : 550)), 0) * 0.072);
  const slot = (kind, text) => {
    const key = kind + '|' + text; if (slots.has(key)) return slots.get(key);
    // 'dir' text is "<taxiway>|<octant>": the octant (-3..3, 45° steps, negative = left, 0 = ahead) picks the arrow,
    // drawn on the side of the turn (AC 150/5340-18); 'blank' is the plain black back of a direction array
    const [dref, doct] = kind === 'dir' ? text.split('|') : [text, 0], oct = +doct, AR = 64;
    ax.font = FONT; const tw = kind === 'blank' ? 40 : textW(dref) + (kind === 'dir' ? AR + 14 : 0), pad = kind === 'paint' ? 40 : 30, w = tw + pad * 2, hh = kind === 'paint' ? ROW * 2 : ROW;
    if (cx0 + w > AW) { cx0 = 0; cy0 += ROW * 2 + 4; }
    const x = cx0, y = cy0; cx0 += w + 4;
    const bg = { mand: '#c8102e', paint: '#b5121b', loc: '#111', dist: '#111', dir: '#f2c200', blank: '#1a1a1a' }[kind], fg = { mand: '#fff', paint: '#f4f4f4', loc: '#f2c200', dist: '#fff', dir: '#111', blank: '#1a1a1a' }[kind];
    ax.fillStyle = kind === 'mand' || kind === 'paint' ? '#000' : bg; ax.fillRect(x, y, w, hh);
    ax.fillStyle = bg; const ins = kind === 'mand' ? 5 : kind === 'paint' ? 10 : 0; ax.fillRect(x + ins, y + ins, w - ins * 2, hh - ins * 2);
    if (kind === 'loc') { ax.strokeStyle = fg; ax.lineWidth = 5; ax.strokeRect(x + 7, y + 7, w - 14, hh - 14); }
    if (kind === 'mand') { ax.strokeStyle = '#fff'; ax.lineWidth = 2; ax.strokeRect(x + 7, y + 7, w - 14, hh - 14); }
    ax.save(); ax.fillStyle = fg; ax.textAlign = 'center'; ax.textBaseline = 'middle';
    if (kind === 'dir') {
      const left = oct < 0, lw = tw - AR - 14, ax0 = left ? x + pad + AR / 2 : x + pad + lw + 14 + AR / 2;
      ax.fillText(dref, left ? x + pad + AR + 14 + lw / 2 : x + pad + lw / 2, y + hh / 2 + 4, lw);
      ax.translate(ax0, y + hh / 2); ax.rotate((oct * Math.PI) / 4);
      ax.fillRect(-5, -10, 10, 36); ax.beginPath(); ax.moveTo(0, -30); ax.lineTo(19, -6); ax.lineTo(-19, -6); ax.closePath(); ax.fill();
    } else if (kind === 'paint') { ax.translate(x + w / 2, y + hh / 2 + 4); ax.scale(1, 2.1); ax.fillText(text, 0, 0, tw); } else if (kind !== 'blank') ax.fillText(text, x + w / 2, y + hh / 2 + 4, tw);
    ax.restore();
    const s = { u0: x / AW, u1: (x + w) / AW, v0: 1 - (y + hh) / AH, v1: 1 - y / AH, wm: (w / ROW) * 0.76 };
    slots.set(key, s); return s;
  };
  const signs = new GB({ color: false, uv: true }), paint = new GB({ color: false, uv: true });
  // an elevated sign array at ground point c: panels [{front, back}] laid left->right as seen from the front, facing direction F
  // every array gets a collider matching the drawn box (tot x 2*dpt, top at y1), appended to `solids` after the fuel farm
  const signSolids = [], signPts = [];
  const signArray = (c, F, panels, hFace = 0.76, leg = 0.38) => {
    const Rt = [F[1], -F[0]], tot = panels.reduce((a, p) => a + p.front.wm, 0), y0 = h(c[0], c[1]) + leg, y1 = y0 + hFace, dpt = 0.14;
    { const Q = (uu, dd) => [c[0] + Rt[0] * uu + F[0] * dd, c[1] + Rt[1] * uu + F[1] * dd], hu = tot / 2 + 0.02, hd = dpt + 0.02;
      const poly = [Q(-hu, -hd), Q(hu, -hd), Q(hu, hd), Q(-hu, hd)];
      let ar = 0; for (let i = 0; i < 4; i++) { const [a, b] = [poly[i], poly[(i + 1) % 4]]; ar += a[0] * b[1] - b[0] * a[1]; }
      signSolids.push({ poly: ar < 0 ? poly.reverse() : poly, topY: y1 + 0.02, surface: 'metal', noProxy: true }); signPts.push(c); }
    let u = -tot / 2;
    for (const pn of panels) {
      const w = pn.front.wm, P = (uu, dd, y) => [c[0] + Rt[0] * uu + F[0] * dd, y, c[1] + Rt[1] * uu + F[1] * dd];
      const f = pn.front, b = pn.back || pn.front;
      signs.quad(P(u, dpt, y0), P(u + w, dpt, y0), P(u + w, dpt, y1), P(u, dpt, y1), null, [f.u0, f.v0], [f.u1, f.v0], [f.u1, f.v1], [f.u0, f.v1]);
      const bw = b.wm, bu = u + (w - bw) / 2; // back legend centred on the panel
      signs.quad(P(u + w, -dpt, y0), P(u, -dpt, y0), P(u, -dpt, y1), P(u + w, -dpt, y1), null, [b.u0, b.v0], [b.u1, b.v0], [b.u1, b.v1], [b.u0, b.v1]); void bu;
      const sd = [SOLID.u0, SOLID.v0];
      signs.quad(P(u, dpt, y1), P(u + w, dpt, y1), P(u + w, -dpt, y1), P(u, -dpt, y1), null, sd, sd, sd, sd);
      u += w;
    }
    const P = (uu, dd, y) => [c[0] + Rt[0] * uu + F[0] * dd, y, c[1] + Rt[1] * uu + F[1] * dd], sd = [SOLID.u0, SOLID.v0];
    signs.quad(P(-tot / 2, -dpt, y0), P(-tot / 2, dpt, y0), P(-tot / 2, dpt, y1), P(-tot / 2, -dpt, y1), null, sd, sd, sd, sd);
    signs.quad(P(tot / 2, dpt, y0), P(tot / 2, -dpt, y0), P(tot / 2, -dpt, y1), P(tot / 2, dpt, y1), null, sd, sd, sd, sd);
    for (const lu of [-tot / 2 + 0.25, tot / 2 - 0.25]) for (const sgn of [-1, 1]) { const q = P(lu, 0, 0); const g0 = h(q[0], q[2]) - 0.1; signs.quad(P(lu - 0.04, sgn * 0.04, g0), P(lu + 0.04, sgn * 0.04, g0), P(lu + 0.04, sgn * 0.04, y0), P(lu - 0.04, sgn * 0.04, y0), null, sd, sd, sd, sd); }
  };

  await nextF(); tY = performance.now();
  // ---------- holding positions: bars, painted signs, elevated signs ----------
  const rwDist = (x, z) => Math.min(...RW.map((r) => { const [s, o] = r.so(x, z); return Math.max(Math.abs(o) - r.w / 2, r.endA - s, s - (r.L - r.endB), 0); }));
  for (const H of data.holds) {
    const ns = nearSeg(H[0], H[1], taxSegs, 25); if (!ns) continue;
    const g = ns.g, L = Math.hypot(g.b[0] - g.a[0], g.b[1] - g.a[1]); let t = [(g.b[0] - g.a[0]) / L, (g.b[1] - g.a[1]) / L];
    if (rwDist(H[0] + t[0] * 6, H[1] + t[1] * 6) > rwDist(H[0] - t[0] * 6, H[1] - t[1] * 6)) t = [-t[0], -t[1]]; // t points to the runway
    const nrm = [-t[1], t[0]], w = g.w / 2 + 0.3;
    for (let k = 0; k < 4; k++) {
      const off = (k - 1.5) * 0.3, cx = H[0] + t[0] * off, cz = H[1] + t[1] * off;
      if (k < 2) strokeXZ(fine, [[cx - nrm[0] * w, cz - nrm[1] * w], [cx + nrm[0] * w, cz + nrm[1] * w]], 0.15, YEL);
      else for (let d = -w; d < w; d += 1.8) strokeXZ(fine, [[cx + nrm[0] * d, cz + nrm[1] * d], [cx + nrm[0] * Math.min(w, d + 0.9), cz + nrm[1] * Math.min(w, d + 0.9)]], 0.15, YEL);
    }
    // runway pair as read by the holding pilot (left end first)
    let best = RW[0], bd = 1e9; for (const r of RW) { const [s, o] = r.so(H[0], H[1]); const dd = Math.max(Math.abs(o) - r.w / 2, r.endA - s, s - (r.L - r.endB), 0); if (dd < bd) { bd = dd; best = r; } }
    const left = [t[1], -t[0]], A = best.a, B = best.b, txt = (left[0] * (A[0] - B[0]) + left[1] * (A[1] - B[1]) > 0) ? `${best.ends[0].name}-${best.ends[1].name}` : `${best.ends[1].name}-${best.ends[0].name}`;
    const sp = slot('paint', txt);
    for (const sg of [-1, 1]) {
      if (g.w < 12 && sg > 0) continue;
      const oc = sg * (g.w / 4 + 0.2), ww = Math.min(5.6, g.w / 2 - 1.2), s0 = -1.2, s1 = -4.4; // on the holding side
      const P = (so, oo) => [H[0] + t[0] * so + nrm[0] * oo, H[1] + t[1] * so + nrm[1] * oo];
      const q = (p) => [p[0], py(p[0], p[1]) + LIFT * 1.6, p[1]];
      // text up = toward the runway (+t), reading left->right = -nrm (pilot's right is nrm? right of heading t is [-t1, t0] = nrm)
      const a = q(P(s1, oc - ww / 2)), b = q(P(s1, oc + ww / 2)), c = q(P(s0, oc + ww / 2)), d = q(P(s0, oc - ww / 2));
      paint.quad(a, b, c, d, null, [sp.u0, sp.v0], [sp.u1, sp.v0], [sp.u1, sp.v1], [sp.u0, sp.v1]);
    }
    // elevated sign on the pilot's left: location (outboard) + mandatory
    const ref = (nearSeg(H[0], H[1], taxSegs.filter((s) => s.ref), 40) || {}).g?.ref;
    const sc = [H[0] - t[0] * 1.5 + left[0] * (g.w / 2 + 7), H[1] - t[1] * 1.5 + left[1] * (g.w / 2 + 7)];
    if (!inRunway(sc[0], sc[1], 25) && R8(sc[0], sc[1]) < 0.2) {
      const m = slot('mand', txt), back = slot('mand', txt.split('-').reverse().join('-'));
      signArray(sc, [-t[0], -t[1]], ref ? [{ front: slot('loc', ref), back: slot('loc', ref) }, { front: m, back }] : [{ front: m, back }]);
    }
  }
  // distance-remaining signs on 10/28 (north side), both faces
  { const R = RW[0], e = R.ends[0];
    for (let k = 1; k * 1000 * FT < R.L; k++) {
      const s = R.L - k * 1000 * FT; if (s < 60) continue;
      const c = e.P(s, -(R.paved / 2 + 14)); if (R8(c[0], c[1]) > 0.2) continue;
      const back = Math.round(s / (1000 * FT)); if (back < 1) continue;
      signArray(c, [-e.D[0], -e.D[1]], [{ front: slot('dist', String(k)), back: slot('dist', String(back)) }], 1.0, 0.45);
    }
  }
  // taxiway direction arrays (AC 150/5340-18): where named taxiways meet, each approach gets, on the pilot's left 30 m out,
  // yellow direction panels (left turns left of the black location panel, ahead/right turns right of it), black backs
  let dirSigns = 0;
  { const named = data.taxiways.filter((t) => t.ref && t.pts.length > 1).map((t) => {
      const cum = [0]; for (let i = 1; i < t.pts.length; i++) cum.push(cum[i - 1] + Math.hypot(t.pts[i][0] - t.pts[i - 1][0], t.pts[i][1] - t.pts[i - 1][1]));
      return { t, cum, L: cum[cum.length - 1], w: taxiW(t) };
    });
    const proj = (n, x, z) => { // nearest point on the polyline: distance and arc length
      let bd = 1e9, bs = 0;
      for (let i = 0; i + 1 < n.t.pts.length; i++) {
        const [a, b] = [n.t.pts[i], n.t.pts[i + 1]], dx = b[0] - a[0], dz = b[1] - a[1], L2 = dx * dx + dz * dz || 1, u = Math.max(0, Math.min(1, ((x - a[0]) * dx + (z - a[1]) * dz) / L2));
        const d = Math.hypot(x - a[0] - dx * u, z - a[1] - dz * u); if (d < bd) { bd = d; bs = n.cum[i] + (n.cum[i + 1] - n.cum[i]) * u; }
      }
      return { d: bd, s: bs };
    };
    const at = (n, s) => { s = Math.max(0, Math.min(n.L, s)); let i = 0; while (i < n.cum.length - 2 && n.cum[i + 1] < s) i++; const f = (s - n.cum[i]) / (n.cum[i + 1] - n.cum[i] || 1), [a, b] = [n.t.pts[i], n.t.pts[i + 1]]; return [a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f]; };
    const J = [];
    for (const n of named) for (const e of [n.t.pts[0], n.t.pts[n.t.pts.length - 1]]) {
      if (!named.some((m) => m.t.ref !== n.t.ref && proj(m, e[0], e[1]).d < 4)) continue;
      if (inRunway(e[0], e[1], 40) || J.some((q) => Math.hypot(q[0] - e[0], q[1] - e[1]) < 15)) continue;
      J.push(e);
    }
    for (const j of J) {
      const br = []; // branches leaving the junction: {n, ref, dir, s0, sgn}
      for (const n of named) {
        const p = proj(n, j[0], j[1]); if (p.d > 4) continue;
        for (const sgn of [-1, 1]) {
          if ((sgn > 0 ? n.L - p.s : p.s) < 20) continue;
          const q = at(n, p.s + sgn * 25), L = Math.hypot(q[0] - j[0], q[1] - j[1]); if (L < 10) continue;
          const dir = [(q[0] - j[0]) / L, (q[1] - j[1]) / L];
          if (br.some((b) => b.ref === n.t.ref && b.dir[0] * dir[0] + b.dir[1] * dir[1] > 0.94)) continue;
          br.push({ n, ref: n.t.ref, dir, s0: p.s, sgn });
        }
      }
      if (new Set(br.map((b) => b.ref)).size < 2) continue;
      for (const b of br) { // the pilot approaches along b, heading into the junction
        const pc = at(b.n, b.s0 + b.sgn * 30), pn = at(b.n, b.s0 + b.sgn * 26), hl = Math.hypot(pn[0] - pc[0], pn[1] - pc[1]) || 1;
        const hd = [(pn[0] - pc[0]) / hl, (pn[1] - pc[1]) / hl], left = [hd[1], -hd[0]], right = [-hd[1], hd[0]];
        const sc = [pc[0] + left[0] * (b.n.w / 2 + 6), pc[1] + left[1] * (b.n.w / 2 + 6)];
        if (R8(sc[0], sc[1]) > 0.2 || inRunway(sc[0], sc[1], 25) || signPts.some((q) => Math.hypot(q[0] - sc[0], q[1] - sc[1]) < 8)) continue;
        if (named.some((m) => proj(m, sc[0], sc[1]).d < m.w / 2 + 3)) continue;
        const outs = new Map();
        for (const o of br) {
          if (o === b) continue;
          const oct = Math.round(Math.atan2(o.dir[0] * right[0] + o.dir[1] * right[1], o.dir[0] * hd[0] + o.dir[1] * hd[1]) / (Math.PI / 4));
          if (Math.abs(oct) > 3 || (o.ref === b.ref && oct === 0)) continue;
          outs.set(o.ref + '|' + oct, oct);
        }
        if (!outs.size) continue;
        const list = [...outs].sort((p, q) => p[1] - q[1]).slice(0, 5), blank = slot('blank', ' ');
        const panels = [...list.filter((p) => p[1] < 0).map((p) => ({ front: slot('dir', p[0]), back: blank })), { front: slot('loc', b.ref), back: blank }, ...list.filter((p) => p[1] >= 0).map((p) => ({ front: slot('dir', p[0]), back: blank }))];
        signArray(sc, [-hd[0], -hd[1]], panels); dirSigns++;
      }
    }
  }
  const atlasTex = new CanvasTexture(atl); atlasTex.colorSpace = SRGBColorSpace; atlasTex.anisotropy = 8;
  const signMat = new MeshStandardMaterial({ map: atlasTex, emissiveMap: atlasTex, emissive: 0x404040, roughness: 0.55, side: DoubleSide });
  const paintMat = new MeshStandardMaterial({ map: atlasTex, roughness: 0.75, side: DoubleSide, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -10 });

  await nextF(); tY = performance.now();
  // ---------- lights (instanced stalk + lens) ----------
  const L = []; // {p, c}
  const LC = { w: [1, 0.97, 0.86], y: [1, 0.78, 0.22], g: [0.25, 1, 0.42], r: [1, 0.16, 0.12], b: [0.22, 0.42, 1] };
  const addL = (x, z, c, flush = false) => L.push({ x, z, c, flush });
  for (const R of RW) {
    const oL = (R.precision ? R.paved / 2 : R.w / 2) + 0.9, e0 = R.ends[0], s0 = e0.thr, s1 = R.L - R.ends[1].thr, n = Math.round((s1 - s0) / 61);
    for (let k = 0; k <= n; k++) {
      const s = s0 + ((s1 - s0) * k) / n;
      for (const sg of [-1, 1]) { const [x, z] = e0.P(s, sg * oL); if (R8(x, z) > 0.35) continue; const caution = R.precision && (s1 - s < 610 || s - s0 < 610); addL(x, z, caution ? 'y' : 'w'); }
    }
    for (const e of R.ends) {
      const st = e.thr - 1;
      for (let o = -R.w / 2 - 9; o <= R.w / 2 + 9.01; o += 3) { const [x, z] = e.P(st, o); const inside = Math.abs(o) < R.w / 2; addL(x, z, 'g', inside); }
      if (e.thr > 20) for (let o = -R.w / 2 + 1.5; o <= R.w / 2 - 1.4; o += 3) { const [x, z] = e.P(e.pad + 1, o); addL(x, z, 'r', true); }
    }
  }
  { // blue taxiway edge lights where a taxiway edge meets grass
    const hashL = new Set(), key = (x, z) => `${Math.round(x / 9)},${Math.round(z / 9)}`;
    for (const t of data.taxiways) {
      const w = taxiW(t); if (w < 12) continue;
      let acc = 0;
      for (let i = 0; i + 1 < t.pts.length; i++) {
        const [x0, z0] = t.pts[i], [x1, z1] = t.pts[i + 1], Ls = Math.hypot(x1 - x0, z1 - z0); if (Ls < 0.1) continue;
        const tx = (x1 - x0) / Ls, tz = (z1 - z0) / Ls;
        for (let d = (30 - acc) % 30; d < Ls; d += 30) {
          const cx = x0 + tx * d, cz = z0 + tz * d;
          for (const sg of [-1, 1]) {
            const nx = -tz * sg, nz = tx * sg, x = cx + nx * (w / 2 + 1.1), z = cz + nz * (w / 2 + 1.1);
            if (R8(x, z) > 0.3 || R8(cx + nx * (w / 2 - 1.5), cz + nz * (w / 2 - 1.5)) < 0.5 || inRunway(x, z, 8)) continue;
            const k = key(x, z); if (hashL.has(k)) continue; hashL.add(k); addL(x, z, 'b');
          }
        }
        acc = (acc + Ls) % 30;
      }
    }
  }
  const stalkG = new CylinderGeometry(0.028, 0.035, 0.36, 6).translate(0, 0.18, 0), lensG = new SphereGeometry(0.075, 8, 4, 0, Math.PI * 2, 0, Math.PI / 2);
  const elev = L.filter((l) => !l.flush);
  group.add(instances(stalkG, new MeshStandardMaterial({ color: 0xb59a2a, roughness: 0.6 }), elev.map((l) => ({ p: [l.x, h(l.x, l.z) + 0.02, l.z] }))));
  const lensMat = new MeshBasicMaterial({ color: 0xffffff });
  group.add(instances(lensG, lensMat, L.map((l) => ({ p: [l.x, l.flush ? py(l.x, l.z) - 0.04 : h(l.x, l.z) + 0.38, l.z], s: l.flush ? [1.4, 0.5, 1.4] : [1, 1, 1], c: LC[l.c] })), { colors: true }));

  await nextF(); tY = performance.now();
  // ---------- props (one lit mesh): PAPI, MALSR, ILS, windsock, beacon, fuel farm ----------
  const props = new GB(), dyn = []; // dyn: animated lens instances {p, kind, ...}
  const GREY = col(0x8d8f8c), DARK = col(0x2b2c2e), ORANGE = col(0xe8642a), WH = col(0xeeeeea), FRANG = col(0xdd7a1c);
  const papiUnits = [];
  for (const R of RW) for (const e of R.ends) {
    const nb = R.precision ? 4 : 2, set = nb === 4 ? [3.5, 3.17, 2.83, 2.5] : [3.25, 2.75], s = e.thr + (R.precision ? 1000 * FT : 750 * FT);
    for (let k = 0; k < nb; k++) {
      const o = -(R.w / 2 + 15 + k * 9), [x, z] = e.P(s, o), y = h(x, z), yaw = Math.atan2(e.D[1], e.D[0]);
      props.box(x, z, 0.45, 0.7, yaw, y, y + 0.35, GREY); props.box(x, z, 0.4, 0.6, yaw, y + 0.35, y + 0.9, col(0x9aa0a3));
      for (const off of [-0.32, 0.32]) papiUnits.push({ x: x - e.D[0] * 0.42 + e.R[0] * off, z: z - e.D[1] * 0.42 + e.R[1] * off, y: y + 0.62, D: e.D, set: set[k] });
    }
  }
  // MALSR on runway 10 (1400 ft steady bars every 200 ft + 1000 ft decision bar + sequenced flashers to 2400 ft)
  const malsr = [], flash = [];
  { const e = RW[0].ends[0], yT = h(...e.P(e.thr, 0)) + 0.3;
    for (let d = 200; d <= 2400; d += 200) {
      const s = e.thr - d * FT, [x, z] = e.P(s, 0), yb = Math.max(h(x, z) + 0.6, yT), yaw = Math.atan2(e.D[1], e.D[0]);
      if (d <= 1400) {
        props.box(x, z, 0.08, 2.4, yaw, yb - 0.05, yb + 0.05, DARK);
        for (let i = -2; i <= 2; i++) { const p = e.P(s, i * 1.07); malsr.push({ p: [p[0], yb + 0.14, p[1]] }); }
        if (d === 1000) for (const sg of [-1, 1]) { props.box(...e.P(s, sg * 6.5), 0.08, 2.6, yaw, yb - 0.05, yb + 0.05, DARK); for (let i = 0; i < 5; i++) { const p = e.P(s, sg * (4.2 + i * 1.07)); malsr.push({ p: [p[0], yb + 0.14, p[1]] }); } }
      }
      for (const o of d <= 1400 ? [-1.8, 1.8] : [0]) { const p = e.P(s, o), g0 = h(p[0], p[1]); props.box(p[0], p[1], 0.06, 0.06, yaw, g0 - 0.2, yb, FRANG, { top: false }); }
      if (d >= 1600) { const p = e.P(s, 0); flash.push({ p: [p[0], yb + 0.2, p[1]], d }); props.box(p[0], p[1], 0.15, 0.15, 0, yb, yb + 0.12, DARK); }
    }
  }
  // ILS: localizer array beyond the 28 end, glide slope mast north of runway 10's touchdown zone
  { const e = RW[0].ends[1], s = e.pad - 300, yaw = Math.atan2(e.D[1], e.D[0]) + Math.PI / 2;
    for (let i = -7; i <= 7; i++) { const [x, z] = e.P(s, i * 3), y = h(x, z); props.box(x, z, 0.05, 0.05, 0, y, y + 2.2, GREY, { top: false }); props.box(x, z, 0.06, 0.9, yaw + Math.PI / 2, y + 1.8, y + 2.4, WH); }
    { const [x0, z0] = e.P(s, -21), [x1, z1] = e.P(s, 21); props.tube([x0, h(x0, z0) + 1.5, z0], [x1, h(x1, z1) + 1.5, z1], 0.05, 4, GREY); }
    const [sx, sz] = e.P(s - 12, 30), sy = h(sx, sz); props.box(sx, sz, 1.8, 1.3, yaw, sy - 0.2, sy + 2.6, col(0xe6e2d6)); props.box(sx, sz, 1.95, 1.45, yaw, sy + 2.6, sy + 2.75, GREY);
    const g = RW[0].ends[0], [gx, gz] = g.P(g.thr + 320, -(RW[0].w / 2 + 120)), gy = h(gx, gz);
    for (let i = 0; i < 4; i++) { const a = (i / 4) * Math.PI * 2 + 0.6; props.tube([gx + Math.cos(a) * 0.9, gy, gz + Math.sin(a) * 0.9], [gx + Math.cos(a) * 0.25, gy + 15, gz + Math.sin(a) * 0.25], 0.05, 4, GREY); }
    for (let i = 0; i < 15; i += 1.5) props.box(gx, gz, 0.6 - i * 0.025, 0.6 - i * 0.025, 0.6, gy + i, gy + i + 0.06, GREY, { top: false });
    for (const hh of [5.5, 9.2, 13]) props.box(gx - g.D[0] * 0.5, gz - g.D[1] * 0.5, 0.15, 0.9, Math.atan2(g.D[1], g.D[0]), gy + hh, gy + hh + 1.4, WH);
    const [bx, bz] = g.P(g.thr + 320, -(RW[0].w / 2 + 128)); props.box(bx, bz, 1.6, 1.2, Math.atan2(g.D[1], g.D[0]), h(bx, bz) - 0.2, h(bx, bz) + 2.5, col(0xe6e2d6));
  }
  // fuel farm: four horizontal tanks on saddles inside a containment wall, pump/dispenser pad
  const solids = [];
  { const { x, z } = FUEL, y = h(x, z), C1 = col(0xf0f0ec);
    const wall = [[x - 9, z - 11], [x + 9, z - 11], [x + 9, z + 11], [x - 9, z + 11]];
    for (let i = 0; i < 4; i++) { const [a, b] = [wall[i], wall[(i + 1) % 4]], mx = (a[0] + b[0]) / 2, mz = (a[1] + b[1]) / 2, lx = Math.abs(b[0] - a[0]) / 2 + 0.15, lz = Math.abs(b[1] - a[1]) / 2 + 0.15; props.box(mx, mz, Math.max(lx, 0.15), Math.max(lz, 0.15), 0, y - 0.3, y + 1.0, col(0xb9b5aa)); }
    props.box(x, z, 9, 11, 0, y - 0.2, y + 0.08, col(0xa9a69c));
    for (let k = 0; k < 4; k++) {
      const tz = z - 7.5 + k * 5, r = 1.6, y0 = y + 0.6 + r;
      props.tube([x - 6.5, y0, tz], [x + 6.5, y0, tz], r, 14, C1, true);
      for (const sx of [-4.5, 0, 4.5]) props.box(x + sx, tz, 0.25, 1.2, 0, y, y + 0.9, col(0x8a8a86));
      props.tube([x + 6.5, y + 1.2, tz], [x + 8.5, y + 1.2, tz], 0.08, 6, col(0x6b6b68));
      props.box(x - 2, tz, 0.3, 0.3, 0, y0 + r - 0.1, y0 + r + 0.35, col(0x777777));
    }
    props.box(x + 13, z, 2.2, 3.5, 0, y - 0.1, y + 0.25, col(0xb4b1a8)); props.box(x + 13, z - 1.2, 0.5, 0.9, 0, y + 0.25, y + 1.9, col(0xd8d4c8)); props.box(x + 13, z + 1.2, 0.5, 0.9, 0, y + 0.25, y + 1.9, col(0xd8d4c8));
    // index 0 stays the farm (top of the tanks, not the old 1.2 m-world default that stood ~10 m over the field); signs after it
    solids.push({ poly: wall, topY: y + 3.85, surface: 'metal' }, ...signSolids);
  }
  // (the rotating beacon stands on the Niswonger old-wing roof: airport-niswonger.js)
  // lighted windsock (frangible pole, 12 ft sock in 5 bands) inside a segmented circle
  const sock = new Group();
  { const { x, z } = WINDSOCK, y = h(x, z);
    props.cyl(x, z, 0.09, y - 0.2, y + 6.0, 8, WH); props.box(x, z, 0.5, 0.5, 0, y - 0.2, y + 0.25, col(0xbdb9ae));
    for (let k = 0; k < 20; k++) { const a = (k / 20) * Math.PI * 2, a1 = a + (Math.PI * 2) / 20 * 0.6, r = 15; const P = (aa, rr) => [x + Math.cos(aa) * rr, z + Math.sin(aa) * rr]; const p0 = P(a, r), p1 = P(a1, r), p2 = P(a1, r + 0.9), p3 = P(a, r + 0.9); props.quad([p0[0], h(...p0) + 0.15, p0[1]], [p3[0], h(...p3) + 0.15, p3[1]], [p2[0], h(...p2) + 0.15, p2[1]], [p1[0], h(...p1) + 0.15, p1[1]], col(0xf0e8d8)); }
    // sock: rings along local +x, radius 0.45 -> 0.2, 3.66 m long, droop handled in update
    const sb = new GB(), seg = 12, rings = 6;
    for (let k = 0; k < rings - 1; k++) {
      const x0 = 0.2 + (k / (rings - 1)) * 3.66, x1 = 0.2 + ((k + 1) / (rings - 1)) * 3.66, r0 = 0.45 - k * 0.05, r1 = 0.45 - (k + 1) * 0.05, c = k % 2 ? WH : ORANGE;
      for (let i = 0; i < seg; i++) { const a0 = (i / seg) * Math.PI * 2, a1 = ((i + 1) / seg) * Math.PI * 2; sb.quad([x0, Math.cos(a0) * r0, Math.sin(a0) * r0], [x1, Math.cos(a0) * r1, Math.sin(a0) * r1], [x1, Math.cos(a1) * r1, Math.sin(a1) * r1], [x0, Math.cos(a1) * r0, Math.sin(a1) * r0], c); }
    }
    sb.tube([0, 0.45, 0], [0, -0.45, 0], 0.03, 5, GREY); sb.tube([0, 0, 0], [0.2, 0, 0], 0.03, 5, GREY);
    const sm = sb.mesh(new MeshStandardMaterial({ vertexColors: true, roughness: 0.85, side: DoubleSide }));
    sock.add(sm); sock.position.set(x, y + 6.0, z); group.add(sock);
  }

  await nextF(); tY = performance.now();
  // ---------- perimeter fence (chain link + 3-strand barbed wire) and gates ----------
  const fenceTex = cTex(256, 512, (c, w, hh) => {
    c.clearRect(0, 0, w, hh); c.strokeStyle = 'rgba(150,154,152,1)'; c.lineWidth = 2.2;
    const top = hh * (0.45 / 2.85); // strands band
    for (let i = -20; i < 30; i++) { c.beginPath(); c.moveTo(i * 25.6, hh); c.lineTo(i * 25.6 + (hh - top), top); c.stroke(); c.beginPath(); c.moveTo(i * 25.6, hh); c.lineTo(i * 25.6 - (hh - top), top); c.stroke(); }
    c.fillStyle = 'rgba(120,124,122,1)'; c.fillRect(0, top - 6, w, 8);
    for (const f of [0.15, 0.5, 0.85]) { c.fillRect(0, top * f - 1.5, w, 3); for (let i = 8; i < w; i += 32) c.fillRect(i, top * f - 4, 3, 8); }
  }, { repeat: true });
  const fenceMat = new MeshStandardMaterial({ map: fenceTex, alphaTest: 0.35, side: DoubleSide, roughness: 0.6, metalness: 0.5, color: 0xd0d4d2 });
  const fence = new GB({ color: false, uv: true }), posts = [];
  for (const f of data.fences) {
    let acc = 0;
    for (let i = 0; i + 1 < f.pts.length; i++) {
      const [x0, z0] = f.pts[i], [x1, z1] = f.pts[i + 1], Ls = Math.hypot(x1 - x0, z1 - z0), n = Math.max(1, Math.ceil(Ls / 3));
      for (let k = 0; k < n; k++) {
        const a = [x0 + ((x1 - x0) * k) / n, z0 + ((z1 - z0) * k) / n], b = [x0 + ((x1 - x0) * (k + 1)) / n, z0 + ((z1 - z0) * (k + 1)) / n], l = Ls / n;
        const ya = h(a[0], a[1]), yb = h(b[0], b[1]), u0 = acc / 2, u1 = (acc + l) / 2;
        fence.quad([a[0], ya - 0.05, a[1]], [b[0], yb - 0.05, b[1]], [b[0], yb + 2.85, b[1]], [a[0], ya + 2.85, a[1]], null, [u0, 0], [u1, 0], [u1, 1], [u0, 1]);
        posts.push({ p: [a[0], ya - 0.3, a[1]] }); acc += l;
      }
    }
    const e = f.pts[f.pts.length - 1]; posts.push({ p: [e[0], h(e[0], e[1]) - 0.3, e[1]] });
  }
  for (const gp of data.gates) { const y = h(gp[0], gp[1]); for (const d of [-3.2, 3.2]) props.cyl(gp[0] + d, gp[1], 0.08, y - 0.2, y + 2.6, 8, GREY); }
  group.add(fence.mesh(fenceMat, { cast: false }));
  group.add(instances(new BoxGeometry(0.06, 3.2, 0.06).translate(0, 1.6, 0), new MeshStandardMaterial({ color: 0x9a9e9c, roughness: 0.5, metalness: 0.6 }), posts));

  await nextF(); tY = performance.now();
  // ---------- assemble ----------
  const markMat = new MeshStandardMaterial({ vertexColors: true, roughness: 0.7, side: DoubleSide, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -7 });
  const boldM = bold.mesh(markMat, { cast: false }), fineM = fine.mesh(markMat, { cast: false });
  boldM.name = 'markings'; fineM.name = 'taxi-lines'; group.add(boldM, fineM);
  group.add(signs.mesh(signMat), paint.mesh(paintMat, { cast: false }));
  const propsM = props.mesh(new MeshStandardMaterial({ vertexColors: true, roughness: 0.65, metalness: 0.15, side: DoubleSide })); group.add(propsM);
  // PAPI / MALSR lenses (dynamic colours)
  const papiG = new CylinderGeometry(0.11, 0.11, 0.05, 10).rotateZ(Math.PI / 2);
  const papi = instances(papiG, new MeshBasicMaterial({ color: 0xffffff }), papiUnits.map((u) => ({ p: [u.x, u.y, u.z], yaw: -Math.atan2(u.D[1], u.D[0]), c: 0xff2020 })), { colors: true, dynamic: true });
  const malsrM = instances(new SphereGeometry(0.09, 6, 4), new MeshBasicMaterial({ color: 0xffffff }), malsr.map((m) => ({ p: m.p, c: [1, 0.96, 0.82] })), { colors: true });
  const flashM = instances(new SphereGeometry(0.13, 8, 5), new MeshBasicMaterial({ color: 0xffffff }), flash.map((m) => ({ p: m.p, c: 0x555555 })), { colors: true, dynamic: true });
  group.add(papi, malsrM, flashM);
  const cW = new Color(1.6, 1.6, 1.5), cR = new Color(1.4, 0.05, 0.05);
  papi.onBeforeRender = (r, sc, cam) => {
    for (let i = 0; i < papiUnits.length; i++) {
      const u = papiUnits[i], dx = cam.position.x - u.x, dz = cam.position.z - u.z, along = -(dx * u.D[0] + dz * u.D[1]);
      const ang = (Math.atan2(cam.position.y - u.y, Math.max(1, along)) * 180) / Math.PI;
      papi.setColorAt(i, along > 0 && ang > u.set ? cW : cR);
    }
    papi.instanceColor.needsUpdate = true;
  };
  // fine taxi lines: hidden from far away (sub-pixel shimmer)
  group.add(pump((cam) => {
    const box = fineM.geometry.boundingSphere; void box;
    fineM.visible = cam.position.y - (S.at(cam.position.x, cam.position.z)) < 260;
  }));

  let tPrev = 0, wind = 4.3; const fOn = new Color(3, 3, 3), fOff = new Color(0.35, 0.35, 0.35);
  const update = (t) => {
    const dt = Math.min(0.1, t - tPrev); tPrev = t; void dt;
    // westerly breeze with gusts: yaw toward the down-wind side, droop when the wind drops
    wind = 4.4 + Math.sin(t * 0.21) * 0.25 + Math.sin(t * 1.3) * 0.06;
    const spd = 0.65 + 0.35 * Math.sin(t * 0.37) * Math.sin(t * 0.11 + 1);
    sock.rotation.set(0, -wind + Math.PI, 0); sock.children[0].rotation.z = -(1 - spd) * 0.9 + Math.sin(t * 7.1) * 0.03;
    // MALSR sequenced flashers: outermost to the threshold, twice a second
    const k = Math.floor(t * 2 * 6) % 6;
    for (let i = 0; i < flash.length; i++) flashM.setColorAt(i, flash.length - 1 - i === k ? fOn : fOff);
    flashM.instanceColor.needsUpdate = true;
  };

  const aero = data.aerodrome;
  const stats = { tris: [pgeo.attributes.position.count / 3, bold.tris, fine.tris, signs.tris, paint.tris, props.tris, fence.tris].reduce((a, b) => a + b, 0), cells: pos.length / 18, lights: L.length, holds: data.holds.length, dirSigns, solids: solids.length };
  return {
    id: 'airport-field', group, solids, update, stats, terrainAware: true,
    clear: [airsideClear(aero)], view: { x: -1520, z: 1470, yaw: 2.6 },
  };
}
