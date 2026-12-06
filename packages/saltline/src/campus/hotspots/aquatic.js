// Morgan J. Burke Boilermaker Aquatic Center (OSM way/128488697, opened 2001), attached to the west side of the CoRec.
// build(G, zone) -> { id, group, solids, clear, view, replaces, update, stats }.
// References (raw, data/raw/alt-fields-corec/web, see docs/alt/fields-corec.md): architect + Purdue photos of the west entrance
// (connector canopy, "BOILERMAKER AQUATIC CENTER" letters on the brick, low brick lobby with a clerestory ribbon), interior photos
// (competition pool under a high roof with tall mullioned windows on one side, leisure pool with a full-height window wall, dive tower),
// ESRI ortho (dark grey natatorium roof, lighter lower roof over the south block, RTU strip along the CoRec party wall), OSM ring, LiDAR 20.1 m.
//   * north: low red-brick lobby (8.5 m) under/behind the connector canopy, big storefront + precast base, clerestory ribbon above the canopy;
//     a 13 m brick tier behind it carrying the raised "BOILERMAKER AQUATIC CENTER" letters;
//   * natatorium (20.1 m): red brick with cast-stone bands, a tall strip of mullioned windows high on the west and north faces,
//     leisure-pool window wall at grade on the west; dark standing-seam roof edge;
//   * south block (diving / support, 14 m) and the low east service strip (7 m) with rooftop units.
// m: measured (OSM ring, ortho, photo ratios against 2.1 m doors and the 3.9 m canopy); g: guessed (south + west elevations: no photos).
// Interior (alt/context, interiors phase): the natatorium hall and the north lobby live in lib/aquatic-interior.js (lazy
// meshes, eager colliders). Edits here are kept to the hook: the 4.5 m entrance opening in the NL north face (the interior
// draws the storefront doors; a dark void quad fills the opening while the interior is hidden), the zone prisms split into
// a shell around the rooms (roof slabs over them), the interior's colliders / lights / boxes, and afterLift, which sinks
// the terrain under the decks and deeper under the dry pool basins.
import { std } from './lib/common.js';
import { kit, pbr } from './lib/g5-farwest-kit.js';
import { BufferGeometry, CanvasTexture, Float32BufferAttribute, Mesh, SRGBColorSpace } from 'three';
import { aquaticInterior, AQUATIC_INT as AI } from './lib/aquatic-interior.js';
import { cv } from './lib/g5-farwest-kit.js';
import data from './data/cordova.json';

const SB = [1 / 1.9, 1 / 0.95]; // bricks085 tile 1.9 x 0.95 m (same brick as the CoRec)
// north face under the canopy: OSM steps (<0.4 m) merged into one straight wall so it reads as one elevation
const AQ = data.osm['way/128488697'].ring.filter(([x, z]) => !(x < -760.5 && x > -781 && z < -142.5));
// m: zones from the ortho roof breaks (ESRI shifted 4 m north, corrected); heights to the parapet top
const ZONES = [
  { k: 'NL', b: [-810, -146, -750, -137.5], h: 9.6 },
  { k: 'NM', b: [-810, -137.5, -760, -131.5], h: 13 },
  { k: 'NAT', b: [-810, -131.5, -760, -84], h: 20.1 },
  { k: 'S', b: [-810, -84, -768, -38], h: 14 },
  { k: 'E', b: [-768, -137.5, -750, -38], h: 7.2 },
];
function clipBox(r, x0, z0, x1, z1) {
  const cl = (pts, inside, cut) => { const o = []; for (let i = 0; i < pts.length; i++) { const a = pts[i], b = pts[(i + 1) % pts.length], ia = inside(a), ib = inside(b); if (ia) o.push(a); if (ia !== ib) o.push(cut(a, b)); } return o; };
  const atX = (x) => (a, b) => [x, a[1] + ((b[1] - a[1]) * (x - a[0])) / (b[0] - a[0])], atZ = (z) => (a, b) => [a[0] + ((b[0] - a[0]) * (z - a[1])) / (b[1] - a[1]), z];
  let o = cl(r, (p) => p[0] >= x0, atX(x0)); o = cl(o, (p) => p[0] <= x1, atX(x1)); o = cl(o, (p) => p[1] >= z0, atZ(z0)); o = cl(o, (p) => p[1] <= z1, atZ(z1));
  return o.filter((p, i) => { const q = o[(i + 1) % o.length]; return Math.hypot(p[0] - q[0], p[1] - q[1]) > 0.05; });
}
// raised brushed-aluminium letters on the brick (fl-039): transparent texture with shadowed letters
const lettersTex = (text) => { const c = cv(2048, 160), g = c.getContext('2d');
  g.font = '700 118px "Avenir Next Condensed", "Helvetica Neue", Arial Narrow, Arial, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
  const sx = Math.min(1, 1960 / g.measureText(text).width); g.translate(1024, 84); g.scale(sx, 1);
  g.fillStyle = 'rgba(30,22,20,0.7)'; g.fillText(text, 6, 10); g.fillStyle = '#7d8287'; g.fillText(text, 2, 3);
  const lg = g.createLinearGradient(0, -50, 0, 50); lg.addColorStop(0, '#f2f3f4'); lg.addColorStop(1, '#9ea3a8'); g.fillStyle = lg; g.fillText(text, 0, 0);
  const t = new CanvasTexture(c); t.colorSpace = SRGBColorSpace; t.anisotropy = 8; return t; };

export async function build() {
  const K = kit('aquatic', {
    brick: pbr('bricks085', { color: 0xd9a898, ns: 0.9 }),
    dbrick: pbr('bricks085', { color: 0x9a6a60, ns: 0.9 }), // darker brick stripes (fl-039)
    roofd: std({ color: 0x55595d, roughness: 0.6, metalness: 0.4 }), // dark standing-seam natatorium roof (ortho)
    fbrick: std({ color: 0x9a5444, roughness: 0.9 }), fglaz: std({ color: 0x5f7a92, roughness: 0.25, metalness: 0.5 }),
    louvre: std({ color: 0x9da1a4, roughness: 0.5, metalness: 0.5 }),
    rtu: std({ color: 0xb7bbbc, roughness: 0.55, metalness: 0.45 }),
    letters: std({ map: lettersTex('BOILERMAKER AQUATIC CENTER'), transparent: true, alphaTest: 0.3, roughness: 0.35, metalness: 0.6 }),
    door: std({ color: 0x6b4a3a, roughness: 0.6 }),
  });
  const { B, F } = K;
  const int = aquaticInterior();
  let voidMesh = null;
  const gt = [0.36, 0.46, 0.55]; // m: light blue-grey reflective glazing (fl-039)
  const zones = ZONES.map((z) => ({ ...z, poly: clipBox(AQ, ...z.b) })).filter((z) => z.poly.length > 2);
  const hAt = (x, z) => { const zn = zones.find((q) => K.inPoly(x, z, q.poly)); if (zn) return zn.h; return x > -752.5 ? 11.5 : 0; }; // CoRec S block east of the party wall

  // brick wall: precast base, cast-stone bands, optional punched windows (pairs) / storefront / clerestory ribbon / high window strip
  const brick = (f, y0, y1, holes = []) => { K.wall(B.brick, f, 0, y0, f.L, y1, holes, SB[0], SB[1]); };
  const band = (f, y, h = 0.3, o = 0.05) => K.blk(B.precast, f, 0, y, f.L, y + h, 0, o, 0.5, 0.5);
  const ribbon = (f, y0, y1, s0 = 1, s1 = f.L - 1, bay = 1.5) => K.curtain(f, s0, y0, s1, y1, { dep: 0.2, bay, mbuf: B.frame, mw: 0.07, md: 0.1, reveal: B.precast, blinds: 0.1, tint: gt });
  const facade = (zn, f) => {
    const h = zn.h, L = f.L, mid = f.P(L / 2, 0), north = f.n[1] < -0.6, west = f.n[0] < -0.6, south = f.n[1] > 0.6, east = f.n[0] > 0.6;
    // the interior's entrance opening (EX0..EX1 x 0..EH) on the NL north face under the canopy
    let ent = null;
    if (zn.k === 'NL' && north && L > 15) { const a = f.at(AI.EX0, AI.zf(AI.EX0)), b = f.at(AI.EX1, AI.zf(AI.EX1)); if (Math.min(a, b) > 0.25 && Math.max(a, b) < L - 0.25) ent = [Math.min(a, b), Math.max(a, b)]; }
    if (ent) { K.wall(B.precast, f, 0, 0, L, 0.7, [[ent[0], 0, ent[1], 0.7]], 0.5, 0.5); K.blk(B.precast, f, 0, 0, ent[0], 0.7, 0, 0.04, 0.5, 0.5); K.blk(B.precast, f, ent[1], 0, L, 0.7, 0, 0.04, 0.5, 0.5); }
    else { K.wall(B.precast, f, 0, 0, L, 0.7, [], 0.5, 0.5); K.blk(B.precast, f, 0, 0, L, 0.7, 0, 0.04, 0.5, 0.5); }
    if (zn.k === 'NL') {
      // m: fl-036/039: storefront groups + paired tall windows at grade (precast base panels), clerestory ribbon 5.0-6.6 above the canopy
      // m (fl-039, 35 px/m at the wall): ribbon 6.0-7.0 over a precast sill, letters 5.2-5.75 over the entrance, parapet 9.6
      const holes = [], under = mid[0] > -782 && north; // under the connector canopy
      const rib = [1.2, L - 1.2];
      if (L > 6) holes.push([rib[0], 6.0, rib[1], 7.0]);
      const gfs = [], tall = [];
      if (north && L > 8) {
        if (under) { const a = f.at(-768.1, -143.5), b = f.at(-773.7, -143.5); gfs.push([Math.min(a, b), Math.max(a, b)]); for (const x of [-762.05, -763.85]) { const c = f.at(x, -143.5); tall.push([c - 0.45, c + 0.45]); } }
        else gfs.push([1.5, L - 1.5]);
      }
      for (const [a, b] of gfs) holes.push([a, 1.0, b, 3.0]);
      for (const [a, b] of tall) holes.push([a, 0.9, b, 2.7]);
      if (ent) holes.push([ent[0], 0, ent[1], AI.EH]);
      brick(f, 0.7, h, holes);
      if (L > 6) { ribbon(f, 6.0, 7.0, rib[0], rib[1], 1.25); K.blk(B.precast, f, rib[0] - 0.1, 5.8, rib[1] + 0.1, 6.0, 0, 0.08); }
      for (const [a, b] of gfs) { K.curtain(f, a, 1.0, b, 3.0, { dep: 0.18, bay: 1.0, mbuf: B.frame, mw: 0.07, md: 0.1, reveal: B.precast, blinds: 0.1, tint: gt }); K.wall(B.precast, f, a, 0.7, b, 1.0, [], 0.5, 0.5); K.blk(B.precast, f, a - 0.1, 3.0, b + 0.1, 3.2, 0, 0.08); }
      for (const [a, b] of tall) K.win(f, a, 0.9, b, 2.7, { cols: 1, dep: 0.2, frame: B.frame, sill: { h: 0.1, o: 0.06 }, tint: gt, blinds: 0.2 });
      if (under) { const c = f.at(-775, -143.5); K.blk(B.dark, f, c - 0.25, 2.3, c + 0.25, 2.9, 0, 0.08); } // clock
      if (under && L > 15) { const a = f.at(-770.5, -143.5), b = f.at(-781.3, -143.5), s0 = Math.min(a, b), s1 = Math.max(a, b), P = f.P; B.letters.q(P(s0, 5.2, 0.06), P(s1, 5.2, 0.06), P(s1, 5.75, 0.06), P(s0, 5.75, 0.06), 1, 1, [[0, 0], [1, 0], [1, 1], [0, 1]]); }
      if (ent) { // m: main entrance at the canopy's west end (the storefront and its doors are the interior's): precast head, dark void while hidden
        K.blk(B.precast, f, ent[0] - 0.15, AI.EH, ent[1] + 0.15, AI.EH + 0.25, 0, 0.08);
        const g = new BufferGeometry(), p = [f.P(ent[0], 0, -0.05), f.P(ent[1], 0, -0.05), f.P(ent[1], AI.EH, -0.05), f.P(ent[0], AI.EH, -0.05)];
        g.setAttribute('position', new Float32BufferAttribute([...p[0], ...p[1], ...p[2], ...p[0], ...p[2], ...p[3]], 3)); g.computeVertexNormals();
        voidMesh = new Mesh(g, std({ color: 0x1f2830, roughness: 0.15, metalness: 0.5, side: 2 })); voidMesh.name = 'aquatic-entrance-void'; K.extraNear.add(voidMesh);
      }
      band(f, h - 0.6, 0.6, 0.08);
      K.quad(F.fbrick, f, 0, 0, L, h);
    } else if (zn.k === 'NM') {
      brick(f, 0.7, h); band(f, 8.5, 0.35); band(f, h - 0.6, 0.6, 0.08);
      // m: lighter brick soldier band near the top (fl-039)
      K.blk(B.precast, f, 0, h - 2.2, L, h - 1.9, 0, 0.03);
      K.quad(F.fbrick, f, 0, 0, L, h);
    } else if (zn.k === 'NAT') {
      // m: interior photos: tall mullioned windows high on one side (competition pool), leisure pool window wall at grade (west)
      const holes = [], hi = [12.2, 17.6];
      const winS = L > 12 ? [2.5, L - 2.5] : null;
      if (winS && (west || north)) holes.push([winS[0], hi[0], winS[1], hi[1]]);
      const leis = west && L > 30 ? [L * 0.45, L * 0.85] : null;
      if (leis) holes.push([leis[0], 0.7, leis[1], 7.4]);
      brick(f, 0.7, h, holes);
      if (winS && (west || north)) K.curtain(f, winS[0], hi[0], winS[1], hi[1], { dep: 0.25, bay: 1.6, rows: [14.0, 15.8], mbuf: B.frame, mw: 0.08, md: 0.12, reveal: B.precast, blinds: 0, tint: [0.28, 0.38, 0.46] });
      if (leis) { K.curtain(f, leis[0], 0.7, leis[1], 7.4, { dep: 0.25, bay: 1.7, rows: [2.9, 5.2], mbuf: B.frame, mw: 0.08, md: 0.14, reveal: B.precast, blinds: 0, tint: [0.3, 0.42, 0.5] }); K.blk(B.precast, f, leis[0] - 0.2, 7.4, leis[1] + 0.2, 7.8, 0, 0.12); }
      band(f, 3.6, 0.3); band(f, 11.4, 0.4); band(f, h - 0.8, 0.8, 0.1);
      if (!west && !north) for (let s = 4; s < L - 3; s += 8) K.blk(B.brick, f, s - 0.5, 0.7, s + 0.5, h - 0.8, 0, 0.25, SB[0], SB[1]); // pilasters
      K.quad(F.fbrick, f, 0, 0, L, h);
    } else if (zn.k === 'S') {
      // g: support block: punched windows in pairs, service doors, cast-stone bands
      const holes = [], wins = [];
      if (L > 10) { const n = Math.floor((L - 4) / 7); for (let i = 0; i < n; i++) { const c = 2 + (L - 4) * (i + 0.5) / n; holes.push([c - 0.8, 1.2, c + 0.8, 3.4], [c - 0.8, 7.6, c + 0.8, 10.4]); wins.push(c); } }
      brick(f, 0.7, h, holes);
      for (const c of wins) for (const [y0, y1] of [[1.2, 3.4], [7.6, 10.4]]) K.win(f, c - 0.8, y0, c + 0.8, y1, { cols: 2, dep: 0.22, frame: B.frame, sill: { h: 0.12, o: 0.08 }, tint: gt, blinds: 0.3 });
      band(f, 4.4, 0.3); band(f, 11.2, 0.35); band(f, h - 0.6, 0.6, 0.08);
      if (south) { K.blk(B.door, f, L * 0.5 - 1, 0, L * 0.5 + 1, 2.3, 0, 0.06); K.blk(B.precast, f, L * 0.5 - 1.3, 2.3, L * 0.5 + 1.3, 2.6, 0, 0.1); }
      K.quad(F.fbrick, f, 0, 0, L, h);
    } else { // E: service strip
      brick(f, 0.7, h); band(f, h - 0.5, 0.5, 0.08);
      if (L > 8) { K.blk(B.louvre, f, L / 2 - 1.5, 2.6, L / 2 + 1.5, 4.4, 0, 0.05); K.blk(B.door, f, L / 2 + 2, 0, L / 2 + 3.8, 2.3, 0, 0.06); }
      K.quad(F.fbrick, f, 0, 0, L, h);
    }
    void east;
  };
  const stepWall = (zn, f, hn) => { K.wall(B.brick, f, 0, hn - 0.2, f.L, zn.h, [], SB[0], SB[1]); K.blk(B.precast, f, 0, zn.h - 0.6, f.L, zn.h, 0, 0.08);
    if (zn.k === 'NM') for (const y of [zn.h - 2.7, zn.h - 2.0, zn.h - 1.3]) K.blk(B.dbrick, f, 0, y, f.L, y + 0.3, 0, 0.015, SB[0], SB[1]); /* m: dark brick stripes under the light coping (fl-039) */
    if (zn.k === 'NAT' && f.L > 12 && f.n[1] < -0.6) { K.wall(B.brick, f, 0, hn, f.L, hn, []); } K.quad(F.fbrick, f, 0, hn, f.L, zn.h); };
  for (const zn of zones) {
    for (const f of K.ringFaces(zn.poly, 0.05)) {
      const pr = f.P(f.L / 2, 0, 0.35), hn = hAt(pr[0], pr[2]);
      if (hn >= zn.h) continue;
      if (hn > 0) {
        stepWall(zn, f, hn);
        // m: natatorium north face above the 13 m tier: the high window strip continues (interior photo: daylight from the north)
        if (zn.k === 'NAT' && f.n[1] < -0.6 && f.L > 12) K.curtain(f, 2.5, 14.0, f.L - 2.5, 17.6, { dep: 0, bay: 1.6, rows: [15.8], mbuf: B.frame, mw: 0.08, md: 0.12, reveal: false, blinds: 0, tint: [0.28, 0.38, 0.46] });
        continue;
      }
      facade(zn, f);
    }
    K.flatRoof(zn.poly, zn.h - (zn.k === 'NAT' ? 1.0 : 0.8), { ph: zn.k === 'NAT' ? 1.0 : 0.8, t: 0.3, roof: zn.k === 'NAT' ? 'roofd' : 'membrane' });
  }
  // rooftop plant (ortho: RTUs along the east strip and on the south block), natatorium dehumidification units
  for (const [x, z, w, d, hh, y] of [[-759, -122, 3.2, 2.2, 1.6, 7.2], [-759, -108, 3.2, 2.2, 1.6, 7.2], [-759, -94, 3.2, 2.2, 1.6, 7.2], [-759, -78, 3.2, 2.2, 1.6, 7.2], [-759, -64, 3.2, 2.2, 1.6, 7.2], [-759, -51, 3.2, 2.2, 1.6, 7.2], [-790, -62, 4.5, 2.6, 1.9, 14], [-778, -52, 3.4, 2.2, 1.6, 14], [-772, -112, 5.5, 3.0, 2.2, 20.1]]) {
    K.box(B.rtu, x - w / 2, y, z - d / 2, x + w / 2, y + hh, z + d / 2, 0.5); K.box(B.frame, x - w / 2 + 0.3, y + hh, z - d / 2 + 0.3, x - w / 2 + 1.1, y + hh + 0.15, z + d / 2 - 0.3, 0.5); K.box(F.rtu, x - w / 2, y, z - d / 2, x + w / 2, y + hh, z + d / 2, 0.5);
    K.cyl(B.steel, x + w / 2 - 0.5, z, 0.35, y + hh, y + hh + 0.5, 8);
  }
  // natatorium roof: standing-seam ribs (ortho: fine N-S lines)
  { const nat = zones.find((z) => z.k === 'NAT'); if (nat) { const xs = nat.poly.map((p) => p[0]), zs = nat.poly.map((p) => p[1]), x0 = Math.min(...xs) + 0.5, x1 = Math.max(...xs) - 0.5, z0 = Math.min(...zs) + 0.5, z1 = Math.max(...zs) - 0.5;
    for (let x = x0 + 0.6; x < x1; x += 0.6) K.box(B.coping, x - 0.025, 19.12, z0, x + 0.025, 19.17, z1, 0.5); } }
  // m: the Aquatic Center's own white entrance canopy over the doors (fl-039: thin white slab, upturned front, slender posts)
  { const x0 = -786.2, x1 = -775.4, zI = -143.6, zO = -149.0, y0 = 3.95, y1 = 4.2;
    K.box(B.white, x0, y0, zO, x1, y1, zI, 0.5); K.box(B.white, x0, y1, zO - 0.05, x1, y1 + 0.35, zO + 0.12, 0.5); K.box(B.white, x0 + 0.1, y0 - 0.02, zO + 0.1, x1 - 0.1, y0, zI - 0.1, 0.5);
    for (const x of [x0 + 0.4, (x0 + x1) / 2, x1 - 0.4]) K.cyl(B.white, x, zO + 0.35, 0.11, 0, y0, 10);
    K.box(F.white, x0, y0, zO, x1, y1 + 0.35, zI, 0.5); }
  // site: plantings along the west face, bike racks (OSM bicycle_parking (-800,-143))
  for (let z = -136; z < -48; z += 2.4) if (!(z > -104 && z < -80)) K.shrubs([[-807.6 + (K.R() - 0.5) * 0.4, z]], 0.6, 0.8);
  for (let x = -805; x <= -795; x += 1.0) K.rack(x, -144.6, 0);

  // shell colliders: every zone minus the interior's rooms (hall, lobby + partition strip), cut on one grid and merged into
  // runs; the rooms get roof slabs from their ceiling to the zone top (proxyFrom 0 keeps the far silhouette closed)
  const HOL = [[AI.HX0, AI.HZ0, AI.HX1, AI.ZS, AI.CH1], [AI.HX0, AI.ZS, AI.HX1, AI.HZ1, AI.CH2], [AI.LX0, -146, AI.LX1, AI.HZ0, AI.CL]];
  const solids = [];
  {
    const xs = [...new Set([...ZONES.flatMap((z) => [z.b[0], z.b[2]]), ...HOL.flatMap((h) => [h[0], h[2]])])].sort((a, b) => a - b);
    const zs = [...new Set([...ZONES.flatMap((z) => [z.b[1], z.b[3]]), ...HOL.flatMap((h) => [h[1], h[3]])])].sort((a, b) => a - b);
    const holAt = (x, z) => HOL.findIndex((h) => x > h[0] && x < h[2] && z > h[1] && z < h[3]);
    zones.forEach((zn, zi) => {
      const [bx0, bz0, bx1, bz1] = zn.b;
      for (let j = 0; j + 1 < zs.length; j++) {
        const za = zs[j], zb = zs[j + 1]; if (za < bz0 || zb > bz1) continue;
        let run = null;
        const flush = (x1) => { if (!run) return; const poly = clipBox(zn.poly, run.x0, za, x1, zb); if (poly.length > 2) solids.push(run.k < 0 ? { poly, topY: zn.k === 'E' ? zn.h - 0.9 : zn.h } : /* aquatic: E-zone shell top at its drawn roof deck (rect audit 04:33Z), not the thin parapet */ { poly, baseY: HOL[run.k][4], topY: zn.h, proxyFrom: 0, noNav: true }); run = null; };
        for (let i = 0; i + 1 < xs.length; i++) {
          const xa = xs[i], xb = xs[i + 1]; if (xa < bx0 || xb > bx1) { flush(xa); continue; }
          const cx = (xa + xb) / 2, cz = (za + zb) / 2;
          if (zones.slice(0, zi).some((q) => cx > q.b[0] && cx < q.b[2] && cz > q.b[1] && cz < q.b[3])) { flush(xa); continue; } // an earlier zone owns the overlap
          const k = holAt(cx, cz);
          if (run && run.k !== k) flush(xa);
          if (!run) run = { x0: xa, k };
        }
        flush(Math.min(bx1, xs[xs.length - 1]));
      }
    });
    // the lobby's brick north wall (zf .. zf + WO) beside and over the entrance opening
    const strip = (xa, xb, y0) => solids.push({ poly: [[xa, AI.zf(xa)], [xb, AI.zf(xb)], [xb, AI.zf(xb) + AI.WO], [xa, AI.zf(xa) + AI.WO]], ...(y0 ? { baseY: y0, proxyFrom: 0, noNav: true } : {}), topY: 9.6 });
    strip(AI.LX0, AI.EX0, 0); strip(AI.EX1, AI.LX1, 0); strip(AI.EX0, AI.EX1, AI.EH);
    solids.push(...int.solids);
  }
  const out = K.finish({ solids, centre: [-778, -92], trees: [], stats: {} });
  Object.assign(out, { boxes: int.boxes, interiorBoxes: int.interiorBoxes, lights: int.lights, navOpen: int.navOpen, interior: int.interior, noGrass: int.noGrass });
  out.update = () => { int.update(); if (voidMesh) voidMesh.visible = !int.isShown(); };
  // terrain sunk under the hall / lobby decks, and deeper under the dry basins (their floors are at -1.94; 2 m terrain grid)
  out.afterLift = ({ terrain: T, baseY }) => {
    if (!T.flattenPoly) return;
    for (const p of int.pads) T.flattenPoly(p, baseY - 0.6, 0.25);
    for (const p of int.pits) T.flattenPoly(p, baseY - 2.7, 0.25);
  };
  out.replaces = ['way/128488697'];
  out.view = { x: -840, z: -165, yaw: Math.atan2(-(-778 + 840), -(-110 + 165)) };
  return out;
}
