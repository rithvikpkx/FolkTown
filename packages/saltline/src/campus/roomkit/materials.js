// Room-kit materials: created once per page and shared by every generated interior (one program each, so a hundred
// buildings cost no more compiles than one). Interior materials carry userData.interior (render.js interior env probe).
// Textures are generated in code (DataTexture, no files, 5 in all): the wall's base band (baseboard), vinyl tile, oak strip,
// carpet tile and the 0.6 m ceiling-tile grid.
import {
  ClampToEdgeWrapping,
  DataTexture,
  DoubleSide,
  LinearFilter,
  LinearMipmapLinearFilter,
  MeshStandardMaterial,
  RepeatWrapping,
  ShaderChunk,
  SRGBColorSpace,
} from 'three';
import { clearArchGlassMaterial } from '../hotspots/lib/glass.js';
import { rng } from './geom.js';

let MATS = null;

/** the scene's directional light (the sun) inside: no shadows there, so it reached every face turned toward it (one
 * wall of each room read sunlit, the other three dark, whatever the windows). Each face takes it as a flat fill instead
 * (as if it met the face head on), scaled per material (sun: the share kept), so no wall reads darker by its bearing */
const DIR = 'getDirectionalLightInfo( directionalLight, directLight );';
const sunFill = (m, sun) => {
  m.onBeforeCompile = (s) => {
    const ch = ShaderChunk.lights_fragment_begin;
    if (!ch.includes(DIR)) return;
    s.fragmentShader = s.fragmentShader.replace(
      '#include <lights_fragment_begin>',
      ch.replace(
        DIR,
        `${DIR}\n\t\tdirectLight.direction = geometryNormal;\n\t\tdirectLight.color *= ${sun.toFixed(3)};`,
      ),
    );
  };
  m.customProgramCacheKey = () => `roomkit-sun-${sun.toFixed(3)}`;
  return m;
};

function dataTex(w, h, fill) {
  const d = new Uint8Array(w * h * 4);
  for (let j = 0; j < h; j++)
    for (let i = 0; i < w; i++) {
      const v = fill(i, j),
        k = (j * w + i) * 4;
      d[k] = v[0];
      d[k + 1] = v[1];
      d[k + 2] = v[2];
      d[k + 3] = 255;
    }
  const t = new DataTexture(d, w, h);
  t.wrapS = t.wrapT = RepeatWrapping;
  t.colorSpace = SRGBColorSpace;
  t.anisotropy = 4;
  t.generateMipmaps = true;
  t.magFilter = LinearFilter;
  t.minFilter = LinearMipmapLinearFilter;
  t.needsUpdate = true;
  return t;
}
const clamp8 = (v) => Math.max(0, Math.min(255, Math.round(v)));

/** wall band (BAND m tall, v = (y - floor) / BAND, clamped): a 10 cm dark rubber base with a lip, paint (white) above */
export const BAND = 1.28;
const band = () => {
  const t = dataTex(4, 128, (_, j) =>
    j < 9 ? [62, 57, 52] : j < 11 ? [84, 78, 71] : j < 12 ? [150, 146, 140] : [255, 255, 255],
  );
  t.wrapT = ClampToEdgeWrapping;
  return t;
};
/** vinyl composition tile: 4 x 4 tiles of 0.305 m a repeat (uv = metres / 1.22), each a shade off, chips, thin joints */
const vct = () => {
  const R = rng(91),
    shade = Array.from({ length: 16 }, () => 0.94 + R() * 0.08);
  return dataTex(256, 256, (i, j) => {
    if (i % 64 === 0 || j % 64 === 0) return [196, 192, 186];
    const k = shade[((j >> 6) << 2) + (i >> 6)],
      v = R(),
      c = v > 0.985 ? 168 : v < 0.015 ? 255 : 236 + R() * 10;
    return [clamp8(c * k), clamp8(c * k), clamp8((c - 3) * k)];
  });
};
/** oak strip floor: 8 planks of 0.15 m across a repeat (uv = metres / 1.2, planks along u), staggered butt joints, grain */
const wood = () => {
  const R = rng(23),
    rows = Array.from({ length: 8 }, () => ({
      j0: (R() * 256) | 0,
      j1: (R() * 256) | 0,
      k: 0.86 + R() * 0.2,
      ph: R() * 6.28,
    }));
  return dataTex(256, 256, (i, j) => {
    const r = rows[j >> 5],
      y = j & 31;
    if (y === 0 || i === r.j0 || i === (r.j0 + 128) % 256) return [92, 64, 42];
    const g =
      0.9 +
      0.1 * Math.sin(i * 0.09 + r.ph + Math.sin(y * 0.6 + i * 0.013) * 2.2) +
      (R() - 0.5) * 0.05;
    const k = r.k * g;
    return [clamp8(196 * k), clamp8(146 * k), clamp8(100 * k)];
  });
};
/** carpet tile: loop noise with a faint 0.5 m tile seam (uv = metres) */
const carpet = () => {
  const R = rng(57);
  return dataTex(128, 128, (i, j) => {
    const v =
      214 +
      (R() - 0.5) * 50 +
      ((i + j) % 4 === 0 ? -8 : 0) +
      (i % 64 === 0 || j % 64 === 0 ? -14 : 0);
    return [clamp8(v), clamp8(v), clamp8(v)];
  });
};
/** suspended ceiling: 0.6 m tiles with a grey T-bar grid (uv = metres / 1.2: 2 x 2 tiles a repeat) */
const tiles = () => {
  const R = rng(17);
  return dataTex(256, 256, (i, j) => {
    const g = i % 128 < 3 || j % 128 < 3;
    if (g) return [182, 176, 166];
    const c = 238 + ((R() * 8) | 0);
    return [c, c - 1, c - 7];
  });
};

export function roomkitMaterials() {
  if (MATS) return MATS;
  // env weight per material, kept against render.js' default (keepEnvIntensity): the interior probe is often captured
  // before a lazy interior exists, so it sees lawn through the empty shell, and a glossy dark floor mirrored it green
  const tag = (m, env, sun = 0.45) => {
    m.userData.interior = true;
    m.userData.keepEnvIntensity = true;
    m.envMapIntensity = env;
    return sunFill(m, sun);
  };
  const ceilTex = tiles();
  const floor = (name, map, roughness, env) =>
    tag(new MeshStandardMaterial({ name, vertexColors: true, map, roughness }), env, 0.35);
  MATS = {
    wall: tag(
      // a fill glow: with ≤2 lights a building most rooms only see the sky through the windows; warm, so the paint reads
      // as paint and not grey. The map is the base band (uv v = height above the floor / BAND): the baseboard on every wall
      new MeshStandardMaterial({
        name: 'roomkit_wall',
        vertexColors: true,
        map: band(),
        roughness: 0.88,
        emissive: 0xffe6c8,
        emissiveIntensity: 0.15,
      }),
      0.15,
    ),
    floor: floor('roomkit_floor', vct(), 0.62, 0.06),
    floorWood: floor('roomkit_floor_wood', wood(), 0.5, 0.07),
    floorCarpet: floor('roomkit_floor_carpet', carpet(), 0.98, 0.02),
    ceiling: tag(
      new MeshStandardMaterial({
        name: 'roomkit_ceiling',
        map: ceilTex,
        // a down-facing ceiling gets almost no key light: a little bounce glow (the tile grid kept through the map)
        emissive: 0xffecd6,
        emissiveMap: ceilTex,
        emissiveIntensity: 0.42,
        roughness: 0.95,
        side: DoubleSide,
      }),
      0.05,
      0.12,
    ),
    furn: tag(
      new MeshStandardMaterial({ name: 'roomkit_furniture', vertexColors: true, roughness: 0.68 }),
      0.15,
    ),
    light: new MeshStandardMaterial({
      name: 'roomkit_light',
      color: 0xffffff,
      emissive: 0xfff0dc,
      emissiveIntensity: 2.0,
      roughness: 0.4,
    }),
    glass: clearArchGlassMaterial({ name: 'roomkit_clear_glass' }),
  };
  return MATS;
}
