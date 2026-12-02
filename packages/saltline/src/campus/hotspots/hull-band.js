// Bob and Trudy Hull "All-American" Marching Band Complex (OSM way/1167600633, 2021) + Hull Field, the band's asphalt practice
// field (way/301911804), with the RecWell outdoor tennis courts (way/1034030160-163, 551306779, 1034030159) and sand volleyball
// (way/551306777, 1034030164, relation/13836911) north of it and the small brick service building (way/301911805) to the SW.
// build(G, zone) -> { id, group, solids, clear, view, replaces, update, stats }.
// References (raw, data/raw/alt-fields-corec/web/hull, see docs/alt/fields-corec.md): Purdue Bands drone photo of the band on Hull
// Field (001.jpg: the field markings, the band building, tennis courts, director towers, TREC), close photo of the band building
// (003.jpg: ribbed grey metal panels, light-grey band, roll-up door with yellow bollards, white double doors), ESRI ortho, OSM.
//   * band building: a tall metal box, medium-grey vertical ribbed panels, a light-grey band at about 4.5 m and a light coping band,
//     white roof; the AAMB emblem on the west face (m: drone photo), roll-up door + white double doors (003, m: 2.1 m doors);
//   * Hull Field: dark asphalt, white 5-yard lines across the whole width, 1-yard ticks on the hash rows and along the sidelines,
//     10..50..10 numbers on both sides (north row upside down), direction arrows, an old-gold Purdue "P" at midfield and two
//     white B1G logos (m: positions from the drone photo); three scaffold director towers on the south side, the centre one yellow-topped;
//   * tennis: green courts in a dark-green fenced block with dark windscreens, nets, light poles; sand volleyball with nets.
// m: measured (OSM rings, drone photo ratios, 003 door scale); g: guessed (building height between LiDAR and photo, east face).
import { kit, cv } from './lib/g5-farwest-kit.js';
import { std, tex } from './lib/common.js';
import { ribMat } from './lib/alt-fields-corec-metal.js';
import * as SP from './lib/alt-fields-corec-sports.js';
import { CanvasTexture, SRGBColorSpace } from 'three';
import data from './data/corec-west.json';

const PO = (n) => ({ polygonOffset: true, polygonOffsetFactor: -n, polygonOffsetUnits: -n });
const PS = [1 / 1.2, 1 / 1.2];
const YD = 0.9144;
const C = [-921.2, -67.3]; // m: field centre (ESRI ortho: 50-yard line, hash rows and sidelines), long axis E-W
const HULL_H = 12.0; // g: between the photo (light band at 4.5 m on a much taller wall) and LiDAR (14.5 incl. roof units)

const canvasTex = (w, h, draw) => { const c = cv(w, h), g = c.getContext('2d'); draw(g, w, h); const t = new CanvasTexture(c); t.colorSpace = SRGBColorSpace; t.anisotropy = 8; return t; };
// field numbers atlas: "10" "20" "30" "40" "50" in five cells, digits spread apart so the yard line runs between them
const numTex = () => canvasTex(2560, 256, (g) => { // cells 512 x 256 = 4 x 2 m on the field: digits ~1.1 x 1.8 m
  g.fillStyle = '#ffffff'; g.font = '700 250px "Helvetica Neue", Arial, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
  for (let i = 0; i < 5; i++) { const cx = i * 512 + 256; g.fillText(String(i + 1), cx - 92, 138); g.fillText('0', cx + 92, 138); }
});
// Purdue motion "P": old gold, black outline (drone photo)
const pTex = () => canvasTex(1024, 720, (g) => {
  g.font = 'italic 900 760px "Arial Black", "Helvetica Neue", Arial, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
  g.lineJoin = 'miter'; g.lineWidth = 44; g.strokeStyle = '#141414'; g.strokeText('P', 512, 390);
  g.fillStyle = '#c9ab72'; g.fillText('P', 512, 390);
});
const b1gTex = () => canvasTex(1024, 360, (g) => {
  g.font = '900 330px "Arial Black", "Helvetica Neue", Arial, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
  g.fillStyle = '#f4f4f0'; g.fillText('B1G', 512, 190);
});
// All-American Marching Band emblem (drone photo: gold disc, black ring lettering, US-flag stripes) - drawn, not the official artwork
const embTex = () => canvasTex(1024, 400, (g) => {
  g.clearRect(0, 0, 1024, 400);
  g.fillStyle = '#d4b46a'; g.font = '900 130px "Arial Black", "Helvetica Neue", Arial, sans-serif'; g.textAlign = 'left'; g.textBaseline = 'alphabetic'; g.fillText('PURDUE', 40, 180, 700); const tw = Math.min(700, g.measureText('PURDUE').width);
  g.strokeStyle = '#d4b46a'; g.lineWidth = 16; g.lineCap = 'round'; g.beginPath(); g.moveTo(20, 270); g.quadraticCurveTo(420, 175, 1000, 235); g.stroke();
  const sx = Math.min(40 + tw + 36, 1024 - 222), sy = 40, sw = 210, sh = 300, path = () => { g.beginPath(); g.moveTo(sx, sy); g.lineTo(sx + sw, sy); g.lineTo(sx + sw, sy + sh * 0.55); g.quadraticCurveTo(sx + sw, sy + sh * 0.9, sx + sw / 2, sy + sh); g.quadraticCurveTo(sx, sy + sh * 0.9, sx, sy + sh * 0.55); g.closePath(); };
  g.save(); path(); g.fillStyle = '#f4f4f2'; g.fill(); g.clip(); for (let k = 0; k < 7; k++) { g.fillStyle = '#c0282e'; g.fillRect(sx + 6 + k * 30, sy + 90, 15, sh); }
  g.fillStyle = '#233a7a'; g.fillRect(sx, sy, sw, 90); g.fillStyle = '#ffffff'; for (let k = 0; k < 9; k++) { g.beginPath(); g.arc(sx + 20 + (k % 5) * 42 + (k > 4 ? 21 : 0), sy + 25 + (k > 4 ? 35 : 0), 7, 0, Math.PI * 2); g.fill(); }
  g.restore(); g.strokeStyle = '#d4b46a'; g.lineWidth = 10; path(); g.stroke();
  g.fillStyle = '#e8e8e4'; g.font = '700 44px "Helvetica Neue", Arial, sans-serif'; g.fillText('ALL-AMERICAN MARCHING BAND', 40, 330, sx - 70);
});

// site: Hull Field + band building + courts (L-shaped, keeps clear of TREC to the NE); terrain there varies ~1 m, flattened to one base
const SITE = [[-984, -175], [-889, -175], [-889, -97.5], [-851, -97.5], [-851, -33], [-984, -33]];

export async function build(G = {}) {
  const { baseY } = SP.site(G, SITE, 8);
  const K = kit('hull-band', {
    ...SP.sportsMats(),
    hpanel: ribMat(0x63676c, { rough: 0.5, metal: 0.35 }), // m: charcoal-grey ribbed panels (003 in shade, drone photo)
    hband: ribMat(0xc9cccd, { rough: 0.5, metal: 0.3 }), // light-grey band
    hroof: std({ color: 0xe4e5e2, roughness: 0.8 }),
    trim: std({ color: 0xf0f0ec, roughness: 0.5, metalness: 0.3 }),
    odoor: std({ color: 0x8c9094, roughness: 0.5, metalness: 0.4 }),
    fasph: std({ map: tex('walk/asphalt-albedo.jpg'), color: 0x9ba1aa, roughness: 0.95, ...PO(2) }),
    fnum: std({ map: numTex(), transparent: true, alphaTest: 0.4, roughness: 0.8, ...PO(5) }),
    plogo: std({ map: pTex(), transparent: true, alphaTest: 0.4, roughness: 0.8, ...PO(5) }),
    b1g: std({ map: b1gTex(), transparent: true, alphaTest: 0.4, roughness: 0.8, ...PO(5) }),
    emb: std({ map: embTex(), transparent: true, alphaTest: 0.3, roughness: 0.6 }),
    ctg: std({ color: 0x3b5e45, roughness: 0.85, ...PO(2) }), // tennis outer surface (dark green)
    ctp: std({ color: 0x5f9a58, roughness: 0.85, ...PO(3) }), // tennis playing surface (green)
    sand: std({ color: 0xd6c29a, roughness: 1, ...PO(1) }),
    tape: std({ color: 0x2d5db8, roughness: 0.8, ...PO(4) }),
    brick2: std({ color: 0x8f4a3a, roughness: 0.9 }),
    scaf: std({ color: 0x6f7378, roughness: 0.5, metalness: 0.6 }),
    deck: std({ color: 0x4c5055, roughness: 0.7, metalness: 0.4 }),
    ytop: std({ color: 0xe8be22, roughness: 0.6 }),
    hconc: std({ map: tex('hifi/cordova/walk-c.jpg'), color: 0xd6d6d2, roughness: 0.95, ...PO(1) }),
    tmesh: std({ color: 0x3c4146, roughness: 0.6, metalness: 0.3, transparent: true, opacity: 0.82 }), // tower cladding: dark perforated panels (drone photo)
  });
  const { B, F } = K;
  const X = (u) => C[0] + u, Zc = (v) => C[1] + v;
  const gq = (buf, x0, z0, x1, z1, y, uv) => buf.q([x0, y, z1], [x1, y, z1], [x1, y, z0], [x0, y, z0], 1, 1, uv); // ground quad, uv: SW SE NE NW

  // ================= Hull Field (asphalt practice field) =================
  const FR = data.osm['way/301911804'].ring.slice(0, -1);
  SP.fill(B.fasph, FR, 0.03, 0.12); K.fillPoly(F.fasph, FR, 0.03, 0.12);
  const SL = 24.38, LW = 0.1, y = 0.05; // sideline half-width (53 1/3 yd), line width
  const L = (pts) => SP.line(B.line, pts, LW, y);
  L([[X(-52), Zc(-SL)], [X(52), Zc(-SL)]]); L([[X(-52), Zc(SL)], [X(52), Zc(SL)]]);
  for (let yd = -50; yd <= 50; yd += 5) L([[X(yd * YD), Zc(-SL)], [X(yd * YD), Zc(SL)]]);
  for (let yd = -49; yd <= 49; yd++) { if (yd % 5 === 0) continue; const x = X(yd * YD);
    for (const v of [-6.1, 6.1]) L([[x, Zc(v - 0.3)], [x, Zc(v + 0.3)]]); // hash marks (college, 40 ft apart: m drone photo)
    for (const v of [-SL + 0.3, SL - 0.9]) L([[x, Zc(v)], [x, Zc(v + 0.6)]]); } // sideline ticks
  // numbers: centre 7.3 m in from each sideline, 1.83 m tall, 2.7 m wide; arrows toward the nearer goal
  for (let k = -4; k <= 4; k++) { const n = 5 - Math.abs(k), x = X(k * 10 * YD), u0 = (n - 1) / 5, u1 = n / 5, hw = 2.0, hh = 1.0;
    for (const side of [1, -1]) { const zc = Zc(side * (SL - 7.3)), z0 = zc - hh, z1 = zc + hh;
      if (side === 1) gq(B.fnum, x - hw, z0, x + hw, z1, 0.055, [[u0, 0], [u1, 0], [u1, 1], [u0, 1]]);
      else B.fnum.q([x + hw, 0.055, z0], [x - hw, 0.055, z0], [x - hw, 0.055, z1], [x + hw, 0.055, z1], 1, 1, [[u0, 0], [u1, 0], [u1, 1], [u0, 1]]);
      if (k !== 0) { const dir = -Math.sign(k), xa = x + dir * (hw - 0.1), zt = zc - side * 0.55; B.line.tri([xa + dir * 0.6, 0.055, zt], [xa, 0.055, zt - 0.3], [xa, 0.055, zt + 0.3], [0, 0], [1, 0], [0, 1]); } } }
  // midfield P (m: ESRI ortho ~19 x 10.5 m) and two B1G logos (m: north one upside down at the west 25, south one at the east 25)
  gq(B.plogo, X(-9.5), Zc(-5.25), X(9.5), Zc(5.25), 0.056, [[0, 0], [1, 0], [1, 1], [0, 1]]);
  gq(B.b1g, X(19.5), Zc(10.1), X(26.3), Zc(12.6), 0.056, [[0, 0], [1, 0], [1, 1], [0, 1]]);
  B.b1g.q([X(-19.4), 0.056, Zc(-12.7)], [X(-26.2), 0.056, Zc(-12.7)], [X(-26.2), 0.056, Zc(-10.2)], [X(-19.4), 0.056, Zc(-10.2)], 1, 1, [[0, 0], [1, 0], [1, 1], [0, 1]]);
  // concrete walk around the asphalt (drone photo: light border on the west and north)
  for (const [x0, z0, x1, z1] of [[-982.5, -97.6, -865.6, -92.2], [-983.5, -97.6, -977.8, -39.3], [-965.5, -39.3, -962.5, -33]]) { SP.fill(B.hconc, [[x0, z0], [x1, z0], [x1, z1], [x0, z1]], 0.025); K.fillPoly(F.hconc, [[x0, z0], [x1, z0], [x1, z1], [x0, z1]], 0.025, 0.5); }
  // director towers (m: ESRI ortho pads 22.7 m apart, 6 m south of the asphalt; drone photo: frames clad in dark perforated panels,
  // open railed decks, the centre one under a yellow roof) + the podium scaffold on the north side by the tennis fence
  const solids = [];
  for (const [u, top, yel, czz, hh] of [[-22.7, 6.5, false, -33.5, 1.4], [0, 7.5, true, -33.5, 1.4], [22.7, 6.5, false, -33.5, 1.4], [-0.6, 4.2, false, -97.6, 1.2]]) {
    const cx = X(u), cz = czz, h = hh, north = czz < -60, x0 = cx - h, x1 = cx + h, z0 = cz - h, z1 = cz + h;
    for (const [px, pz] of [[x0, z0], [x1, z0], [x1, z1], [x0, z1]]) K.box(B.scaf, px - 0.05, 0, pz - 0.05, px + 0.05, top + 1.1, pz + 0.05, 0.5);
    for (let yy = 1.0; yy < top; yy += 1.6) { K.box(B.scaf, x0, yy, z0 - 0.03, x1, yy + 0.06, z0 + 0.03, 0.5); K.box(B.scaf, x0, yy, z1 - 0.03, x1, yy + 0.06, z1 + 0.03, 0.5); K.box(B.scaf, x0 - 0.03, yy, z0, x0 + 0.03, yy + 0.06, z1, 0.5); K.box(B.scaf, x1 - 0.03, yy, z0, x1 + 0.03, yy + 0.06, z1, 0.5);
      B.scaf.q([x0, yy, z1], [x1, yy + 1.6, z1], [x1, yy + 1.66, z1], [x0, yy + 0.06, z1], 1, 1); B.scaf.q([x0, yy, z0], [x1, yy + 1.6, z0], [x1, yy + 1.66, z0], [x0, yy + 0.06, z0], 1, 1); }
    K.box(B.deck, x0 - 0.3, top, z0 - 0.3, x1 + 0.3, top + 0.12, z1 + 0.3, 0.5);
    for (const yy of [top + 0.55, top + 1.05]) { K.box(B.scaf, x0 - 0.3, yy, z0 - 0.33, x1 + 0.3, yy + 0.05, z0 - 0.27, 0.5); K.box(B.scaf, x0 - 0.3, yy, z1 + 0.27, x1 + 0.3, yy + 0.05, z1 + 0.33, 0.5); K.box(B.scaf, x0 - 0.33, yy, z0 - 0.3, x0 - 0.27, yy + 0.05, z1 + 0.3, 0.5); K.box(B.scaf, x1 + 0.27, yy, z0 - 0.3, x1 + 0.33, yy + 0.05, z1 + 0.3, 0.5); }
    if (yel) { K.box(B.ytop, x0 - 0.35, top + 2.3, z0 - 0.35, x1 + 0.35, top + 2.5, z1 + 0.35, 0.5); for (const [px, pz] of [[x0, z0], [x1, z0], [x1, z1], [x0, z1]]) K.box(B.scaf, px - 0.04, top + 1.1, pz - 0.04, px + 0.04, top + 2.3, pz + 0.04, 0.5); K.box(F.ytop, x0, top, z0, x1, top + 2.5, z1, 0.5); }
    K.box(F.scaf, x0, 0, z0, x1, top + 1.1, z1, 0.5);
    if (!north) { for (const [a, b] of [[[x0, z0], [x1, z0]], [[x1, z0], [x1, z1]], [[x1, z1], [x0, z1]], [[x0, z1], [x0, z0]]]) B.tmesh.q([a[0], 0.5, a[1]], [b[0], 0.5, b[1]], [b[0], top, b[1]], [a[0], top, a[1]], 1, 1);
      SP.fill(B.hconc, [[x0 - 1.1, z0 - 1.1], [x1 + 1.1, z0 - 1.1], [x1 + 1.1, z1 + 1.1], [x0 - 1.1, z1 + 1.1]], 0.05); }
    // stair flight up the back (south)
    for (let s = 0; s < 8; s++) { const yy = (top * (s + 1)) / 8, zz = z1 + 0.2 + (8 - s) * 0.35; K.box(B.deck, x0 + 0.2, yy - 0.05, zz, x0 + 1.2, yy, zz + 0.3, 0.5); }
    solids.push({ poly: [[x0 - 0.3, z0 - 0.3], [x1 + 0.3, z0 - 0.3], [x1 + 0.3, z1 + 0.3], [x0 - 0.3, z1 + 0.3]], topY: top + 0.12 });
  }
  // band equipment trailer at the NW corner (drone photo: brown box, white roof; ortho x -973..-965)
  K.box(B.wood, -973.2, 0.45, -96.6, -965.2, 3.1, -93.4, 1); K.box(B.hroof, -973.3, 3.1, -96.7, -965.1, 3.2, -93.3, 1); K.box(B.dark, -972.4, 0, -96.2, -971.8, 0.6, -93.8, 0.5); K.box(B.dark, -967.0, 0, -96.2, -966.4, 0.6, -93.8, 0.5);
  solids.push({ poly: [[-973.3, -96.7], [-965.1, -96.7], [-965.1, -93.3], [-973.3, -93.3]], topY: 3.2 });
  // fence along the east edge (drone photo: chain link from the band building to the south walk) + light poles
  SP.chainLink(K, [[-864.6, -76.5], [-864.6, -40.0]], 2.4, { black: false, post: 3 });
  for (const [x, z] of [[-866.0, -72.0], [-866.0, -45.0]]) { K.cyl(B.galv, x, z, 0.14, 0, 11, 8); K.box(B.galv, x - 0.9, 10.6, z - 0.15, x + 0.4, 11.0, z + 0.15, 0.5); K.box(B.lamp, x - 0.85, 10.5, z - 0.12, x + 0.35, 10.6, z + 0.12, 0.5); }

  // ================= band building =================
  const HR = data.osm['way/1167600633'].ring.slice(0, -1);
  const hb = HR.filter(([x, z], i) => true);
  for (const f of K.ringFaces(hb, 0.3)) {
    const Lf = f.L, west = f.n[0] < -0.6, south = f.n[1] > 0.6, north = f.n[1] < -0.6, holes = [];
    const doors = [], rolls = [];
    if (west && Lf > 10) { rolls.push([Lf * 0.55, Lf * 0.55 + 4.2, 2.8]); doors.push(Lf * 0.55 + 6.1); doors.push(Lf * 0.15); } // m: 003 (4.2 x 2.8 roll-up, double doors 6 m to its right)
    else if (south && Lf > 8) { doors.push(Lf * 0.3); rolls.push([Lf * 0.55, Lf * 0.55 + 4.2, 3.6]); }
    else if (north && Lf > 8) doors.push(Lf * 0.5 - 0.9);
    else if (Lf > 10) doors.push(Lf * 0.4);
    for (const s of doors) holes.push([s, 0, s + 1.8, 2.15]);
    for (const [a, b, h] of rolls) holes.push([a, 0, b, h]);
    K.wall(B.hpanel, f, 0, 0, Lf, 4.3, holes, PS[0], PS[1]);
    K.wall(B.hband, f, 0, 4.3, Lf, 5.05, [], PS[0], PS[1]);
    K.wall(B.hpanel, f, 0, 5.05, Lf, HULL_H, [], PS[0], PS[1]);
    K.blk(B.trim, f, 0, HULL_H - 0.12, Lf, HULL_H + 0.06, -0.02, 0.05);
    K.blk(B.conc, f, 0, -0.1, Lf, 0.15, -0.02, 0.06);
    for (const s of doors) { K.blk(B.trim, f, s - 0.1, 0, s + 1.9, 2.25, -0.1, 0.04); K.blk(B.trim, f, s, 0, s + 1.8, 2.15, -0.12, -0.09); K.quad(B.glass, f, s + 0.2, 0.95, s + 0.75, 2.0, -0.085); K.quad(B.glass, f, s + 1.05, 0.95, s + 1.6, 2.0, -0.085); K.blk(B.odoor, f, s + 1.9, 2.35, s + 2.2, 2.6, 0, 0.12); }
    for (const [a, b, h] of rolls) { K.quad(B.odoor, f, a, 0, b, h, -0.15); for (let yy = 0.25; yy < h; yy += 0.25) K.blk(B.odoor, f, a, yy, b, yy + 0.03, -0.15, -0.12); K.blk(B.hpanel, f, a - 0.1, h, b + 0.1, h + 0.12, 0, 0.05); for (const s of [a - 0.35, b + 0.25]) { const p = f.P(s + 0.05, 0, 0.35); K.cyl(B.ytop, p[0], p[2], 0.11, 0, 1.15, 8); } }
    // emblem on the south face toward the field, at its west end, sitting across the light band (drone photo)
    if (south && Lf > 8) { const P = f.P, wEnd = P(0, 0, 0)[0] < P(Lf, 0, 0)[0], w = 7.4, s0 = wEnd ? 0.9 : Lf - 0.9 - w, s1 = s0 + w; B.emb.q(P(s0, 3.0, 0.06), P(s1, 3.0, 0.06), P(s1, 5.9, 0.06), P(s0, 5.9, 0.06), 1, 1, [[0, 0], [1, 0], [1, 1], [0, 1]]); }
    // wall packs
    if (Lf > 8) for (const s of [Lf * 0.25, Lf * 0.75]) K.blk(B.odoor, f, s - 0.2, 3.3, s + 0.2, 3.6, 0, 0.18);
    K.quad(F.hpanel, f, 0, 0, Lf, HULL_H, 0, PS[0], PS[1]);
  }
  K.flatRoof(hb, HULL_H - 0.7, { ph: 0.7, t: 0.25, roof: 'hroof' }); K.fillPoly(F.hroof, hb, HULL_H, 0.5);
  for (const [x, z] of [[-862, -90], [-859, -84]]) { K.box(B.steel, x - 1.6, HULL_H - 0.7, z - 1.1, x + 1.6, HULL_H + 0.9, z + 1.1, 0.5); }
  solids.push({ poly: hb, topY: HULL_H });
  // concrete apron + parking pad east of the field (drone photo)
  SP.fill(B.conc, [[-868.1, -77.4], [-853.9, -77.4], [-853.9, -72.0], [-868.1, -72.0]], 0.03);

  // ================= small brick service building (way/301911805) =================
  { const r = (data.osm['way/301911805']?.ring ?? [[-970, -39.5], [-958, -39.5], [-958, -32.5], [-970, -32.5], [-970, -39.5]]).slice(0, -1), h = 3.6;
    for (const f of K.ringFaces(r, 0.3)) { K.wall(B.brick2, f, 0, 0, f.L, h, f.L > 8 && f.n[1] < -0.6 ? [[f.L / 2 - 0.5, 0, f.L / 2 + 0.5, 2.1]] : [], 1, 1); K.blk(B.coping, f, 0, h - 0.15, f.L, h + 0.1, -0.02, 0.06); K.quad(F.brick2, f, 0, 0, f.L, h); }
    K.flatRoof(r, h - 0.4, { ph: 0.4, t: 0.2, roof: 'dark' }); K.fillPoly(F.dark, r, h, 0.5);
    const xs = r.map((p) => p[0]), zs = r.map((p) => p[1]), cx = (Math.min(...xs) + Math.max(...xs)) / 2, cz = (Math.min(...zs) + Math.max(...zs)) / 2;
    K.cyl(B.steel, cx + 2, cz, 0.6, h - 0.4, h + 0.5, 10); K.box(B.lampglass, cx - 3, h - 0.4, cz - 0.6, cx - 2, h - 0.2, cz + 0.4, 0.5);
    solids.push({ poly: r, topY: h }); }

  // ================= RecWell outdoor tennis (6 courts) + sand volleyball =================
  const courts = ['way/1034030160', 'way/1034030161', 'way/1034030162', 'way/1034030163', 'way/1034030159', 'way/551306779'].map((id) => data.osm[id]?.ring).filter(Boolean);
  const blocks = [[-962.2, -135.3, -895.9, -98.9], [-929.0, -172.0, -896.0, -135.3]]; // fenced blocks (m: 6.4 m run-back, 3.7 m side)
  for (const [x0, z0, x1, z1] of blocks) {
    gq(B.ctg, x0, z0, x1, z1, 0.03, [[0, 0], [1, 0], [1, 1], [0, 1]]); gq(F.ctg, x0, z0, x1, z1, 0.03, [[0, 0], [1, 0], [1, 1], [0, 1]]);
    const ring = [[x0, z0], [x1, z0], [x1, z1], [x0, z1], [x0, z0]];
    SP.chainLink(K, ring, 3.0, { black: true, post: 3 });
    SP.windscreen(K, ring, 2.4, { buf: B.wind });
  }
  for (const r of courts) {
    const xs = r.map((p) => p[0]), zs = r.map((p) => p[1]), cx = (Math.min(...xs) + Math.max(...xs)) / 2, cz = (Math.min(...zs) + Math.max(...zs)) / 2;
    gq(B.ctp, cx - 6.2, cz - 13.2, cx + 6.2, cz + 13.2, 0.035, [[0, 0], [1, 0], [1, 1], [0, 1]]);
    SP.tennis(K, [cx, cz], [0, 1], { y: 0.045 });
  }
  for (const [x, z] of [[-929.0, -98.9], [-962.2, -117], [-895.9, -117], [-929.0, -135.3], [-912.5, -172.0]]) { K.cyl(B.galv, x, z, 0.13, 0, 10, 8); K.box(B.galv, x - 0.5, 9.7, z - 0.5, x + 0.5, 9.9, z + 0.5, 0.5); K.box(B.lamp, x - 0.45, 9.6, z - 0.45, x + 0.45, 9.7, z + 0.45, 0.5); }
  // sand volleyball (sand area relation/13836911, courts way/551306777, 1034030164)
  { const sa = [[-980.5, -143.5], [-963.2, -143.5], [-963.2, -98.6], [-980.5, -98.6]];
    SP.fill(B.sand, sa, 0.06); K.fillPoly(F.sand, sa, 0.06, 0.5);
    for (const [cx, cz] of [[-972.55, -132.45], [-972.9, -109.6]]) {
      const hx = 4, hz = 8; for (const [p, q] of [[[cx - hx, cz - hz], [cx + hx, cz - hz]], [[cx + hx, cz - hz], [cx + hx, cz + hz]], [[cx + hx, cz + hz], [cx - hx, cz + hz]], [[cx - hx, cz + hz], [cx - hx, cz - hz]]]) SP.line(B.tape, [p, q], 0.05, 0.08);
      for (const x of [cx - hx - 0.9, cx + hx + 0.9]) K.cyl(B.iron, x, cz, 0.05, 0, 2.55, 8);
      B.net.q([cx - hx - 0.9, 1.55, cz], [cx + hx + 0.9, 1.55, cz], [cx + hx + 0.9, 2.43, cz], [cx - hx - 0.9, 2.43, cz], 3, 3);
      K.box(B.white, cx - hx - 0.9, 2.38, cz - 0.02, cx + hx + 0.9, 2.43, cz + 0.02, 0.5); }
    K.prism(B.wood, sa, 0, 0.15, 1, 1, { top: false }); }

  const ws = solids.map((q) => ({ poly: q.poly, baseY: baseY + (q.baseY ?? 0), topY: baseY + q.topY }));
  const out = K.finish({ solids: ws, centre: [-915, -95], trees: [], stats: {} });
  out.group.position.y = baseY;
  const view = { x: -930, z: -20, yaw: Math.atan2(-(-890 + 930), -(-80 + 20)) };
  return { ...out, terrainAware: true, replaces: ['way/1167600633', 'way/301911805'], clear: [SITE], view };
}
