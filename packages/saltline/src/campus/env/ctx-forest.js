// Forest floor (team context): the ground inside woods reads as leaf litter, not mown lawn, and woodland trails get soft
// litter shoulders instead of a hard lawn edge.
//   floor decals  one draped soft-edged litter patch per wood tree (cls 1/2 of ctx/veg.bin: OSM woods, scrub, the wooded parks
//                 Happy Hollow / Stewart Woods), radius ~5-7 m, shrunk so it stops short of any road, path or stream
//   trail edges   along footways / cycleways / paths / tracks that run through woods: a litter shoulder ribbon each side,
//                 opaque at the trail edge and feathered into the floor, so the trail is a clean band through the litter
// Texture: world-space UVs, so overlapping patches never show seams; a second (mud + seedlings) texture is mixed in by noise
// for green patches (more in summer). Lit (shadows from the near trees land on it), translucent, no depth write, draped on the
// terrain height texture in the vertex shader (env/trees.js shade technique). Merged per 256 m chunk; chunks beyond ~420 m hide.
// Assets: polyhaven forest_leaves_04 and brown_mud_leaves_01 (CC0), 1K, public/campus/ctx/litter-*.jpg.
import {
  BufferAttribute, BufferGeometry, Float32BufferAttribute, Group, LinearMipmapLinearFilter, Mesh, MeshStandardMaterial, RepeatWrapping, SRGBColorSpace, TextureLoader,
} from 'three';
import { SEASON } from './season.js';

const CH = 256, SHOW = 420;
const TRAILS = new Set(['footway', 'cycleway', 'path', 'track', 'bridleway', 'steps', 'pedestrian']);
const GREEN = { summer: 0.42, spring: 0.5, late: 0.3, autumn: 0.12, winter: 0.05 }[SEASON] ?? 0.3;

let MAT = null;
function floorMaterial(ground) {
  if (MAT) return MAT;
  const L = new TextureLoader(), base = import.meta.env.BASE_URL + 'campus/ctx/';
  const tx = (f) => { const t = L.load(base + f); t.colorSpace = SRGBColorSpace; t.wrapS = t.wrapT = RepeatWrapping; t.minFilter = LinearMipmapLinearFilter; t.anisotropy = 4; return t; };
  const lit = tx('litter-albedo.jpg'), grn = tx('litter-green.jpg');
  const m = new MeshStandardMaterial({ map: lit, color: 0xd8d0c4, roughness: 0.96, metalness: 0, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -4 });
  m.onBeforeCompile = (s) => {
    const D = ground;
    Object.assign(s.uniforms, D ? D.uniforms : {}, { uGrn: { value: grn }, uGreen: { value: GREEN } });
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec2 aOff;\nattribute vec3 aMask;\nvarying vec3 vFW;\nvarying vec3 vMask;\n' + (D ? D.glsl : ''))
      .replace('#include <begin_vertex>', `
        vec3 transformed = position + vec3(aOff.x, 0.12, aOff.y);
        ${D ? 'transformed.y += terrainY(position.xz + aOff) - terrainY(position.xz);' : ''}
        vFW = transformed; vMask = aMask;`);
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>
      uniform sampler2D uGrn; uniform float uGreen; varying vec3 vFW; varying vec3 vMask;
      float fH(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
      float fN(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
        return mix(mix(fH(i), fH(i + vec2(1, 0)), f.x), mix(fH(i + vec2(0, 1)), fH(i + vec2(1, 1)), f.x), f.y); }`)
      .replace('#include <map_fragment>', `
        vec2 fuv = vFW.xz / 2.6;
        vec3 la = texture2D(map, fuv).rgb, ga = texture2D(uGrn, vFW.xz / 3.1 + 0.37).rgb;
        float gn = fN(vFW.xz * 0.11) * 0.65 + fN(vFW.xz * 0.43) * 0.35;
        float gm = smoothstep(0.62 - uGreen * 0.5, 0.8 - uGreen * 0.5, gn) * min(uGreen * 2.2, 1.0);
        vec3 alb = mix(la, ga, gm) * mix(0.82, 1.06, fN(vFW.xz * 0.07));
        diffuseColor.rgb *= alb;
        // vMask: x,y = position in the patch (-0.5..0.5; ribbons run 0 at the trail edge to 0.5 outside), z = opacity
        float r = length(vMask.xy) * 2.0 + (fN(vFW.xz * 0.45) - 0.5) * 0.45;
        diffuseColor.a *= vMask.z * (1.0 - smoothstep(0.5, 1.0, r));`);
  };
  m.customProgramCacheKey = () => 'ctx_forest_floor_v1' + (ground ? 'd' : '');
  return (MAT = m);
}

// segment grid over roads, paths and streams: distance from a point to the nearest edge (centreline distance - half width)
function edgeIndex(zone) {
  const C = 24, ix = new Map(), key = (i, j) => i * 100003 + j, segs = [];
  const add = (pts, hw, trail) => {
    for (let i = 1; i < pts.length; i++) {
      const a = pts[i - 1], b = pts[i], s = { a, b, hw, trail }; segs.push(s);
      for (let x = Math.floor((Math.min(a[0], b[0]) - hw - 8) / C); x <= Math.floor((Math.max(a[0], b[0]) + hw + 8) / C); x++)
        for (let z = Math.floor((Math.min(a[1], b[1]) - hw - 8) / C); z <= Math.floor((Math.max(a[1], b[1]) + hw + 8) / C); z++) { const k = key(x, z); let l = ix.get(k); if (!l) ix.set(k, (l = [])); l.push(s); }
    }
  };
  for (const p of zone.paths || []) if (p.points?.length > 1) add(p.points, (p.width ?? 3) / 2, TRAILS.has(p.hw) || TRAILS.has(p.kind));
  for (const w of zone.waterways || []) if (w.points?.length > 1) add(w.points, (w.width ?? 3) / 2 + 0.6, false);
  for (const r of zone.rails || []) if (r.points?.length > 1) add(r.points, 2.5, false);
  const sd = (p, a, b) => { const dx = b[0] - a[0], dz = b[1] - a[1], L = dx * dx + dz * dz; let t = L ? ((p[0] - a[0]) * dx + (p[1] - a[1]) * dz) / L : 0; t = Math.max(0, Math.min(1, t)); return Math.hypot(p[0] - a[0] - t * dx, p[1] - a[1] - t * dz); };
  return {
    segs,
    dist(x, z) { const l = ix.get(key(Math.floor(x / C), Math.floor(z / C))); let d = 99; if (l) for (const s of l) d = Math.min(d, sd([x, z], s.a, s.b) - s.hw); return d; },
  };
}

/** zone, wood trees [{x, y, z, scale, wood}], { terrain, ground: { uniforms, glsl } | null, covers? } -> Group with update(camera), stats */
export function buildForest(zone, trees, opts = {}) {
  const TR = opts.terrain, y0 = opts.y0 ?? zone.ground?.heights?.[0] ?? 0;
  const yAt = (x, z) => (TR ? TR.heightAt(x, z) + y0 : y0);
  const g = new Group(); g.name = 'ctx_forest_floor';
  const wood = trees.filter((t) => t.wood);
  const E = edgeIndex(zone);
  // tree grid for "is this trail point in the woods"
  const TC = 16, tk = (i, j) => i * 100003 + j, tg = new Map();
  for (const t of wood) { const k = tk(Math.floor(t.x / TC), Math.floor(t.z / TC)); let l = tg.get(k); if (!l) tg.set(k, (l = [])); l.push(t); }
  const woodsAt = (x, z, r) => { let n = 0; for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) { const l = tg.get(tk(Math.floor(x / TC) + i, Math.floor(z / TC) + j)); if (l) for (const t of l) if ((t.x - x) ** 2 + (t.z - z) ** 2 < r * r) n++; } return n; };

  const chunks = new Map(), ck = (x, z) => Math.floor(x / CH) * 4096 + Math.floor(z / CH);
  const bucket = (x, z) => { const k = ck(x, z); let b = chunks.get(k); if (!b) chunks.set(k, (b = { pos: [], off: [], mask: [], idx: [], x0: 1e9, x1: -1e9, z0: 1e9, z1: -1e9, y0: 1e9, y1: -1e9 })); return b; };
  const N = 3; // decal grid: (N+1)^2 vertices
  let nDecal = 0, nRib = 0;
  for (const t of wood) {
    if (opts.covers && opts.covers(t.x, t.z)) continue;
    const R = Math.min(t.under ? 4 : 5.2 + (t.scale ?? 1) * 1.4, E.dist(t.x, t.z) - 0.15);
    if (R < 1.6) continue;
    const b = bucket(t.x, t.z), v0 = b.pos.length / 3, h = (Math.sin(t.x * 12.9898 + t.z * 78.233) * 43758.5453) % 1, rot = h * 6.2832, c = Math.cos(rot), s = Math.sin(rot);
    const ty = yAt(t.x, t.z); // context trees carry no y; the shader drapes each vertex relative to the centre
    for (let j = 0; j <= N; j++) for (let i = 0; i <= N; i++) {
      const u = i / N - 0.5, v = j / N - 0.5, ox = (u * c - v * s) * 2 * R, oz = (u * s + v * c) * 2 * R;
      if (opts.ground) b.pos.push(t.x, ty, t.z), b.off.push(ox, oz);
      else b.pos.push(t.x, yAt(t.x + ox, t.z + oz), t.z), b.off.push(ox, oz);
      b.mask.push(u, v, 0.92);
    }
    for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) { const a = v0 + j * (N + 1) + i; b.idx.push(a, a + N + 2, a + 1, a, a + N + 1, a + N + 2); } // front faces up
    b.x0 = Math.min(b.x0, t.x - R); b.x1 = Math.max(b.x1, t.x + R); b.z0 = Math.min(b.z0, t.z - R); b.z1 = Math.max(b.z1, t.z + R); b.y0 = Math.min(b.y0, ty); b.y1 = Math.max(b.y1, ty);
    nDecal++;
  }
  // trail shoulders: sample each trail every ~3 m; where the woods are on either side, a ribbon from the edge out 1.6 m
  const W = 1.6;
  for (const p of zone.paths || []) {
    if (!(TRAILS.has(p.hw) || TRAILS.has(p.kind)) || !(p.points?.length > 1) || p.bridge || p.tunnel) continue;
    const hw = (p.width ?? 2) / 2, pts = p.points;
    for (let i = 1; i < pts.length; i++) {
      const a = pts[i - 1], q = pts[i], L = Math.hypot(q[0] - a[0], q[1] - a[1]); if (L < 0.5) continue;
      const ux = (q[0] - a[0]) / L, uz = (q[1] - a[1]) / L, n = Math.max(1, Math.ceil(L / 3));
      for (const side of [-1, 1]) {
        let prev = null; // [x, z, y, in-woods]
        for (let k = 0; k <= n; k++) {
          const cx = a[0] + (q[0] - a[0]) * (k / n), cz = a[1] + (q[1] - a[1]) * (k / n);
          const ix = cx - uz * side * (hw + W * 0.5), iz = cz + ux * side * (hw + W * 0.5);
          const inw = woodsAt(ix, iz, 11) >= 2 && !(opts.covers && opts.covers(cx, cz));
          const cur = [cx, cz, yAt(cx, cz), inw];
          if (prev && prev[3] && cur[3]) {
            const b = bucket(cx, cz), v0 = b.pos.length / 3;
            for (const [px, pz, py] of [prev, cur]) {
              const nx = -uz * side, nz = ux * side;
              // inner edge just over the trail edge (opaque), outer edge feathered; mask.y runs 0 -> 0.5
              b.pos.push(px, py, pz); b.off.push(nx * (hw - 0.08), nz * (hw - 0.08)); b.mask.push(0, 0, 1);
              b.pos.push(px, py, pz); b.off.push(nx * (hw + W), nz * (hw + W)); b.mask.push(0, 0.5, 1);
            }
            // counter-clockwise seen from above on both sides (front faces up)
            if (side > 0) b.idx.push(v0, v0 + 1, v0 + 3, v0, v0 + 3, v0 + 2); else b.idx.push(v0, v0 + 3, v0 + 1, v0, v0 + 2, v0 + 3);
            b.x0 = Math.min(b.x0, cx - 6); b.x1 = Math.max(b.x1, cx + 6); b.z0 = Math.min(b.z0, cz - 6); b.z1 = Math.max(b.z1, cz + 6); b.y0 = Math.min(b.y0, cur[2]); b.y1 = Math.max(b.y1, cur[2]);
            nRib++;
          }
          prev = cur;
        }
      }
    }
  }
  const mat = floorMaterial(opts.ground || null), meshes = [];
  let tris = 0;
  for (const b of chunks.values()) {
    if (!b.idx.length) continue;
    const geo = new BufferGeometry();
    geo.setAttribute('position', new Float32BufferAttribute(b.pos, 3)); geo.setAttribute('aOff', new Float32BufferAttribute(b.off, 2));
    geo.setAttribute('aMask', new Float32BufferAttribute(b.mask, 3));
    const nv = b.pos.length / 3, nrm = new Float32Array(nv * 3), uv = new Float32Array(nv * 2); for (let i = 0; i < nv; i++) nrm[i * 3 + 1] = 1;
    geo.setAttribute('normal', new BufferAttribute(nrm, 3)); geo.setAttribute('uv', new BufferAttribute(uv, 2));
    geo.setIndex(nv > 65535 ? new BufferAttribute(new Uint32Array(b.idx), 1) : new BufferAttribute(new Uint16Array(b.idx), 1));
    geo.computeBoundingBox(); geo.boundingBox.min.set(b.x0, b.y0 - 15, b.z0); geo.boundingBox.max.set(b.x1, b.y1 + 15, b.z1);
    geo.computeBoundingSphere(); geo.boundingBox.getBoundingSphere(geo.boundingSphere);
    const m = new Mesh(geo, mat); m.name = 'forest_floor'; m.receiveShadow = true; m.castShadow = false; m.matrixAutoUpdate = false; m.renderOrder = 1;
    m.userData.box = [b.x0, b.z0, b.x1, b.z1];
    meshes.push(m); g.add(m); tris += b.idx.length / 3;
  }
  g.stats = { decals: nDecal, ribbons: nRib, chunks: meshes.length, tris };
  let lx = 1e9, lz = 1e9;
  g.update = (camera) => {
    const x = camera.position.x, z = camera.position.z; if (Math.abs(x - lx) + Math.abs(z - lz) < 8) return; lx = x; lz = z;
    for (const m of meshes) { const [a, b, c, d] = m.userData.box; const dx = Math.max(a - x, 0, x - c), dz = Math.max(b - z, 0, z - d); m.visible = dx * dx + dz * dz < SHOW * SHOW; }
  };
  return g;
}

/** circles {x, z, r} where the grass tufts should stay off (litter floor): the floor decal centres with a smaller radius */
export function forestNoGrass(trees) {
  return trees.filter((t) => t.wood).map((t) => ({ x: t.x, z: t.z, r: 4.2 }));
}
