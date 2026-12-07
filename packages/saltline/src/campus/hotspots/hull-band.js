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
import { CanvasTexture, SRGBColorSpace, RepeatWrapping } from 'three';
import data from './data/corec-west.json';
import { roomkit } from '../roomkit/index.js';
import LAYOUT from '../roomkit/layouts/hull-band.json';

const PO = (n) => ({ polygonOffset: true, polygonOffsetFactor: -n, polygonOffsetUnits: -n });
const PS = [1 / 1.2, 1 / 1.2];
const YD = 0.9144;
const C = [-921.2, -67.3]; // m: field centre (ESRI ortho: 50-yard line, hash rows and sidelines), long axis E-W
const HULL_H = 7.4; // m: drone photo, the light band (4.3..5.05 in photo 003) sits ~65% up the south and west faces; OSM levels 2.
// (LiDAR's 14.5 predates the 2023 building and was round 1-2's reason for 12 m: the drone photo shows the roof just above TREC's wainscot.)

const canvasTex = (w, h, draw) => { const c = cv(w, h), g = c.getContext('2d'); draw(g, w, h); const t = new CanvasTexture(c); t.colorSpace = SRGBColorSpace; t.anisotropy = 8; return t; };
// field numbers atlas: "10" "20" "30" "40" "50" in five cells, digits spread apart so the yard line runs between them
const numTex = () => canvasTex(2560, 256, (g) => { // cells 512 x 256 = 5.2 x 3.0 m on the field: digits ~1.9 x 2.5 m (drone photo)
  g.fillStyle = '#ffffff'; g.font = '900 300px "Helvetica Neue", Arial, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
  for (let i = 0; i < 5; i++) { const cx = i * 512 + 256; g.fillText(String(i + 1), cx - 112, 140, 210); g.fillText('0', cx + 112, 140, 210); }
});
// Purdue Motion P: old gold, black keyline, fills the 19 x 10.5 m panel (ESRI ortho, drone photo: the P spans ~17 x 11 m between
// the hash rows). Drawn as a path (a font P covered only half the panel): wide italic block P, round bowl, a top-left spur and a
// foot serif either side of the stem.
const pTex = () => canvasTex(1024, 560, (g) => {
  g.translate(62, 20); g.transform(1, 0, -0.26, 1, 68, 0);
  const P = () => { g.beginPath(); g.moveTo(90, 20); g.lineTo(745, 20); g.arc(745, 175, 155, -Math.PI / 2, Math.PI / 2); g.lineTo(330, 330); g.lineTo(330, 440); g.lineTo(410, 440); g.lineTo(410, 500);
    g.lineTo(55, 500); g.lineTo(55, 440); g.lineTo(150, 440); g.lineTo(150, 80); g.lineTo(90, 80); g.closePath();
    g.moveTo(330, 110); g.lineTo(720, 110); g.arc(720, 175, 65, -Math.PI / 2, Math.PI / 2); g.lineTo(330, 240); g.closePath(); };
  g.lineJoin = 'miter'; g.lineWidth = 30; g.strokeStyle = '#141414'; P(); g.stroke();
  g.fillStyle = '#cdb47e'; P(); g.fill('evenodd');
});
// field markings as one repeating 5-yard tile (u: 5 yd, v: sideline to sideline + 10 cm): the 5-yard line split across the tile edges,
// 1-yard ticks on the hash rows and inside both sidelines, the sidelines. Round 1-3 drew them as 10 cm ribbons, which aliased into
// white speckles over the whole field beyond ~30 m; the mipmapped tile fades to a grey tint instead.
const markTex = () => { const t = canvasTex(256, 2048, (g, w, h) => {
  const SLm = 24.38, pu = w / (5 * YD), pv = h / (2 * SLm + 0.2), lw = 0.1, V = (z) => (z + SLm + 0.1) * pv; g.clearRect(0, 0, w, h); g.fillStyle = '#f2f2ee';
  g.fillRect(0, 0, (lw / 2) * pu, h); g.fillRect(w - (lw / 2) * pu, 0, (lw / 2) * pu, h);
  for (const z of [-SLm, SLm]) g.fillRect(0, V(z) - (lw / 2) * pv, w, lw * pv);
  for (let k = 1; k < 5; k++) { const x = k * YD * pu; for (const [a, b] of [[-6.4, -5.8], [5.8, 6.4], [-SLm + 0.3, -SLm + 0.9], [SLm - 0.9, SLm - 0.3]]) g.fillRect(x - (lw / 2) * pu, V(a), lw * pu, (b - a) * pv); }
}); t.wrapS = RepeatWrapping; t.anisotropy = 16; return t; };
const b1gTex = () => canvasTex(1024, 360, (g) => {
  g.font = '900 360px "Arial Black", "Helvetica Neue", Arial, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
  g.fillStyle = '#f4f4f0'; g.fillText('B1G', 512, 196, 1000); // round 4: fills the panel (drone photo: ~4.7 m wide)
});
// All-American Marching Band emblem (drone photo crop, south face): white PURDUE over a flag shield (stars on blue, red and white
// stripes), a gold elliptical swoosh round the shield, gold "All-American" script across it, small white MARCHING BAND below.
// Drawn, not the official artwork. Round 3 layout measured off the 2560 px drone photo (emblem spans px 375..640 x 653..765,
// south face 14.2 m = 710 px, wall 7.4 m): 5.4 x 3.4 m, wall y 2.65..6.05, PURDUE just above the light band (4.3..5.05),
// the shield's top at the band's top. PURDUE is the big white italic wordmark over the shield (the read from the field).
const EMB = { w: 5.4, h: 3.4, y0: 2.65, cx: -863.8 }; // cx: world x of the emblem centre (4.3 m in from the SW corner)
const embTex = () => canvasTex(1024, 645, (g) => {
  g.clearRect(0, 0, 1024, 645); g.scale(1, 645 / 834); g.textAlign = 'center'; g.textBaseline = 'middle'; // laid out on a 1024 x 834 grid, squeezed to the 5.4 x 3.4 m panel
  // gold swoosh: a crescent opening right, thick on the left, tapering at the top (by the P) and the bottom
  g.fillStyle = '#e0b440'; g.beginPath(); g.ellipse(624, 410, 612, 300, 0, 1.43 * Math.PI, 0.6 * Math.PI, true); g.ellipse(668, 404, 600, 284, 0, 0.6 * Math.PI, 1.43 * Math.PI, false); g.closePath(); g.fill();
  // tail: a thin gold underline running right from the crescent's foot under the script
  g.strokeStyle = '#e0b440'; g.lineWidth = 14; g.lineCap = 'round'; g.beginPath(); g.moveTo(330, 700); g.quadraticCurveTo(640, 640, 1004, 560); g.stroke();
  // shield: blue chief with white stars, vertical red and white stripes, white border
  const sx = 444, sy = 226, sw = 386, sh = 490, path = () => { g.beginPath(); g.moveTo(sx, sy); g.quadraticCurveTo(sx + sw / 2, sy + 22, sx + sw, sy); g.lineTo(sx + sw, sy + sh * 0.45); g.quadraticCurveTo(sx + sw, sy + sh * 0.84, sx + sw / 2, sy + sh); g.quadraticCurveTo(sx, sy + sh * 0.84, sx, sy + sh * 0.45); g.closePath(); };
  g.save(); path(); g.fillStyle = '#f6f6f2'; g.fill(); g.clip(); for (let k = 0; k < 7; k++) { g.fillStyle = '#cc2630'; g.fillRect(sx + 14 + k * 54, sy + 130, 28, sh); }
  g.fillStyle = '#21408f'; g.fillRect(sx, sy, sw, 130); g.fillStyle = '#ffffff'; for (let k = 0; k < 13; k++) { const r = k > 6 ? 1 : 0, i = r ? k - 7 : k; g.beginPath(); g.arc(sx + 34 + i * 53 + r * 26, sy + 40 + r * 52, 12, 0, Math.PI * 2); g.fill(); }
  g.restore(); g.strokeStyle = '#f6f6f2'; g.lineWidth = 14; path(); g.stroke();
  // PURDUE: heavy italic white caps, px 490..625 x 655..680 in the photo
  g.save(); g.translate(705, 108); g.transform(1, 0, -0.2, 1, 0, 0); g.fillStyle = '#ffffff'; g.font = '900 236px "Arial Black", "Helvetica Neue", Arial, sans-serif'; g.fillText('PURDUE', 0, 0, 540); g.restore();
  // gold "All-American" script across the shield, dark keyline so it reads over the stripes
  g.font = 'italic 700 150px "Snell Roundhand", "Brush Script MT", "Apple Chancery", Georgia, serif'; g.lineJoin = 'round';
  g.strokeStyle = '#2a2a2c'; g.lineWidth = 14; g.strokeText('All-American', 590, 500, 860); g.fillStyle = '#efc24a'; g.fillText('All-American', 590, 500, 860);
  g.fillStyle = '#f2f2ee'; g.font = '800 60px "Helvetica Neue", Arial, sans-serif'; g.fillText('MARCHING BAND', 492, 792, 460);
});

// site: Hull Field + band building + courts (L-shaped, keeps clear of TREC to the NE); terrain there varies ~1 m, flattened to one base
const SITE = [[-984, -175], [-889, -175], [-889, -97.5], [-851, -97.5], [-851, -33], [-984, -33]];

export async function build(G = {}) {
  const { baseY } = SP.site(G, SITE, 8);
  const K = kit('hull-band', {
    ...SP.sportsMats(),
    hpanel: ribMat(0x9a97a0, { rough: 0.6, metal: 0.15 }), // m: mid grey-violet ribbed panels (003; round 3's 0x63676c read navy-black)
    hband: ribMat(0xdadcde, { rough: 0.5, metal: 0.25 }), // pale grey band (003)
    hroof: std({ color: 0xe4e5e2, roughness: 0.8 }),
    trim: std({ color: 0xf0f0ec, roughness: 0.5, metalness: 0.3 }),
    odoor: std({ color: 0x8c9094, roughness: 0.5, metalness: 0.4 }),
    fasph: std({ map: tex('walk/asphalt-albedo.jpg'), color: 0xc8cacd, // faded, sun-bleached practice lot (drone photo: lighter than road asphalt)
      roughness: 0.95, ...PO(2) }),
    // ground and wall graphics blend instead of alpha-testing: with alphaTest the mipmapped alpha fell under the cutoff and the
    // numbers, B1G and the emblem vanished beyond ~40 m (round 1 drone view)
    fmark: std({ map: markTex(), transparent: true, depthWrite: false, roughness: 0.8, ...PO(4) }),
    fnum: std({ map: numTex(), transparent: true, alphaTest: 0.04, depthWrite: false, roughness: 0.8, ...PO(5) }),
    plogo: std({ map: pTex(), transparent: true, alphaTest: 0.04, depthWrite: false, roughness: 0.8, ...PO(5) }),
    b1g: std({ map: b1gTex(), transparent: true, alphaTest: 0.04, depthWrite: false, roughness: 0.8, ...PO(5) }),
    emb: std({ map: embTex(), transparent: true, alphaTest: 0.04, depthWrite: false, roughness: 0.6, ...PO(2) }),
    ctg: std({ color: 0x3b5e45, roughness: 0.85, ...PO(2) }), // tennis outer surface (dark green)
    ctp: std({ color: 0x5f9a58, roughness: 0.85, ...PO(3) }), // tennis playing surface (green)
    sand: std({ color: 0xd6c29a, roughness: 1, ...PO(1) }),
    tape: std({ color: 0x2d5db8, roughness: 0.8, ...PO(4) }),
    brick2: std({ color: 0x8f4a3a, roughness: 0.9 }),
    scaf: std({ color: 0x6f7378, roughness: 0.5, metalness: 0.6 }),
    deck: std({ color: 0x4c5055, roughness: 0.7, metalness: 0.4 }),
    ytop: std({ color: 0xe8be22, roughness: 0.6 }),
    hedge: std({ map: tex('walk/grass-albedo-1k.jpg'), color: 0x8fae6a, roughness: 0.95 }), // clipped hedge (leaf texture read black in sun)
    hconc: std({ map: tex('walk/concrete-albedo.jpg'), color: 0xf2f0ea, roughness: 0.95, ...PO(1) }), // light concrete (drone photo)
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
  // 5-yard lines, hash marks (college, 40 ft apart: m drone photo), sideline ticks and sidelines: the repeating tile between the goal
  // lines; ribbons only for the two goal lines and the sideline run-outs past them
  { const e = 50 * YD; gq(B.fmark, X(-e), Zc(-SL - 0.1), X(e), Zc(SL + 0.1), 0.05, [[0, 0], [20, 0], [20, 1], [0, 1]]);
    for (const sx of [-1, 1]) { L([[X(sx * e), Zc(-SL)], [X(sx * e), Zc(SL)]]); for (const v of [-SL, SL]) L([[X(sx * e), Zc(v)], [X(sx * 52), Zc(v)]]); } }
  // numbers: centre 7.3 m in from each sideline, 1.83 m tall, 2.7 m wide; arrows toward the nearer goal
  for (let k = -4; k <= 4; k++) { const n = 5 - Math.abs(k), x = X(k * 10 * YD), u0 = (n - 1) / 5, u1 = n / 5, hw = 2.6, hh = 1.5; // drone photo: bold numbers ~2.5 m tall in a 5.2 x 3.0 m cell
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
    // access ladder up the back face (round 1 had floating stair treads with no stringers)
    { const zb = north ? z0 - 0.25 : z1 + 0.25, lx = x0 + 0.35; for (const px of [lx, lx + 0.5]) K.box(B.scaf, px - 0.03, 0, zb - 0.03, px + 0.03, top + 1.1, zb + 0.03, 0.5);
      for (let yy = 0.3; yy < top + 1; yy += 0.3) K.box(B.scaf, lx, yy, zb - 0.015, lx + 0.5, yy + 0.03, zb + 0.015, 0.5); }
    solids.push({ poly: [[x0 - 0.3, z0 - 0.3], [x1 + 0.3, z0 - 0.3], [x1 + 0.3, z1 + 0.3], [x0 - 0.3, z1 + 0.3]], topY: top + 0.12 });
  }
  // band equipment trailer at the NW corner (drone photo: brown box, white roof; ortho x -973..-965)
  { const y0 = 1.15, y1 = 3.75; K.box(B.wood, -973.2, y0, -96.6, -965.2, y1, -93.4, 1); K.box(B.hroof, -973.3, y1, -96.7, -965.1, y1 + 0.1, -93.3, 1);
    K.box(B.dark, -973.0, y0 - 0.25, -96.4, -965.4, y0, -93.6, 0.5); // frame rails
    for (const x of [-972.5, -971.35]) for (const [za, zb] of [[-96.45, -96.1], [-93.9, -93.55]]) { // tandem tyres: 10-sided wheels on a z axle
      const r = 0.5, P = (i, z) => [x + Math.cos((i / 10) * 6.283) * r, 0.5 + Math.sin((i / 10) * 6.283) * r, z];
      for (let i = 0; i < 10; i++) { B.dark.q(P(i, za), P(i + 1, za), P(i + 1, zb), P(i, zb), 1, 1); for (const z of [za, zb]) B.dark.tri([x, 0.5, z], P(i, z), P(i + 1, z), [0, 0], [1, 0], [0, 1]); }
      K.cyl(B.galv, x, (za + zb) / 2, 0.04, 0.46, 0.54, 4); }
    for (const z of [-96.2, -93.8]) K.box(B.steel, -966.9, 0, z - 0.08, -966.75, y0 - 0.25, z + 0.08, 0.5); // landing gear
    for (let x = -972.6; x < -965.4; x += 1.2) for (const z of [-96.63, -93.37]) K.box(B.galv, x - 0.02, y0, z - 0.02, x + 0.02, y1, z + 0.02, 0.5); // corner posts and ribs
    K.box(B.trim, -973.25, y0 + 0.1, -95.03, -973.2, y1 - 0.1, -94.97, 0.5); } // rear door split
  solids.push({ poly: [[-973.3, -96.7], [-965.1, -96.7], [-965.1, -93.3], [-973.3, -93.3]], topY: 3.85 });
  // fence along the east edge (drone photo: chain link from the band building to the south walk) + light poles
  SP.chainLink(K, [[-864.6, -76.5], [-864.6, -40.0]], 2.4, { black: false, post: 3 });
  for (const [x, z] of [[-869.6, -78.6], [-866.0, -45.0]]) { K.cyl(B.galv, x, z, 0.14, 0, 11, 8); K.box(B.galv, x - 0.9, 10.6, z - 0.15, x + 0.4, 11.0, z + 0.15, 0.5); K.box(B.lamp, x - 0.85, 10.5, z - 0.12, x + 0.35, 10.6, z + 0.12, 0.5); }

  // ================= band building =================
  const HR = data.osm['way/1167600633'].ring.slice(0, -1);
  const hb = HR.filter(([x, z], i) => true);
  for (const f of K.ringFaces(hb, 0.3)) {
    const Lf = f.L, west = f.n[0] < -0.6, south = f.n[1] > 0.6, north = f.n[1] < -0.6, holes = [];
    const doors = [], rolls = [];
    if (west && Lf > 10) { rolls.push([Lf * 0.55, Lf * 0.55 + 4.2, 2.8]); doors.push(Lf * 0.55 + 6.1); doors.push(Lf * 0.15); } // m: 003 (4.2 x 2.8 roll-up, double doors 6 m to its right)
    else if (south && Lf > 8) { /* plain: the emblem face (drone photo crop) */ }
    else if (north && Lf > 8) doors.push(Lf * 0.5 - 0.9);
    else if (Lf > 10) doors.push(Lf * 0.4);
    for (const s of doors) holes.push([s, 0, s + 1.8, 2.15]);
    for (const [a, b, h] of rolls) holes.push([a, 0, b, h]);
    K.wall(B.hpanel, f, 0, 0, Lf, 4.3, holes, PS[0], PS[1]);
    // emblem span on the south face (drone photo crop: centred 4.3 m in from the SW corner); the light band stops at it
    const p0x = f.P(0, 0, 0)[0], eWest = p0x < f.P(Lf, 0, 0)[0], eC = Math.min(Lf - EMB.w / 2 - 0.3, Math.max(EMB.w / 2 + 0.3, eWest ? EMB.cx - p0x : p0x - EMB.cx)), e0 = eC - EMB.w / 2, e1 = eC + EMB.w / 2;
    if (south && Lf > 8) { K.wall(B.hband, f, 0, 4.3, e0, 5.05, [], PS[0], PS[1]); K.wall(B.hpanel, f, e0, 4.3, e1, 5.05, [], PS[0], PS[1]); K.wall(B.hband, f, e1, 4.3, Lf, 5.05, [], PS[0], PS[1]); }
    else K.wall(B.hband, f, 0, 4.3, Lf, 5.05, [], PS[0], PS[1]);
    K.wall(B.hpanel, f, 0, 5.05, Lf, HULL_H, [], PS[0], PS[1]);
    K.blk(B.trim, f, 0, HULL_H - 0.12, Lf, HULL_H + 0.06, -0.02, 0.05);
    K.blk(B.conc, f, 0, -0.1, Lf, 0.15, -0.02, 0.06);
    for (const s of doors) { K.blk(B.trim, f, s - 0.1, 0, s + 1.9, 2.25, -0.1, 0.04); K.blk(B.trim, f, s, 0, s + 1.8, 2.15, -0.12, -0.09); K.quad(B.glass, f, s + 0.2, 0.95, s + 0.75, 2.0, -0.085); K.quad(B.glass, f, s + 1.05, 0.95, s + 1.6, 2.0, -0.085); K.blk(B.odoor, f, s + 1.9, 2.35, s + 2.2, 2.6, 0, 0.12); }
    for (const [a, b, h] of rolls) { K.quad(B.odoor, f, a, 0, b, h, -0.15); for (let yy = 0.25; yy < h; yy += 0.25) K.blk(B.odoor, f, a, yy, b, yy + 0.03, -0.15, -0.12); K.blk(B.hpanel, f, a - 0.1, h, b + 0.1, h + 0.12, 0, 0.05); for (const s of [a - 0.35, b + 0.25]) { const p = f.P(s + 0.05, 0, 0.35); K.cyl(B.ytop, p[0], p[2], 0.11, 0, 1.15, 8); } }
    if (south && Lf > 8) B.emb.q(f.P(e0, EMB.y0, 0.06), f.P(e1, EMB.y0, 0.06), f.P(e1, EMB.y0 + EMB.h, 0.06), f.P(e0, EMB.y0 + EMB.h, 0.06), 1, 1, [[0, 0], [1, 0], [1, 1], [0, 1]]);
    // wall packs
    if (Lf > 8 && !south) for (const s of [Lf * 0.25, Lf * 0.75]) K.blk(B.odoor, f, s - 0.2, 3.3, s + 0.2, 3.6, 0, 0.18);
    K.quad(F.hpanel, f, 0, 0, Lf, HULL_H, 0, PS[0], PS[1]);
  }
  K.flatRoof(hb, HULL_H - 0.7, { ph: 0.7, t: 0.25, roof: 'hroof' }); K.fillPoly(F.hroof, hb, HULL_H, 0.5);
  // (no rooftop units: the drone photo shows a clean pale membrane roof)
  solids.push({ poly: hb, topY: HULL_H });
  // concrete apron + parking pad east of the field (drone photo)
  SP.fill(B.conc, [[-868.1, -77.4], [-853.9, -77.4], [-853.9, -72.0], [-868.1, -72.0]], 0.03);
  // clipped hedge row along the base of the south face and yellow pipe bollards along the drive edge of the apron (003 bollards:
  // ~1.15 m yellow steel pipes; coordinator review of the real site: hedge at the base, bollards along the drive)
  for (const [x0, x1] of [[-867.7, -854.3]]) { const z0 = -77.3, z1 = -76.55, h = 0.85;
    K.box(B.hedge, x0, 0, z0, x1, h, z1, 1); K.box(B.hedge, x0 + 0.12, h, z0 + 0.12, x1 - 0.12, h + 0.1, z1 - 0.12, 1); K.box(F.hedge, x0, 0, z0, x1, h, z1, 1);
    K.box(B.mulch, x0 - 0.2, 0.02, z0, x1 + 0.2, 0.06, z1 + 0.25, 1); }
  for (let x = -867.4; x <= -854.4; x += 2.6) { K.cyl(B.ytop, x, -72.35, 0.11, 0, 1.1, 8); K.cyl(B.ytop, x, -72.35, 0.11, 1.1, 1.17, 8, 0.03); }
  for (const z of [-66.5, -60.5]) K.cyl(B.ytop, -853.6, z, 0.11, 0, 1.1, 8);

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
  // big trees west of the field and at the NW corner (drone photo), mixed summer species
  const trees = [[-990.5, -101, 'oak', 1.35], [-996, -91, 'maple', 1.2], [-989.5, -80, 'linden', 1.25], [-997, -69, 'oak', 1.4], [-990, -57, 'maple', 1.15], [-996.5, -46, 'linden', 1.3], [-989, -36, 'oak', 1.1]];
  const out = K.finish({ solids: ws, centre: [-915, -95], trees, stats: {} });
  out.group.position.y = baseY;
  const view = { x: -930, z: -20, yaw: Math.atan2(-(-890 + 930), -(-80 + 20)) };
  // team world: the near-camera grass tufts stay off the asphalt, walks, courts, sand and apron (they speckled the field white)
  const noGrass = [FR, ...blocks.map(([x0, z0, x1, z1]) => [[x0, z0], [x1, z0], [x1, z1], [x0, z1]]), [[-980.5, -143.5], [-963.2, -143.5], [-963.2, -98.6], [-980.5, -98.6]],
    [[-982.5, -97.6], [-865.6, -97.6], [-865.6, -92.2], [-982.5, -92.2]], [[-983.5, -97.6], [-977.8, -97.6], [-977.8, -39.3], [-983.5, -39.3]], [[-868.4, -77.6], [-853.6, -77.6], [-853.6, -71.8], [-868.4, -71.8]]];
  // room-kit ground floor of the band building from the plan (auto mode): the west, east and north doors open
  return roomkit(null, LAYOUT, { baseY }).finish({ ...out, terrainAware: true, replaces: ['way/1167600633', 'way/301911805'], clear: [SITE], noGrass, view }, { auto: true, stoops: false });
}
