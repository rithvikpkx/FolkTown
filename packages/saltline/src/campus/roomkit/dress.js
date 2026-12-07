// Room-kit dress pass: what turns the blockout into a fitted-out building, for every generated interior alike.
//   prep time (pure data, deterministic): a room locator, paint / accent wall / floor finish per room, door leaves +
//     frames + blank room plaques per plan doorway (dressDoors), wall-backed checks for wall-mounted furniture;
//   mesh time (plan.js, meshOnly pass): shaped furniture (drawPiece), door sets (drawDoor), chairs as one InstancedMesh
//     (chairMesh), corner guards. No text anywhere: plaques and signs are blank.
// Local metres in the layout frame, rects [x0, z0, x1, z1]; y above the module base (FY = finished ground floor).
import { Color, InstancedMesh, Matrix4, Vector3 } from 'three';
import { Buf } from '../hotspots/lib/common.js';
import { hash, rhit } from './geom.js';

/** sRGB hex -> linear [r, g, b] (vertex colours are linear) */
export const lin = (h) => {
  const c = new Color(h);
  return [c.r, c.g, c.b];
};

// ------------------------------------------------------------------ palette
const PAINT = {
  corridor: 0xe8d7b6, // warm cream
  lobby: 0xecdfc4,
  lounge: 0xeadcc4,
  office: 0xede7da,
  meeting: 0xe9e1d1,
  lecture: 0xebe3d2,
  classroom: 0xebe3d2,
  complab: 0xe6e3da,
  lab: 0xf0eee6,
  restroom: 0xd5e0e0,
  kitchen: 0xeee1c2,
  storage: 0xdcd8cd,
  service: 0xdcd8cd,
  mechanical: 0xd2cec4,
  stair: 0xe0d8c8,
  lift: 0xe0d8c8,
  dorm: 0xece6da,
  worship: 0xeee4d0, // warm plaster
  chancel: 0xeee4d0,
};
// per-building scheme (no interior photos exist for these buildings, so a seeded one): the circulation paint
// (corridor / lobby / lounge), which accents lead, and the wood or painted door leaves
const CIRC_PAINTS = [
  [0xe8d7b6, 0xecdfc4, 0xeadcc4], // warm cream
  [0xe3e0d6, 0xe7e4db, 0xe5e1d6], // light grey
  [0xdfe3e2, 0xe4e7e4, 0xe2e4df], // pale blue-grey
  [0xeee6d6, 0xf0e9dc, 0xede5d6], // warm white
  [0xe2d2bd, 0xe7d9c5, 0xe5d6c2], // beige
];
const DOOR_SETS = [
  [0xa47448, 0x936541, 0xb08259], // oak
  [0x6b4a33, 0x5e4130, 0x75523a], // walnut
  [0x4e6277, 0x48596b, 0x56697c], // slate, painted
  [0xc9a676, 0xbf9b6a, 0xd1b083], // maple
  [0x8a8f94, 0x7f858a, 0x939799], // grey, painted
];
/** the building's scheme from its id: { circ: [corridor, lobby, lounge] hex, acc0: accent offset, doors: [hex] } */
export const scheme = (id) => {
  const h = hash(`scheme:${id}`);
  return {
    circ: CIRC_PAINTS[h % CIRC_PAINTS.length],
    acc0: (h >>> 4) % ACCENTS.length,
    doors: DOOR_SETS[(h >>> 8) % DOOR_SETS.length],
  };
};
const ACCENT_T = new Set(['lobby', 'lounge', 'meeting', 'lecture', 'classroom', 'complab']);
// old gold, brick, slate blue, sage, Purdue black
const ACCENTS = [0xc4a35e, 0x9a5038, 0x4e6277, 0x71896f, 0x3a3936];
const CARPETS = [0x5d6672, 0x6b6058, 0x55625a, 0x5f5869];
/** floor finish per room type: [material, hex] (vct = vinyl tile, wood = planks, carpet = carpet tile) */
const floorOf = (t, h) => {
  switch (t) {
    case 'corridor':
      return ['vct', 0xdccbae];
    case 'lobby':
      return ['vct', 0xd2c2a2];
    case 'lounge':
      return ['wood', 0xf2e6da];
    case 'dorm':
      return h % 3 ? ['vct', 0xd8cdb6] : ['carpet', CARPETS[(h >> 2) % CARPETS.length]];
    case 'office':
      return h % 10 < 3 ? ['wood', 0xe6d8ca] : ['carpet', CARPETS[h % CARPETS.length]];
    case 'meeting':
      return h % 2 ? ['wood', 0xd9c7b5] : ['carpet', CARPETS[(h >> 2) % CARPETS.length]];
    case 'lecture':
    case 'complab':
      return ['carpet', CARPETS[(h >> 2) % CARPETS.length]];
    case 'classroom':
      return ['vct', 0xd3cbb9];
    case 'worship':
      return ['wood', 0xc9a982];
    case 'chancel':
      return ['carpet', 0x6b2f34];
    case 'lab':
      return ['vct', 0xdfddd5];
    case 'restroom':
      return ['vct', 0xc6cfd1];
    case 'kitchen':
      return ['vct', 0xdccfb4];
    case 'stair':
    case 'lift':
      return ['vct', 0xbdb8ae];
    default:
      return ['vct', 0xbcb8ae];
  }
};
export const WALL_DEFAULT = lin(0xe9e4da);
export const FRAME = lin(0x4d463f); // hollow-metal frames, dark bronze
const STEEL = lin(0xb9bcc0);
const DARK = lin(0x2a2b2e);
const GLASS = lin(0x2c3a44);

/** set paint, accent wall (side of the big rect: 0 x0, 1 x1, 2 z0, 3 z1; -1 none) and floor on each prepared room */
export function dressRooms(rooms, id) {
  const sc = scheme(id),
    CI = { corridor: 0, lobby: 1, lounge: 2 };
  rooms.forEach((rm, i) => {
    const h = hash(`${id}:${i}`),
      b = rm.big,
      area = (b[2] - b[0]) * (b[3] - b[1]);
    rm.paint = lin(rm.t in CI ? sc.circ[CI[rm.t]] : (PAINT[rm.t] ?? 0xe9e4da));
    rm.acc = ACCENT_T.has(rm.t) && area >= 9 ? h % 4 : -1;
    rm.accCol = lin(ACCENTS[(sc.acc0 + ((h >>> 3) % 3)) % ACCENTS.length]); // three of the five per building
    const [m, col] = floorOf(rm.t, h >>> 5);
    rm.floor = { m, col: lin(col) };
  });
}

// ------------------------------------------------------------------ spatial lookups (2 m buckets)
/** index of rects: has(x, z) (point inside any, closed), find(x, z) (first item containing it), any(r) (overlap) */
export function rectIndex(items, rectOf = (r) => [r], cell = 2) {
  const B = new Map(),
    key = (i, j) => i * 73856093 + j;
  items.forEach((it, n) => {
    for (const r of rectOf(it)) {
      for (let i = Math.floor(r[0] / cell); i <= Math.floor(r[2] / cell); i++)
        for (let j = Math.floor(r[1] / cell); j <= Math.floor(r[3] / cell); j++) {
          const k = key(i, j);
          if (!B.has(k)) B.set(k, []);
          B.get(k).push([r, n]);
        }
    }
  });
  const bucket = (x, z) => B.get(key(Math.floor(x / cell), Math.floor(z / cell))) || [];
  return {
    find(x, z) {
      let best = -1;
      for (const [r, n] of bucket(x, z))
        if (x >= r[0] && x <= r[2] && z >= r[1] && z <= r[3] && (best < 0 || n < best)) best = n;
      return best < 0 ? null : items[best];
    },
    has(x, z) {
      for (const [r] of bucket(x, z))
        if (x >= r[0] && x <= r[2] && z >= r[1] && z <= r[3]) return true;
      return false;
    },
    any(q, except) {
      for (let i = Math.floor(q[0] / cell); i <= Math.floor(q[2] / cell); i++)
        for (let j = Math.floor(q[1] / cell); j <= Math.floor(q[3] / cell); j++)
          for (const [r] of B.get(key(i, j)) || []) if (r !== except && rhit(r, q)) return true;
      return false;
    },
  };
}

/** wall colour seen from (x, z) looking at a face with normal (nx, nz) at face coordinate c (x or z of the face) */
export function paintAt(at, x, z, nx, nz, c) {
  const rm = at(x, z);
  if (!rm) return null;
  if (rm.acc >= 0) {
    const b = rm.big,
      a = rm.acc;
    if (
      (a === 0 && nx > 0 && Math.abs(c - b[0]) < 0.45) ||
      (a === 1 && nx < 0 && Math.abs(c - b[2]) < 0.45) ||
      (a === 2 && nz > 0 && Math.abs(c - b[1]) < 0.45) ||
      (a === 3 && nz < 0 && Math.abs(c - b[3]) < 0.45)
    )
      return rm.accCol;
  }
  return rm.paint;
}

/**
 * a wall-mounted piece is backed when a plan wall stands behind its back edge (opposite f) along its whole width: room rects
 * run to the wall centre lines, so the probes start 0.08 m inside the footprint and reach 0.3 m behind it
 */
export function backedBy(walls) {
  const Wi = rectIndex(walls);
  return (b, f) => {
    const hit = (x, z, dx, dz) =>
      [-0.08, 0.04, 0.15, 0.3].some((o) => Wi.has(x + dx * o, z + dz * o));
    if (f[0] !== 0) {
      const x = f[0] > 0 ? b[0] : b[2],
        dx = -Math.sign(f[0]);
      return [b[1] + 0.06, (b[1] + b[3]) / 2, b[3] - 0.06].every((z) => hit(x, z, dx, 0));
    }
    const z = f[1] > 0 ? b[1] : b[3],
      dz = -Math.sign(f[1]);
    return [b[0] + 0.06, (b[0] + b[2]) / 2, b[2] - 0.06].every((x) => hit(x, z, 0, dz));
  };
}

// ------------------------------------------------------------------ doors
const CIRC = new Set(['corridor', 'lobby', 'lounge', 'stair', 'lift']);
const METAL_DOOR = new Set(['service', 'storage', 'mechanical', 'restroom']);
const LITE = new Set(['office', 'meeting', 'classroom', 'lecture', 'complab', 'lab', 'kitchen']);

/**
 * Door sets for the plan doorways: frame casings on both faces, leaves standing open at 90 degrees into the enclosed room
 * (never into a corridor, lobby, passage, the stair core, or through a wall), a blank plaque on the corridor side.
 * @returns [{ ax, u0, u1, t0, t1, leaves: [{ r, sgn, free, col, lite }], plaque: { r, sgn } | null }]
 */
export function dressDoors({ doorRects, walls, at, avoid, id }) {
  const LEAF_OFF = 0.03; // leaves hinge on the casing, 3 cm outside the clear opening
  const CLEAR = 0.9; // a capsule's width (0.64 m) and some slack for the 0.4 m reachability grid
  const W = rectIndex(walls),
    D = rectIndex(doorRects),
    placed = [];
  const out = [],
    OAK = scheme(id).doors;
  doorRects.forEach((r, di) => {
    const ax = r[2] - r[0] >= r[3] - r[1] ? 0 : 1,
      A = (q) => (ax === 0 ? [q[0], q[2]] : [q[1], q[3]]),
      T = (q) => (ax === 0 ? [q[1], q[3]] : [q[0], q[2]]),
      R2 = (a0, a1, b0, b1) => (ax === 0 ? [a0, b0, a1, b1] : [b0, a0, b1, a1]),
      P2 = (a, t) => (ax === 0 ? [a, t] : [t, a]);
    const [u0, u1] = A(r),
      w = u1 - u0;
    if (w < 0.6 || w > 2.4) return;
    let [t0, t1] = T(r);
    // the wall's real faces: same-direction walls that butt the opening's ends
    for (const q of walls) {
      const [a0, a1] = A(q),
        [b0, b1] = T(q);
      if (a1 - a0 < b1 - b0 || b1 - b0 > 0.6 || b1 < t0 - 0.05 || b0 > t1 + 0.05) continue;
      if (Math.abs(a1 - u0) < 0.06 || Math.abs(a0 - u1) < 0.06) {
        t0 = Math.min(t0, b0);
        t1 = Math.max(t1, b1);
      }
    }
    if (t1 - t0 > 0.6) {
      const m = (t0 + t1) / 2;
      t0 = m - 0.3;
      t1 = m + 0.3;
    }
    const ac = (u0 + u1) / 2,
      h = hash(`${id}:d${di}`);
    const side = [at(...P2(ac, t0 - 0.45)), at(...P2(ac, t1 + 0.45))]; // rooms on the -thin and +thin side
    const encl = side.map((rm) => !!rm && !CIRC.has(rm.t));
    const d = { ax, u0, u1, t0, t1, leaves: [], plaque: null };
    // leaves: swing into the enclosed room (both enclosed: the +thin side)
    const si = encl[1] ? 1 : encl[0] ? 0 : -1;
    const blocked = (q) => avoid.some((a) => rhit(a, q));
    if (si >= 0 && w <= 2.0 && !blocked([r[0] - 0.3, r[1] - 0.3, r[2] + 0.3, r[3] + 0.3])) {
      const rm = side[si],
        sgn = si ? 1 : -1,
        n = w > 1.25 ? 2 : 1,
        lw = (w - 0.02) / n,
        face = sgn > 0 ? t1 : t0,
        back = face + sgn * 0.02,
        free = back + sgn * lw;
      const metal = METAL_DOOR.has(rm.t),
        col = lin(metal ? 0x6e787e : OAK[h % OAK.length]);
      // an open leaf stands just outside the clear opening (hinged on the casing's inner edge, clear of its 18 mm
      // face), so the doorway keeps its full width for the capsule
      const leafAt = (hinge0) => {
        const a0 = hinge0 ? u0 - LEAF_OFF - 0.045 : u1 + LEAF_OFF,
          q = R2(a0, a0 + 0.045, Math.min(back, free), Math.max(back, free)),
          tip = P2(a0 + 0.02, free - sgn * 0.1);
        const shr = [q[0] + 0.02, q[1] + 0.02, q[2] - 0.02, q[3] - 0.02];
        if (W.any(shr) || blocked(q) || at(...tip) !== rm) return null;
        // walking room: a capsule's width past the tip (else the leaf splits the room), and no other doorway nearby
        const past = R2(
          a0 - 0.1,
          a0 + 0.145,
          Math.min(free, free + sgn * CLEAR),
          Math.max(free, free + sgn * CLEAR),
        );
        if (W.any(past) || D.any([q[0] - CLEAR, q[1] - CLEAR, q[2] + CLEAR, q[3] + CLEAR], r))
          return null;
        // nor within a capsule's width of another open leaf (two leaves can wall a room off between them)
        if (placed.some((p) => rhit([p[0] - CLEAR, p[1] - CLEAR, p[2] + CLEAR, p[3] + CLEAR], q)))
          return null;
        return {
          r: q,
          sgn,
          free,
          col,
          lite: LITE.has(rm.t),
          h0: hinge0,
          snug: W.any(
            R2(
              ...(hinge0 ? [a0 - 0.45, a0] : [a0 + 0.045, a0 + 0.5]),
              Math.min(back, free),
              Math.max(back, free),
            ),
          ),
        };
      };
      if (n === 2) {
        const a = leafAt(true),
          b = leafAt(false);
        if (a && b) d.leaves.push(a, b);
      } else {
        // a leaf squeezed into a corner beside the opening pinches the way in: take the open side when there is one
        const first = h % 2 === 0,
          a = leafAt(first),
          b = leafAt(!first),
          c = a && (!a.snug || !b || b.snug) ? a : b;
        if (c) d.leaves.push(c);
      }
      for (const lf of d.leaves) placed.push(lf.r);
    }
    // blank room plaque on the corridor / lobby face, latch side
    const pi =
      si >= 0 ? 1 - si : side.findIndex((rm) => rm && (rm.t === 'corridor' || rm.t === 'lobby'));
    const prm = pi >= 0 ? side[pi] : null;
    if (prm && (prm.t === 'corridor' || prm.t === 'lobby')) {
      const sgn = pi ? 1 : -1,
        face = sgn > 0 ? t1 : t0,
        hinge0 = d.leaves.length === 1 ? d.leaves[0].h0 : true;
      for (const a0 of hinge0 ? [u1 + 0.14, u0 - 0.36] : [u0 - 0.36, u1 + 0.14]) {
        const inner = face - sgn * 0.05;
        if (!W.has(...P2(a0, inner)) || !W.has(...P2(a0 + 0.22, inner))) continue;
        d.plaque = {
          r: R2(
            a0,
            a0 + 0.22,
            Math.min(face, face + sgn * 0.012),
            Math.max(face, face + sgn * 0.012),
          ),
          sgn,
        };
        break;
      }
    }
    out.push(d);
  });
  return out;
}

// ------------------------------------------------------------------ mesh helpers
// face mask bits: +x, -x, +y, -y, +z, -z
export const PX = 1,
  NX = 2,
  PY = 4,
  NY = 8,
  PZ = 16,
  NZ = 32,
  ALL = 63;
const bit = (dx, dz) => (dx > 0 ? PX : dx < 0 ? NX : dz > 0 ? PZ : NZ);

const crossDot = (a, b, c, n) => {
  const e = [b[0] - a[0], b[1] - a[1], b[2] - a[2]],
    f = [c[0] - a[0], c[1] - a[1], c[2] - a[2]];
  return (
    (e[1] * f[2] - e[2] * f[1]) * n[0] +
    (e[2] * f[0] - e[0] * f[2]) * n[1] +
    (e[0] * f[1] - e[1] * f[0]) * n[2]
  );
};
/** quad facing n (winding fixed up), default planar uvs */
export const quad = (B, a, b, c, d, n, col, uvs) => {
  if (crossDot(a, b, c, n) >= 0) B.q(a, b, c, d, 1, 1, uvs, col);
  else B.q(a, d, c, b, 1, 1, uvs && [uvs[0], uvs[3], uvs[2], uvs[1]], col);
};
/** axis-aligned box r [x0, z0, x1, z1] over y0..y1, only the faces in `mask` */
export function aab(B, r, y0, y1, col, mask = ALL) {
  const [x0, z0, x1, z1] = r;
  if (x1 - x0 < 1e-4 || z1 - z0 < 1e-4 || y1 - y0 < 1e-4) return;
  if (mask & PY) quad(B, [x0, y1, z0], [x1, y1, z0], [x1, y1, z1], [x0, y1, z1], [0, 1, 0], col);
  if (mask & NY) quad(B, [x0, y0, z0], [x1, y0, z0], [x1, y0, z1], [x0, y0, z1], [0, -1, 0], col);
  if (mask & PX) quad(B, [x1, y0, z0], [x1, y0, z1], [x1, y1, z1], [x1, y1, z0], [1, 0, 0], col);
  if (mask & NX) quad(B, [x0, y0, z0], [x0, y0, z1], [x0, y1, z1], [x0, y1, z0], [-1, 0, 0], col);
  if (mask & PZ) quad(B, [x0, y0, z1], [x1, y0, z1], [x1, y1, z1], [x0, y1, z1], [0, 0, 1], col);
  if (mask & NZ) quad(B, [x0, y0, z0], [x1, y0, z0], [x1, y1, z0], [x0, y1, z0], [0, 0, -1], col);
}

/** door set: casings both faces, open leaves with lever and vision lite, plaque */
export function drawDoor(B, d, FY, CY) {
  const { ax, u0, u1, t0, t1 } = d,
    R2 = (a0, a1, b0, b1) => (ax === 0 ? [a0, b0, a1, b1] : [b0, a0, b1, a1]),
    along = (s) => (ax === 0 ? bit(s, 0) : bit(0, s)),
    thin = (s) => (ax === 0 ? bit(0, s) : bit(s, 0));
  const yh = Math.min(FY + 2.1, CY - 0.08),
    ct = 0.018,
    cw = 0.07;
  for (const s of [-1, 1]) {
    const f = s > 0 ? t1 : t0,
      b0 = Math.min(f, f + s * ct),
      b1 = Math.max(f, f + s * ct);
    // casings: face and soffit only (their 18 mm edges barely show): 8 tris a side
    aab(B, R2(u0 - cw, u0, b0, b1), FY, yh + cw, FRAME, thin(s));
    aab(B, R2(u1, u1 + cw, b0, b1), FY, yh + cw, FRAME, thin(s));
    aab(B, R2(u0, u1, b0, b1), yh, yh + cw, FRAME, thin(s) | NY);
  }
  for (const L of d.leaves) {
    const [x0, z0, x1, z1] = L.r,
      y0 = FY + 0.01,
      y1 = yh - 0.01;
    aab(B, L.r, y0, y1, L.col, ALL & ~NY & ~PY & ~thin(-L.sgn));
    // lever handles and vision lite, on both faces near the free end
    const fa = L.free - L.sgn * 0.13,
      fb = L.free - L.sgn * 0.07,
      la = Math.min(L.free - L.sgn * 0.34, L.free - L.sgn * 0.2),
      lb = Math.max(L.free - L.sgn * 0.34, L.free - L.sgn * 0.2);
    const A0 = ax === 0 ? x0 : z0,
      A1 = ax === 0 ? x1 : z1;
    for (const s of [-1, 1]) {
      const e = s > 0 ? A1 : A0;
      aab(
        B,
        R2(
          Math.min(e, e + s * 0.06),
          Math.max(e, e + s * 0.06),
          Math.min(fa, fb),
          Math.max(fa, fb),
        ),
        FY + 1.0,
        FY + 1.04,
        STEEL,
        along(s) | PY,
      );
      if (L.lite)
        aab(
          B,
          R2(Math.min(e, e + s * 0.002), Math.max(e, e + s * 0.002), la, lb),
          FY + 1.2,
          FY + 1.85,
          GLASS,
          along(s),
        );
    }
  }
  if (d.plaque) {
    const p = d.plaque,
      [x0, z0, x1, z1] = p.r;
    aab(B, p.r, FY + 1.42, FY + 1.64, DARK, thin(p.sgn));
    const g = ax === 0 ? [x0 + 0.03, x1 - 0.03] : [z0 + 0.03, z1 - 0.03],
      t = p.sgn > 0 ? (ax === 0 ? z1 : x1) : ax === 0 ? z0 : x0;
    aab(
      B,
      R2(g[0], g[1], Math.min(t, t + p.sgn * 0.002), Math.max(t, t + p.sgn * 0.002)),
      FY + 1.47,
      FY + 1.5,
      STEEL,
      thin(p.sgn),
    );
  }
}

// ------------------------------------------------------------------ furniture shapes
const mix = (c, k) => [c[0] * k, c[1] * k, c[2] * k];
const PAPERS = [0xf4f1e8, 0xf3e7a6, 0xcfe0ee, 0xf2cbd2, 0xd8ecc9];
const BOOKS = [0x7a2e2a, 0x2f4a6b, 0x3e5b3a, 0xb08d3e, 0x5b4a6b, 0x8c6d4f, 0x2b2d30, 0xa8a196].map(
  lin,
);

/**
 * one furnish() piece: { b, y0, y1, col, s?: shape, f?: [fx, fz] front }; chairs go to `chairs` (instanced) instead
 */
export function drawPiece(B, p, FY, chairs) {
  const [x0, z0, x1, z1] = p.b,
    col = p.col;
  if (!p.s) {
    // no underside on the floor or on another piece (`on`: an altar on the chancel platform)
    aab(B, p.b, FY + p.y0, FY + p.y1, col, p.y0 < 0.05 || p.on ? ALL & ~NY : ALL);
    return;
  }
  const f = p.f || [0, 1],
    fx = f[0],
    fz = f[1],
    sx = -fz,
    sz = fx;
  const cx = (x0 + x1) / 2,
    cz = (z0 + z1) / 2,
    hw = (fx !== 0 ? z1 - z0 : x1 - x0) / 2,
    hd = (fx !== 0 ? x1 - x0 : z1 - z0) / 2;
  if (p.s === 'chair' || p.s === 'tablet' || p.s === 'pew') {
    chairs.push({ x: cx, z: cz, y: FY, f, col, kind: p.s, len: 2 * hw });
    return;
  }
  // piece-local box: s across (-hw..hw), q front (-hd back .. hd front), y above the floor
  const sub = (s0, s1, q0, q1, y0, y1, c, mask = ALL) => {
    const xa = cx + sx * s0 + fx * q0,
      xb = cx + sx * s1 + fx * q1,
      za = cz + sz * s0 + fz * q0,
      zb = cz + sz * s1 + fz * q1;
    aab(
      B,
      [Math.min(xa, xb), Math.min(za, zb), Math.max(xa, xb), Math.max(za, zb)],
      FY + y0,
      FY + y1,
      c,
      mask,
    );
  };
  const back = bit(-fx, -fz),
    front = bit(fx, fz),
    sides = bit(sx, sz) | bit(-sx, -sz),
    NOB = ALL & ~NY,
    VERT = ALL & ~NY & ~PY,
    dark = DARK;
  switch (p.s) {
    case 'desk': {
      sub(-hw, hw, -hd, hd, 0.72, 0.75, col);
      sub(-hw, -hw + 0.03, -hd + 0.02, hd - 0.02, 0, 0.72, dark, VERT);
      sub(hw - 0.03, hw, -hd + 0.02, hd - 0.02, 0, 0.72, dark, VERT);
      sub(-hw + 0.03, hw - 0.03, -hd + 0.03, -hd + 0.05, 0.3, 0.72, dark, front | back | NY);
      if (hw > 0.5)
        sub(
          hw - 0.45,
          hw - 0.03,
          -hd + 0.05,
          hd - 0.06,
          0.02,
          0.72,
          mix(col, 0.8),
          front | bit(-sx, -sz),
        );
      break;
    }
    case 'table': {
      sub(-hw, hw, -hd, hd, 0.71, 0.75, col);
      for (const s of [-1, 1])
        sub(
          s * (hw - 0.1) - 0.025,
          s * (hw - 0.1) + 0.025,
          -hd + 0.08,
          hd - 0.08,
          0,
          0.71,
          dark,
          VERT,
        );
      break;
    }
    case 'ctable': {
      sub(-hw, hw, -hd, hd, 0.38, 0.42, col);
      for (const s of [-1, 1])
        sub(
          s * (hw - 0.08) - 0.03,
          s * (hw - 0.08) + 0.03,
          -hd + 0.06,
          hd - 0.06,
          0,
          0.38,
          dark,
          VERT,
        );
      break;
    }
    case 'sofa': {
      const arm = Math.min(0.16, hw * 0.25);
      sub(-hw + 0.04, hw - 0.04, -hd + 0.04, hd - 0.04, 0, 0.1, dark, VERT);
      sub(-hw + arm, hw - arm, -hd + 0.18, hd, 0.1, 0.43, col, NOB & ~back);
      sub(-hw, hw, -hd, -hd + 0.18, 0.1, 0.82, mix(col, 0.92), NOB);
      for (const s of [-1, 1])
        sub(
          s > 0 ? hw - arm : -hw,
          s > 0 ? hw : -hw + arm,
          -hd + 0.18,
          hd,
          0.1,
          0.62,
          mix(col, 0.92),
          NOB & ~back,
        );
      break;
    }
    case 'bench': {
      sub(-hw, hw, -hd, hd, 0.42, 0.46, col);
      for (const s of [-1, 1])
        sub(
          s * (hw - 0.14) - 0.03,
          s * (hw - 0.14) + 0.03,
          -hd + 0.05,
          hd - 0.05,
          0,
          0.42,
          dark,
          VERT,
        );
      break;
    }
    case 'stool': {
      sub(-hw, hw, -hd, hd, p.y1 - 0.05, p.y1, col, NOB);
      sub(-0.025, 0.025, -0.025, 0.025, 0, p.y1 - 0.05, dark, VERT);
      break;
    }
    case 'plant': {
      sub(-0.19, 0.19, -0.19, 0.19, 0, 0.42, col, NOB);
      const g = p.leaf || lin(0x3f6b34),
        oct = (yc, r, hgt, c) => {
          const top = [cx, FY + yc + hgt, cz],
            bot = [cx, FY + yc - hgt * 0.5, cz],
            ring = [
              [cx + r, FY + yc, cz],
              [cx, FY + yc, cz + r],
              [cx - r, FY + yc, cz],
              [cx, FY + yc, cz - r],
            ];
          for (let i = 0; i < 4; i++) {
            const a = ring[i],
              b = ring[(i + 1) % 4],
              m = [(a[0] + b[0]) / 2 - cx, 0, (a[2] + b[2]) / 2 - cz];
            tri(B, a, b, top, [m[0], r * 0.6, m[2]], c);
            tri(B, b, a, bot, [m[0], -r, m[2]], mix(c, 0.7));
          }
        };
      oct(0.85, 0.36, 0.55, g);
      oct(1.25, 0.24, 0.35, mix(g, 1.15));
      break;
    }
    case 'counter': {
      sub(-hw, hw, -hd, hd - 0.06, 0, 1.03, col, VERT);
      sub(-hw - 0.03, hw + 0.03, -hd - 0.03, hd, 1.03, 1.08, mix(lin(0x6d4a30), 1), ALL);
      sub(-hw + 0.05, hw - 0.05, -hd + 0.05, hd - 0.35, 0.7, 0.74, lin(0x6d4a30), PY | back);
      break;
    }
    case 'lockers': {
      const n = Math.max(1, Math.round((2 * hw) / 0.4)),
        dw = (2 * hw) / n;
      sub(-hw, hw, -hd, hd, 0, 1.85, mix(col, 0.7), PY | sides);
      sub(-hw, hw, -hd, hd, 0, 0.12, mix(col, 0.55), front);
      for (let i = 0; i < n; i++) {
        const a = -hw + i * dw + 0.008,
          b = -hw + (i + 1) * dw - 0.008,
          c = mix(col, i % 2 ? 0.96 : 1.04);
        sub(a, b, hd, hd + 0.004, 0.13, 1.83, c, front);
        sub(a + 0.05, b - 0.05, hd + 0.004, hd + 0.006, 1.55, 1.7, mix(col, 0.6), front);
        sub(b - 0.07, b - 0.04, hd + 0.004, hd + 0.03, 1.0, 1.12, STEEL, front | sides);
      }
      break;
    }
    case 'board': {
      sub(-hw, hw, -hd, hd, p.y0, p.y1, lin(0x6b5644), front | PY | NY | sides);
      sub(-hw + 0.04, hw - 0.04, hd, hd + 0.003, p.y0 + 0.04, p.y1 - 0.04, lin(0xa77a4c), front);
      // blank notices (no text): a few pale sheets pinned at seeded spots
      let s = hash(`${x0.toFixed(2)}:${z0.toFixed(2)}`);
      const nP = 3 + (s % 3);
      for (let i = 0; i < nP; i++) {
        s = (Math.imul(s, 1103515245) + 12345) >>> 0;
        const u = -hw + 0.1 + (((s >>> 8) % 1000) / 1000) * (2 * hw - 0.42),
          v = p.y0 + 0.1 + (((s >>> 18) % 100) / 100) * (p.y1 - p.y0 - 0.48);
        sub(
          u,
          u + 0.21,
          hd + 0.003,
          hd + 0.005,
          v,
          v + 0.28,
          lin(PAPERS[s % PAPERS.length]),
          front,
        );
      }
      break;
    }
    case 'wboard': {
      sub(-hw, hw, -hd, hd, p.y0, p.y1, lin(0xa9adb1), front | PY | NY | sides);
      sub(-hw + 0.03, hw - 0.03, hd, hd + 0.003, p.y0 + 0.03, p.y1 - 0.03, lin(0xf6f6f3), front);
      sub(-hw + 0.1, hw - 0.1, hd, hd + 0.06, p.y0 - 0.03, p.y0, lin(0xa9adb1), front | PY | NY);
      break;
    }
    case 'fountain': {
      sub(-hw, hw, -hd, hd, 0.72, 0.95, col, ALL & ~back);
      sub(-hw + 0.06, hw - 0.06, -hd + 0.08, hd - 0.06, 0.951, 0.952, mix(col, 0.45), PY);
      sub(-hw, hw, -hd, -hd + 0.03, 0.95, 1.25, mix(col, 0.92), front | PY | sides);
      break;
    }
    case 'flag': {
      // blank projecting wall sign (no text): plate + a pale band
      sub(-hw, hw, -hd, hd, p.y0, p.y1, col, ALL & ~back);
      sub(
        -hw - 0.002,
        hw + 0.002,
        -hd + 0.06,
        hd - 0.06,
        (p.y0 + p.y1) / 2 - 0.02,
        (p.y0 + p.y1) / 2 + 0.02,
        lin(0xe9e4d8),
        sides,
      );
      break;
    }
    case 'shelf': {
      // open bookcase: carcass (top, outer sides, the side boards' front edges and inner faces), a dark back, shelf
      // boards and runs of book spines (seeded widths, heights and colours; no titles)
      const h = p.y1,
        t = 0.02;
      sub(-hw, hw, -hd, hd, 0, h, col, PY | sides);
      for (const s of [-1, 1])
        sub(
          s > 0 ? hw - t : -hw,
          s > 0 ? hw : -hw + t,
          -hd,
          hd,
          0,
          h,
          col,
          front | bit(-s * sx, -s * sz),
        );
      sub(-hw + t, hw - t, -hd, -hd + 0.015, 0, h, mix(col, 0.5), front);
      const rows = Math.max(2, Math.min(4, Math.floor(h / 0.45)));
      let sd = hash(`${x0.toFixed(2)}:${z0.toFixed(2)}`);
      for (let i = 0; i < rows; i++) {
        const y = 0.06 + (i * (h - 0.1)) / rows;
        sub(-hw + t, hw - t, -hd + 0.015, hd, y - 0.025, y, col, PY | front);
        if (y + 0.3 > h) continue;
        let s0 = -hw + t + 0.01;
        for (let j = 0; j < 2 && s0 < hw - t - 0.15; j++) {
          sd = (Math.imul(sd, 1103515245) + 12345) >>> 0;
          const w = Math.min(hw - t - 0.01 - s0, 0.2 + (((sd >>> 8) % 100) / 100) * 0.4),
            bh = 0.2 + ((sd >>> 16) % 10) / 100;
          sub(
            s0,
            s0 + w,
            -hd + 0.04,
            hd - 0.05,
            y,
            y + bh,
            BOOKS[sd % BOOKS.length],
            y < 1.2 ? front | PY : front,
          );
          s0 += w + 0.04 + ((sd >>> 20) % 3) * 0.05;
        }
      }
      break;
    }
    case 'screen': {
      // pull-down projector screen: case, white sheet with a dark top border, weighted bottom bar
      const top = p.y1 - 0.1;
      sub(
        -hw - 0.06,
        hw + 0.06,
        -hd,
        -hd + 0.12,
        top,
        p.y1,
        lin(0x3a3c40),
        front | PY | NY | sides,
      );
      sub(-hw, hw, -hd + 0.06, -hd + 0.065, p.y0, top, col, front);
      sub(-hw, hw, -hd + 0.065, -hd + 0.066, top - 0.12, top, DARK, front);
      sub(-hw, hw, -hd + 0.055, -hd + 0.075, p.y0 - 0.025, p.y0, DARK, front | PY | NY);
      break;
    }
    case 'clock': {
      // round wall clock (an octagon): body, dark rim, white dial, two hands
      const yc = (p.y0 + p.y1) / 2,
        r = hw,
        nrm = [fx, 0, fz];
      const pt = (s, y, q) => [cx + sx * s + fx * q, FY + yc + y, cz + sz * s + fz * q];
      const ngon = (q, rr, c) => {
        for (let i = 0; i < 8; i++) {
          const a0 = (i * Math.PI) / 4 + Math.PI / 8,
            a1 = a0 + Math.PI / 4;
          tri(
            B,
            pt(0, 0, q),
            pt(Math.cos(a0) * rr, Math.sin(a0) * rr, q),
            pt(Math.cos(a1) * rr, Math.sin(a1) * rr, q),
            nrm,
            c,
          );
        }
      };
      sub(-r * 0.75, r * 0.75, -hd, hd - 0.004, yc - r * 0.75, yc + r * 0.75, col, sides | PY | NY);
      ngon(hd, r, col);
      ngon(hd + 0.003, r * 0.84, lin(0xf3f1ea));
      sub(-0.007, 0.007, hd + 0.004, hd + 0.006, yc, yc + r * 0.7, col, front);
      sub(0, r * 0.5, hd + 0.004, hd + 0.006, yc - 0.007, yc + 0.007, col, front);
      break;
    }
    case 'hood': {
      // fume hood: base cabinet, epoxy worktop, side posts, dark lined chamber, glass sash with a steel pull, header
      sub(-hw, hw, -hd, hd - 0.03, 0, 0.88, lin(0xd9d2c2), front | sides);
      sub(-hw, hw, -hd, hd, 0.88, 0.93, [0.11, 0.11, 0.12], PY | front | sides);
      for (const s of [-1, 1])
        sub(s > 0 ? hw - 0.1 : -hw, s > 0 ? hw : -hw + 0.1, -hd, hd, 0.93, 2.0, col, front | sides);
      sub(-hw + 0.1, hw - 0.1, -hd, -hd + 0.03, 0.93, 2.0, mix(col, 0.45), front);
      sub(-hw + 0.1, hw - 0.1, -hd + 0.03, hd - 0.1, 1.97, 2.0, mix(col, 0.55), NY);
      sub(-hw + 0.1, hw - 0.1, hd - 0.06, hd - 0.05, 1.3, 1.95, GLASS, front);
      sub(-hw + 0.1, hw - 0.1, hd - 0.07, hd - 0.03, 1.26, 1.3, STEEL, front | PY | NY);
      sub(-hw, hw, -hd, hd, 2.0, p.y1, col, front | PY | sides);
      break;
    }
    case 'bin': {
      sub(-hw, hw, -hd, hd, 0, p.y1, col, VERT);
      sub(-hw + 0.02, hw - 0.02, -hd + 0.02, hd - 0.02, 0, p.y1 - 0.05, mix(col, 0.3), PY);
      break;
    }
    case 'wayfind': {
      // blank wayfinding / directory panel: dark plate, an old-gold top band, pale bars each led by an arrow
      const pale = lin(0xe9e4d8),
        nrm = [fx, 0, fz],
        q = hd + 0.002,
        pt = (s, y) => [cx + sx * s + fx * q, FY + y, cz + sz * s + fz * q];
      sub(-hw, hw, -hd, hd, p.y0, p.y1, col, front | PY | NY | sides);
      sub(-hw, hw, hd, hd + 0.002, p.y1 - 0.09, p.y1 - 0.04, lin(0xc9a65a), front);
      const n = 3,
        step = (p.y1 - p.y0 - 0.22) / n;
      for (let i = 0; i < n; i++) {
        const yb = p.y0 + 0.08 + i * step,
          ym = yb + step * 0.5,
          ah = step * 0.32,
          dir = (hash(`${x0.toFixed(2)}:${i}`) & 1) * 2 - 1;
        sub(-hw + 0.26, hw - 0.08, hd, hd + 0.002, ym - step * 0.14, ym + step * 0.14, pale, front);
        const sa = -hw + 0.08,
          sb = -hw + 0.2;
        if (dir > 0) tri(B, pt(sa, ym - ah), pt(sa, ym + ah), pt(sb, ym), nrm, pale);
        else tri(B, pt(sb, ym - ah), pt(sb, ym + ah), pt(sa, ym), nrm, pale);
      }
      break;
    }
    case 'bed': {
      // residence-hall bed (head at the back, -f): wood base, blanket over the mattress, sheet fold, pillow
      const wood = lin(0x8a6a4c),
        sheet = [0.9, 0.89, 0.86];
      sub(-hw, hw, -hd, hd, 0, 0.3, wood, front | sides);
      sub(-hw + 0.02, hw - 0.02, -hd + 0.02, hd - 0.01, 0.3, 0.52, col, PY | front | sides);
      sub(-hw + 0.02, hw - 0.02, -hd + 0.45, -hd + 0.62, 0.52, 0.524, sheet, PY);
      sub(-hw + 0.08, hw - 0.08, -hd + 0.06, -hd + 0.42, 0.52, 0.61, sheet, PY | front | sides);
      break;
    }
    case 'ddesk': {
      // residence-hall desk: top, a drawer pedestal on one side (with a pull), a panel leg on the other
      sub(-hw, hw, -hd, hd, 0.72, 0.76, col, PY | front | sides);
      sub(
        hw - 0.42,
        hw - 0.02,
        -hd + 0.02,
        hd - 0.04,
        0,
        0.72,
        mix(col, 0.85),
        front | bit(-sx, -sz),
      );
      sub(-hw + 0.01, -hw + 0.04, -hd + 0.04, hd - 0.04, 0, 0.72, mix(col, 0.7), sides);
      sub(hw - 0.3, hw - 0.14, hd - 0.04, hd - 0.035, 0.55, 0.57, STEEL, front);
      break;
    }
    case 'wardrobe': {
      // two-door wardrobe: carcass, plinth, door seam, two pulls
      sub(-hw, hw, -hd, hd, 0, p.y1, col, front | PY | sides);
      sub(-hw, hw, hd, hd + 0.002, 0, 0.08, mix(col, 0.6), front);
      sub(-0.005, 0.005, hd, hd + 0.003, 0.1, p.y1 - 0.05, mix(col, 0.45), front);
      for (const s of [-1, 1])
        sub(s * 0.03 - 0.012, s * 0.03 + 0.012, hd, hd + 0.015, 0.95, 1.15, STEEL, front);
      break;
    }
    case 'monitor': {
      sub(-hw, hw, -hd, hd, p.y0 + 0.06, p.y1, col, ALL & ~NY);
      sub(-0.04, 0.04, -hd - 0.03, -hd, p.y0, p.y0 + 0.08, col, VERT);
      break;
    }
    default:
      aab(B, p.b, FY + p.y0, FY + p.y1, col, NOB);
  }
}
const tri = (B, a, b, c, n, col) => {
  const e = [b[0] - a[0], b[1] - a[1], b[2] - a[2]],
    f = [c[0] - a[0], c[1] - a[1], c[2] - a[2]],
    x =
      (e[1] * f[2] - e[2] * f[1]) * n[0] +
      (e[2] * f[0] - e[0] * f[2]) * n[1] +
      (e[0] * f[1] - e[1] * f[0]) * n[2];
  if (x >= 0) B.tri(a, b, c, [0, 0], [1, 0], [0, 1], col);
  else B.tri(a, c, b, [0, 0], [0, 1], [1, 0], col);
};

/** one chair (front +z, seat at 0.46), unit vertex colours: fabric white (tinted per instance), frame dark. 36 tris:
 * the seat's underside and the legs' inner faces never show */
function chairParts(B) {
  const W = [1, 1, 1],
    D = [0.18, 0.18, 0.19];
  aab(B, [-0.22, -0.2, 0.22, 0.22], 0.43, 0.48, W, ALL & ~NY);
  aab(B, [-0.21, -0.23, 0.21, -0.19], 0.48, 0.88, W, ALL & ~NY);
  for (const [x, z] of [
    [-0.2, -0.2],
    [0.17, -0.2],
    [-0.2, 0.17],
    [0.17, 0.17],
  ])
    aab(B, [x, z, x + 0.03, z + 0.03], 0, 0.43, D, (x < 0 ? NX : PX) | (z < 0 ? NZ : PZ));
}
/** tablet-arm desk (front +z): seat and back in the seat colour `W` (baked: its instances stay untinted), dark legs,
 *  a laminate writing tablet on the right arm. 46 tris */
function tabletParts(B, W = [1, 1, 1]) {
  const D = [0.18, 0.18, 0.19],
    T = [0.82, 0.8, 0.75];
  aab(B, [-0.21, -0.2, 0.21, 0.2], 0.42, 0.46, W, ALL & ~NY);
  aab(B, [-0.2, -0.23, 0.2, -0.2], 0.46, 0.84, W, ALL & ~NY);
  for (const [x, z] of [
    [-0.19, -0.19],
    [0.16, -0.19],
    [-0.19, 0.16],
    [0.16, 0.16],
  ])
    aab(B, [x, z, x + 0.03, z + 0.03], 0, 0.42, D, (x < 0 ? NX : PX) | (z < 0 ? NZ : PZ));
  aab(B, [0.19, 0.0, 0.22, 0.03], 0.46, 0.7, D, PX | PZ);
  aab(B, [0.02, -0.02, 0.32, 0.36], 0.7, 0.72, T, PY | NY | PZ);
}
/** pew (front +z, `len` long across x, 0.6 m deep): seat, back and end panels in the wood colour `W` (baked), the ends
 *  darker. 30 tris (seat and back meet the end panels, so they have no end faces) */
function pewParts(B, W = [1, 1, 1], len = 3) {
  const h = len / 2,
    D = [W[0] * 0.7, W[1] * 0.7, W[2] * 0.7];
  aab(B, [-h + 0.05, -0.24, h - 0.05, 0.24], 0.42, 0.46, W, PY | PZ);
  aab(B, [-h + 0.05, -0.3, h - 0.05, -0.24], 0.12, 0.95, W, PY | PZ | NZ);
  for (const x of [-h, h - 0.05]) aab(B, [x, -0.32, x + 0.05, 0.26], 0, 0.92, D, ALL & ~NY);
}
function chairGeometry(mat, kind = 'chair', col, len) {
  const B = new Buf(mat, true);
  if (kind === 'tablet') tabletParts(B, col);
  else if (kind === 'pew') pewParts(B, col, len);
  else chairParts(B);
  return B.mesh().geometry;
}

// ------------------------------------------------------------------ triangle budget
// counts what drawPiece / drawDoor / the chair template emit (by running them on a counting buffer), so the dress can
// be trimmed in prep, before any geometry exists, and the collider (dry) and mesh passes agree on what stays
const counter = () => ({
  n: 0,
  q() {
    this.n += 2;
  },
  tri() {
    this.n += 1;
  },
});
const instTris = {};
/** triangles one piece adds to the building (an instanced chair / tablet desk counts its template, as the budget gate
 *  counts every instance) */
export function pieceTris(p) {
  if (p.s === 'chair' || p.s === 'tablet' || p.s === 'pew') {
    if (!instTris[p.s]) {
      const C = counter();
      if (p.s === 'tablet') tabletParts(C);
      else if (p.s === 'pew') pewParts(C);
      else chairParts(C);
      instTris[p.s] = C.n;
    }
    return instTris[p.s];
  }
  const C = counter();
  drawPiece(C, p, 0, []);
  return C.n;
}
/** triangles one door set adds */
export function doorTris(d) {
  const C = counter();
  drawDoor(C, d, 0, 3);
  return C.n;
}

/**
 * trims the dress (rooms[].furn, door sets) to `budget` triangles, deterministic: by tier (piece `k`, default 1; 3 goes
 * first), plaques after tier 2, each tier spread over the building in a seeded order rather than room by room, and a
 * piece's group (`g`: a table and its chairs, a row of tablet desks) going with it. Leaves and frames stay (they are
 * what makes a doorway read). Returns { tris, dropped }.
 */
export function trimDress(rooms, doors, budget) {
  const cost = new Map();
  const tp = (p) => {
    let n = cost.get(p);
    if (n === undefined) {
      n = pieceTris(p);
      cost.set(p, n);
    }
    return n;
  };
  let tris = 0;
  for (const d of doors) tris += doorTris(d);
  for (const rm of rooms) for (const p of rm.furn) tris += tp(p);
  if (tris <= budget) return { tris, dropped: 0 };
  let dropped = 0;
  for (const tier of [3, 2, 'plaque', 1, 0]) {
    if (tris <= budget) break;
    if (tier === 'plaque') {
      for (const d of doors)
        if (d.plaque && tris > budget) {
          const t0 = doorTris(d);
          d.plaque = null;
          tris -= t0 - doorTris(d);
          dropped++;
        }
      continue;
    }
    const cand = [];
    rooms.forEach((rm, ri) => {
      rm.furn.forEach((p, pi) => {
        if ((p.k ?? 1) === tier) cand.push([hash(`${ri}:${pi}`), ri, pi, p]);
      });
    });
    cand.sort((a, b) => a[0] - b[0] || a[1] - b[1] || a[2] - b[2]);
    const gone = new Set();
    for (const [, ri, , p] of cand) {
      if (tris <= budget) break;
      if (gone.has(p)) continue;
      const grp = p.g
        ? rooms[ri].furn.filter((q) => q.g === p.g && (q.k ?? 1) >= tier && !gone.has(q))
        : [p];
      for (const q of grp) {
        gone.add(q);
        tris -= tp(q);
        dropped++;
      }
    }
    if (gone.size) for (const rm of rooms) rm.furn = rm.furn.filter((p) => !gone.has(p));
  }
  return { tris, dropped };
}

/** every chair (kind 'chair', tinted per instance), tablet-arm desk (kind 'tablet', its seat colour baked into the
 *  template) or pew (kind 'pew', baked; the first pew's length, others stretched to theirs) of a building as one
 *  InstancedMesh (local frame, like the kit group) */
export function chairMesh(mat, chairs, kind = 'chair') {
  const list = chairs.filter((ch) => (ch.kind || 'chair') === kind);
  if (!list.length) return null;
  const tint = kind === 'chair',
    len0 = list[0].len,
    m = new InstancedMesh(chairGeometry(mat, kind, list[0].col, len0), mat, list.length),
    M = new Matrix4(),
    V = new Vector3(),
    c = new Color();
  list.forEach((ch, i) => {
    const a = Math.atan2(ch.f[0], ch.f[1]); // rotate +z onto f
    M.makeRotationY(a);
    if (kind === 'pew' && Math.abs(ch.len - len0) > 1e-3) M.scale(V.set(ch.len / len0, 1, 1));
    M.setPosition(ch.x, ch.y, ch.z);
    m.setMatrixAt(i, M);
    if (tint) m.setColorAt(i, c.setRGB(ch.col[0], ch.col[1], ch.col[2]));
  });
  m.instanceMatrix.needsUpdate = true;
  if (m.instanceColor) m.instanceColor.needsUpdate = true;
  m.computeBoundingSphere();
  m.name = tint ? 'interior_roomkit_chairs' : `interior_roomkit_${kind}s`;
  m.castShadow = m.receiveShadow = false;
  return m;
}
/** the instanced seating of a building: chairs, tablet-arm desks and pews, one draw each (none when absent) */
export const chairMeshes = (mat, chairs) =>
  ['chair', 'tablet', 'pew'].map((k) => chairMesh(mat, chairs, k)).filter(Boolean);
