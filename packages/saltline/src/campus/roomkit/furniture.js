// Room-kit furniture: low-poly pieces by coarse room type, placed deterministically (seeded) in a room rect. Every piece
// is { b: [x0, z0, x1, z1], y0, y1, col, c, s?, f? } in the layout's local frame (y above the room floor): `b` is its
// footprint (and collider when `c`: tall, solid furniture: desks, benches, shelves, counters, stalls, sofas, lockers),
// `s` a shape for dress.js drawPiece (desk, table, chair, sofa, lockers, board, ...; none = a plain box) and `f` the
// piece's front ([fx, fz], unit, axis-aligned). Pieces never land on a keep-out rect (doorways + 0.9 m, entrance
// passages, the stair core); wall-mounted ones (lockers, boards, fountains) only where a wall stands behind them
// (ctx.backed). A room holds at most MAXP pieces. No text anywhere: boards and signs are blank.

import { lin } from './dress.js';
import { rhit } from './geom.js';

const MAXP = 56;
const C = {
  wood: lin(0xa47a52),
  oak: lin(0xb88a5c),
  lam: lin(0xd8d3c8),
  dark: [0.17, 0.18, 0.2],
  chair: lin(0x3b4f6b),
  chair2: lin(0x7a3b2e),
  stool: lin(0x2e3033),
  epoxy: [0.11, 0.11, 0.12],
  cab: lin(0xd9d2c2),
  sofa: lin(0x5e7488),
  sofa2: lin(0x8a6a4a),
  pot: lin(0x6b5a4c),
  board: [0.95, 0.95, 0.94],
  stall: lin(0xa9b4bd),
  white: [0.93, 0.93, 0.92],
  steel: [0.55, 0.57, 0.6],
  gold: lin(0xc9b48a),
  unit: [0.62, 0.64, 0.62],
  locker: lin(0x5f7d97),
  locker2: lin(0xb59a5a),
  sign: lin(0x34383d),
  monitor: lin(0x1d1f22),
};

/**
 * @param r     room rect (the room's biggest)
 * @param type  coarse room type
 * @param R     seeded rng
 * @param keep  keep-out rects
 * @param ctx   { backed(b, f): a wall stands right behind footprint b facing f; fountain: false = no drinking fountain }
 */
export function furnish(r, type, R, keep, ctx = {}) {
  const out = [],
    W = r[2] - r[0],
    D = r[3] - r[1];
  if (W < 1.2 || D < 1.2) return out;
  const backed = ctx.backed || (() => true);
  /** o: { c (collider; default y1 >= 0.7), s (shape), f (front), wall (needs a wall behind) } */
  const put = (x0, z0, x1, z1, y0, y1, col, o = {}) => {
    if (out.length >= MAXP) return false;
    const b = [Math.min(x0, x1), Math.min(z0, z1), Math.max(x0, x1), Math.max(z0, z1)];
    if (b[0] < r[0] - 1e-6 || b[2] > r[2] + 1e-6 || b[1] < r[1] - 1e-6 || b[3] > r[3] + 1e-6)
      return false;
    if (keep.some((k) => rhit(b, k))) return false;
    if (o.wall && !backed(b, o.f)) return false;
    const p = { b, y0, y1, col, c: o.c ?? y1 >= 0.7 };
    if (o.s) p.s = o.s;
    if (o.f) p.f = o.f;
    out.push(p);
    return true;
  };
  // frame along the room's long side: u along the long wall, v across (0 at the wall r[1] or r[0])
  const alongX = W >= D,
    L = alongX ? W : D,
    S = alongX ? D : W;
  /** room-frame direction across (+v) as a local [fx, fz] */
  const dirV = (d) => (alongX ? [0, d] : [d, 0]);
  const at = (u0, v0, u1, v1, y0, y1, col, o) =>
    alongX
      ? put(r[0] + u0, r[1] + v0, r[0] + u1, r[1] + v1, y0, y1, col, o)
      : put(r[0] + v0, r[1] + u0, r[0] + v1, r[1] + u1, y0, y1, col, o);
  /** chair centred at u, v; its back toward +v (face 1) or -v (face -1), so it faces the other way */
  const chair = (u, v, face, col = C.chair) =>
    at(u - 0.23, v - 0.23, u + 0.23, v + 0.23, 0, 0.9, col, {
      c: false,
      s: 'chair',
      f: dirV(-face),
    });
  /** desk centred at u, v; the sitter's side toward +v (face 1) or -v */
  const desk = (u, v, w, d, col = C.wood, face = 1) =>
    at(u - w / 2, v - d / 2, u + w / 2, v + d / 2, 0, 0.75, col, {
      c: true,
      s: 'desk',
      f: dirV(face),
    });
  const monitor = (u, v, face = 1) =>
    at(u - 0.27, v - 0.02, u + 0.27, v + 0.02, 0.75, 1.13, C.monitor, {
      c: false,
      s: 'monitor',
      f: dirV(face),
    });
  const table = (u0, v0, u1, v1, col = C.lam, face = 1) =>
    at(u0, v0, u1, v1, 0, 0.75, col, { c: true, s: 'table', f: dirV(face) });
  const shelfRun = (v0, v1, u0, u1, h = 2.0) => {
    for (let u = u0; u + 0.9 <= u1 + 1e-6; u += 0.95)
      at(u, v0, u + 0.9, v1, 0, h, R() < 0.5 ? C.steel : C.cab, { c: true });
  };
  /** wall piece on the v = 0 wall (side 0, facing +v) or the v = S wall (side 1, facing -v), depth d from the wall */
  const onWall = (side, u0, u1, d, y0, y1, col, s, c = false) =>
    side
      ? at(u0, S - d, u1, S, y0, y1, col, { c, s, f: dirV(-1), wall: true })
      : at(u0, 0, u1, d, y0, y1, col, { c, s, f: dirV(1), wall: true });
  const plant = (u, v) =>
    at(u - 0.3, v - 0.3, u + 0.3, v + 0.3, 0, 1.5, C.pot, { c: false, s: 'plant' });

  switch (type) {
    case 'office': {
      if (L * S < 26) {
        if (desk(L / 2, 0.45, Math.min(1.6, L - 0.6), 0.75)) monitor(L / 2, 0.18);
        chair(L / 2, 1.15, 1);
        shelfRun(S - 0.4, S - 0.05, 0.3, Math.min(L - 0.3, 2.3));
        at(L - 0.6, 0.1, L - 0.1, 0.6, 0, 1.3, C.steel, { c: true }); // filing cabinet
        if (S > 2.6 && L > 2.4) plant(0.45, S - 0.85);
      } else {
        for (let u = 1.3; u + 0.9 < L; u += 2.6)
          for (let v = 1.2; v + 1.0 < S; v += 2.4) {
            if (desk(u, v, 1.6, 0.8, C.lam)) monitor(u, v - 0.25);
            chair(u, v + 0.65, 1);
          }
        shelfRun(0.05, 0.45, 0.4, Math.min(L - 0.4, 3.5));
      }
      break;
    }
    case 'lecture':
    case 'classroom':
    case 'complab': {
      const lab = type === 'complab';
      onWall(0, L / 2 - 1.6, L / 2 + 1.6, 0.05, 0.9, 2.1, C.board, 'wboard'); // whiteboard on the front wall
      desk(L / 2, 1.0, 1.4, 0.7, C.wood, -1); // instructor, facing the room
      const pitch = lab ? 1.5 : 1.15,
        col = R() < 0.5 ? C.chair : C.chair2;
      for (let v = 2.3; v + 0.9 < S; v += pitch)
        for (let u = 0.8; u + 1.8 < L - 0.6; u += 2.2) {
          if (table(u, v, u + 1.8, v + (lab ? 0.75 : 0.5), lab ? C.lam : C.oak) && lab) {
            monitor(u + 0.45, v + 0.2);
            monitor(u + 1.35, v + 0.2);
          }
          const cv = v + (lab ? 1.0 : 0.75);
          chair(u + 0.45, cv, 1, col);
          chair(u + 1.35, cv, 1, col);
        }
      break;
    }
    case 'lab': {
      const bench = (u0, u1, v0, v1) =>
        at(u0, v0, u1, v1, 0, 0.88, C.cab, { c: true }) &&
        at(u0, v0, u1, v1, 0.88, 0.93, C.epoxy, { c: false });
      for (let u = 0.1; u + 1.8 <= L - 0.1; u += 1.85) bench(u, u + 1.8, 0.02, 0.77); // perimeter run on the long wall
      if (S > 4.2)
        for (let u = 0.1; u + 1.8 <= L - 0.1; u += 1.85) bench(u, u + 1.8, S - 0.77, S - 0.02);
      if (S > 5.4 && L > 4.5)
        for (let u = 1.4; u + 2.6 <= L - 1.2; u += 3.6) {
          bench(u, u + 2.6, S / 2 - 0.75, S / 2 + 0.75);
          for (const k of [0.5, 1.3, 2.1])
            for (const sv of [-1, 1])
              at(
                u + k - 0.17,
                S / 2 + sv * 1.05 - 0.17,
                u + k + 0.17,
                S / 2 + sv * 1.05 + 0.17,
                0,
                0.66,
                C.stool,
                {
                  c: false,
                  s: 'stool',
                },
              );
        }
      if (L > 3) at(L - 0.95, S / 2 - 0.6, L - 0.05, S / 2 + 0.6, 0, 2.0, C.steel, { c: true }); // fume hood / tall cabinet
      break;
    }
    case 'meeting': {
      const tw = Math.max(1.2, L - 2.4),
        td = Math.max(0.9, Math.min(1.4, S - 2.2));
      if (table(L / 2 - tw / 2, S / 2 - td / 2, L / 2 + tw / 2, S / 2 + td / 2, C.wood))
        for (let u = L / 2 - tw / 2 + 0.4; u < L / 2 + tw / 2 - 0.2; u += 0.8) {
          chair(u, S / 2 - td / 2 - 0.35, -1, C.chair2);
          chair(u, S / 2 + td / 2 + 0.35, 1, C.chair2);
        }
      onWall(1, L / 2 - 1, L / 2 + 1, 0.05, 0.9, 2.0, C.board, 'wboard');
      if (L > 4) plant(0.45, 0.45);
      break;
    }
    case 'lounge':
    case 'lobby': {
      const cu = L / 2,
        cv = S / 2,
        sc = R() < 0.5 ? C.sofa : C.sofa2;
      if (S > 3.4) {
        at(cu - 1.0, cv - 1.6, cu + 1.0, cv - 0.75, 0, 0.82, sc, {
          c: true,
          s: 'sofa',
          f: dirV(1),
        });
        at(cu - 1.0, cv + 0.75, cu + 1.0, cv + 1.6, 0, 0.82, sc, {
          c: true,
          s: 'sofa',
          f: dirV(-1),
        });
        at(cu - 0.6, cv - 0.35, cu + 0.6, cv + 0.35, 0, 0.42, C.wood, {
          c: false,
          s: 'ctable',
          f: dirV(1),
        });
      } else
        at(cu - 1.0, 0.1, cu + 1.0, 0.55, 0, 0.46, C.wood, { c: false, s: 'bench', f: dirV(1) });
      for (const u of [0.45, L - 0.45]) plant(u, 0.45);
      if (L > 5) onWall(1, cu - 0.9, cu + 0.9, 0.03, 0.95, 1.95, C.wood, 'board');
      if (type === 'lobby' && L > 6)
        at(L - 2.6, S - 1.0, L - 0.6, S - 0.4, 0, 1.08, C.gold, {
          c: true,
          s: 'counter',
          f: dirV(-1),
        }); // reception / notice counter
      break;
    }
    case 'kitchen': {
      at(0.1, 0.02, Math.min(L - 1.0, 3.5), 0.62, 0, 0.9, C.cab, { c: true });
      at(L - 0.9, 0.05, L - 0.1, 0.75, 0, 1.8, C.white, { c: true });
      if (S > 2.6) {
        table(L / 2 - 0.6, S - 1.4, L / 2 + 0.6, S - 0.6, C.lam);
        chair(L / 2 - 0.3, S - 0.3, 1, C.chair2);
        chair(L / 2 + 0.3, S - 0.3, 1, C.chair2);
      }
      break;
    }
    case 'restroom': {
      const n = Math.min(4, Math.floor((L - 0.4) / 0.95));
      for (let i = 0; i < n; i++) {
        const u = 0.2 + i * 0.95;
        at(u, 0, u + 0.04, 1.5, 0.15, 1.95, C.stall, { c: true });
        at(u + 0.3, 0.1, u + 0.7, 0.65, 0, 0.42, C.white, { c: false });
      }
      if (n) at(0.2 + n * 0.95, 0, 0.24 + n * 0.95, 1.5, 0.15, 1.95, C.stall, { c: true });
      if (S > 2.6) at(0.4, S - 0.58, Math.min(L - 0.3, 2.6), S - 0.02, 0, 0.86, C.lam, { c: true });
      break;
    }
    case 'storage':
    case 'service': {
      shelfRun(0.02, 0.52, 0.1, L - 0.1);
      if (S > 2.8) shelfRun(S - 0.52, S - 0.02, 0.1, L - 0.1);
      break;
    }
    case 'mechanical': {
      for (let u = 0.4; u + 1.4 < L; u += 2.0)
        at(u, 0.4, u + 1.4, 1.3, 0, 1.6, C.unit, { c: true });
      break;
    }
    case 'corridor': {
      // a walk of wall fittings, alternating sides: locker banks (wide corridors), notice boards, benches, one drinking
      // fountain near the middle, and blank projecting signs up high; each only where a wall backs it and no door is near
      const lockers = S >= 2.4,
        lc = R() < 0.6 ? C.locker : C.locker2;
      let side = R() < 0.5 ? 0 : 1,
        fountain = false;
      const mid = L / 2;
      for (const du of ctx.fountain === false ? [] : [0, -1.4, 1.4, -2.8, 2.8, -4.2, 4.2]) {
        const u = mid + du;
        if (u < 0.6 || u > L - 0.6) continue;
        if (onWall(0, u - 0.25, u + 0.25, 0.34, 0.6, 1.25, C.steel, 'fountain')) fountain = true;
        else if (onWall(1, u - 0.25, u + 0.25, 0.34, 0.6, 1.25, C.steel, 'fountain'))
          fountain = true;
        if (fountain) break;
      }
      for (let u = 1.2, k = 0; u + 2.5 < L - 0.8; u += 3.2, k++) {
        if (Math.abs(u + 1.2 - mid) < 1.6 && fountain) continue;
        const kind = k % 3,
          sd = (side + k) % 2;
        if (kind === 0 && lockers) onWall(sd, u, u + 2.4, 0.4, 0, 1.85, lc, 'lockers', true);
        else if (kind !== 2) onWall(sd, u + 0.4, u + 2.0, 0.03, 0.95, 1.95, C.wood, 'board');
        else if (S > 1.9) onWall(sd, u + 0.4, u + 2.0, 0.42, 0, 0.46, C.wood, 'bench');
      }
      side = 1 - side;
      for (let u = 3; u < L - 1; u += 7.5, side = 1 - side)
        onWall(side, u - 0.02, u + 0.02, 0.32, 2.02, 2.28, C.sign, 'flag');
      break;
    }
    default:
      break;
  }
  return out;
}
