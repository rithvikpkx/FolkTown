// Room-kit materials: created once per page and shared by every generated interior (one program each, so a hundred
// buildings cost no more compiles than one). Interior materials carry userData.interior (render.js interior env probe).
// Textures are generated in code (DataTexture, no files): a 128 px floor speckle and a 256 px 0.6 m ceiling-tile grid.
import {
  DataTexture,
  DoubleSide,
  MeshStandardMaterial,
  RepeatWrapping,
  SRGBColorSpace,
} from 'three';
import { clearArchGlassMaterial } from '../hotspots/lib/glass.js';
import { rng } from './geom.js';

let MATS = null;

function dataTex(n, fill) {
  const d = new Uint8Array(n * n * 4);
  for (let j = 0; j < n; j++)
    for (let i = 0; i < n; i++) {
      const v = fill(i, j),
        k = (j * n + i) * 4;
      d[k] = v[0];
      d[k + 1] = v[1];
      d[k + 2] = v[2];
      d[k + 3] = 255;
    }
  const t = new DataTexture(d, n, n);
  t.wrapS = t.wrapT = RepeatWrapping;
  t.colorSpace = SRGBColorSpace;
  t.anisotropy = 4;
  t.generateMipmaps = true;
  t.needsUpdate = true;
  return t;
}

/** floor speckle (terrazzo / vinyl chips), 1 texel ~ 1.6 cm at uv = metres / 2 */
const speckle = () => {
  const R = rng(91);
  return dataTex(128, () => {
    const v = R(),
      c = v > 0.97 ? 150 : v < 0.03 ? 205 : 232 + ((R() * 20) | 0);
    return [c, c, c - 4];
  });
};
/** suspended ceiling: 0.6 m tiles with a grey T-bar grid (uv = metres / 1.2: 2 x 2 tiles a repeat) */
const tiles = () => {
  const R = rng(17);
  return dataTex(256, (i, j) => {
    const g = i % 128 < 3 || j % 128 < 3;
    if (g) return [178, 176, 170];
    const c = 236 + ((R() * 8) | 0);
    return [c, c, c - 6];
  });
};

export function roomkitMaterials() {
  if (MATS) return MATS;
  // env weight per material, kept against render.js' default (keepEnvIntensity): the interior probe is often captured
  // before a lazy interior exists, so it sees lawn through the empty shell, and a glossy dark floor mirrored it green
  const tag = (m, env) => {
    m.userData.interior = true;
    m.userData.keepEnvIntensity = true;
    m.envMapIntensity = env;
    return m;
  };
  const ceilTex = tiles();
  MATS = {
    wall: tag(
      // a fill glow: with ≤2 lights a building most rooms only see the sky through the windows (walls are near-white)
      new MeshStandardMaterial({
        name: 'roomkit_wall',
        vertexColors: true,
        roughness: 0.9,
        emissive: 0xfff2e2,
        emissiveIntensity: 0.12,
      }),
      0.15,
    ),
    floor: tag(
      new MeshStandardMaterial({
        name: 'roomkit_floor',
        vertexColors: true,
        map: speckle(),
        roughness: 0.7,
      }),
      0.06,
    ),
    ceiling: tag(
      new MeshStandardMaterial({
        name: 'roomkit_ceiling',
        map: ceilTex,
        // a down-facing ceiling gets almost no key light: a little bounce glow (the tile grid kept through the map)
        emissive: 0xfff2e2,
        emissiveMap: ceilTex,
        emissiveIntensity: 0.4,
        roughness: 0.95,
        side: DoubleSide,
      }),
      0.05,
    ),
    furn: tag(
      new MeshStandardMaterial({ name: 'roomkit_furniture', vertexColors: true, roughness: 0.7 }),
      0.15,
    ),
    light: new MeshStandardMaterial({
      name: 'roomkit_light',
      color: 0xffffff,
      emissive: 0xfff4e2,
      emissiveIntensity: 2.0,
      roughness: 0.4,
    }),
    glass: clearArchGlassMaterial({ name: 'roomkit_clear_glass' }),
  };
  return MATS;
}
