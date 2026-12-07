// Room-kit furniture: low-poly pieces by coarse room type, placed deterministically (seeded) in a room rect. Every piece
// is an axis-aligned box { b: [x0, z0, x1, z1], y0, y1, col, c } in the layout's local frame (y above the room floor);
// `c` marks the pieces that get a collider (tall, solid furniture: desks, benches, shelves, counters, stalls, sofas).
// Pieces never land on a keep-out rect (doorways + 0.9 m, entrance passages) and a room holds at most MAXP pieces.
import { rhit } from './geom.js';

const MAXP = 48;
const C = {
  wood: [0.56, 0.4, 0.27],
  lam: [0.74, 0.73, 0.7],
  dark: [0.17, 0.18, 0.2],
  chair: [0.16, 0.2, 0.3],
  epoxy: [0.11, 0.11, 0.12],
  cab: [0.78, 0.76, 0.7],
  sofa: [0.33, 0.43, 0.52],
  plant: [0.24, 0.42, 0.2],
  pot: [0.35, 0.3, 0.26],
  board: [0.95, 0.95, 0.94],
  stall: [0.58, 0.63, 0.68],
  white: [0.93, 0.93, 0.92],
  steel: [0.55, 0.57, 0.6],
  gold: [0.81, 0.73, 0.57],
  unit: [0.62, 0.64, 0.62],
};

export function furnish(r, type, R, keep) {
  const out = [],
    W = r[2] - r[0],
    D = r[3] - r[1];
  if (W < 1.2 || D < 1.2) return out;
  const put = (x0, z0, x1, z1, y0, y1, col, c = y1 >= 0.7) => {
    if (out.length >= MAXP) return false;
    const b = [Math.min(x0, x1), Math.min(z0, z1), Math.max(x0, x1), Math.max(z0, z1)];
    if (b[0] < r[0] - 1e-6 || b[2] > r[2] + 1e-6 || b[1] < r[1] - 1e-6 || b[3] > r[3] + 1e-6)
      return false;
    if (keep.some((k) => rhit(b, k))) return false;
    out.push({ b, y0, y1, col, c });
    return true;
  };
  // frame along the room's long side: u along the long wall, v across (0 at the wall r[1] or r[0])
  const alongX = W >= D,
    L = alongX ? W : D,
    S = alongX ? D : W;
  const at = (u0, v0, u1, v1, y0, y1, col, c) =>
    alongX
      ? put(r[0] + u0, r[1] + v0, r[0] + u1, r[1] + v1, y0, y1, col, c)
      : put(r[0] + v0, r[1] + u0, r[0] + v1, r[1] + u1, y0, y1, col, c);
  const chair = (u, v, face) => {
    // seat + back; face: +1 back toward +v
    if (at(u - 0.23, v - 0.23, u + 0.23, v + 0.23, 0.42, 0.48, C.chair, false))
      at(
        u - 0.23,
        v + face * 0.2 - 0.03,
        u + 0.23,
        v + face * 0.2 + 0.03,
        0.48,
        0.9,
        C.chair,
        false,
      );
  };
  const desk = (u, v, w, d, col = C.wood) =>
    at(u - w / 2, v - d / 2, u + w / 2, v + d / 2, 0.7, 0.75, col, false) &&
    at(
      u - w / 2 + 0.03,
      v - d / 2 + 0.03,
      u + w / 2 - 0.03,
      v + d / 2 - 0.03,
      0,
      0.7,
      C.dark,
      true,
    );
  const shelfRun = (v0, v1, u0, u1, h = 2.0) => {
    for (let u = u0; u + 0.9 <= u1 + 1e-6; u += 0.95)
      at(u, v0, u + 0.9, v1, 0, h, R() < 0.5 ? C.steel : C.cab, true);
  };

  switch (type) {
    case 'office': {
      if (L * S < 26) {
        desk(L / 2, 0.45, Math.min(1.6, L - 0.6), 0.75);
        chair(L / 2, 1.15, 1);
        shelfRun(S - 0.4, S - 0.05, 0.3, Math.min(L - 0.3, 2.3));
        at(L - 0.6, 0.1, L - 0.1, 0.6, 0, 1.3, C.steel, true); // filing cabinet
      } else {
        for (let u = 1.3; u + 0.9 < L; u += 2.6)
          for (let v = 1.2; v + 1.0 < S; v += 2.4) {
            desk(u, v, 1.6, 0.8, C.lam);
            chair(u, v + 0.65, 1);
          }
        shelfRun(0.05, 0.45, 0.4, Math.min(L - 0.4, 3.5));
      }
      break;
    }
    case 'classroom': {
      at(L / 2 - 1.5, 0.05, L / 2 + 1.5, 0.1, 0.9, 2.1, C.board, false); // whiteboard on the front wall
      desk(L / 2, 1.0, 1.4, 0.7);
      for (let v = 2.3; v + 0.9 < S; v += 1.15)
        for (let u = 0.8; u + 1.8 < L - 0.6; u += 2.2) {
          at(u, v, u + 1.8, v + 0.5, 0.7, 0.75, C.lam, false) &&
            at(u + 0.1, v + 0.05, u + 1.7, v + 0.45, 0, 0.7, C.dark, true);
          chair(u + 0.45, v + 0.75, 1);
          chair(u + 1.35, v + 0.75, 1);
        }
      break;
    }
    case 'lab': {
      const bench = (u0, u1, v0, v1) =>
        at(u0, v0, u1, v1, 0, 0.88, C.cab, true) && at(u0, v0, u1, v1, 0.88, 0.93, C.epoxy, false);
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
                0.62,
                C.dark,
                false,
              );
        }
      if (L > 3) at(L - 0.95, S / 2 - 0.6, L - 0.05, S / 2 + 0.6, 0, 2.0, C.steel, true); // fume hood / tall cabinet
      break;
    }
    case 'meeting': {
      const tw = Math.max(1.2, L - 2.4),
        td = Math.max(0.9, Math.min(1.4, S - 2.2));
      if (desk(L / 2, S / 2, tw, td, C.wood))
        for (let u = L / 2 - tw / 2 + 0.4; u < L / 2 + tw / 2 - 0.2; u += 0.8) {
          chair(u, S / 2 - td / 2 - 0.35, -1);
          chair(u, S / 2 + td / 2 + 0.35, 1);
        }
      at(L / 2 - 1, S - 0.08, L / 2 + 1, S - 0.03, 0.9, 2.0, C.board, false);
      break;
    }
    case 'lounge':
    case 'lobby': {
      const cu = L / 2,
        cv = S / 2;
      if (S > 3.4) {
        at(cu - 1.0, cv - 1.6, cu + 1.0, cv - 0.75, 0, 0.8, C.sofa, true);
        at(cu - 1.0, cv + 0.75, cu + 1.0, cv + 1.6, 0, 0.8, C.sofa, true);
        at(cu - 0.6, cv - 0.35, cu + 0.6, cv + 0.35, 0, 0.42, C.wood, false);
      } else at(cu - 1.0, 0.1, cu + 1.0, 0.6, 0, 0.45, C.wood, false); // bench
      for (const u of [0.45, L - 0.45])
        if (at(u - 0.25, 0.2, u + 0.25, 0.7, 0, 0.45, C.pot, false))
          at(u - 0.35, 0.1, u + 0.35, 0.8, 0.45, 1.5, C.plant, false);
      if (type === 'lobby' && L > 6) at(L - 2.6, S - 1.0, L - 0.6, S - 0.4, 0, 1.05, C.gold, true); // reception / notice counter
      break;
    }
    case 'kitchen': {
      at(0.1, 0.02, Math.min(L - 1.0, 3.5), 0.62, 0, 0.9, C.cab, true);
      at(L - 0.9, 0.05, L - 0.1, 0.75, 0, 1.8, C.white, true);
      if (S > 2.6) desk(L / 2, S - 1.0, 1.2, 0.8, C.lam);
      break;
    }
    case 'restroom': {
      const n = Math.min(4, Math.floor((L - 0.4) / 0.95));
      for (let i = 0; i < n; i++) {
        const u = 0.2 + i * 0.95;
        at(u, 0, u + 0.04, 1.5, 0.15, 1.95, C.stall, true);
        at(u + 0.3, 0.1, u + 0.7, 0.65, 0, 0.42, C.white, false);
      }
      if (n) at(0.2 + n * 0.95, 0, 0.24 + n * 0.95, 1.5, 0.15, 1.95, C.stall, true);
      if (S > 2.6) at(0.4, S - 0.58, Math.min(L - 0.3, 2.6), S - 0.02, 0, 0.86, C.lam, true);
      break;
    }
    case 'storage':
    case 'service': {
      shelfRun(0.02, 0.52, 0.1, L - 0.1);
      if (S > 2.8) shelfRun(S - 0.52, S - 0.02, 0.1, L - 0.1);
      break;
    }
    case 'mechanical': {
      for (let u = 0.4; u + 1.4 < L; u += 2.0) at(u, 0.4, u + 1.4, 1.3, 0, 1.6, C.unit, true);
      break;
    }
    case 'corridor': {
      if (S > 2.2)
        for (let u = 4; u + 1.6 < L - 2; u += 11) at(u, 0.05, u + 1.6, 0.5, 0, 0.45, C.wood, false);
      at(L / 2 - 0.25, 0.02, L / 2 + 0.25, 0.32, 0, 0.95, C.steel, false); // drinking fountain / bin
      break;
    }
    default:
      break;
  }
  return out;
}
