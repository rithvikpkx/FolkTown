// Loeb Fountain and its plaza in Founders Park (team G2 south-east, high-fidelity-maps). build(G, zone) -> { id: 'loeb-fountain', group, solids, update(t), stats }.
// Where: the fountain (1959, first in front of Hovde Hall; re-erected in Founders Park 1993-94 with the granite bollard jets) sits at local (-150.3, 252.7),
//   between Beering Hall (NW) and University Hall (NE). Position and every plan dimension below are measured on the Google photogrammetry top-down
//   (data/google/topdown, 0.0873 m/px): basin floor r 5.4, bollard ring r 7.4 (24 bollards), granite paving to r 8.4, light radial-jointed ring to r 12,
//   brick band to r 13.1, mulch bed to r 14.6, 8 paths (4 cardinal 3.9 m, 4 diagonal 3.5 m) through a 34.4 m hedged garden square, a row of 6 tree planters
//   on the west walk, a 2 x 6 grid of tree planters with cafe tables on the east side, lamps at the four diagonal-path ends.
// Look (v2, reference/hifi-v2/exteriors/loeb-fountain/): 24 slightly tapered banded grey-pink-charcoal gneiss bollards with domed honed limestone caps over a 2.5 cm
//   shadow reveal, each throwing a translucent arc inward; a flared granite riser drum (~1.25 m) carrying the ~5.5 m central plume; red-brick basin in 8 radial
//   sectors with a flush buff band + drainage slot; a mirror-wet dark granite apron round the bollards; buff limestone curb, brick paver bands, limestone-coped
//   flower beds. No pergola/colonnade (Founders Park has none). `clear` covers the whole paved square; the paved parts are also added to zone.areas (grass mask).
// Water is animated in update(t): ballistic GPU particles (jets, crown, splashes), scrolling-noise tubes along the same trajectories, a foam mound and a
//   rippling water film. Textures: public/campus/hifi/loeb-fountain/ (baked by tools/g2-loeb-bake.py from ambientCG CC0 granites) + campus/walk/ CC0 sets.
// LOD: near (water, bollards, furniture, trees) is hidden beyond NEAR m; the ground layers and hedges stay (few hundred tris).
import {
  AdditiveBlending, BufferGeometry, CanvasTexture, CircleGeometry, Color, CylinderGeometry, Float32BufferAttribute, Group, InstancedMesh, LatheGeometry,
  Matrix4, Mesh, MeshBasicMaterial, MeshStandardMaterial, NormalBlending, Points, RepeatWrapping, ShaderMaterial, Sphere, SphereGeometry, UniformsLib, UniformsUtils,
  Vector2, Vector3, Quaternion, IcosahedronGeometry,
} from 'three';
import { buildWalkTrees } from '../env/trees.js';
import { Buf, fillPoly, std, tex, rng } from './lib/common.js';

const CX = -150.3, CZ = 252.7, NEAR = 190;
const R_BASIN = 5.4, R_BOL = 7.4, R_GRAN = 8.4, R_LIGHT = 12.0, R_BRICK = 13.1, R_MULCH = 14.6, SQ = 17.2, PATH = 1.95, DIAG = 1.75 * Math.SQRT2;
const N_BOL = 24, BOL_R = 0.38, BOL_H = 0.68, NOZ_Y = 0.55, DRUM_H = 1.25, Y_FLOOR = 0.07, Y_WATER = 0.105, G = 9.81;
const W = (x, z) => [CX + x, CZ + z];
const P3 = (x, y, z) => [CX + x, y, CZ + z];

// ---------- water shaders (WebGL ShaderMaterial with scene fog) ----------
const NOISE = /* glsl */ `
float h21(vec2 p){ p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
float vnoise(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
  return mix(mix(h21(i), h21(i + vec2(1, 0)), f.x), mix(h21(i + vec2(0, 1)), h21(i + vec2(1, 1)), f.x), f.y); }`;
function streamMaterial({ speed = 1.6, scale = 14, opacity = 0.55, fadeEnd = 0.85, color = 0xf2f8ff, wrap = 4 } = {}) {
  return new ShaderMaterial({
    uniforms: UniformsUtils.merge([UniformsLib.fog, { uTime: { value: 0 }, uSpeed: { value: speed }, uScale: { value: scale }, uOpacity: { value: opacity }, uFade: { value: fadeEnd }, uWrap: { value: wrap }, uColor: { value: new Color(color) } }]),
    vertexShader: /* glsl */ `varying vec2 vUv; varying vec3 vN; varying vec3 vV;
      #include <fog_pars_vertex>
      void main(){ vUv = uv; vec4 mvPosition = modelViewMatrix * vec4(position, 1.0); vN = normalize(normalMatrix * normal); vV = normalize(-mvPosition.xyz);
        gl_Position = projectionMatrix * mvPosition;
        #include <fog_vertex>
      }`,
    fragmentShader: /* glsl */ `uniform float uTime, uSpeed, uScale, uOpacity, uFade, uWrap; uniform vec3 uColor; varying vec2 vUv; varying vec3 vN; varying vec3 vV;
      #include <fog_pars_fragment>
      ${NOISE}
      void main(){
        float edge = 1.0 - abs(dot(normalize(vN), normalize(vV)));
        float n = vnoise(vec2(vUv.x * uScale - uTime * uSpeed, vUv.y * uWrap));
        float n2 = vnoise(vec2(vUv.x * uScale * 2.7 - uTime * uSpeed * 1.4, vUv.y * uWrap * 2.0 + 7.0));
        float a = uOpacity * (0.3 + 0.7 * edge) * (0.45 + 1.1 * n * n2);
        a *= smoothstep(0.0, 0.05, vUv.x) * (1.0 - smoothstep(uFade, 1.0, vUv.x));
        gl_FragColor = vec4(uColor * (0.82 + 0.35 * n2), clamp(a, 0.0, 1.0));
        #include <fog_fragment>
      }`,
    transparent: true, depthWrite: false, fog: true, side: 2,
  });
}
// ballistic particles: aO origin, aV velocity, aT (period, phase), aS (size, alpha); pos = o + v t - g t^2/2 with t = fract(phase + time / period) * period
function particleMaterial(pxScale = 900) {
  return new ShaderMaterial({
    uniforms: UniformsUtils.merge([UniformsLib.fog, { uTime: { value: 0 }, uPx: { value: pxScale }, uColor: { value: new Color(0xf4f9ff) } }]),
    vertexShader: /* glsl */ `attribute vec3 aV; attribute vec2 aT; attribute vec2 aS; uniform float uTime, uPx; varying float vA;
      #include <fog_pars_vertex>
      void main(){ float t = fract(aT.y + uTime / aT.x) * aT.x; vec3 p = position + aV * t - vec3(0.0, 4.905 * t * t, 0.0);
        float life = t / aT.x; vA = aS.y * smoothstep(0.0, 0.06, life) * (1.0 - smoothstep(0.82, 1.0, life));
        vec4 mvPosition = modelViewMatrix * vec4(p, 1.0); gl_Position = projectionMatrix * mvPosition;
        gl_PointSize = clamp(aS.x * (1.0 + life * 0.8) * uPx / -mvPosition.z, 1.0, 72.0);
        #include <fog_vertex>
      }`,
    fragmentShader: /* glsl */ `uniform vec3 uColor; varying float vA;
      #include <fog_pars_fragment>
      void main(){ float d = length(gl_PointCoord - 0.5); float a = vA * smoothstep(0.5, 0.1, d); if (a < 0.01) discard; gl_FragColor = vec4(uColor, a);
        #include <fog_fragment>
      }`,
    transparent: true, depthWrite: false, fog: true, blending: NormalBlending,
  });
}
// tube along a polyline (for the jet streams); uv.x 0..1 along, uv.y 0..1 around; radius r(s)
function tubeGeometry(paths, radius, seg = 6) {
  const pos = [], nor = [], uv = [], idx = [];
  for (const pts of paths) {
    const base = pos.length / 3, n = pts.length;
    for (let i = 0; i < n; i++) {
      const p = pts[i], q = pts[Math.min(i + 1, n - 1)], o = pts[Math.max(i - 1, 0)], t = new Vector3(q[0] - o[0], q[1] - o[1], q[2] - o[2]).normalize();
      const up = Math.abs(t.y) > 0.9 ? new Vector3(1, 0, 0) : new Vector3(0, 1, 0), b = new Vector3().crossVectors(t, up).normalize(), nn = new Vector3().crossVectors(b, t).normalize();
      const s = i / (n - 1), r = radius(s);
      for (let k = 0; k <= seg; k++) {
        const a = (k / seg) * Math.PI * 2, d = new Vector3().addScaledVector(b, Math.cos(a)).addScaledVector(nn, Math.sin(a));
        pos.push(p[0] + d.x * r, p[1] + d.y * r, p[2] + d.z * r); nor.push(d.x, d.y, d.z); uv.push(s, k / seg);
      }
    }
    for (let i = 0; i + 1 < n; i++) for (let k = 0; k < seg; k++) { const a = base + i * (seg + 1) + k, b = a + seg + 1; idx.push(a, b, a + 1, a + 1, b, b + 1); }
  }
  const g = new BufferGeometry(); g.setAttribute('position', new Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new Float32BufferAttribute(nor, 3)); g.setAttribute('uv', new Float32BufferAttribute(uv, 2)); g.setIndex(idx); g.computeBoundingSphere();
  return g;
}
function rippleNormalMap() { // tileable small-ripple normal map for the water film
  const N = 256, c = Object.assign(document.createElement('canvas'), { width: N, height: N }), g = c.getContext('2d'), im = g.createImageData(N, N), hgt = new Float32Array(N * N), r = rng(5);
  const waves = Array.from({ length: 14 }, () => ({ kx: Math.round((r() - 0.5) * 16), kz: Math.round((r() - 0.5) * 16), ph: r() * 6.28, a: 0.5 + r() }));
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { let h = 0; for (const w of waves) h += w.a * Math.sin(((w.kx * x + w.kz * y) / N) * 6.2832 + w.ph); hgt[y * N + x] = h; }
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
    const dx = hgt[y * N + ((x + 1) % N)] - hgt[y * N + ((x + N - 1) % N)], dy = hgt[((y + 1) % N) * N + x] - hgt[((y + N - 1) % N) * N + x], l = Math.hypot(dx * 0.15, dy * 0.15, 1), i = (y * N + x) * 4;
    im.data[i] = 128 + (-dx * 0.15 / l) * 127; im.data[i + 1] = 128 + (-dy * 0.15 / l) * 127; im.data[i + 2] = 128 + (1 / l) * 127; im.data[i + 3] = 255;
  }
  g.putImageData(im, 0, 0); const t = new CanvasTexture(c); t.wrapS = t.wrapT = RepeatWrapping; t.repeat.set(2.2, 2.2); return t;
}

export async function build(G0, zone) {
  const POFF = (f) => ({ polygonOffset: true, polygonOffsetFactor: -f, polygonOffsetUnits: -f });
  const tH = (u, rep) => { const t = tex(u); if (rep) t.repeat.set(rep, rep); return t; };
  const concreteM = std({ map: tH('walk/concrete-albedo.jpg'), color: 0xe6e1d6, roughness: 0.92, ...POFF(1) }),
    lawnM = std({ map: tH('walk/grass-albedo.jpg'), color: 0xd8eaa4, roughness: 1, ...POFF(2) }), mulchM = std({ color: 0x5a3a28, roughness: 1, ...POFF(2) }),
    lightM = std({ map: tH('walk/pavers-albedo.jpg'), color: 0x9a5e4c, roughness: 0.85, ...POFF(3) }), brickM = std({ map: tH('walk/pavers-albedo.jpg'), color: 0xc08470, roughness: 0.85, ...POFF(3) }),
    // v2: the r 5.5-8.4 apron is dark swirled granite kept mirror-wet by the jets (low roughness, strong env reflection)
    granM = std({ map: tH('hifi/loeb-fountain/apron-granite.jpg'), color: 0xb8b0ac, roughness: 0.14, metalness: 0.05, envMapIntensity: 1.6, ...POFF(4) }), basinM = std({ map: tH('hifi/loeb-fountain/basin-floor.jpg'), roughness: 0.22, envMapIntensity: 1.3, ...POFF(4) }),
    jointM = std({ color: 0x8a8478, roughness: 1, ...POFF(5) }), lipM = std({ map: tH('hifi/loeb-fountain/cap-limestone.jpg'), color: 0xe6dccb, roughness: 0.45, ...POFF(5) }),
    apJointM = std({ color: 0x9a918a, roughness: 0.4, ...POFF(5) }), slotM = std({ color: 0x141312, roughness: 0.6, ...POFF(6) }),
    copeM = std({ map: tH('hifi/loeb-fountain/cap-limestone.jpg'), color: 0xf0e8da, roughness: 0.75 }),
    hedgeM = std({ map: tH('walk/leaves-albedo.jpg'), color: 0x5f8a45, roughness: 0.95 }), planterM = std({ map: tH('walk/concrete-albedo.jpg'), color: 0xd4cdbf, roughness: 0.9 }),
    soilM = std({ color: 0x4a3324, roughness: 1 }), ironM = std({ color: 0x1b1c1e, roughness: 0.5, metalness: 0.6 }), alumM = std({ color: 0xb8bcbf, roughness: 0.35, metalness: 0.7 }),
    lampM = std({ color: 0xfff1d0, emissive: 0xffe2a8, emissiveIntensity: 0.5 }), bronzeM = std({ color: 0x5a4a32, roughness: 0.45, metalness: 0.8 });
  // banded grey-pink-charcoal gneiss wrap (1024 x 320 = 2.4 m round x 0.8 m up) and honed buff limestone for the domed caps
  const bolTex = tex('hifi/loeb-fountain/bollard-gneiss.jpg'), capTex = tex('hifi/loeb-fountain/cap-limestone.jpg');
  const bollardM = new MeshStandardMaterial({ map: bolTex, color: 0xf2eeec, roughness: 0.22, metalness: 0.04, envMapIntensity: 1.4 }), capM = new MeshStandardMaterial({ map: capTex, color: 0xfff8ee, roughness: 0.55 });
  const CON = new Buf(concreteM), LAWN = new Buf(lawnM), MUL = new Buf(mulchM), LIGHT = new Buf(lightM), BRK = new Buf(brickM), GRAN = new Buf(granM), BAS = new Buf(basinM), JNT = new Buf(jointM),
    LIP = new Buf(lipM), HED = new Buf(hedgeM), PLA = new Buf(planterM), SOIL = new Buf(soilM), IRON = new Buf(ironM), ALU = new Buf(alumM), LAMP = new Buf(lampM), BRZ = new Buf(bronzeM),
    APJ = new Buf(apJointM), SLOT = new Buf(slotM), COPE = new Buf(copeM);
  const solids = [], sq = (x, z, r) => solids.push([W(x - r, z - r), W(x + r, z - r), W(x + r, z + r), W(x - r, z + r)].map(([a, b]) => [a, b]));
  const box = (b, x0, y0, z0, x1, y1, z1, s = 1) => { // world-offset axis box, outward normals, metre uvs * s
    const A = P3(x0, y0, z0), B = P3(x1, y0, z0), C = P3(x1, y0, z1), D = P3(x0, y0, z1), E = P3(x0, y1, z0), F = P3(x1, y1, z0), Gp = P3(x1, y1, z1), H = P3(x0, y1, z1);
    b.q(B, A, E, F, s, s); b.q(D, C, Gp, H, s, s); b.q(A, D, H, E, s, s); b.q(C, B, F, Gp, s, s); b.q(E, H, Gp, F, s, s);
  };
  const annulus = (b, r0, r1, y, seg = 96, s = 0.25) => { // flat ring, normal up, planar world uv * s
    for (let i = 0; i < seg; i++) {
      const a0 = (i / seg) * Math.PI * 2, a1 = ((i + 1) / seg) * Math.PI * 2, p = (r, a) => P3(r * Math.cos(a), y, r * Math.sin(a)), u = (v) => [v[0] * s, v[2] * s];
      const A = p(r0, a1), B = p(r0, a0), C = p(r1, a0), D = p(r1, a1); b.tri(A, C, B, u(A), u(C), u(B)); b.tri(A, D, C, u(A), u(D), u(C));
    }
  };

  // ---------- ground layers ----------
  // plaza concrete under everything (it is the 8 paths too): x -23..31, z -21.5..19.5 round the fountain
  fillPoly(CON, [W(-23, -21.5), W(31, -21.5), W(31, 19.5), W(-23, 19.5)], 0.04, 0.25);
  // saw-cut joints on the plaza outside the garden square (3 m grid) and across the cardinal paths (every 2 m)
  const jline = (x0, z0, x1, z1, w = 0.05) => { const L = Math.hypot(x1 - x0, z1 - z0), nx = (-(z1 - z0) / L) * w, nz = ((x1 - x0) / L) * w; JNT.q(P3(x0 + nx, 0.047, z0 + nz), P3(x1 + nx, 0.047, z1 + nz), P3(x1 - nx, 0.047, z1 - nz), P3(x0 - nx, 0.047, z0 - nz)); };
  for (let x = -22; x <= 30; x += 3) { if (Math.abs(x) < SQ) { jline(x, -21.5, x, -SQ); jline(x, SQ, x, 19.5); } else jline(x, -21.5, x, 19.5); }
  for (let z = -21; z <= 19; z += 3) { if (Math.abs(z) < SQ) { jline(-23, z, -SQ, z); jline(SQ, z, 31, z); } else jline(-23, z, 31, z); }
  for (const sgn of [-1, 1]) for (let d = R_BRICK + 1; d < SQ; d += 2) { jline(-PATH, sgn * d, PATH, sgn * d); jline(sgn * d, -PATH, sgn * d, PATH); }
  // the 8 lawn pieces (dihedral images of one), each with a mulch bed against the circle and a clipped hedge on the outer edge
  const piece = (rIn) => { // in (a, b): a >= PATH, b <= SQ, a <= b - DIAG, a^2 + b^2 >= rIn^2
    const b0 = Math.sqrt(rIn * rIn - PATH * PATH), ad = (-2 * DIAG + Math.sqrt(4 * DIAG * DIAG - 8 * (DIAG * DIAG - rIn * rIn))) / 4, bd = ad + DIAG;
    const out = [[PATH, b0], [PATH, SQ], [SQ - DIAG, SQ], [ad, bd]], t0 = Math.atan2(bd, ad), t1 = Math.atan2(b0, PATH);
    for (let i = 1; i < 12; i++) { const t = t0 + ((t1 - t0) * i) / 12; out.push([rIn * Math.cos(t), rIn * Math.sin(t)]); }
    return out;
  };
  const SYM = []; for (const sx of [-1, 1]) for (const sz of [-1, 1]) for (const sw of [false, true]) SYM.push(([a, b]) => (sw ? [sx * b, sz * a] : [sx * a, sz * b]));
  const mulchP = piece(R_BRICK), lawnP = piece(R_MULCH);
  // polar block: r0..r1, angles a0..a1 (a1 > a0), y0..y1 - top, inner, outer faces and end caps, outward normals
  const arcBox = (buf, r0, r1, a0, a1, y0, y1, seg, s = 1) => {
    const p = (r, a, y) => P3(r * Math.cos(a), y, r * Math.sin(a));
    for (let i = 0; i < seg; i++) {
      const b0 = a0 + ((a1 - a0) * i) / seg, b1 = a0 + ((a1 - a0) * (i + 1)) / seg;
      buf.q(p(r0, b1, y1), p(r1, b1, y1), p(r1, b0, y1), p(r0, b0, y1), s, s); buf.q(p(r1, b1, y0), p(r1, b0, y0), p(r1, b0, y1), p(r1, b1, y1), s, s); buf.q(p(r0, b0, y0), p(r0, b1, y0), p(r0, b1, y1), p(r0, b0, y1), s, s);
    }
    buf.q(p(r0, a0, y0), p(r0, a0, y1), p(r1, a0, y1), p(r1, a0, y0), s, s); buf.q(p(r1, a1, y0), p(r1, a1, y1), p(r0, a1, y1), p(r0, a1, y0), s, s);
  };
  const flowers = [];
  const fr = rng(17);
  for (const T of SYM) {
    fillPoly(MUL, mulchP.map((p) => W(...T(p))), 0.05, 0.3);
    fillPoly(LAWN, lawnP.map((p) => W(...T(p))), 0.055, 0.22);
    // hedge: b 15.9..17.0, a PATH+0.4 .. SQ-DIAG-1.2 (stops short of the diagonal walk), 0.85 m high
    const c0 = T([PATH + 0.4, 15.9]), c1 = T([SQ - DIAG - 1.2, 17.0]), x0 = Math.min(c0[0], c1[0]), x1 = Math.max(c0[0], c1[0]), z0 = Math.min(c0[1], c1[1]), z1 = Math.max(c0[1], c1[1]);
    box(HED, x0, 0.05, z0, x1, 0.85, z1, 0.8); // slightly rounded top: a narrower crown
    box(HED, x0 + 0.12, 0.85, z0 + 0.12, x1 - 0.12, 0.97, z1 - 0.12, 0.8);
    solids.push([W(x0, z0), W(x1, z0), W(x1, z1), W(x0, z1)]);
    // low limestone-coped seat wall on the plaza side of each flower bed (photo 04: buff coping, pink/white annuals behind it)
    const e0 = T(mulchP[0]), e1 = T(mulchP[3]);
    let A0 = Math.atan2(e0[1], e0[0]), A1 = Math.atan2(e1[1], e1[0]), d = A1 - A0; d = Math.atan2(Math.sin(d), Math.cos(d)); if (d < 0) { A0 = A1; d = -d; }
    const wr0 = R_BRICK + 0.02, wr1 = R_BRICK + 0.34;
    arcBox(COPE, wr0, wr1, A0, A0 + d, 0.0, 0.4, 10); arcBox(COPE, wr0 - 0.04, wr1 + 0.04, A0 - 0.004, A0 + d + 0.004, 0.4, 0.47, 10);
    const wp = []; for (let i = 0; i <= 6; i++) { const t = A0 + (d * i) / 6; wp.push(W(Math.cos(t) * (wr0 - 0.04), Math.sin(t) * (wr0 - 0.04))); }
    for (let i = 6; i >= 0; i--) { const t = A0 + (d * i) / 6; wp.push(W(Math.cos(t) * (wr1 + 0.04), Math.sin(t) * (wr1 + 0.04))); }
    solids.push(wp);
    // flower clumps on the mulch behind the wall
    for (let i = 0; i < 70; i++) { const t = A0 + 0.02 + fr() * (d - 0.04), rr = wr1 + 0.15 + fr() * (R_MULCH - wr1 - 0.3); flowers.push([Math.cos(t) * rr, Math.sin(t) * rr, fr()]); }
  }
  // rings, inside out: red-brick basin (r < 4.95) with a flush buff band and a dark drainage slot at r 5.4, the dark mirror-wet granite apron carrying
  // the 24 bollards (r 5.52-8.4), a flush buff limestone curb (8.4-8.85), brown-red brick pavers (to 12.0) and a darker brick soldier band (to 13.1)
  const R_SLOT = R_BASIN + 0.12, R_CURB = R_GRAN + 0.45;
  annulus(GRAN, R_SLOT - 0.01, R_GRAN, Y_FLOOR, 96, 0.5); annulus(SLOT, R_BASIN, R_SLOT, Y_FLOOR + 0.002, 96, 1); annulus(LIP, 4.95, R_BASIN, Y_FLOOR + 0.003, 96, 0.5);
  annulus(LIP, R_GRAN, R_CURB, 0.066, 96, 0.5); annulus(BRK, R_CURB, R_LIGHT, 0.062, 96, 0.5); annulus(LIGHT, R_LIGHT, R_BRICK, 0.062, 96, 0.5);
  for (const rr of [R_CURB, R_LIGHT]) for (let i = 0; i < 96; i++) { const a0 = (i / 96) * Math.PI * 2, a1 = ((i + 1) / 96) * Math.PI * 2; jline(rr * Math.cos(a0), rr * Math.sin(a0), rr * Math.cos(a1), rr * Math.sin(a1), 0.025); }
  for (let i = 0; i < 48; i++) { const a = (i / 48) * Math.PI * 2, c = Math.cos(a), s = Math.sin(a); jline(c * R_GRAN, s * R_GRAN, c * R_CURB, s * R_CURB, 0.02); } // curb block joints
  // apron slab joints: radial (two per bollard bay) and two concentric courses, thin and slightly lighter than the wet stone
  const aj = (x0, z0, x1, z1, w = 0.012) => { const L = Math.hypot(x1 - x0, z1 - z0), nx = (-(z1 - z0) / L) * w, nz = ((x1 - x0) / L) * w, y = Y_FLOOR + 0.004; APJ.q(P3(x0 + nx, y, z0 + nz), P3(x1 + nx, y, z1 + nz), P3(x1 - nx, y, z1 - nz), P3(x0 - nx, y, z0 - nz)); };
  for (let i = 0; i < 48; i++) { const a = (i / 48) * Math.PI * 2, c = Math.cos(a), s = Math.sin(a); aj(c * R_SLOT, s * R_SLOT, c * R_GRAN, s * R_GRAN); }
  for (const rr of [6.45, R_BOL + 0.55]) for (let i = 0; i < 96; i++) { const a0 = (i / 96) * Math.PI * 2, a1 = ((i + 1) / 96) * Math.PI * 2; aj(rr * Math.cos(a0), rr * Math.sin(a0), rr * Math.cos(a1), rr * Math.sin(a1)); }
  { // basin floor: polar design texture spans r 5.6
    const seg = 96, u = (x, z) => [(x + 5.6) / 11.2, (z + 5.6) / 11.2];
    for (let i = 0; i < seg; i++) { const a0 = (i / seg) * Math.PI * 2, a1 = ((i + 1) / seg) * Math.PI * 2, A = [Math.cos(a0) * R_BASIN, Math.sin(a0) * R_BASIN], B = [Math.cos(a1) * R_BASIN, Math.sin(a1) * R_BASIN]; BAS.tri(P3(0, Y_FLOOR, 0), P3(B[0], Y_FLOOR, B[1]), P3(A[0], Y_FLOOR, A[1]), u(0, 0), u(...B), u(...A)); }
  }

  // ---------- planters, tables, lamps (near) ----------
  const treePts = [];
  const planter = (x, z, s) => { const h = 0.45, t = 0.14; box(PLA, x - s, 0.04, z - s, x + s, h, z - s + t); box(PLA, x - s, 0.04, z + s - t, x + s, h, z + s); box(PLA, x - s, 0.04, z - s + t, x - s + t, h, z + s - t); box(PLA, x + s - t, 0.04, z - s + t, x + s, h, z + s - t); box(SOIL, x - s + t, 0.04, z - s + t, x + s - t, h - 0.08, z + s - t); treePts.push([x, z]); sq(x, z, s); };
  for (const z of [-14.6, -8.9, -3.2, 4.2, 10.1, 16.0]) planter(-21.0, z, 0.8);
  for (const x of [20.3, 26.8]) for (const z of [-16.1, -10.0, -4.1, 2.9, 9.0, 15.1]) planter(x, z, 0.9);
  const cylB = (b, x, z, r, y0, y1, seg = 10) => { for (let i = 0; i < seg; i++) { const a0 = (i / seg) * 6.2832, a1 = ((i + 1) / seg) * 6.2832; b.q(P3(x + r * Math.cos(a1), y0, z + r * Math.sin(a1)), P3(x + r * Math.cos(a0), y0, z + r * Math.sin(a0)), P3(x + r * Math.cos(a0), y1, z + r * Math.sin(a0)), P3(x + r * Math.cos(a1), y1, z + r * Math.sin(a1)), 1, 1); } };
  const disc = (b, x, z, r, y, seg = 14) => { for (let i = 0; i < seg; i++) { const a0 = (i / seg) * 6.2832, a1 = ((i + 1) / seg) * 6.2832; b.tri(P3(x, y, z), P3(x + r * Math.cos(a1), y, z + r * Math.sin(a1)), P3(x + r * Math.cos(a0), y, z + r * Math.sin(a0)), [0, 0], [1, 0], [0, 1]); } };
  for (const z of [-12.8, -6.8, 6.4, 12.2]) { // cafe table sets (aluminium): round table, 4 chairs
    const x = 23.6; disc(ALU, x, z, 0.45, 0.74); cylB(ALU, x, z, 0.45, 0.7, 0.74, 14); cylB(ALU, x, z, 0.04, 0.04, 0.72, 6); disc(ALU, x, z, 0.25, 0.05, 10);
    for (let k = 0; k < 4; k++) { const a = k * Math.PI / 2 + 0.4, cx = x + Math.cos(a) * 0.8, cz = z + Math.sin(a) * 0.8; box(ALU, cx - 0.22, 0.44, cz - 0.22, cx + 0.22, 0.47, cz + 0.22); for (const [dx, dz] of [[-0.18, -0.18], [0.18, -0.18], [-0.18, 0.18], [0.18, 0.18]]) box(ALU, cx + dx - 0.015, 0.04, cz + dz - 0.015, cx + dx + 0.015, 0.44, cz + dz + 0.015); const bx = cx + Math.cos(a) * 0.2, bz = cz + Math.sin(a) * 0.2; box(ALU, bx - 0.2 * Math.abs(Math.sin(a)) - 0.02, 0.47, bz - 0.2 * Math.abs(Math.cos(a)) - 0.02, bx + 0.2 * Math.abs(Math.sin(a)) + 0.02, 0.85, bz + 0.2 * Math.abs(Math.cos(a)) + 0.02); }
    sq(x, z, 1.0);
  }
  for (const [x, z] of [[-16.9, -16.9], [16.8, -16.9], [-16.6, 16.6], [17.5, 14.7], [-21.0, 0.5], [23.6, -1.1]]) { // black post lamps with lantern heads (as on Memorial Mall)
    cylB(IRON, x, z, 0.09, 0.04, 3.9, 8); cylB(IRON, x, z, 0.17, 0.04, 0.55, 8); box(LAMP, x - 0.2, 3.9, z - 0.2, x + 0.2, 4.45, z + 0.2); box(IRON, x - 0.28, 4.45, z - 0.28, x + 0.28, 4.55, z + 0.28); box(IRON, x - 0.08, 4.55, z - 0.08, x + 0.08, 4.75, z + 0.08); sq(x, z, 0.2);
  }

  // ---------- bollards (instanced, smooth) ----------
  // 24 slightly tapered gneiss drums (0.76 m base, 0.71 m top, body to 0.68 m), a 2.5 cm recessed shadow reveal, and a bullnose/domed honed limestone cap
  // to 0.88 m (photo 04); bronze jet nozzle recessed in the inner face. Colliders: 10-gon per bollard (1.2 m clear walk-through gaps between them).
  const near = new Group(), ground = new Group(), group = new Group(); group.name = 'loeb-fountain';
  const bolAng = (k) => ((k + 0.5) / N_BOL) * Math.PI * 2;
  const bodyProf = [[0, 0], [BOL_R, 0], [BOL_R, Y_FLOOR], [BOL_R - 0.007, 0.2], [BOL_R - 0.015, 0.4], [BOL_R - 0.022, 0.58], [BOL_R - 0.026, BOL_H - 0.012], [BOL_R - 0.038, BOL_H],
    [BOL_R - 0.05, BOL_H], [BOL_R - 0.05, BOL_H + 0.025]].map(([r, y]) => new Vector2(Math.max(r, 0.0001), y));
  const bodyG = new LatheGeometry(bodyProf, 32);
  { const uvA = bodyG.attributes.uv, pA = bodyG.attributes.position; for (let i = 0; i < uvA.count; i++) uvA.setY(i, pA.getY(i) / 0.8); } // texture wraps once round, 0.8 m up
  const yc = BOL_H + 0.025, CAP_R = BOL_R - 0.005;
  const capProf = [[0.0001, yc], [CAP_R - 0.012, yc], [CAP_R, yc + 0.012], [CAP_R, yc + 0.05], [CAP_R - 0.012, yc + 0.072], [CAP_R - 0.05, yc + 0.11], [CAP_R - 0.12, yc + 0.143], [CAP_R - 0.2, yc + 0.163], [0.12, yc + 0.173], [0.0001, yc + 0.176]]
    .map(([r, y]) => new Vector2(r, y));
  const capG = new LatheGeometry(capProf, 32);
  const bodies = new InstancedMesh(bodyG, bollardM, N_BOL), caps = new InstancedMesh(capG, capM, N_BOL), m4 = new Matrix4(), qq = new Quaternion(), r = rng(3);
  for (let k = 0; k < N_BOL; k++) {
    const a = bolAng(k), x = CX + Math.cos(a) * R_BOL, z = CZ + Math.sin(a) * R_BOL;
    m4.compose(new Vector3(x, 0, z), qq.setFromAxisAngle(new Vector3(0, 1, 0), r() * 6.28), new Vector3(1, 1, 1)); bodies.setMatrixAt(k, m4);
    m4.compose(new Vector3(x, 0, z), qq.setFromAxisAngle(new Vector3(0, 1, 0), r() * 6.28), new Vector3(1, 1, 1)); caps.setMatrixAt(k, m4);
    const rn = R_BOL - BOL_R + 0.03; cylB(BRZ, Math.cos(a) * rn, Math.sin(a) * rn, 0.032, NOZ_Y - 0.035, NOZ_Y + 0.035, 6);
    const poly = []; for (let i = 0; i < 10; i++) { const t = (i / 10) * Math.PI * 2; poly.push([x + Math.cos(t) * (BOL_R + 0.02), z + Math.sin(t) * (BOL_R + 0.02)]); }
    solids.push(poly);
  }
  bodies.castShadow = bodies.receiveShadow = caps.castShadow = caps.receiveShadow = true; near.add(bodies, caps);
  // ---------- central granite riser (photo 06): flared drum ~1.25 m tall, 1.2 m across the chamfered lip, on a low plinth; jets from its recessed top ----------
  const drumProf = [[0.0001, 0], [0.86, 0], [0.86, Y_FLOOR + 0.1], [0.8, Y_FLOOR + 0.12], [0.52, Y_FLOOR + 0.12], [0.5, 0.3], [0.52, 0.6], [0.56, 0.9], [0.6, 1.1], [0.63, 1.18], [0.64, DRUM_H - 0.04],
    [0.6, DRUM_H], [0.48, DRUM_H], [0.46, DRUM_H - 0.08], [0.0001, DRUM_H - 0.08]].map(([rr, y]) => new Vector2(rr, y));
  const drumG = new LatheGeometry(drumProf, 40); { const uvA = drumG.attributes.uv, pA = drumG.attributes.position; for (let i = 0; i < uvA.count; i++) uvA.setY(i, pA.getY(i) / 0.8); }
  const drum = new Mesh(drumG, bollardM); drum.position.set(CX, 0, CZ); drum.castShadow = drum.receiveShadow = true; near.add(drum);
  { const poly = []; for (let i = 0; i < 12; i++) { const t = (i / 12) * Math.PI * 2; poly.push([CX + Math.cos(t) * 0.88, CZ + Math.sin(t) * 0.88]); } solids.push(poly); }
  cylB(BRZ, 0, 0, 0.11, DRUM_H - 0.08, DRUM_H + 0.06, 10); disc(BRZ, 0, 0, 0.11, DRUM_H + 0.06, 10); // central nozzle
  for (let i = 0; i < 8; i++) { const a = (i / 8) * Math.PI * 2; cylB(BRZ, Math.cos(a) * 0.3, Math.sin(a) * 0.3, 0.04, DRUM_H - 0.08, DRUM_H - 0.02, 6); } // ring of foam nozzles

  // ---------- water ----------
  const mats = [];
  // bollard jets: from the nozzle (r 7.05, y NOZ_Y) inward, apex ~1.9 m, landing at r ~1.6 round the riser
  const vy = Math.sqrt(2 * G * (1.9 - NOZ_Y)), y0 = NOZ_Y, yLand = Y_WATER + 0.05, Tf = (vy + Math.sqrt(vy * vy - 2 * G * (yLand - y0))) / G, D = R_BOL - BOL_R - 1.6, vh = D / Tf;
  const jetPaths = [];
  const pO = [], pV = [], pT = [], pS = [], add = (o, v, T, ph, size, alpha) => { pO.push(...o); pV.push(...v); pT.push(T, ph); pS.push(size, alpha); };
  const pr = rng(11);
  for (let k = 0; k < N_BOL; k++) {
    const a = bolAng(k), c = Math.cos(a), s = Math.sin(a), r0 = R_BOL - BOL_R + 0.02, o = P3(c * r0, y0, s * r0), pts = [];
    for (let i = 0; i <= 22; i++) { const t = (i / 22) * Tf; pts.push([o[0] - c * vh * t, o[1] + vy * t - 0.5 * G * t * t, o[2] - s * vh * t]); }
    jetPaths.push(pts);
    for (let i = 0; i < 64; i++) { const j = 1 + (pr() - 0.5) * 0.09, side = (pr() - 0.5) * 0.35; add(o, [-c * vh * j - s * side, vy * (1 + (pr() - 0.5) * 0.06), -s * vh * j + c * side], Tf * (0.97 + pr() * 0.06), pr(), 0.03 + pr() * 0.035, 0.45); }
    const land = [o[0] - c * D, yLand, o[2] - s * D];
    for (let i = 0; i < 14; i++) { const aa = pr() * 6.28, sp = 0.4 + pr() * 0.9; add(land, [Math.cos(aa) * sp, 1.2 + pr() * 1.6, Math.sin(aa) * sp], 0.45 + pr() * 0.25, pr(), 0.05 + pr() * 0.05, 0.4); }
  }
  // central jet: column from the riser top to ~5.5 m with a falling crown
  const yTop = DRUM_H + 0.06, vC = Math.sqrt(2 * G * (5.5 - yTop)), TC = (2 * vC) / G;
  for (let i = 0; i < 2600; i++) { const aa = pr() * 6.28, sp = Math.pow(pr(), 2.2) * 0.4, f = 0.9 + pr() * 0.12; add(P3((pr() - 0.5) * 0.14, yTop, (pr() - 0.5) * 0.14), [Math.cos(aa) * sp, vC * f, Math.sin(aa) * sp], TC * f, pr(), 0.05 + pr() * 0.06, 0.36); }
  for (let i = 0; i < 700; i++) { const aa = pr() * 6.28, sp = 0.3 + pr() * 0.6, v = 1.8 + pr() * 2.2; add(P3(Math.cos(aa) * 0.3, yTop - 0.04, Math.sin(aa) * 0.3), [Math.cos(aa) * sp, v, Math.sin(aa) * sp], (v + Math.sqrt(v * v + 2 * G * yTop)) / G, pr(), 0.07 + pr() * 0.07, 0.4); } // foam-nozzle ring, spilling over the rim
  for (let i = 0; i < 420; i++) { const aa = pr() * 6.28, rr = 0.8 + pr() * 1.2, sp = 0.3 + pr() * 0.6; add(P3(Math.cos(aa) * rr, yLand, Math.sin(aa) * rr), [Math.cos(aa) * sp, 1.2 + pr() * 1.8, Math.sin(aa) * sp], 0.45 + pr() * 0.35, pr(), 0.06 + pr() * 0.06, 0.34); }
  const pg = new BufferGeometry(); pg.setAttribute('position', new Float32BufferAttribute(pO, 3)); pg.setAttribute('aV', new Float32BufferAttribute(pV, 3)); pg.setAttribute('aT', new Float32BufferAttribute(pT, 2)); pg.setAttribute('aS', new Float32BufferAttribute(pS, 2));
  pg.boundingSphere = new Sphere(new Vector3(CX, 3, CZ), 12);
  const pm = particleMaterial(); mats.push(pm); const spray = new Points(pg, pm); spray.renderOrder = 3; near.add(spray);
  const jm = streamMaterial({ speed: 2.2, scale: 9, opacity: 0.5, fadeEnd: 0.9 }); mats.push(jm);
  const jets = new Mesh(tubeGeometry(jetPaths, (s) => 0.025 + 0.06 * s * s, 6), jm); jets.renderOrder = 2; near.add(jets);
  // central column: two nested tapering translucent tubes (inner silky core, outer veil) to 5.5 m
  const colPts = Array.from({ length: 16 }, (_, i) => P3(0, yTop + (i / 15) * (5.5 - yTop), 0));
  const cm1 = streamMaterial({ speed: 3.4, scale: 7, opacity: 0.8, fadeEnd: 0.82, wrap: 5, color: 0xffffff }), cm2 = streamMaterial({ speed: 2.6, scale: 5, opacity: 0.42, fadeEnd: 0.74, wrap: 6, color: 0xffffff }), cm3 = streamMaterial({ speed: -1.6, scale: 5, opacity: 0.5, fadeEnd: 0.97, wrap: 9, color: 0xf6fbff }); mats.push(cm1, cm2, cm3);
  const col1 = new Mesh(tubeGeometry([colPts], (s) => 0.13 + 0.08 * s, 10), cm1), col2 = new Mesh(tubeGeometry([colPts], (s) => 0.24 + 0.32 * s * s, 12), cm2); col1.renderOrder = col2.renderOrder = 2; near.add(col1, col2);
  // overflow sheet: water spilling off the riser lip and running down its flared sides (scrolls downwards)
  const sheetPts = Array.from({ length: 8 }, (_, i) => P3(0, DRUM_H + 0.02 - (i / 7) * (DRUM_H - Y_WATER), 0)), col3 = new Mesh(tubeGeometry([sheetPts], (s) => 0.665 - 0.12 * s * s + 0.02 * s, 28), cm3); col3.renderOrder = 2; near.add(col3);
  // low foam ring round the riser foot (white, scrolling downwards)
  const fm = streamMaterial({ speed: -0.9, scale: 4, opacity: 0.7, fadeEnd: 0.995, wrap: 9, color: 0xffffff }); mats.push(fm);
  const foamG = new SphereGeometry(1, 20, 10, 0, Math.PI * 2, 0, Math.PI / 2); { const uvA = foamG.attributes.uv; for (let i = 0; i < uvA.count; i++) uvA.setXY(i, 1 - uvA.getY(i), uvA.getX(i)); }
  for (const [rx, ry] of [[1.25, 0.32], [1.8, 0.18]]) { const f = new Mesh(foamG, fm); f.scale.set(rx, ry, rx); f.position.set(CX, Y_WATER - 0.02, CZ); f.renderOrder = 1; near.add(f); }
  // water film over the basin floor
  const nmap = rippleNormalMap(), waterM = new MeshStandardMaterial({ color: 0xd8e8ec, transparent: true, opacity: 0.2, roughness: 0.04, metalness: 0.15, normalMap: nmap, normalScale: new Vector2(0.55, 0.55), depthWrite: false, ...POFF(6) });
  const film = new Mesh(new CircleGeometry(R_BASIN, 64).rotateX(-Math.PI / 2).translate(CX, Y_WATER, CZ), waterM); film.renderOrder = 0; film.receiveShadow = true; near.add(film);
  // a thin rippling wet sheen on the apron where the jets mist it (adds moving glints to the mirror granite)
  const wetM = new MeshStandardMaterial({ color: 0x9fb2ba, transparent: true, opacity: 0.1, roughness: 0.02, metalness: 0.3, normalMap: nmap, normalScale: new Vector2(0.25, 0.25), depthWrite: false, ...POFF(7) }), wet = new Buf(wetM); annulus(wet, R_SLOT, R_GRAN, Y_FLOOR + 0.006, 96, 0.5);
  // flower clumps (pink / white / magenta annuals) in the raised beds
  const flG = new IcosahedronGeometry(0.16, 0), fls = new InstancedMesh(flG, new MeshStandardMaterial({ roughness: 0.8 }), flowers.length * 2), FC = [0xe86aa8, 0xf6f0f2, 0xc8327a, 0xf3a5c8, 0x4e7a34], col = new Color();
  flowers.forEach(([x, z, h], i) => {
    for (let j = 0; j < 2; j++) {
      const sc = j ? 0.9 + h * 0.6 : 1.2 + h * 0.5; m4.compose(new Vector3(CX + x + (j ? 0.12 : 0), 0.05 + (j ? 0.24 : 0.1) * sc, CZ + z + (j ? -0.08 : 0)), qq.setFromAxisAngle(new Vector3(0, 1, 0), h * 6.28), new Vector3(sc, j ? sc * 0.8 : sc * 0.9, sc));
      fls.setMatrixAt(i * 2 + j, m4); fls.setColorAt(i * 2 + j, col.setHex(j ? FC[Math.floor(h * 4)] : FC[4]));
    }
  });
  fls.castShadow = false; fls.receiveShadow = true; near.add(fls);

  // ---------- trees in the planters ----------
  const trees = buildWalkTrees({ trees: treePts.map(([x, z], i) => ({ x: CX + x, z: CZ + z, y: 0.4, sp: x < 0 ? 'pear' : 'locust', scale: 0.55 + ((i * 37) % 10) * 0.012 })) });
  near.add(trees);

  // ---------- assemble ----------
  let tris = 0, trisFar = 0;
  for (const b of [CON, LAWN, MUL, LIGHT, BRK, GRAN, BAS, JNT, HED, LIP, APJ, SLOT, COPE]) { const m = b.mesh(); m.castShadow = b === HED || b === COPE; ground.add(m); trisFar += b.tris; }
  for (const b of [PLA, SOIL, IRON, ALU, LAMP, BRZ, wet]) { if (!b.tris) continue; const m = b.mesh(); if (b === wet) { m.castShadow = m.receiveShadow = false; m.renderOrder = 1; } near.add(m); tris += b.tris; }
  const ic = (g) => (g.index ? g.index.count : g.attributes.position.count) / 3;
  tris += N_BOL * (ic(bodyG) + ic(capG)) + ic(drumG) + ic(jets.geometry) + ic(col1.geometry) + ic(col2.geometry) + ic(col3.geometry) + 2 * ic(foamG) + 64 + flowers.length * 2 * ic(flG);
  const pump = new Mesh(new SphereGeometry(0.01), new MeshBasicMaterial({ colorWrite: false, depthWrite: false })); pump.frustumCulled = false;
  pump.onBeforeRender = (rd, sc, camera) => { const d = Math.hypot(camera.position.x - CX, camera.position.z - CZ); near.visible = d < NEAR + (near.visible ? 10 : 0); if (near.visible) trees.update?.(camera); };
  group.add(ground, near, pump);
  const stats = { tris: Math.round(tris + trisFar), trisFar: Math.round(trisFar), particles: pO.length / 3, centre: [CX, CZ] };
  group.userData.stats = stats; if (typeof window !== 'undefined') window.__loebStats = stats;
  const update = (t) => { for (const m of mats) m.uniforms.uTime.value = t; nmap.offset.set((t * 0.031) % 1, (t * 0.023) % 1); };
  // `clear`: the whole hardscape square this module paves itself (fountain, bollard ring, apron, rings, paths, garden) - no zone trees/props inside.
  const clear = [[W(-23, -21.5), W(31, -21.5), W(31, 19.5), W(-23, 19.5)]];
  // grass mask: the procedural grass blades root on the terrain, ~5 cm under this paving, so register the paved parts as a plaza area on the
  // shared zone (getMask() reads zone.areas after the hotspots are built): the round hardscape out to the flower beds, the 8 walks and the outer plaza.
  if (zone && Array.isArray(zone.areas)) {
    const areas = zone.areas, circ = (rr, n = 64) => Array.from({ length: n }, (_, i) => W(rr * Math.cos((i / n) * Math.PI * 2), rr * Math.sin((i / n) * Math.PI * 2)));
    const addA = (poly) => areas.push({ kind: 'plaza', poly, id: 'loeb-fountain' });
    addA(circ(R_MULCH + 0.1));
    for (const [a, b] of [[1, 0], [0, 1]]) addA([[-PATH, -SQ - 0.3], [PATH, -SQ - 0.3], [PATH, SQ + 0.3], [-PATH, SQ + 0.3]].map(([u, v]) => W(a ? v : u, a ? u : v)));
    for (const sg of [-1, 1]) addA([[-DIAG / 2, -SQ * 1.42], [DIAG / 2, -SQ * 1.42], [DIAG / 2, SQ * 1.42], [-DIAG / 2, SQ * 1.42]].map(([u, v]) => { const c = Math.SQRT1_2; return W(c * u + sg * c * v, -sg * c * u + c * v); }));
    addA([W(-23, -21.5), W(31, -21.5), W(31, -SQ), W(-23, -SQ)]); addA([W(-23, SQ), W(31, SQ), W(31, 19.5), W(-23, 19.5)]);
    addA([W(-23, -SQ), W(-SQ, -SQ), W(-SQ, SQ), W(-23, SQ)]); addA([W(SQ, -SQ), W(31, -SQ), W(31, SQ), W(SQ, SQ)]);
  }
  return { id: 'loeb-fountain', group, solids, clear, update, stats };
}
