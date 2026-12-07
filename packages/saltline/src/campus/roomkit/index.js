// Room-kit: plan-driven interiors for ordinary buildings (docs/final-vision.md §4, V-INT; tools/plans/README.md).
//
// A facade module (alt-dorms-sw-kit style: K.B buffers, makeFace faces) wires it in four steps:
//   const RK = roomkit(K, LAYOUT, { baseY });          // after K.base(): the layout JSON from tools/plans/extract.mjs
//   RK.veil(() => { ...draw the ground-floor windows... });   // their glass goes to a veil (hidden while the interior shows)
//                                                       // and records the openings the inner skin is cut around
//   RK.hide(() => doorSet(...));                        // closed leaves etc.: drawn only while the interior is hidden
//   RK.door(f, s0, s1, { y0, y1, o }); RK.recess(f, s0, s1, depth); RK.steps(f, s0, s1, land, nR, rise, run);
//   return RK.finish(K.finish({ ...solids without the building footprint... }), { covers: [footprint rings] });
// finish() adds the interior colliders (eager: skin with door gaps, floor, plan walls, furniture, stair core, the upper
// storeys as solids), interiorBoxes, navOpen, two light descriptors, and a lazy `interior` whose build() makes the meshes
// a few ms a frame with shared materials (7 draws). One code path for every generated building; deterministic.
import { Group } from 'three';
import { CBuf } from '../hotspots/lib/alt-dorms-sw-kit.js';
import { createInterior, runPlan } from '../hotspots/lib/interior-kit.js';
import { roomkitMaterials } from './materials.js';
import { plan } from './plan.js';
import { prep } from './prep.js';

/**
 * @param K  the module's facade kit (makeKit): K.B buffers
 * @param L  layout JSON
 * @param o  { baseY }: the module's base (world y of local 0)
 */
export function roomkit(K, L, o = {}) {
  const baseY = o.baseY ?? 0,
    FY = L.floors[0].y,
    CY = FY + L.floors[0].ceil;
  const rec = { wins: [], doors: [], recesses: [] },
    steps = [];
  const veilBufs = new Map();
  const vb = (mat) => {
    if (!veilBufs.has(mat)) veilBufs.set(mat, new CBuf(mat));
    return veilBufs.get(mat);
  };
  const swap = (keys, make, fn) => {
    const B = K.B,
      keep = {};
    for (const k of keys) {
      keep[k] = B[k];
      B[k] = make(B[k]);
    }
    try {
      return fn();
    } finally {
      for (const k of keys) B[k] = keep[k];
    }
  };
  const xz = (p) => [p[0], p[2]];

  const RK = {
    rec,
    /** ground-floor glass drawn in fn goes to the veil and becomes an opening in the interior's skin */
    veil(fn) {
      return swap(
        ['glass'],
        (orig) => {
          const r = Object.create(orig);
          r.q = (a, b, c, d, su, sv, uvs, col) => {
            const y = (a[1] + b[1] + c[1] + d[1]) / 4;
            if (y > FY - 0.3 && y < CY) {
              vb(orig.mat).q(a, b, c, d, su, sv, uvs, col);
              rec.wins.push({ q: [a, b, c, d] });
            } else orig.q(a, b, c, d, su, sv, uvs, col);
          };
          r.tri = (...t) => orig.tri(...t);
          return r;
        },
        fn,
      );
    },
    /** what fn draws into `keys` (default: every buffer) shows only while the interior is hidden: closed leaves, lites */
    hide(fn, keys) {
      return swap(keys || Object.keys(K.B), (orig) => vb(orig.mat), fn);
    },
    /** an entrance that opens: face f, s0..s1, sill y0, head y1, o = inward depth of the door plane (m) */
    door(f, s0, s1, d = {}) {
      rec.doors.push({
        a: xz(f.P(s0, 0, 0)),
        b: xz(f.P(s1, 0, 0)),
        y0: d.y0 ?? FY,
        y1: d.y1 ?? FY + 2.3,
        o: d.o ?? 0,
      });
    },
    /** the facade steps back `depth` m over s0..s1 (a portico): the inner skin follows it */
    recess(f, s0, s1, depth) {
      rec.recesses.push({ a: xz(f.P(s0, 0, 0)), b: xz(f.P(s1, 0, 0)), depth });
    },
    /** colliders for an outside flight drawn by alt-dorms-sw-es stairs(K, f, s0, s1, land, nR, { rise, run }) */
    steps(f, s0, s1, land, nR, rise, run) {
      steps.push([f, s0, s1, land, nR, rise, run]);
    },

    /** h: the module's K.finish result; opts.covers: the old footprint rings (street furniture keeps off them) */
    finish(h, opts = {}) {
      const P = prep(L, rec);
      const kit = (x) =>
        createInterior({
          origin: L.frame.origin,
          yaw: L.frame.yaw,
          name: L.id + '-interior',
          ...x,
        });
      const D = kit({ dry: true, baseY });
      runPlan(plan(D, P, { dry: true }));
      const out = D.finish();
      for (const l of out.lights) l.position.y -= baseY; // light descriptors: module-local y
      // outside entrance flights
      for (const [f, s0, s1, land, nR, rise, run] of steps) {
        const H = nR * rise,
          poly = (o0, o1) =>
            [f.P(s0, 0, o0), f.P(s1, 0, o0), f.P(s1, 0, o1), f.P(s0, 0, o1)].map(xz);
        out.solids.push({
          poly: poly(-0.05, land),
          baseY: baseY - 0.4,
          topY: baseY + H,
          surface: 'concrete',
          noProxy: true,
        });
        for (let i = 1; i < nR; i++)
          out.solids.push({
            poly: poly(land + (i - 1) * run, land + i * run),
            baseY: baseY - 0.4,
            topY: baseY + H - i * rise,
            surface: 'concrete',
            noProxy: true,
          });
      }
      const own = (h.solids || []).map((s) => (Array.isArray(s) ? s : s.poly)).filter(Boolean);
      h.solids = [...(h.solids || []), ...out.solids];
      h.boxes = [...(h.boxes || []), ...out.boxes];
      h.interiorBoxes = [...(h.interiorBoxes || []), ...out.interiorBoxes];
      h.lights = [...(h.lights || []), ...out.lights];
      h.navOpen = [...(h.navOpen || []), ...out.navOpen];
      // the many small interior solids would let street furniture creep to the walls: the footprint stands in for them
      if (opts.covers) {
        h.covers = [...own, ...opts.covers];
        h.footprints = [...(h.footprints || []), ...opts.covers];
      }

      // veil meshes: in the near LOD group, hidden while the interior is shown
      const veil = new Group();
      veil.name = L.id + '-veil';
      for (const b of veilBufs.values()) if (b.p.length) veil.add(b.mesh());
      const near = h.group.children[0];
      (near || h.group).add(veil);

      const mats = roomkitMaterials();
      let building = null,
        built = null;
      const ring = L.shell[0],
        cx = ring.reduce((s, p) => s + p[0], 0) / ring.length,
        cz = ring.reduce((s, p) => s + p[1], 0) / ring.length;
      const interior = {
        anchor: D.toW(cx, cz),
        radius: 120,
        show: 40,
        see: 90,
        entrances: P.exits.map((d) => {
          const m = (d.u0 + d.u1) / 2,
            p = D.toW(...P.P(d.s, m, 0));
          return [p[0], p[1], baseY + Math.max(FY, d.y0) + 1.5];
        }),
        warm: mats,
        build: () => {
          if (building) return building;
          const M = kit({ meshOnly: true, baseY: 0 });
          const done = () => {
            const tf = performance.now();
            const { tris } = M.finish();
            M.group.traverse((m) => {
              if (m.isMesh) {
                m.castShadow = false;
                m.receiveShadow = false;
              }
            });
            M.group.userData.tris = tris;
            M.group.userData.roomkit = {
              draws: M.group.children.length,
              tris,
              finishMs: performance.now() - tf,
            };
            built = interior.built = M.group;
            return { group: M.group };
          };
          const r = runPlan(plan(M, P, { mats }), 4);
          building = r && typeof r.then === 'function' ? r.then(done) : Promise.resolve(done());
          return building;
        },
      };
      h.interior = interior;
      const up = h.update;
      h.update = function (...a) {
        veil.visible = !(built && built.visible);
        return up && up.apply(this, a);
      };
      h.stats = {
        ...(h.stats || {}),
        roomkit: {
          colliders: out.solids.length + out.boxes.length,
          rooms: P.rooms.length,
          walls: P.walls.length,
          exits: P.exits.length,
          core: !!P.core,
          veil: veil.children.length,
        },
      };
      // for tools/plans/check.mjs (capsule walks, reachability): the prepared layout and its frame, not serialised
      Object.defineProperty(h.stats.roomkit, 'prep', {
        value: { P, toW: D.toW, baseY },
        enumerable: false,
      });
      return h;
    },
  };
  return RK;
}
