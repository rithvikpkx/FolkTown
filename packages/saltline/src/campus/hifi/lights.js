// Interior lights of the hotspot modules.
//
// three compiles a material's shader for the number of visible lights. Showing or hiding one PointLight therefore
// recompiles every material on screen, about 50 programs and several seconds of freeze, each time the count takes a
// new value. Walking up to WALC used to switch its lights on one by one and freeze the game at every step.
//
// So the number of lights three sees never changes. The lights a module returns stay hidden for good and only describe
// a light (position, colour, intensity, range). POOL real lights are always visible, and every frame they take the
// values of the nearest described lights; a pool light with nothing to show has intensity 0.
import { PointLight, ShaderChunk, Vector3 } from 'three';

/** Real lights in the scene. Modules are written for at most 8 lights each. */
export const POOL = 8;
/** A described light is considered within this distance of the camera, in metres. */
export const RANGE = 55;
/** Fraction of the cut-off distance over which a light fades in, so that lights never pop on or change places visibly. */
const FADE = 0.2;
// frame-rate: the pool brings each parent chain up to date once for a run of sibling lights (a module's lights share a
// parent) instead of once per light, as getWorldPosition does: the same three.js calls on the same inputs, so the same
// positions. ?frlights=0 goes back to getWorldPosition per light.
const FRT =
  typeof location === 'undefined' || new URLSearchParams(location.search).get('frlights') !== '0';

// three shades every point light for every fragment, also where the light does not reach. Skip those: with the pool
// always on, most of the screen is out of range of all of them. (getPointLightInfo already sets `visible`.)
const SHADE =
  /(getPointLightInfo\( pointLight, geometryPosition, directLight \);[\s\S]*?)(RE_Direct\( directLight,[^;]*;)/;
if (!ShaderChunk.lights_fragment_begin.includes('if ( directLight.visible ) { RE_Direct')) {
  ShaderChunk.lights_fragment_begin = ShaderChunk.lights_fragment_begin.replace(
    SHADE,
    '$1if ( directLight.visible ) { $2 }',
  );
}

/**
 * Which described lights the pool shows, nearest first, each with the share of its intensity to use.
 * `cands` is [{ d }] with d = distance to the camera in metres; it is sorted in place. Returns the number to show
 * and sets `k` (0..1) on those. The farthest ones fade out towards the cut-off: the distance of the first light that
 * does not fit in the pool, or `range` when all of them fit.
 */
export function pickLights(cands, pool = POOL, range = RANGE) {
  cands.sort((a, b) => a.d - b.d);
  const n = Math.min(pool, cands.length);
  const cut = cands.length > pool ? Math.min(range, cands[pool].d) : range;
  for (let i = 0; i < n; i++) {
    const t = Math.min(1, Math.max(0, (cut - cands[i].d) / (FADE * cut || 1)));
    cands[i].k = t * t * (3 - 2 * t);
  }
  return n;
}

/** Hide a module's own lights for good: they only describe what the pool shows. */
export function describeOnly(lights) {
  for (const lt of lights) lt.visible = false;
}

/** The pool: `update(camPos, lists)` with lists = iterable of described-light arrays that are lit this frame. */
export function createLightPool(scene, { pool = POOL, range = RANGE } = {}) {
  const lights = [];
  for (let i = 0; i < pool; i++) {
    const l = new PointLight(0xffffff, 0, 1, 2);
    l.name = 'hifi_light';
    lights.push(l);
    scene.add(l);
  }
  const p = new Vector3(),
    slots = [],
    cands = [];
  return {
    lights,
    update(cam, lists) {
      cands.length = 0;
      let used = 0;
      let lastPar = null;
      for (const list of lists) {
        for (const lt of list) {
          let d;
          if (FRT) {
            const par = lt.parent;
            if (par && par !== lastPar) {
              par.updateWorldMatrix(true, false);
              lastPar = par;
            }
            lt.updateWorldMatrix(false, false);
            d = p.setFromMatrixPosition(lt.matrixWorld).distanceTo(cam);
          } else d = lt.getWorldPosition(p).distanceTo(cam);
          if (d >= range) continue;
          let c = slots[used];
          if (!c) {
            c = { lt: null, d: 0, k: 0, x: 0, y: 0, z: 0 };
            slots[used] = c;
          }
          used++;
          c.lt = lt;
          c.d = d;
          c.k = 0;
          c.x = p.x;
          c.y = p.y;
          c.z = p.z;
          cands.push(c);
        }
      }
      const n = pickLights(cands, pool, range);
      for (let i = 0; i < pool; i++) {
        const l = lights[i];
        if (i >= n) {
          l.intensity = 0;
          continue;
        }
        const c = cands[i];
        l.position.set(c.x, c.y, c.z);
        l.color.copy(c.lt.color);
        l.intensity = c.lt.intensity * c.k;
        l.distance = c.lt.distance;
        l.decay = c.lt.decay;
      }
      return n;
    },
  };
}
