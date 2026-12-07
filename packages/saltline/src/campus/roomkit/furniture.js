// Room-kit furniture: low-poly pieces by coarse room type, placed deterministically (seeded) in a room rect. Every piece
// is { b: [x0, z0, x1, z1], y0, y1, col, c, s?, f? } in the layout's local frame (y above the room floor): `b` is its
// footprint (and collider when `c`: tall, solid furniture: desks, benches, shelves, counters, stalls, sofas, lockers),
// `s` a shape for dress.js drawPiece (desk, table, chair, sofa, lockers, board, ...; none = a plain box) and `f` the
// piece's front ([fx, fz], unit, axis-aligned), `k` its trim tier (0 kept longest .. 3 first to go; none = 1) and `g` a
// group (a table and its chairs, a row of tablet desks) that trims as one. Pieces never land on a keep-out rect (doorways
// + 0.9 m, entrance passages, the stair core); wall-mounted ones (lockers, boards, fountains, signs) only where a wall
// stands behind them (ctx.backed). A room holds at most MAXP pieces. No text anywhere: boards and signs are blank.

import { lin } from './dress.js';
import { rarea, rhit, rsubAll } from './geom.js';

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
  hood: lin(0xc9ccc8),
  bin: lin(0x4a5560),
  bin2: lin(0x3d6b8f),
  screen: [0.9, 0.9, 0.89],
  clock: [0.12, 0.12, 0.13],
  bedwood: lin(0x8a6a4c),
  ward: lin(0xb08a62),
  ward2: lin(0xc8c2b4),
  pew: lin(0x6a4428),
  dais: lin(0x6b2f34),
  altar: lin(0xe8e1d2),
};
const BLANKETS = [0x2f4466, 0xb08d3e, 0x6e7378, 0x6b2f34, 0x3f5a45, 0x5a4a6e].map(lin);

/**
 * @param r     room rect (the room's biggest)
 * @param type  coarse room type
 * @param R     seeded rng
 * @param keep  keep-out rects
 * @param ctx   { backed(b, f): a wall stands right behind footprint b facing f; fountain: false = no drinking fountain;
 *                ch: ceiling height above the floor (wall clocks, projector screens); back: [x, z] the entrance (worship,
 *                chancel: the front is the end away from it) }
 */
export function furnish(r, type, R, keep, ctx = {}) {
  const out = [],
    W = r[2] - r[0],
    D = r[3] - r[1];
  if (W < 1.2 || D < 1.2) return out;
  const backed = ctx.backed || (() => true),
    ch = ctx.ch ?? 3;
  let gid = 0;
  const group = () => ++gid;
  /** o: { c (collider; default y1 >= 0.7), s (shape), f (front), wall (needs a wall behind), k (trim tier), g (group),
   *  free (must not overlap another piece) } */
  const put = (x0, z0, x1, z1, y0, y1, col, o = {}) => {
    if (out.length >= MAXP) return false;
    const b = [Math.min(x0, x1), Math.min(z0, z1), Math.max(x0, x1), Math.max(z0, z1)];
    if (b[0] < r[0] - 1e-6 || b[2] > r[2] + 1e-6 || b[1] < r[1] - 1e-6 || b[3] > r[3] + 1e-6)
      return false;
    if (keep.some((k) => rhit(b, k))) return false;
    if (o.free && out.some((q) => rhit(b, q.b) && q.y0 < y1 - 0.01 && q.y1 > y0 + 0.01))
      return false;
    if (o.wall && !backed(b, o.f)) return false;
    const p = { b, y0, y1, col, c: o.c ?? y1 >= 0.7 };
    if (o.s) p.s = o.s;
    if (o.f) p.f = o.f;
    if (o.k !== undefined && o.k !== 1) p.k = o.k;
    if (o.g) p.g = o.g;
    if (o.on) p.on = true;
    out.push(p);
    return true;
  };
  // frame along the room's long side: u along the long wall, v across (0 at the wall r[1] or r[0])
  // (a classroom may re-frame: across the other way, or v = 0 at the opposite wall, to find a front wall)
  let alongX, L, S, fv;
  const frame = (ax, flip) => {
    alongX = ax;
    fv = flip;
    L = ax ? W : D;
    S = ax ? D : W;
  };
  frame(W >= D, false);
  /** room-frame direction across (+v) / along (+u) as a local [fx, fz] */
  const dirV = (d) => {
      const e = fv ? -d : d;
      return alongX ? [0, e] : [e, 0];
    },
    dirU = (d) => (alongX ? [d, 0] : [0, d]);
  const at = (u0, v0, u1, v1, y0, y1, col, o) => {
    if (fv) [v0, v1] = [S - v1, S - v0];
    return alongX
      ? put(r[0] + u0, r[1] + v0, r[0] + u1, r[1] + v1, y0, y1, col, o)
      : put(r[0] + v0, r[1] + u0, r[0] + v1, r[1] + u1, y0, y1, col, o);
  };
  /** chair centred at u, v; its back toward +v (face 1) or -v (face -1), so it faces the other way */
  const chair = (u, v, face, col = C.chair, o = {}) =>
    at(u - 0.23, v - 0.23, u + 0.23, v + 0.23, 0, 0.9, col, {
      c: false,
      s: 'chair',
      f: dirV(-face),
      ...o,
    });
  /** desk centred at u, v; the sitter's side toward +v (face 1) or -v */
  const desk = (u, v, w, d, col = C.wood, face = 1, o = {}) =>
    at(u - w / 2, v - d / 2, u + w / 2, v + d / 2, 0, 0.75, col, {
      c: true,
      s: 'desk',
      f: dirV(face),
      ...o,
    });
  const monitor = (u, v, face = 1) =>
    at(u - 0.27, v - 0.02, u + 0.27, v + 0.02, 0.75, 1.13, C.monitor, {
      c: false,
      s: 'monitor',
      f: dirV(face),
      k: 3,
    });
  const table = (u0, v0, u1, v1, col = C.lam, face = 1, o = {}) =>
    at(u0, v0, u1, v1, 0, 0.75, col, { c: true, s: 'table', f: dirV(face), ...o });
  /** steel / laminate storage shelving (plain boxes) */
  const shelfRun = (v0, v1, u0, u1, h = 2.0) => {
    for (let u = u0; u + 0.9 <= u1 + 1e-6; u += 0.95)
      at(u, v0, u + 0.9, v1, 0, h, R() < 0.5 ? C.steel : C.cab, { c: true });
  };
  /** one open bookcase (shelves of books) on the v = 0 (side 0) or v = S wall, u0..u1 */
  const bookcase = (side, u0, u1, h = 1.9) =>
    u1 - u0 >= 0.6 &&
    onWall(side, u0, u1, 0.36, 0, h, R() < 0.5 ? C.oak : C.cab, 'shelf', true, { k: 1 });
  /** wall piece on the v = 0 wall (side 0, facing +v) or the v = S wall (side 1, facing -v), depth d from the wall */
  const onWall = (side, u0, u1, d, y0, y1, col, s, c = false, o = {}) =>
    side
      ? at(u0, S - d, u1, S, y0, y1, col, { c, s, f: dirV(-1), wall: true, ...o })
      : at(u0, 0, u1, d, y0, y1, col, { c, s, f: dirV(1), wall: true, ...o });
  /** wall piece on an end wall: u = 0 (end 0, facing +u) or u = L (end 1, facing -u), v0..v1 */
  const onEnd = (end, v0, v1, d, y0, y1, col, s, c = false, o = {}) =>
    end
      ? at(L - d, v0, L, v1, y0, y1, col, { c, s, f: dirU(-1), wall: true, ...o })
      : at(0, v0, d, v1, y0, y1, col, { c, s, f: dirU(1), wall: true, ...o });
  const plant = (u, v, k = 3) =>
    at(u - 0.3, v - 0.3, u + 0.3, v + 0.3, 0, 1.5, C.pot, { c: false, s: 'plant', k });
  /** a waste bin (and a blue recycling one beside it when there is room), free-standing at u, v */
  const bins = (u, v, two = true) => {
    const a = at(u - 0.18, v - 0.18, u + 0.18, v + 0.18, 0, 0.7, C.bin, {
      c: false,
      s: 'bin',
      k: 2,
      free: true,
    });
    if (a && two)
      at(u + 0.22, v - 0.18, u + 0.58, v + 0.18, 0, 0.7, C.bin2, {
        c: false,
        s: 'bin',
        k: 3,
        free: true,
      });
    return a;
  };
  /** blank wayfinding panel (arrows and pale bars, no text) on a wall, first spot that fits */
  const wayfind = (spots, k = 1) => {
    for (const [side, u] of spots)
      if (
        u > 0.3 &&
        u + 0.9 < L - 0.3 &&
        onWall(side, u, u + 0.9, 0.04, 1.35, 2.05, C.sign, 'wayfind', false, { k, free: true })
      )
        return true;
    return false;
  };
  /** wall clock high on a wall, centred at u */
  const clock = (side, u) =>
    ch >= 2.6 &&
    onWall(side, u - 0.16, u + 0.16, 0.05, 2.18, 2.5, C.clock, 'clock', false, { k: 2 });
  /** worship / chancel: frame u from the entrance (ctx.back) to the far end, along the axis it lies off the room (not
   *  the long side: a square apse); returns 1 when the front (the end away from the entrance) is u = L, else 0 */
  const front = () => {
    const b = ctx.back;
    if (!b) return 0;
    const ox = Math.abs(b[0] - (r[0] + r[2]) / 2) / W,
      oz = Math.abs(b[1] - (r[1] + r[3]) / 2) / D;
    frame(ox >= oz, false);
    const c = alongX ? b[0] : b[1];
    return Math.abs(c - (alongX ? r[0] : r[1])) < Math.abs(c - (alongX ? r[2] : r[3])) ? 1 : 0;
  };

  switch (type) {
    case 'office': {
      if (L * S < 26) {
        if (desk(L / 2, 0.45, Math.min(1.6, L - 0.6), 0.75, C.wood, 1, { k: 0 }))
          monitor(L / 2, 0.18);
        chair(L / 2, 1.15, 1);
        if (!bookcase(1, 0.3, Math.min(L - 0.3, 2.1)))
          shelfRun(S - 0.4, S - 0.05, 0.3, Math.min(L - 0.3, 2.3));
        at(L - 0.6, 0.1, L - 0.1, 0.6, 0, 1.3, C.steel, { c: true, k: 2, free: true }); // filing cabinet
        if (S > 2.6 && L > 2.4) plant(0.45, S - 0.85);
      } else {
        for (let u = 1.3; u + 0.9 < L; u += 2.6)
          for (let v = 1.2; v + 1.0 < S; v += 2.4) {
            if (desk(u, v, 1.6, 0.8, C.lam, 1, { k: 0 })) monitor(u, v - 0.25);
            chair(u, v + 0.65, 1);
          }
        if (!bookcase(0, 0.4, Math.min(L - 0.4, 2.2)))
          shelfRun(0.05, 0.45, 0.4, Math.min(L - 0.4, 3.5));
      }
      break;
    }
    case 'lecture':
    case 'classroom':
    case 'complab': {
      // front wall (v = 0): whiteboard, a projector screen (beside it in a long room, else pulled half down over it);
      // a clock on the back wall; the instructor's desk; then seats facing the front: tablet-arm desks in rows (lecture
      // rooms, half the classrooms) or tables with a chair at every place
      // The front is the first wall that takes the whiteboard (a wall behind it, clear of doors and passages): a long
      // wall, then the opposite one, then the ends; the board slides along the wall to clear a door
      const lab = type === 'complab',
        ax0 = alongX;
      let uc = -1;
      boardWall: for (const [ax, fl] of [
        [ax0, false],
        [ax0, true],
        [!ax0, false],
        [!ax0, true],
      ]) {
        frame(ax, fl);
        if (S < 2.4) continue;
        for (let i = 0; i < 2 * L; i++)
          for (const hw of [1.6, 1.1]) {
            const c = L / 2 + (i % 2 ? -1 : 1) * Math.ceil(i / 2) * 0.5; // L/2, then out in 0.5 m steps
            if (c - hw < 0.15 || c + hw > L - 0.15) continue;
            if (onWall(0, c - hw, c + hw, 0.05, 0.9, 2.1, C.board, 'wboard', false, { k: 0 })) {
              uc = c;
              break boardWall;
            }
          }
      }
      if (uc < 0) {
        frame(ax0, false);
        uc = L / 2;
      }
      const sy1 = Math.min(ch - 0.06, 2.62),
        scr = (u0, u1, h) =>
          onWall(0, u0, u1, 0.14, sy1 - h, sy1, C.screen, 'screen', false, { k: 1 });
      if (L < 8 || !(scr(uc + 1.8, uc + 3.6, 1.45) || scr(uc - 3.6, uc - 1.8, 1.45)))
        if (L >= 4.5) scr(uc - 0.9, uc + 0.9, 0.95);
      if (!clock(1, uc)) clock(0, uc - 2.2);
      desk(uc, 1.0, 1.4, 0.7, C.wood, -1, { k: 0 }); // instructor, facing the room
      const pitch = lab ? 1.5 : 1.15,
        col = R() < 0.5 ? C.chair : C.chair2,
        tablets = !lab && (type === 'lecture' || R() < 0.5);
      if (tablets)
        for (let v = 2.3; v + 0.62 < S - 0.2; v += 0.95) {
          const g = group();
          for (let u = 0.7; u + 0.6 < L - 0.5; u += 0.8) {
            if (L > 7 && Math.abs(u + 0.3 - L / 2) < 0.5) continue; // centre aisle
            at(u, v, u + 0.6, v + 0.62, 0, 0.9, col, { c: false, s: 'tablet', f: dirV(-1), g });
          }
        }
      else
        for (let v = 2.3; v + 0.9 < S; v += pitch)
          for (let u = 0.8; u + 1.8 < L - 0.6; u += 2.2) {
            const g = group(),
              n0 = out.length;
            if (!table(u, v, u + 1.8, v + (lab ? 0.75 : 0.5), lab ? C.lam : C.oak, 1, { g }))
              continue;
            const cv = v + (lab ? 1.0 : 0.75);
            const a = chair(u + 0.45, cv, 1, col, { g }),
              b = chair(u + 1.35, cv, 1, col, { g });
            if (!a && !b) {
              out.length = n0; // no table without a seat at it
              continue;
            }
            if (lab) {
              monitor(u + 0.45, v + 0.2);
              monitor(u + 1.35, v + 0.2);
            }
          }
      break;
    }
    case 'lab': {
      // perimeter benches (a stool at each) on the long walls, an island with stools in a wide room, a fume hood on an
      // end wall (else a tall cabinet)
      const bench = (u0, u1, v0, v1, k = 0, o = {}) => {
        const g = group();
        return (
          at(u0, v0, u1, v1, 0, 0.88, C.cab, { c: true, k, g, free: true, ...o }) &&
          at(u0, v0, u1, v1, 0.88, 0.93, C.epoxy, { c: false, k, g })
        );
      };
      const stool = (u, v) =>
        at(u - 0.17, v - 0.17, u + 0.17, v + 0.17, 0, 0.66, C.stool, {
          c: false,
          s: 'stool',
          k: 2,
          free: true,
        });
      const hw = Math.min(0.75, S / 2 - 0.3);
      let hood = false;
      if (hw >= 0.55 && L > 3)
        for (const e of [1, 0])
          if (
            onEnd(e, S / 2 - hw, S / 2 + hw, 0.8, 0, 2.35, C.hood, 'hood', true, {
              k: 0,
              free: true,
            })
          ) {
            hood = true;
            break;
          }
      const stools = S > 3.0;
      let perim = 0;
      for (let u = 0.1; u + 1.8 <= L - 0.1; u += 1.85)
        if (bench(u, u + 1.8, 0.02, 0.77, 0, { wall: true, f: dirV(1) }) && ++perim && stools)
          stool(u + 0.9, 1.07); // perimeter run, only against a real wall (an L-shaped lab's long edge can be open floor)
      if (S > 4.2)
        for (let u = 0.1; u + 1.8 <= L - 0.1; u += 1.85)
          if (bench(u, u + 1.8, S - 0.77, S - 0.02, 0, { wall: true, f: dirV(-1) }) && ++perim)
            stool(u + 0.9, S - 1.07);
      // island benches down the middle: in a big lab, or in any lab whose long sides are open floor (no perimeter run)
      const isl = perim ? S > 5.4 && L > 4.5 : S >= 3.0 && L >= 3.0,
        m0 = perim ? 1.4 : 0.9,
        bl = Math.min(2.6, L - 2 * m0);
      if (isl)
        for (let u = m0; u + bl <= L - (perim ? 1.2 : m0) + 1e-6; u += bl + 1.0)
          if (bench(u, u + bl, S / 2 - 0.75, S / 2 + 0.75, 1))
            for (const k of [0.5, 1.3, 2.1])
              if (k < bl - 0.2) for (const sv of [-1, 1]) stool(u + k, S / 2 + sv * 1.05);
      if (!hood && L > 3)
        at(L - 0.95, S / 2 - 0.6, L - 0.05, S / 2 + 0.6, 0, 2.0, C.steel, { c: true, free: true }); // tall cabinet
      break;
    }
    case 'meeting': {
      // the longest table that clears the door lanes (shorter ones, then off-centre, before giving up); a table is at
      // most 6 m, so a long room gets two of them end to end with a 1.2 m gap
      const td = Math.max(0.9, Math.min(1.4, S - 2.2)),
        g = group(),
        tabs = [];
      const run = (c, w) => {
        const n = w > 7.2 ? 2 : 1,
          tw = Math.min(6, (w - (n - 1) * 1.2) / n),
          span = n * tw + (n - 1) * 1.2,
          us = Array.from({ length: n }, (_, i) => c - span / 2 + tw / 2 + i * (tw + 1.2));
        if (c - span / 2 < 0.6 - 1e-6 || c + span / 2 > L - 0.6 + 1e-6) return false;
        const n0 = out.length;
        for (const u of us)
          if (
            !table(u - tw / 2, S / 2 - td / 2, u + tw / 2, S / 2 + td / 2, C.wood, 1, { k: 0, g })
          ) {
            out.length = n0;
            return false;
          }
        for (const u of us) tabs.push([u, tw]);
        return true;
      };
      fit: for (const w of [Math.max(1.2, L - 2.4), Math.max(1.2, L - 3.6), 1.2])
        for (const c of [L / 2, L / 2 - 0.9, L / 2 + 0.9]) if (run(c, w)) break fit;
      for (const [tu, tw] of tabs)
        for (let u = tu - tw / 2 + 0.4; u < tu + tw / 2 - 0.2; u += 0.8) {
          chair(u, S / 2 - td / 2 - 0.35, -1, C.chair2, { g });
          chair(u, S / 2 + td / 2 + 0.35, 1, C.chair2, { g });
        }
      onWall(1, L / 2 - 1, L / 2 + 1, 0.05, 0.9, 2.0, C.board, 'wboard', false, { k: 1 });
      if (L > 4) plant(0.45, 0.45);
      break;
    }
    case 'lounge':
    case 'lobby': {
      const cu = L / 2,
        cv = S / 2,
        sc = R() < 0.5 ? C.sofa : C.sofa2;
      if (S > 3.4) {
        const g = group();
        at(cu - 1.0, cv - 1.6, cu + 1.0, cv - 0.75, 0, 0.82, sc, {
          c: true,
          s: 'sofa',
          f: dirV(1),
          k: 0,
          g,
        });
        at(cu - 1.0, cv + 0.75, cu + 1.0, cv + 1.6, 0, 0.82, sc, {
          c: true,
          s: 'sofa',
          f: dirV(-1),
          k: 0,
          g,
        });
        at(cu - 0.6, cv - 0.35, cu + 0.6, cv + 0.35, 0, 0.42, C.wood, {
          c: false,
          s: 'ctable',
          f: dirV(1),
          k: 2,
        });
      } else
        at(cu - 1.0, 0.1, cu + 1.0, 0.55, 0, 0.46, C.wood, { c: false, s: 'bench', f: dirV(1) });
      for (const u of [0.45, L - 0.45]) plant(u, 0.45, 2);
      if (L > 5) onWall(1, cu - 0.9, cu + 0.9, 0.03, 0.95, 1.95, C.wood, 'board');
      if (type === 'lobby' && L > 6)
        at(L - 2.6, S - 1.0, L - 0.6, S - 0.4, 0, 1.08, C.gold, {
          c: true,
          s: 'counter',
          f: dirV(-1),
          k: 0,
        }); // reception / notice counter
      if (type === 'lobby') {
        // a bench against a wall with bins beside it, and a blank wayfinding panel
        if (S > 3.4)
          for (const side of [0, 1])
            if (onWall(side, 1.0, 2.6, 0.45, 0, 0.46, C.wood, 'bench', false, { free: true })) {
              bins(2.95, side ? S - 0.3 : 0.3);
              break;
            }
        wayfind([
          [0, L - 2.0],
          [1, 1.2],
          [0, 1.2],
          [1, L - 2.2],
        ]);
      } else bins(L - 1.1, S - 0.3, false);
      break;
    }
    case 'dorm': {
      // residence-hall room: per occupant a bed along a long wall (heads to one end), a desk and chair and a wardrobe
      // at the other end of that wall; doubles get the mirror set on the opposite wall
      const dbl = L * S >= 13.5 && S >= 2.6,
        sides = dbl ? [0, 1] : [R() < 0.5 ? 0 : 1],
        blanket = BLANKETS[Math.floor(R() * BLANKETS.length)],
        wc = R() < 0.5 ? C.ward : C.ward2,
        first = R() < 0.5 ? 1 : 0;
      for (const sd of sides) {
        const vb = sd ? [S - 0.98, S - 0.03] : [0.03, 0.98],
          vd = sd ? [S - 0.63, S - 0.03] : [0.03, 0.63],
          fv = dirV(sd ? -1 : 1);
        let end = -1;
        for (const e of [first, 1 - first]) {
          const u0 = e ? L - 2.05 : 0.05;
          if (
            at(u0, vb[0], u0 + 2.0, vb[1], 0, 0.6, blanket, {
              c: true,
              s: 'bed',
              f: dirU(e ? -1 : 1),
              k: 0,
              free: true,
            })
          ) {
            end = e;
            break;
          }
        }
        if (end < 0) continue;
        const span = (w, off) => (end ? [off, off + w] : [L - off - w, L - off]);
        for (const off of [0.05, 0.4, 0.75]) {
          const [a, b] = span(1.0, off);
          if (!at(a, vd[0], b, vd[1], 0, 0.76, C.oak, { c: true, s: 'ddesk', f: fv, free: true }))
            continue;
          chair((a + b) / 2, sd ? S - 0.9 : 0.9, sd ? -1 : 1, C.chair, { k: 2, free: true });
          const [c0, c1] = span(0.9, off + 1.05);
          at(c0, vd[0], c1, vd[1], 0, 2.0, wc, { c: true, s: 'wardrobe', f: fv, free: true });
          break;
        }
      }
      break;
    }
    case 'kitchen': {
      at(0.1, 0.02, Math.min(L - 1.0, 3.5), 0.62, 0, 0.9, C.cab, { c: true, k: 0 });
      at(L - 0.9, 0.05, L - 0.1, 0.75, 0, 1.8, C.white, { c: true, k: 0 });
      if (S > 2.6) {
        const g = group();
        if (table(L / 2 - 0.6, S - 1.4, L / 2 + 0.6, S - 0.6, C.lam, 1, { g })) {
          chair(L / 2 - 0.3, S - 0.3, 1, C.chair2, { g });
          chair(L / 2 + 0.3, S - 0.3, 1, C.chair2, { g });
        }
      }
      break;
    }
    case 'restroom': {
      const n = Math.min(4, Math.floor((L - 0.4) / 0.95));
      for (let i = 0; i < n; i++) {
        const u = 0.2 + i * 0.95;
        at(u, 0, u + 0.04, 1.5, 0.15, 1.95, C.stall, { c: true, k: 0 });
        at(u + 0.3, 0.1, u + 0.7, 0.65, 0, 0.42, C.white, { c: false, k: 0 });
      }
      if (n) at(0.2 + n * 0.95, 0, 0.24 + n * 0.95, 1.5, 0.15, 1.95, C.stall, { c: true, k: 0 });
      if (S > 2.6)
        at(0.4, S - 0.58, Math.min(L - 0.3, 2.6), S - 0.02, 0, 0.86, C.lam, { c: true, k: 0 });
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
        at(u, 0.4, u + 1.4, 1.3, 0, 1.6, C.unit, { c: true, k: 0 });
      break;
    }
    case 'corridor': {
      // a walk of wall fittings, alternating sides: locker banks (wide corridors), notice boards, benches with a bin
      // beside them, one drinking fountain near the middle, blank projecting signs up high and a blank wayfinding
      // panel near an end; each only where a wall backs it and no door is near
      const lockers = S >= 2.4,
        lc = R() < 0.6 ? C.locker : C.locker2;
      let side = R() < 0.5 ? 0 : 1,
        fountain = false;
      const mid = L / 2;
      for (const du of ctx.fountain === false ? [] : [0, -1.4, 1.4, -2.8, 2.8, -4.2, 4.2]) {
        const u = mid + du;
        if (u < 0.6 || u > L - 0.6) continue;
        const o = { k: 0 };
        if (onWall(0, u - 0.25, u + 0.25, 0.34, 0.6, 1.25, C.steel, 'fountain', false, o))
          fountain = true;
        else if (onWall(1, u - 0.25, u + 0.25, 0.34, 0.6, 1.25, C.steel, 'fountain', false, o))
          fountain = true;
        if (fountain) break;
      }
      for (let u = 1.2, k = 0; u + 2.5 < L - 0.8; u += 3.2, k++) {
        if (Math.abs(u + 1.2 - mid) < 1.6 && fountain) continue;
        const kind = k % 3,
          sd = (side + k) % 2;
        if (kind === 0 && lockers)
          onWall(sd, u, u + 2.4, 0.4, 0, 1.85, lc, 'lockers', true, { k: 0 });
        else if (kind !== 2) onWall(sd, u + 0.4, u + 2.0, 0.03, 0.95, 1.95, C.wood, 'board');
        else if (S > 1.9 && onWall(sd, u + 0.4, u + 2.0, 0.42, 0, 0.46, C.wood, 'bench'))
          bins(u + 2.25, sd ? S - 0.22 : 0.22, false);
      }
      side = 1 - side;
      for (let u = 3; u < L - 1; u += 7.5, side = 1 - side)
        onWall(side, u - 0.02, u + 0.02, 0.32, 2.02, 2.28, C.sign, 'flag', false, { k: 2 });
      if (L > 6)
        wayfind(
          [
            [side, 0.6],
            [1 - side, 0.6],
            [side, L - 1.5],
            [1 - side, L - 1.5],
          ],
          2,
        );
      break;
    }
    case 'worship': {
      // pews in two banks either side of a 1.6 m centre aisle (side aisles along the walls), rows 0.95 m apart from 2.5 m
      // off the front (the end away from the entrance: the chancel) to 2 m short of the back, all facing the front
      const fr = front(),
        f = dirU(fr ? 1 : -1),
        pl = Math.min(5, (S - 3.4) / 2);
      if (pl < 1.2) break;
      const banks = [
        [S / 2 - 0.8 - pl, S / 2 - 0.8],
        [S / 2 + 0.8, S / 2 + 0.8 + pl],
      ];
      for (let d = 2.5; d + 0.6 <= L - 2 + 1e-6; d += 0.95) {
        const u0 = fr ? L - d - 0.6 : d;
        for (const [v0, v1] of banks)
          at(u0, v0, u0 + 0.6, v1, 0, 0.95, C.pew, { c: true, s: 'pew', f, k: 0 });
      }
      break;
    }
    case 'chancel': {
      // a carpeted platform one 0.18 m step up over the room (clear of the doorways), the altar 0.85 m off the end away
      // from the entrance, a lectern toward the nave, a standing cross behind the altar
      const fr = front(),
        uA = (u) => (fr ? L - u : u),
        pr = rsubAll([[r[0] + 0.02, r[1] + 0.02, r[2] - 0.02, r[3] - 0.02]], keep)
          .filter((q) => rarea(q) >= 4)
          .sort((a, b) => rarea(b) - rarea(a))[0];
      if (!pr || !put(...pr, 0, 0.18, C.dais, { c: true, k: 0 })) break;
      const onP = (u0, v0, u1, v1, y1, col, y0 = 0.18, o = {}) => {
        const a = uA(u0),
          b = uA(u1),
          q = alongX
            ? [r[0] + Math.min(a, b), r[1] + v0, r[0] + Math.max(a, b), r[1] + v1]
            : [r[0] + v0, r[1] + Math.min(a, b), r[0] + v1, r[1] + Math.max(a, b)];
        if (q[0] < pr[0] || q[1] < pr[1] || q[2] > pr[2] || q[3] > pr[3]) return false;
        return put(...q, y0, y1, col, { c: true, on: y0 === 0.18, k: 0, ...o });
      };
      onP(0.85, S / 2 - 1.0, 1.75, S / 2 + 1.0, 1.0, C.altar);
      if (S > 3.6) onP(2.9, S / 2 - 1.75, 3.35, S / 2 - 1.2, 1.25, C.wood);
      // a standing cross between the end wall (clear of the deepest skin) and the altar: its bar 1 cm inside the post's
      // front and back faces (no shared planes)
      if (ch >= 3.4 && onP(0.4, S / 2 - 0.05, 0.5, S / 2 + 0.05, 3.2, C.gold))
        onP(0.41, S / 2 - 0.5, 0.49, S / 2 + 0.5, 2.62, C.gold, 2.5, { c: false });
      break;
    }
    default:
      break;
  }
  return out;
}
