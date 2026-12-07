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
import { cutApertures, dropCovered, exitsFromLayout, stoops } from './auto.js';
import { roomkitMaterials } from './materials.js';
import { plan } from './plan.js';
import { frameOf, prep } from './prep.js';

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

    /**
     * h: the module's K.finish result (or any module result); opts.covers: the old footprint rings (street furniture
     * keeps off them). opts.auto: no facade hooks were used (K may be null): the plan's exits are the entrances, the
     * module's solids/boxes inside the shell are dropped (they become the covers), and the entrances are cut into the
     * module's meshes (auto.js). opts.relevel: world polygons of the module's site, levelled back to its base after every
     * module's lift if a neighbour's pad left them 0.2 m+ lower (opts.relevelBlend, default 4 m). opts.hallWins: the
     * facade's tall windows on a hall's side walls ([{ c: world [x, z] centre, w, y0, y1 (module y), arch, cols, rows }]),
     * drawn on the hall's walls inside (prep rm.hall.wins).
     */
    finish(h, opts = {}) {
      const F = frameOf(L);
      const rings = L.shell.map((r) => r.map((p) => F.toW(p[0], p[1])));
      let autoSt = null;
      if (opts.auto) {
        if (!rec.doors.length) rec.doors.push(...exitsFromLayout(L, F.toW, FY, CY));
        const d = dropCovered(h, rings, { yTop: baseY + FY + 0.6, yTopBox: baseY + FY + 0.6 }); // solids/boxes carry world y (terrainAware) or module y with baseY 0
        h.solids = d.solids;
        h.boxes = d.boxes;
        opts = { ...opts, covers: [...(opts.covers || []), ...d.dropped, ...rings] };
        autoSt = { dropped: d.dropped.length };
      }
      if (opts.hallWins) rec.hallWins = opts.hallWins;
      const P = prep(L, rec);
      const kit = (x) =>
        createInterior({
          origin: L.frame.origin,
          yaw: L.frame.yaw,
          name: `${L.id}-interior`,
          ...x,
        });
      const D = kit({ dry: true, baseY });
      runPlan(plan(D, P, { dry: true }));
      const out = D.finish();
      for (const l of out.lights) l.position.y -= baseY; // light descriptors: module-local y
      // outside entrance flights. A landing another flight's landing already covers (same face, depth and height) is
      // trimmed to the uncovered spans: two overlapping slabs would put coplanar faces in the colliders (a ray tie)
      const landings = [];
      for (const [f, s0, s1, land, nR, rise, run] of steps) {
        const H = nR * rise,
          poly = (o0, o1, a = s0, b = s1) =>
            [f.P(a, 0, o0), f.P(b, 0, o0), f.P(b, 0, o1), f.P(a, 0, o1)].map(xz);
        let spans = [[s0, s1]];
        for (const g of landings)
          if (g.f === f && Math.abs(g.land - land) < 1e-6 && Math.abs(g.H - H) < 1e-6)
            spans = spans.flatMap(([a, b]) =>
              [
                [a, Math.min(b, g.s0)],
                [Math.max(a, g.s1), b],
              ].filter(([p, q]) => q - p > 0.01),
            );
        landings.push({ f, s0, s1, land, H });
        for (const [a, b] of spans)
          out.solids.push({
            poly: poly(-0.05, land, a, b),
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
      veil.name = `${L.id}-veil`;
      for (const b of veilBufs.values()) if (b.p.length) veil.add(b.mesh());
      const near = h.group.children[0];
      (near || h.group).add(veil);

      const mats = roomkitMaterials();
      let building = null,
        built = null;
      const ring = L.shell[0],
        cx = ring.reduce((s, p) => s + p[0], 0) / ring.length,
        cz = ring.reduce((s, p) => s + p[1], 0) / ring.length;
      // the meshes are built at y 0 = baseY: a module whose group does not sit at baseY (covMerged's terrainAware clusters bake
      // each building's base into the geometry, group at 0) gets the difference on the interior group
      const meshDy = baseY - (h.group?.position?.y || 0);
      const interior = {
        layout: L.id,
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
            if (Math.abs(meshDy) > 1e-4) M.group.position.y = meshDy;
            built = interior.built = M.group;
            return { group: M.group };
          };
          const r = runPlan(plan(M, P, { mats }), 3);
          building = r && typeof r.then === 'function' ? r.then(done) : Promise.resolve(done());
          return building;
        },
      };
      // a second layout on the same module (covMerged: several buildings in one module): one interior for them all
      h.interior =
        h.interior?.layout || h.interior?.parts ? joinInteriors(h.interior, interior) : interior;
      if (opts.auto) {
        // the entrances, cut through whatever the module drew there (sill kept: the cut starts 2 cm up). cutApertures and the
        // stoop mesh live in the group frame: terrainAware modules sit the group at baseY, so take its position off
        const gp = h.group.position;
        const aps = P.exits.map((d) => {
          const w = (u, o) => D.toW(...P.P(d.s, u, o)),
            a = w(d.u0, 0),
            b = w(d.u1, 0),
            m = w((d.u0 + d.u1) / 2, 0),
            mi = w((d.u0 + d.u1) / 2, 1),
            len = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
          return {
            c: [m[0] - gp.x, baseY + d.y0 + 0.02 - gp.y, m[1] - gp.z],
            u: [(b[0] - a[0]) / len, (b[1] - a[1]) / len],
            n: [mi[0] - m[0], mi[1] - m[1]],
            hu: len / 2,
            h: d.y1 - d.y0 - 0.02,
            n0: -1.5,
            n1: d.cut ?? Math.max(d.s.din + 0.5, 1.5),
          };
        });
        autoSt = { ...autoSt, exits: P.exits.length, ...cutApertures(h.group, aps) };
        // a raised ground floor: steps up to each entrance (opts.grade: the ground there above the module base)
        if (opts.stoops !== false) {
          const st = stoops(P.exits, P, D.toW, { FY, baseY, grade: opts.grade || 0 });
          if (st.mesh) {
            st.mesh.position.set(-gp.x, -gp.y, -gp.z);
            h.group.add(st.mesh);
          }
          h.solids.push(...st.solids);
          autoSt.stoops = st.solids.length;
        }
      }

      // Ground under the ground floor. The loader lifts module after module, flattening each one's pad, so a neighbour's pad
      // (or its 5 m blend) can leave the terrain above this floor (math's pad over Peirce's west wing): the ground mesh and
      // walk height then poke through it. afterLift queues a microtask, which runs once the loader's synchronous
      // post-processing loop has lifted every module (before grading and the ground mesh): it levels the shell back to the
      // module base if the terrain over it comes within 6 cm of the floor. build() measures again and warns if anything
      // later (a deferred module's lift) raised it.
      let T = null,
        groundW = 0;
      // door aprons (world polygons outside each entrance that gets no stoop)
      const aprons = (opts.doorPads === false ? [] : P.exits)
        .filter(
          (d) =>
            !(
              opts.auto &&
              opts.stoops !== false &&
              FY - (d.g ?? (opts.grade || 0)) > 0.2 &&
              d.stoop !== false
            ),
        )
        .map((d) => [
          D.toW(...P.P(d.s, d.u0 - 0.4, -0.06)),
          D.toW(...P.P(d.s, d.u1 + 0.4, -0.06)),
          D.toW(...P.P(d.s, d.u1 + 0.4, -1.8)),
          D.toW(...P.P(d.s, d.u0 - 0.4, -1.8)),
        ]);
      const prevLift = h.afterLift;
      h.afterLift = (a) => {
        if (typeof prevLift === 'function') prevLift(a);
        T = a.terrain;
        // a sprawling module is lifted per part: the shell's part is the one under its rings (baseAt), as the loader takes
        // for the interior (its anchor); a compact one has one baseY everywhere
        const bb = rings
          .flat()
          .reduce(
            (q, p) => [
              Math.min(q[0], p[0]),
              Math.min(q[1], p[1]),
              Math.max(q[2], p[0]),
              Math.max(q[3], p[1]),
            ],
            [Infinity, Infinity, -Infinity, -Infinity],
          );
        groundW =
          (typeof a.baseAt === 'function'
            ? a.baseAt((bb[0] + bb[2]) / 2, (bb[1] + bb[3]) / 2)
            : a.baseY || 0) + baseY;
        queueMicrotask(() => {
          if (!T?.flattenPoly) return;
          // opts.relevel: the module's own site (world polygons drawn on its base: plaza, ramps, stoops). A neighbour lifted
          // later can flatten its larger pad over it and leave the site and the entrances' steps hanging (potr: Lambertus'
          // pad at -1.58 under Potter's east wing and plaza, base -0.77): level them back when the ground sits 0.2 m+ below
          for (const r of opts.relevel || [])
            if (terrainOver(T, [r]).min < groundW - 0.2)
              T.flattenPoly(r, groundW, opts.relevelBlend ?? 4);
          if (terrainOver(T, rings).max > groundW + FY - 0.06) {
            // out by one grid cell: heightAt (and the ground mesh) interpolate across the ring from the first point outside
            const g = T.levels?.[0],
              d = Math.min(6, (g ? Math.max(g.dx, g.dz) : 2) + 0.3);
            for (const r of rings) T.flattenPoly(inflate(r, d), groundW, 1.5);
          }
          // an entrance without steps whose ground ended up 0.2 m+ below the floor (the module's pad, or a neighbour's,
          // came out lower than the plan's floor: fst-west's 0.42 m lip): raise a door apron to just under the floor
          for (const ap of aprons) {
            const lo = terrainOver(T, [ap], 0.5).min,
              y = groundW + FY - 0.07;
            if (lo < y - 0.13 && lo > y - 1.5) T.flattenPoly(ap, y, 3);
          }
        });
      };
      const build0 = interior.build;
      interior.build = () => {
        const first = !building,
          p = build0();
        if (first && T)
          p.then(
            () => {
              const o = terrainOver(T, rings),
                poke = o.max - (groundW + FY);
              built.userData.roomkit.terrainPoke = Math.round(poke * 100) / 100;
              built.userData.roomkit.terrainPokeAt = o.at.map((v) => Math.round(v * 10) / 10);
              if (poke > -0.02)
                console.warn(
                  `[roomkit] ${L.id}: terrain ${poke.toFixed(2)} m above the ground floor at ${o.at.map((v) => v.toFixed(1))}`,
                );
            },
            () => {},
          );
        return p;
      };
      const up = h.update;
      h.update = function (...a) {
        veil.visible = !h.interior?.built?.visible;
        return up?.apply(this, a);
      };
      const st = {
        layout: L.id,
        colliders: out.solids.length + out.boxes.length,
        lights: out.lights.length,
        rooms: P.rooms.length,
        walls: P.walls.length,
        exits: P.exits.length,
        core: !!P.core,
        veil: veil.children.length,
        ...(autoSt ? { auto: autoSt } : {}),
      };
      // for tools/plans/check.mjs (capsule walks, reachability): the prepared layout and its frame, not serialised
      Object.defineProperty(st, 'prep', {
        value: { P, toW: D.toW, baseY },
        enumerable: false,
      });
      // this layout's own lazy interior (the loader keeps only the module's, which joins several layouts' interiors)
      Object.defineProperty(st, 'interior', { value: interior, enumerable: false });
      // several layouts: stats.roomkit is the first one's, stats.roomkit.parts every one's by layout id
      // (a copy of the first, so the stats stay serialisable)
      const prev = h.stats?.roomkit;
      let rk = st;
      if (prev?.layout) {
        const parts = { ...(prev.parts || { [prev.layout]: prev }), [L.id]: st },
          first = Object.values(parts)[0];
        rk = { ...first, parts };
        Object.defineProperty(rk, 'prep', { value: first.prep, enumerable: false });
      }
      h.stats = { ...(h.stats || {}), roomkit: rk };
      return h;
    },
  };
  return RK;
}

/**
 * one lazy interior for several room-kit interiors of a module (covMerged: a cluster of buildings): build() builds the
 * parts one after another (each in slices) into one group, each part one `floor` spanning every height, so the loader
 * shows them together and a budget gate measures each building's plan against the per-floor budget
 */
function joinInteriors(a, b) {
  const parts = [...(a.parts || [a]), b],
    anchor = [0, 1].map((k) => parts.reduce((s, p) => s + p.anchor[k], 0) / parts.length);
  const it = {
    parts,
    anchor,
    radius: Math.max(
      ...parts.map((p) => p.radius + Math.hypot(p.anchor[0] - anchor[0], p.anchor[1] - anchor[1])),
    ),
    show: Math.max(...parts.map((p) => p.show)),
    see: Math.max(...parts.map((p) => p.see)),
    entrances: parts.flatMap((p) => p.entrances),
    warm: parts.map((p) => p.warm),
    build: () => {
      if (it.building) return it.building;
      it.building = parts
        .reduce(
          (q, p) => q.then((rs) => Promise.resolve(p.build()).then((r) => [...rs, r])),
          Promise.resolve([]),
        )
        .then((rs) => {
          const g = new Group();
          g.name = `${parts.map((p) => p.layout).join('+')}-interior`;
          for (const r of rs) g.add(r.group);
          const sub = rs.map((r) => r.group.userData.roomkit);
          g.userData.tris = sub.reduce((s, q) => s + q.tris, 0);
          g.userData.roomkit = {
            draws: sub.reduce((s, q) => s + q.draws, 0),
            tris: g.userData.tris,
            finishMs: Math.max(...sub.map((q) => q.finishMs)),
            parts: sub,
          };
          it.built = g;
          return { group: g, floors: rs.map((r) => ({ y0: -1000, y1: 1000, group: r.group })) };
        });
      return it.building;
    },
  };
  return it;
}

/** a simple ring ([[x, z]...], either winding) pushed out by d (mitred, mitres capped at 3 d) */
export function inflate(r, d) {
  const n = r.length;
  let a2 = 0;
  for (let i = 0; i < n; i++) {
    const p = r[i],
      q = r[(i + 1) % n];
    a2 += p[0] * q[1] - q[0] * p[1];
  }
  const s = a2 > 0 ? 1 : -1; // outward normal of edge (dx, dz) is s * (dz, -dx) / len
  const nrm = (p, q) => {
    const dx = q[0] - p[0],
      dz = q[1] - p[1],
      l = Math.hypot(dx, dz) || 1;
    return [(s * dz) / l, (-s * dx) / l];
  };
  return r.map((p, i) => {
    const a = nrm(r[(i + n - 1) % n], p),
      b = nrm(p, r[(i + 1) % n]),
      k = Math.min(3, 1 / Math.max(1e-3, (1 + a[0] * b[0] + a[1] * b[1]) / 2));
    return [p[0] + ((a[0] + b[0]) / 2) * d * k, p[1] + ((a[1] + b[1]) / 2) * d * k];
  });
}

/** highest (and lowest) terrain over the union of world rings ([[x, z]...]), on a 1.5 m grid (cell centres) plus every vertex */
export function terrainOver(T, rings, step = 1.5) {
  let max = -Infinity,
    min = Infinity,
    at = [0, 0];
  const take = (x, z) => {
    const y = T.heightAt(x, z);
    if (y < min) min = y;
    if (y > max) {
      max = y;
      at = [x, z];
    }
  };
  const inside = (r, x, z) => {
    let c = false;
    for (let i = 0, j = r.length - 1; i < r.length; j = i++)
      if (
        r[i][1] > z !== r[j][1] > z &&
        x < ((r[j][0] - r[i][0]) * (z - r[i][1])) / (r[j][1] - r[i][1]) + r[i][0]
      )
        c = !c;
    return c;
  };
  for (const r of rings) {
    let x0 = Infinity,
      z0 = Infinity,
      x1 = -Infinity,
      z1 = -Infinity;
    for (const [x, z] of r) {
      x0 = Math.min(x0, x);
      z0 = Math.min(z0, z);
      x1 = Math.max(x1, x);
      z1 = Math.max(z1, z);
      take(x, z);
    }
    for (let x = x0 + step / 2; x < x1; x += step)
      for (let z = z0 + step / 2; z < z1; z += step) if (inside(r, x, z)) take(x, z);
  }
  return { max, min, at };
}
