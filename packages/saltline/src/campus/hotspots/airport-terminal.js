// Purdue University Airport (KLAF) terminal area (team alt/airport): the historic terminal and hangar block (TERM: 1930s-60s
// red-brown brick wings wrapped round a wide barrel-roofed hangar hall; apron front with the black/gold "PURDUE UNIVERSITY
// AIRPORT" band, set-back attic with red infill panels, chimney, masts), the Amelia Earhart Terminal (opened Aug 2025:
// charcoal metal panels, ribbed top band, louvred rooftop screen, cream entrance portal under a deep black canopy, gold block
// P sign wall over a planter), the drop-off curb with bollards, the new Airport Parking lot west of it, the TERM north lot,
// black picket fences on the airside line, lot lights and parked cars.
// References: reference/alt/airport-terminal/* (photos, sources.txt), IGIO 2023 ortho (roof plan), notes in
// reference/alt/airport-notes.md; the TERM south elevation is measured off historic-terminal-airside-south-facade.jpg.
import { Group, Mesh, MeshStandardMaterial } from 'three';
import { rng } from './lib/common.js';
import { GB, Surf, col, cTex, footing, instances, maskPaved, motionPWide, pump, terrainOf } from './lib/alt-airport-kit.js';
import { qn, sash, wallHoles, wbox } from './lib/alt-airport-arch.js';
import { CAR_COLOURS, bollard, brickBlock, brickWall, carGeometry, curb, drapeRect, fenceRun, lotLight, materials, shrub, sides, stallRow, stripe, yielder } from './lib/alt-airport-site.js';
import { AIRPORT_TERMINAL_INT, airportTerminalInterior } from './lib/airport-terminal-interior.js'; // context: Earhart interior

const ID = 'airport-terminal';
const TM = { x0: -1463, x1: -1400, z0: 1194, z1: 1253 }; // TERM footprint (OSM way/301915050, ortho-checked)
const ZB = [1213, 1250]; // barrel hall (N-S axis, spans the full width between the side walls)
const AE = { x0: -1494.5, x1: -1471.5, z0: 1214.8, z1: 1248.6 }; // Amelia Earhart Terminal (site plan)
const LOT = { x0: -1570, z0: 1174, x1: -1500, z1: 1200 }; // new Airport Parking (2025) over the old TH-1 hangar site
const LANE = { x0: -1570, z0: 1200, x1: -1463, z1: 1207.5 }; // drop-off lane along the Earhart curb
const WALK = { x0: -1500, z0: 1207.5, x1: -1463, z1: 1216 }; // Earhart plaza / sidewalk
const NLOT = { x0: -1458, z0: 1169, x1: -1400, z1: 1187 }; // TERM north lot (ortho)
const rect = (r, p = 0) => [[r.x0 - p, r.z0 - p], [r.x1 + p, r.z0 - p], [r.x1 + p, r.z1 + p], [r.x0 - p, r.z1 + p]];
const CLEAR = [[[-1573, 1171], [-1463, 1171], [-1463, 1217], [-1573, 1217]], rect(NLOT, 2), [[-1463, 1187], [-1400, 1187], [-1400, 1194], [-1463, 1194]]];

export const lod = { defer: true, centre: [-1485, 1212], radius: 100, hide: 900, replaces: ['way/301915050', 'way/301915049'], clear: CLEAR };

// colours (sRGB hex -> linear)
const BR = col(0xb89186), BR2 = col(0x9a7e78), CONC = col(0xc9c3b6), WF = col(0xe6e6e0), DSP = col(0x2e2a28), DOOR = col(0x8e9290);
const RED = col(0xa0362c), YEL = col(0xc9a227), AC = col(0xd2d0c8), CHAR = col(0x2b2d30), CREAM = col(0xd9c7a3), BLK = col(0x141516), MET = col(0x6d7175);
const WROOF = col(0xffffff), DROOF = col(0x4a4c4e), GREEN = col(0x3d5a2a), GREEN2 = col(0x5d7a3a), WHITE = col(0xf2f2ea);

// south elevation of TERM measured off the 2016 apron photo (px -> metres from the west end)
const PX = (p) => Math.max(0.2, Math.min(62.8, ((p - 25) * 63) / 1255));
const S_GF = [[75, 130, 2], [210, 312, 3], [428, 477, 2], [530, 588, 2], [838, 928, 3], [1098, 1160, 2], [1232, 1278, 2]];
const S_GFS = [[667, 683], [1038, 1057]]; // small high windows
const S_DOORS = [165, 385, 628, 805, 948, 1180];
const S_FF = [[78, 130, 2], [210, 312, 3], [427, 498, 2], [530, 578, 2], [625, 647, 1], [683, 773, 3], [798, 822, 1], [860, 928, 2], [993, 1055, 2], [1095, 1160, 2], [1230, 1278, 2]];
const S_DSP = [150, 293, 370, 618, 832, 1068, 1222];
const S_AC = [[300, 1], [440, 1], [570, 1], [695, 1], [740, 1], [810, 1], [1105, 1], [95, 0], [250, 0], [300, 0]];

function signAtlas() {
  return cTex(2048, 1024, (cx) => {
    cx.clearRect(0, 0, 2048, 1024);
    const font = (w, s, it = '') => `${it} ${w} ${s}px "Futura", "Century Gothic", "Avenir Next", "Helvetica Neue", Arial, sans-serif`;
    cx.textAlign = 'center'; cx.textBaseline = 'alphabetic';
    // A: TERM apron band (13 m x 0.9 m) 2048 x 142
    cx.fillStyle = '#151515'; cx.fillRect(0, 0, 2048, 142);
    cx.fillStyle = '#060606'; cx.fillRect(1830, 10, 208, 122);
    for (let y = 22; y < 128; y += 9) for (let x = 1840; x < 2030; x += 9) { cx.fillStyle = Math.sin(x * 0.7 + y) > 0.6 ? '#5a3a10' : '#1a1410'; cx.fillRect(x, y, 4, 4); }
    cx.fillStyle = '#d8b766'; cx.letterSpacing = '7px'; cx.font = font('bold', 78); cx.fillText('PURDUE UNIVERSITY AIRPORT', 910, 80);
    cx.letterSpacing = '5px'; cx.font = font('bold', 30); cx.fillText('LAFAYETTE, INDIANA        ELEV. 605', 910, 124);
    // B: Earhart sign wall letters (6 m x 2.5 m) 1024 x 427 at (0,160), transparent; brushed Purdue-gold block letters
    cx.save(); cx.translate(0, 160);
    const gold = '#e8cc8e', sh = 'rgba(0,0,0,0.6)';
    // Purdue Motion P (wide, as on the photo): gold fill, dark keyline, gold rim, about a quarter of the text width
    {
      const pg = cx.createLinearGradient(0, 40, 0, 220); pg.addColorStop(0, '#fae6b2'); pg.addColorStop(0.5, '#e2c27e'); pg.addColorStop(1, '#bf9e5c');
      motionPWide(cx, 518, 131, 128, { fill: sh, key: sh, rim: sh, rw: 16, kw: 1 });
      motionPWide(cx, 512, 125, 128, { fill: pg, key: '#141516', rim: '#e3c886', rw: 11, kw: 4.5 });
    }
    cx.font = font('bold', 80); cx.letterSpacing = '2px';
    for (const [t, y] of [['AMELIA EARHART TERMINAL', 316], ['PURDUE UNIVERSITY', 404]]) {
      cx.fillStyle = sh; cx.fillText(t, 516, y + 5, 1000);
      const g = cx.createLinearGradient(0, y - 60, 0, y); g.addColorStop(0, '#fae6b2'); g.addColorStop(0.55, gold); g.addColorStop(1, '#c2a160');
      cx.fillStyle = g; cx.fillText(t, 512, y, 1000);
    }
    cx.restore();
    // F: fern frond cluster 400 x 400 at (0, 600) (alpha cut-out, planter greenery), G: ornamental grass 400 x 400 at (420, 600)
    {
      const R = rng(5);
      const frond = (x0, y0, ang, len, w, c1, c2) => {
        const dx = Math.cos(ang), dy = Math.sin(ang);
        for (let s = 0; s < 1; s += 0.035) {
          const bend = s * s * 0.5, px = x0 + (dx * s + bend * Math.sign(dx) * 0.4) * len, py = y0 + (dy * s + bend) * len;
          const lw = w * Math.sin(Math.PI * Math.min(1, s * 1.15 + 0.05));
          cx.strokeStyle = R() < 0.5 ? c1 : c2; cx.lineWidth = 3.2;
          const nx = -dy, ny = dx;
          cx.beginPath(); cx.moveTo(px, py); cx.lineTo(px + nx * lw + dx * lw * 0.35, py + ny * lw + dy * lw * 0.35); cx.stroke();
          cx.beginPath(); cx.moveTo(px, py); cx.lineTo(px - nx * lw + dx * lw * 0.35, py - ny * lw + dy * lw * 0.35); cx.stroke();
        }
        cx.strokeStyle = '#3d5a22'; cx.lineWidth = 2; cx.beginPath(); cx.moveTo(x0, y0);
        for (let s = 0; s <= 1; s += 0.1) { const bend = s * s * 0.5; cx.lineTo(x0 + (dx * s + bend * Math.sign(dx) * 0.4) * len, y0 + (dy * s + bend) * len); }
        cx.stroke();
      };
      // F: a single fern frond lying along u (rachis at v = 800, tip at the right), pinnae as small forward-angled leaflets
      for (let pass = 0; pass < 2; pass++) for (let s = 0.02; s < 0.98; s += 0.022) {
        const x = 6 + s * 388, lw = 150 * Math.sin(Math.PI * Math.min(1, s * 1.05 + 0.04)) * (1 - 0.35 * s);
        for (const side of [-1, 1]) {
          const c = ['#2c5420', '#3a6a28', '#477a2f', '#335f24', '#55883a'][Math.floor(R() * 5)];
          cx.fillStyle = c; cx.save(); cx.translate(x, 800 + side * 3); cx.rotate(side * (1.05 - 0.25 * s));
          cx.beginPath(); cx.ellipse(lw * 0.5, 0, lw * 0.5, 6.5 - 2 * s, 0, 0, 6.2832); cx.fill(); cx.restore();
        }
      }
      cx.strokeStyle = '#3b5a1e'; cx.lineWidth = 4; cx.beginPath(); cx.moveTo(2, 800); cx.lineTo(398, 800); cx.stroke();
      for (let i = 0; i < 26; i++) {
        const x = 420 + 200 + (R() - 0.5) * 90, a = -Math.PI / 2 + (R() - 0.5) * 0.9, l = 220 + R() * 160;
        cx.strokeStyle = R() < 0.5 ? '#b9a777' : '#8f8a52'; cx.lineWidth = 2 + R() * 1.5; cx.beginPath(); cx.moveTo(x, 1000);
        cx.quadraticCurveTo(x + Math.cos(a) * l * 0.5, 1000 + Math.sin(a) * l * 0.6, x + Math.cos(a) * l * (0.9 + R() * 0.4), 1000 + Math.sin(a) * l); cx.stroke();
      }
    }
    // C: old landside canopy fascia (11 m x 1 m) 1024 x 93 at (1024,160)
    cx.fillStyle = '#e9e7e0'; cx.fillRect(1024, 160, 1024, 93); cx.fillStyle = '#1b1b1b'; cx.font = font('bold', 52); cx.letterSpacing = '6px'; cx.fillText("PURDUE UNIVERSITY AIRPORT", 1536, 225, 990);
    // D: DROP OFF ONLY (paint) 512 x 100 at (1024, 300)
    cx.fillStyle = '#f1f1ea'; cx.font = font('bold', 70); cx.letterSpacing = '4px'; cx.fillText("DROP OFF ONLY", 1280, 380, 480);
    // H: DROP OFF / ONLY lane legend (two lines, tall road lettering) 512 x 256 at (1024, 500)
    cx.save(); cx.translate(1280, 500); cx.scale(1, 1.6); cx.font = font('bold', 86); cx.letterSpacing = '6px';
    cx.fillText('DROP OFF', 0, 66, 490); cx.fillText('ONLY', 0, 148, 490); cx.restore();
    // E: parking regulatory sign 128 x 192 at (1600, 300)
    cx.fillStyle = '#f4f4f4'; cx.fillRect(1600, 300, 128, 192); cx.fillStyle = '#1c4e9a'; cx.fillRect(1608, 308, 112, 100); cx.fillStyle = '#fff'; cx.font = font('bold', 92); cx.letterSpacing = '0px'; cx.fillText('P', 1664, 392);
    cx.fillStyle = '#111'; cx.font = font('bold', 22); cx.fillText('AIRPORT', 1664, 440); cx.fillText('PARKING', 1664, 468);
    // planter sprites (alpha cut-outs), 256 x 250 each at y 770: K caladium (1024), L magenta flower mound (1290), M hosta + coleus (1556), N trailing flower spill (1800, 248 wide)
    {
      const R = rng(11);
      const leaf = (x, y, ang, L, W, fill, edge, vein) => {
        cx.save(); cx.translate(x, y); cx.rotate(ang);
        cx.beginPath(); cx.moveTo(0, 0); cx.bezierCurveTo(W * 0.9, -L * 0.15, W * 0.7, -L * 0.85, 0, -L); cx.bezierCurveTo(-W * 0.7, -L * 0.85, -W * 0.9, -L * 0.15, 0, 0); cx.closePath();
        cx.fillStyle = fill; cx.fill(); if (edge) { cx.lineWidth = Math.max(2, W * 0.12); cx.strokeStyle = edge; cx.stroke(); }
        if (vein) { cx.strokeStyle = vein; cx.lineWidth = Math.max(1.5, W * 0.07); cx.beginPath(); cx.moveTo(0, -L * 0.05); cx.lineTo(0, -L * 0.92); cx.stroke(); for (let k = 1; k < 5; k++) { cx.beginPath(); cx.moveTo(0, -L * k * 0.18); cx.lineTo(W * 0.45, -L * (k * 0.18 + 0.12)); cx.moveTo(0, -L * k * 0.18); cx.lineTo(-W * 0.45, -L * (k * 0.18 + 0.12)); cx.stroke(); } }
        cx.restore();
      };
      // broad-leaf clumps (photo: big variegated caladium / elephant-ear / sweet-potato / coleus leaves, 4 leaf colours).
      // heart(): a heart- / arrow-shaped leaf blade on a petiole, drawn facing the viewer; clump(): a fan of them in one tile
      const heart = (x, y, ang, L, W, fill, rim, vein, vein2) => {
        cx.save(); cx.translate(x, y); cx.rotate(ang);
        cx.beginPath(); cx.moveTo(0, -L * 0.1);
        cx.bezierCurveTo(W * 0.3, L * 0.14, W * 0.62, -L * 0.02, W * 0.56, -L * 0.34);
        cx.bezierCurveTo(W * 0.5, -L * 0.64, W * 0.2, -L * 0.86, 0, -L);
        cx.bezierCurveTo(-W * 0.2, -L * 0.86, -W * 0.5, -L * 0.64, -W * 0.56, -L * 0.34);
        cx.bezierCurveTo(-W * 0.62, -L * 0.02, -W * 0.3, L * 0.14, 0, -L * 0.1);
        cx.closePath(); cx.fillStyle = typeof fill === 'function' ? fill(L, W) : fill; cx.fill();
        if (rim) { cx.lineWidth = Math.max(2.5, W * 0.07); cx.strokeStyle = rim; cx.stroke(); }
        if (vein) {
          cx.strokeStyle = vein; cx.lineWidth = Math.max(2, W * 0.05); cx.beginPath(); cx.moveTo(0, -L * 0.08); cx.lineTo(0, -L * 0.94); cx.stroke();
          cx.lineWidth = Math.max(1.2, W * 0.028); cx.strokeStyle = vein2 || vein;
          for (let k = 0; k < 5; k++) { const yy = -L * (0.16 + k * 0.15), ex = W * (0.5 - k * 0.07); cx.beginPath(); cx.moveTo(0, yy); cx.quadraticCurveTo(ex * 0.5, yy - L * 0.04, ex, yy - L * 0.12); cx.moveTo(0, yy); cx.quadraticCurveTo(-ex * 0.5, yy - L * 0.04, -ex, yy - L * 0.12); cx.stroke(); }
        }
        cx.restore();
      };
      const clump = (tx, ty, tw, th, n, style, stemC) => {
        cx.save(); cx.beginPath(); cx.rect(tx, ty, tw, th); cx.clip();
        const bx = tx + tw / 2, by = ty + th - 3, list = [];
        for (let i = 0; i < n; i++) { const a = -0.72 + (i / (n - 1)) * 1.44 + (R() - 0.5) * 0.16, f = Math.min(1, Math.abs(a) / 0.72); list.push({ a, f, pl: (92 - 60 * f) * (0.85 + R() * 0.2), L: (108 - 24 * f) * (0.9 + R() * 0.15) }); }
        list.sort((p, q) => q.pl - p.pl); // tall leaves at the back, short ones in front
        for (const lf of list) {
          const x = bx + Math.sin(lf.a) * lf.pl, y = by - Math.cos(lf.a) * lf.pl;
          cx.strokeStyle = stemC; cx.lineWidth = 3.5; cx.beginPath(); cx.moveTo(bx + (R() - 0.5) * 16, by); cx.quadraticCurveTo(bx + Math.sin(lf.a) * lf.pl * 0.3, by - lf.pl * 0.6, x, y); cx.stroke();
          const s = style(R); heart(x, y, lf.a * 1.15 + (R() - 0.5) * 0.2, lf.L, lf.L * (0.68 + R() * 0.12), s.fill, s.rim, s.vein, s.vein2);
        }
        cx.restore();
      };
      const rad = (stops) => (L) => { const g = cx.createRadialGradient(0, -L * 0.45, 2, 0, -L * 0.45, L * 0.62); stops.forEach(([o, c]) => g.addColorStop(o, c)); return g; };
      // K: white caladium (white centre, pale green, green margin, pink / green veins)
      clump(1024, 770, 256, 250, 8, (r) => ({ fill: rad([[0, '#f4f4ea'], [0.55, '#dfe9cf'], [0.82, '#a9c98a'], [1, '#467c30']]), rim: '#3d722a', vein: r() < 0.5 ? '#d2566c' : '#5f8f3c', vein2: '#8fb76c' }), '#7d8c56');
      // L: magenta flower mound (impatiens / vinca) over small dark leaves
      for (let i = 0; i < 160; i++) { const x = 1300 + R() * 236, y = 860 + R() * 150 + Math.abs(x - 1418) * 0.35; leaf(x, y, (R() - 0.5) * 2.6, 22 + R() * 14, 14 + R() * 6, ['#4f7f2c', '#6a9a36', '#88b444'][i % 3], null, null); }
      const flower = (x, y, r, c) => { cx.fillStyle = c; for (let k = 0; k < 5; k++) { const a = k * 1.2566 + R(); cx.beginPath(); cx.arc(x + Math.cos(a) * r * 0.55, y + Math.sin(a) * r * 0.55, r * 0.55, 0, 6.2832); cx.fill(); } cx.fillStyle = '#f6d3e6'; cx.beginPath(); cx.arc(x, y, r * 0.22, 0, 6.2832); cx.fill(); };
      for (let i = 0; i < 120; i++) { const x = 1306 + R() * 224, y = 868 + R() * 132 + Math.abs(x - 1418) * 0.3; flower(x, y, 10 + R() * 5, ['#ea3d96', '#d92c86', '#f25cae', '#cc1f78'][i % 4]); }
      // M: chartreuse elephant ear / sweet-potato vine (lime-yellow, paler veins)
      clump(1556, 770, 244, 250, 8, () => ({ fill: rad([[0, '#d8ec6a'], [0.7, '#bcd84a'], [1, '#93b532']]), rim: null, vein: '#e6f39a', vein2: '#a9c94a' }), '#8aa53a');
      // O: burgundy coleus / black-heart sweet potato (deep wine with a darker rim)
      clump(1544, 510, 250, 250, 8, (r) => ({ fill: rad(r() < 0.5 ? [[0, '#8c2846'], [0.7, '#6a1a36'], [1, '#43102a']] : [[0, '#5d2a52'], [0.7, '#45203f'], [1, '#2b1328']]), rim: r() < 0.35 ? '#93b03a' : null, vein: '#3a0c1e', vein2: '#561730' }), '#4a1e2a');
      // P: red-pink caladium (rose centre fading through red veins to a green margin)
      clump(1796, 510, 250, 250, 8, (r) => ({ fill: rad([[0, '#ef8aa2'], [0.45, '#d65476'], [0.78, '#9c4a52'], [1, '#3f7a31']]), rim: '#356c2a', vein: '#b8203e', vein2: '#c23a56' }), '#6f7a48');
      // N: trailing spill: dense mound in the top third, strands of leaves and flowers hanging down to the bottom
      for (let i = 0; i < 90; i++) { const x = 1806 + R() * 236, y = 778 + R() * 70; leaf(x, y + 20, (R() - 0.5) * 3, 22 + R() * 12, 14 + R() * 5, ['#4f7f2c', '#6a9a36', '#88b444'][i % 3], null, null); }
      for (let sx = 1812; sx < 2040; sx += 13 + R() * 10) {
        const L = 80 + R() * 150; let x = sx;
        cx.strokeStyle = '#4c7a2a'; cx.lineWidth = 2; cx.beginPath(); cx.moveTo(sx, 820); cx.lineTo(sx + (R() - 0.5) * 20, 820 + L); cx.stroke();
        for (let y = 830; y < 820 + L; y += 11) { x = sx + (R() - 0.5) * 12; leaf(x, y, (R() < 0.5 ? -1 : 1) * (1.6 + R() * 0.6), 18 + R() * 8, 11, ['#6a9e34', '#93bf48', '#b4d466'][Math.floor(R() * 3)], null, null); if (R() < 0.42) flower(x + (R() - 0.5) * 10, y + 4, 9 + R() * 3, ['#ea3d96', '#d92c86', '#f25cae'][Math.floor(R() * 3)]); }
      }
      for (let i = 0; i < 80; i++) flower(1810 + R() * 228, 782 + R() * 80, 10 + R() * 4, ['#ea3d96', '#d92c86', '#f25cae', '#cc1f78'][i % 4]);
    }
  }, { aniso: 8 });
}
const atlasUV = (x, y, w, h) => { const W = 2048, H = 1024; return [[x / W, 1 - (y + h) / H], [(x + w) / W, 1 - (y + h) / H], [(x + w) / W, 1 - y / H], [x / W, 1 - y / H]]; };

/** AET wall cladding: 512 px = 4.8 m x 4.8 m, 2.4 x 1.2 m charcoal panels */
function panelTex() {
  return cTex(512, 512, (cx, w, h) => {
    const R = rng(41);
    for (let r = 0; r < 4; r++) for (let c = 0; c < 2; c++) { const v = 40 + R() * 9; cx.fillStyle = `rgb(${v},${v + 2},${v + 5})`; cx.fillRect(c * 256, r * 128, 256, 128); const g = cx.createLinearGradient(0, r * 128, 0, r * 128 + 128); g.addColorStop(0, 'rgba(255,255,255,0.05)'); g.addColorStop(1, 'rgba(0,0,0,0.08)'); cx.fillStyle = g; cx.fillRect(c * 256, r * 128, 256, 128); }
    cx.fillStyle = '#0d0e0f'; for (let r = 0; r <= 4; r++) cx.fillRect(0, r * 128 - 2, w, 4); for (let c = 0; c <= 2; c++) cx.fillRect(c * 256 - 2, 0, 4, h);
  }, { repeat: true });
}
/** ribbed top band: 256 px = 2.4 m, ribs every 0.15 m */
function ribTex() {
  return cTex(256, 64, (cx, w, h) => {
    cx.fillStyle = '#2a2c2f'; cx.fillRect(0, 0, w, h);
    for (let x = 0; x < w; x += 16) { cx.fillStyle = '#45484c'; cx.fillRect(x, 0, 4, h); cx.fillStyle = '#16171a'; cx.fillRect(x + 4, 0, 2, h); }
  }, { repeat: true });
}

export async function build(G, zone) {
  const { T, h } = terrainOf(G), y = yielder();
  // no grass blades through the drop-off lane, plaza and lots
  maskPaved(zone, [LOT, LANE, WALK, [-1463, 1187, -1400, 1194], NLOT, [-1500, 1200, -1470, 1207.5]], 0.3);
  const group = new Group(); group.name = ID;
  const S = new Surf(h, -1580, 1160, 190, 100, 3);
  const M = materials();
  const panelMat = new MeshStandardMaterial({ map: panelTex(), vertexColors: true, roughness: 0.55, metalness: 0.35 });
  const ribMat = new MeshStandardMaterial({ map: ribTex(), vertexColors: true, roughness: 0.5, metalness: 0.4 });
  const signMat = new MeshStandardMaterial({ map: signAtlas(), transparent: false, alphaTest: 0.35, roughness: 0.55, metalness: 0.1, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -4 });
  const B = new GB({ uv: true }), V = new GB(), MT = new GB(), RF = new GB({ uv: true }), GL = new GB({ color: false });
  const PN = new GB({ uv: true }), RB = new GB({ uv: true }), SG = new GB({ color: false, uv: true }), PG = new GB({ color: false, uv: true }), LT = new GB({ color: false, uv: true }), GR = new GB({ uv: true }), PT = new GB(), FN = new GB({ color: false, uv: true });

  // ================= TERM =================
  const tb = footing(T, h, rect(TM)).base + 0.05, Y = (v) => tb + v;
  const F = sides(TM.x0, TM.z0, TM.x1, TM.z1), LW = TM.x1 - TM.x0; // 63 x 59 m
  const win = (Fr, list) => {
    for (const w of list) {
      const units = w.units || 1, v0 = Y(w.v0), v1 = Y(w.v1);
      sash(V, GL, Fr, { u0: w.u0, u1: w.u1, v0, v1 }, { dep: 0.2, bar: 0.045, fc: WF, cols: units * 2, major: 2, tr: [v0 + (v1 - v0) * 0.56] });
      wbox(V, Fr, w.u0 - 0.06, w.u1 + 0.06, v0 - 0.11, v0, -0.04, 0.07, CONC, {});
    }
  };
  const doors = (Fr, list) => {
    for (const d of list) {
      wbox(V, Fr, d.u0, d.u1, Y(0), Y(d.h ?? 2.2), -0.24, -0.18, d.c || DOOR, { sides: false, top: false });
      if (d.tr !== false) sash(V, GL, Fr, { u0: d.u0, u1: d.u1, v0: Y(d.h ?? 2.2), v1: Y(d.v1 ?? 2.85) }, { dep: 0.2, bar: 0.05, fc: WF, cols: 1 });
      if (d.c === YEL) for (let k = 1; k < 8; k++) wbox(V, Fr, d.u0, d.u1, Y((k * (d.h ?? 2.9)) / 8) - 0.02, Y((k * (d.h ?? 2.9)) / 8) + 0.02, -0.18, -0.16, col(0xa8861c), { sides: false });
      wbox(V, Fr, d.u0 + 0.08, d.u0 + 0.14, Y(1.0), Y(1.06), -0.18, -0.12, MET, {});
    }
  };

  // --- south (apron) elevation: u on F.S runs east -> west, the photo runs west -> east ---
  const su = (uw) => LW - uw;
  const sHoles = [], sWin = [], sDoor = [];
  for (const [a, b, n] of S_GF) { const o = { u0: su(PX(b)), u1: su(PX(a)), v0: 0.72, v1: 2.92, units: n }; sHoles.push({ u0: o.u0, u1: o.u1, v0: Y(o.v0), v1: Y(o.v1) }); sWin.push(o); }
  for (const [a, b] of S_GFS) { const o = { u0: su(PX(b)), u1: su(PX(a)), v0: 1.5, v1: 2.75, units: 1 }; sHoles.push({ u0: o.u0, u1: o.u1, v0: Y(o.v0), v1: Y(o.v1) }); sWin.push(o); }
  for (const [a, b, n] of S_FF) { const o = { u0: su(PX(b)), u1: su(PX(a)), v0: 4.62, v1: 6.62, units: n }; sHoles.push({ u0: o.u0, u1: o.u1, v0: Y(o.v0), v1: Y(o.v1) }); sWin.push(o); }
  for (const a of S_DOORS) { const o = { u0: su(PX(a + 18)), u1: su(PX(a)) }; sHoles.push({ u0: o.u0, u1: o.u1, v0: Y(0), v1: Y(2.85) }); sDoor.push(o); }
  { const o = { u0: su(PX(1030)), u1: su(PX(993)), h: 3.0, c: YEL, tr: false }; sHoles.push({ u0: o.u0, u1: o.u1, v0: Y(0), v1: Y(3.0) }); sDoor.push(o); }
  brickWall(B, F.S, 0, LW, Y(-1.5), Y(7.08), sHoles, BR);
  win(F.S, sWin); doors(F.S, sDoor);
  wbox(V, F.S, -0.05, LW + 0.05, Y(-1.5), Y(0.28), -0.02, 0.05, CONC, {}); // exposed foundation
  wbox(V, F.S, -0.05, LW + 0.05, Y(3.3), Y(3.52), -0.02, 0.07, CONC, {}); // stringcourse
  for (const p of S_DSP) { const u = su(PX(p)); wbox(MT, F.S, u - 0.07, u + 0.07, Y(0.15), Y(7.0), 0.02, 0.15, DSP, {}); }
  for (const [p, f] of S_AC) { const u = su(PX(p)), v = f ? 4.64 : 0.74; wbox(V, F.S, u - 0.34, u + 0.34, Y(v), Y(v + 0.44), -0.25, 0.32, AC, { bottom: true }); }
  // apron sign band (13 m x 0.9 m) on the brick above the stringcourse, left of centre
  qn(SG, F.S.P(su(PX(345)), Y(3.56), 0.07), F.S.P(su(PX(640)), Y(3.56), 0.07), F.S.P(su(PX(640)), Y(4.42), 0.07), F.S.P(su(PX(345)), Y(4.42), 0.07), F.S.N, null, atlasUV(0, 0, 2048, 142));
  wbox(V, F.S, su(PX(640)) - 0.04, su(PX(345)) + 0.04, Y(3.52), Y(4.46), 0.0, 0.065, BLK, {});
  await y();

  // --- north (landside) elevation: two storeys, regular bays, vestibule ---
  const nHoles = [], nWin = [], nDoor = [];
  for (let k = 0; k < 14; k++) {
    const u = 2.3 + k * 4.5;
    if (u > 11.5 && u < 25.5) { const o = { u0: u - 1.15, u1: u + 1.15, v0: 4.62, v1: 6.62, units: 2 }; nHoles.push({ u0: o.u0, u1: o.u1, v0: Y(o.v0), v1: Y(o.v1) }); nWin.push(o); continue; }
    if (k === 8 || k === 12) { const o = { u0: u - 0.5, u1: u + 0.5 }; nHoles.push({ u0: o.u0, u1: o.u1, v0: Y(0), v1: Y(2.85) }); nDoor.push(o); }
    else { const o = { u0: u - 1.15, u1: u + 1.15, v0: 0.85, v1: 2.85, units: 2 }; nHoles.push({ u0: o.u0, u1: o.u1, v0: Y(o.v0), v1: Y(o.v1) }); nWin.push(o); }
    const o = { u0: u - 1.15, u1: u + 1.15, v0: 4.62, v1: 6.62, units: 2 }; nHoles.push({ u0: o.u0, u1: o.u1, v0: Y(o.v0), v1: Y(o.v1) }); nWin.push(o);
  }
  nHoles.push({ u0: 15.5, u1: 21.5, v0: Y(0), v1: Y(3.0) }); // into the vestibule
  brickWall(B, F.N, 0, LW, Y(-1.5), Y(7.08), nHoles, BR);
  win(F.N, nWin); doors(F.N, nDoor);
  wbox(V, F.N, -0.05, LW + 0.05, Y(-1.5), Y(0.28), -0.02, 0.05, CONC, {});
  wbox(V, F.N, -0.05, LW + 0.05, Y(3.3), Y(3.52), -0.02, 0.07, CONC, {});
  for (const u of [0.4, 13.0, 24.5, 40.0, 52.5, 62.6]) wbox(MT, F.N, u - 0.07, u + 0.07, Y(0.15), Y(7.0), 0.02, 0.15, DSP, {});
  // vestibule (x -1450..-1439, z 1190..1194) with glass doors, flat canopy and the old fascia sign
  {
    const vx0 = -1450, vx1 = -1439, vz0 = 1190.4, vz1 = 1194, vh = 3.7;
    const VF = sides(vx0, vz0, vx1, vz1);
    brickWall(B, VF.N, 0, VF.L ?? vx1 - vx0, Y(-1), Y(vh), [{ u0: 2.5, u1: 8.5, v0: Y(0), v1: Y(2.9) }], BR2);
    brickWall(B, VF.E, 0, vz1 - vz0, Y(-1), Y(vh), [], BR2); brickWall(B, VF.W, 0, vz1 - vz0, Y(-1), Y(vh), [], BR2);
    sash(V, GL, VF.N, { u0: 2.5, u1: 8.5, v0: Y(0), v1: Y(2.9) }, { dep: 0.15, bar: 0.06, fc: MET, cols: 4, tr: [Y(2.3)] });
    RF.quad([vx0, Y(vh), vz0], [vx0, Y(vh), vz1], [vx1, Y(vh), vz1], [vx1, Y(vh), vz0], DROOF, [0, 0], [0, 0.4], [1.4, 0.4], [1.4, 0]);
    wbox(V, VF.N, -1.2, vx1 - vx0 + 1.2, Y(3.1), Y(3.42), 0, 3.0, col(0xdcdad4), { bottom: true }); // canopy slab
    for (const u of [-0.9, vx1 - vx0 + 0.9]) wbox(MT, VF.N, u - 0.08, u + 0.08, Y(0), Y(3.1), 2.75, 2.9, MET, {});
    qn(SG, VF.N.P(vx1 - vx0, Y(3.12), 3.02), VF.N.P(0, Y(3.12), 3.02), VF.N.P(0, Y(3.41), 3.02), VF.N.P(vx1 - vx0, Y(3.41), 3.02), VF.N.N, null, atlasUV(1024, 160, 1024, 93));
  }
  await y();

  // --- west and east elevations (u on F.W runs south -> north, on F.E north -> south) ---
  const sideWins = (us, v0, v1, w = 1.25, units = 1) => us.map((u) => ({ u0: u - w, u1: u + w, v0, v1, units }));
  const wW = [...sideWins([3.0, 7.0, 44.0, 48.5, 53.0, 57.0], 0.85, 2.85, 1.1), ...sideWins([3.0, 7.0, 15, 22, 29, 36, 44.0, 48.5, 53.0, 57.0], 4.62, 6.62, 1.1)];
  const wD = [{ u0: 25.4, u1: 26.6 }, { u0: 39.3, u1: 40.5 }];
  brickWall(B, F.W, 0, TM.z1 - TM.z0, Y(-1.5), Y(7.08), [...wW, ...wD.map((d) => ({ ...d, v0: 0, v1: 2.85 }))].map((o) => ({ u0: o.u0, u1: o.u1, v0: Y(o.v0), v1: Y(o.v1) })), BR);
  win(F.W, wW); doors(F.W, wD);
  const eW = [...sideWins([3.0, 7.5, 12.0, 16.5, 51.5, 56.0], 0.85, 2.85, 1.1), ...sideWins([3.0, 7.5, 12.0, 16.5, 38, 44, 51.5, 56.0], 4.62, 6.62, 1.1)];
  const eD = [{ u0: 24.0, u1: 30.5, h: 4.3, c: col(0xb9bdbf), tr: false }, { u0: 33.0, u1: 34.1 }];
  brickWall(B, F.E, 0, TM.z1 - TM.z0, Y(-1.5), Y(7.08), [...eW, ...eD.map((d) => ({ ...d, v0: 0, v1: d.h ?? 2.85 }))].map((o) => ({ u0: o.u0, u1: o.u1, v0: Y(o.v0), v1: Y(o.v1) })), BR);
  win(F.E, eW); doors(F.E, eD);
  for (let k = 1; k < 10; k++) wbox(V, F.E, 24.0, 30.5, Y(k * 0.43) - 0.015, Y(k * 0.43) + 0.015, -0.18, -0.15, col(0x9a9ea0), { sides: false });
  for (const Fr of [F.W, F.E]) {
    wbox(V, Fr, -0.05, Fr.L + 0.05, Y(-1.5), Y(0.28), -0.02, 0.05, CONC, {});
    wbox(V, Fr, -0.05, Fr.L + 0.05, Y(3.3), Y(3.52), -0.02, 0.07, CONC, {});
  }
  // copings round the 2-storey perimeter
  for (const k of ['S', 'N', 'E', 'W']) wbox(V, F[k], -0.08, F[k].L + 0.08, Y(7.08), Y(7.3), -0.32, 0.07, CONC, {});
  await y();

  // --- roofs: south range, north range (dark lean-to + raised white strip), barrel hall ---
  const flat = (x0, z0, x1, z1, yy, c, s = 1 / 8) => RF.quad([x0, yy, z0], [x0, yy, z1], [x1, yy, z1], [x1, yy, z0], c, [x0 * s, z0 * s], [x0 * s, z1 * s], [x1 * s, z1 * s], [x1 * s, z0 * s]);
  flat(TM.x0, 1243, TM.x1, TM.z1, Y(7.2), WROOF);
  flat(TM.x0, TM.z0, TM.x1, 1203, Y(7.2), DROOF);
  flat(TM.x0 + 0.3, 1203, TM.x1 - 0.3, ZB[0], Y(7.6), WROOF);
  qn(V, [TM.x0 + 0.3, Y(7.2), 1203], [TM.x1 - 0.3, Y(7.2), 1203], [TM.x1 - 0.3, Y(7.6), 1203], [TM.x0 + 0.3, Y(7.6), 1203], [0, 0, -1], col(0xbdbdb8));
  const xa = TM.x0 + 0.3, xb = TM.x1 - 0.3, xc = (xa + xb) / 2, ha = (xb - xa) / 2, RISE = 4.6, RAD = (ha * ha + RISE * RISE) / (2 * RISE);
  const arch = (x) => Y(7.15) + Math.sqrt(Math.max(0, RAD * RAD - (x - xc) * (x - xc))) - (RAD - RISE);
  const NA = 36, ax = (i) => xa + ((xb - xa) * i) / NA;
  let arc = 0;
  for (let i = 0; i < NA; i++) {
    const x0 = ax(i), x1 = ax(i + 1), y0 = arch(x0), y1 = arch(x1), l = Math.hypot(x1 - x0, y1 - y0);
    RF.quad([x0, y0, ZB[0]], [x0, y0, ZB[1]], [x1, y1, ZB[1]], [x1, y1, ZB[0]], col(0xf4f4f2), [arc / 8, ZB[0] / 0.5 / 16], [arc / 8, ZB[1] / 0.5 / 16], [(arc + l) / 8, ZB[1] / 0.5 / 16], [(arc + l) / 8, ZB[0] / 0.5 / 16]);
    arc += l;
  }
  // gable trims as ribbons (fascia 0.35 m) + north clerestory glazing / dark infill + south infill
  for (const [z, dir] of [[ZB[0], -1], [ZB[1], 1]]) {
    for (let i = 0; i < NA; i++) {
      const x0 = ax(i), x1 = ax(i + 1), y0 = arch(x0), y1 = arch(x1), zf = z + dir * 0.12;
      qn(MT, [x0, y0 - 0.38, zf], [x1, y1 - 0.38, zf], [x1, y1 + 0.06, zf], [x0, y0 + 0.06, zf], [0, 0, dir], col(0xd8d8d4));
      qn(MT, [x0, y0 + 0.06, z], [x1, y1 + 0.06, z], [x1, y1 + 0.06, zf], [x0, y0 + 0.06, zf], [0, 1, 0], col(0xd8d8d4));
      const base = z === ZB[0] ? Y(7.6) : Y(7.2), gTop = Y(9.5);
      if (z === ZB[0]) {
        const g0 = Math.min(y0 - 0.38, gTop), g1 = Math.min(y1 - 0.38, gTop);
        if (g0 > base + 0.1 || g1 > base + 0.1) qn(GL, [x0, base + 0.25, z], [x1, base + 0.25, z], [x1, Math.max(base + 0.25, g1), z], [x0, Math.max(base + 0.25, g0), z], [0, 0, -1], null);
        if (y0 - 0.38 > gTop || y1 - 0.38 > gTop) qn(V, [x0, gTop, z - 0.02], [x1, gTop, z - 0.02], [x1, Math.max(gTop, y1 - 0.38), z - 0.02], [x0, Math.max(gTop, y0 - 0.38), z - 0.02], [0, 0, -1], col(0x3c4044));
      } else qn(V, [x0, base, z], [x1, base, z], [x1, y1, z], [x0, y0, z], [0, 0, 1], col(0x55585b));
    }
  }
  // clerestory mullions / sill / head bar on the north gable
  for (let x = xa + 1.5; x < xb - 0.5; x += 1.6) { const top = Math.min(arch(x) - 0.38, Y(9.5)); if (top > Y(7.9)) wbox(V, { P: (u, yy, d) => [x + u, yy, ZB[0] - d], N: [0, 0, -1], T: [1, 0, 0] }, -0.05, 0.05, Y(7.85), top, -0.02, 0.08, col(0x2f3a36), {}); }
  wbox(V, { P: (u, yy, d) => [xa + u, yy, ZB[0] - d], N: [0, 0, -1], T: [1, 0, 0] }, 3.5, xb - xa - 3.5, Y(7.6), Y(7.86), -0.02, 0.1, col(0x2f3a36), {});
  wbox(V, { P: (u, yy, d) => [xa + u, yy, ZB[0] - d], N: [0, 0, -1], T: [1, 0, 0] }, 9.0, xb - xa - 9.0, Y(9.46), Y(9.56), -0.02, 0.1, col(0x2f3a36), {});
  await y();

  // --- attic band on the south range (set back 0.6 m), red infill panels, dark metal coping ---
  {
    const ax0 = TM.x0 + PX(175), ax1 = TM.x0 + PX(1100), az0 = 1249.6, az1 = TM.z1 - 0.6;
    const AF = sides(ax0, az0, ax1, az1), n = 25, pitch = (ax1 - ax0) / n, ah = [];
    for (let i = 0; i < n; i++) { const u = (i + 0.5) * pitch; ah.push({ u0: u - 0.42, u1: u + 0.42, v0: Y(7.95), v1: Y(8.75) }); }
    brickWall(B, AF.S, 0, ax1 - ax0, Y(7.2), Y(9.55), ah, BR, { reveal: 0.1 });
    for (const k of ['N', 'E', 'W']) brickWall(B, AF[k], 0, AF[k].L, Y(7.2), Y(9.55), [], BR);
    for (const o of ah) wbox(V, AF.S, o.u0, o.u1, o.v0, o.v1, -0.12, -0.08, RED, { sides: false, top: false });
    for (const k of ['S', 'N', 'E', 'W']) wbox(MT, AF[k], -0.06, AF[k].L + 0.06, Y(9.55), Y(9.72), -0.2, 0.05, col(0x3a3a3a), {});
    flat(ax0, az0, ax1, az1, Y(9.7), WROOF);
  }
  // end blocks rising above the coping at both ends of the apron range
  brickBlock(B, V, TM.x0, 1243, TM.x0 + 2.4, TM.z1, Y(7.08), Y(8.75), BR, { top: col(0x8f8f8a), skip: '' });
  brickBlock(B, V, TM.x1 - 3.6, 1243, TM.x1, TM.z1, Y(7.08), Y(8.55), BR, { top: col(0x8f8f8a) });
  // brick piers at the barrel hall corners (landside), chimney + flue, masts, roof plant
  brickBlock(B, V, TM.x0, ZB[0], TM.x0 + 3.2, ZB[0] + 3.4, Y(7.08), Y(9.6), BR, { top: col(0x8f8f8a) });
  brickBlock(B, V, TM.x1 - 3.2, ZB[0], TM.x1, ZB[0] + 3.4, Y(7.08), Y(9.6), BR, { top: col(0x8f8f8a) });
  brickBlock(B, V, -1455.4, 1247.6, -1453.6, 1249.4, Y(7.2), Y(12.2), BR2, { cap: CONC, capH: 0.22, capD: 0.1, top: col(0x333333) });
  brickBlock(B, V, -1453.5, 1248.0, -1452.6, 1248.9, Y(7.2), Y(10.9), BR2, { cap: CONC, top: col(0x333333) });
  for (const [x, z, t] of [[TM.x0 + PX(405), 1251.2, 13.6], [TM.x0 + PX(500), 1251.4, 13.2]]) { MT.tube([x, Y(9.7), z], [x, Y(t), z], 0.04, 5, col(0x9a9a9a)); MT.tube([x, Y(t - 2.5), z], [x + 0.5, Y(t - 2.5), z], 0.015, 3, col(0x9a9a9a)); }
  V.box(-1436.5, 1197.5, 5.5, 1.5, 0, Y(7.2), Y(8.4), AC); V.box(-1436.5, 1197.5, 5.3, 1.3, 0, Y(8.4), Y(8.5), col(0x8c8c88));
  V.box(-1436, 1243.65, 18.5, 0.35, 0, Y(7.2), Y(7.8), col(0x6a6c6e)); // duct along the hall's south edge
  for (const [x, z, sx, sz] of [[-1420, 1246.5, 1.3, 1.0], [-1412, 1246.5, 1.0, 0.8], [-1446, 1198, 1.0, 1.0], [-1414, 1200, 1.6, 1.1], [-1406, 1207, 1.2, 0.9]]) { V.box(x, z, sx, sz, 0, Y(7.2), Y(8.2), AC); V.cyl(x, z, Math.min(sx, sz) * 0.5, Y(8.2), Y(8.35), 8, col(0x55575a)); }
  for (let x = -1452; x < -1406; x += 7.5) V.cyl(x, 1209, 0.25, Y(7.6), Y(8.3), 6, col(0x8a8a86));
  await y();

  // ================= Amelia Earhart Terminal =================
  const ab = S.at(-1480, AE.z0 - 0.5) + 0.17, YA = (v) => ab + v; // floor = plaza level at the entrance
  const A = sides(AE.x0, AE.z0, AE.x1, AE.z1), AW = AE.x1 - AE.x0, AD = AE.z1 - AE.z0;
  const PH = 5.0, TOP = 6.3;
  // context: the enterable lobby + gate lounge (lib/airport-terminal-interior.js; team alt/context). GE holds the glazing
  // that looks into it (portal side lites + transom, apron windows and door, lounge window): parallax glass while the
  // interior is hidden, the same geometry with clear glass while it shows. GD is the door-bay glass, drawn only while hidden.
  const int = airportTerminalInterior(ab), GE = new GB({ color: false }), GD = new GB({ color: false });
  const panelWall = (Fr, holes, u0 = 0, u1 = Fr.L) => {
    wallHoles(PN, Fr, u0, u1, YA(-1.4), YA(PH), holes, { color: col(0xffffff), su: 1 / 4.8, sv: 1 / 4.8, reveal: 0.18 });
    wallHoles(RB, Fr, u0, u1, YA(PH), YA(TOP), [], { color: col(0xffffff), su: 1 / 2.4, sv: 1 / 1.3, d: 0.04 });
    wbox(MT, Fr, u0 - 0.06, u1 + 0.06, YA(TOP), YA(TOP + 0.14), -0.3, 0.08, BLK, {});
    wbox(V, Fr, u0 - 0.02, u1 + 0.02, YA(-1.4), YA(0.02), -0.02, 0.03, col(0x9c9a94), {});
  };
  // north (landside): sign wall + planter west of the cream portal; dark wall under the canopy east of it
  const portal = { u0: 12.6, u1: 16.6 }, nHolesA = [{ u0: portal.u0, u1: portal.u1, v0: YA(0), v1: YA(3.7) }];
  panelWall(A.N, nHolesA);
  // cream portal frame
  // portal surround: buff / tan square tile cladding (photo, left edge of the sign wall), 0.6 m tiles with darker joints
  const TAN = col(0xc8a67e), TJ = col(0x8f7556);
  wbox(V, A.N, portal.u0 - 0.9, portal.u0, YA(0), YA(4.3), -0.2, 0.32, TAN, {});
  wbox(V, A.N, portal.u1, portal.u1 + 0.9, YA(0), YA(4.3), -0.2, 0.32, TAN, {});
  wbox(V, A.N, portal.u0, portal.u1, YA(3.7), YA(4.3), -0.2, 0.32, TAN, { bottom: true });
  for (let k = 1; k < 8; k++) { const yy = YA(0.6 * k); for (const [a, b] of [[portal.u0 - 0.9, portal.u0], [portal.u1, portal.u1 + 0.9]]) wbox(V, A.N, a, b, yy - 0.006, yy + 0.006, 0.32, 0.325, TJ, { sides: false, top: false }); }
  for (const u of [portal.u0 - 0.45, portal.u1 + 0.45]) wbox(V, A.N, u - 0.006, u + 0.006, YA(0), YA(4.3), 0.32, 0.325, TJ, { sides: false, top: false });
  for (let u = portal.u0 + 0.6; u < portal.u1 - 0.1; u += 0.6) wbox(V, A.N, u - 0.006, u + 0.006, YA(3.7), YA(4.3), 0.32, 0.325, TJ, { sides: false, top: false });
  // context: the portal's middle two bays are the automatic sliding doors (open into the interior): frame + transom from
  // sash(), its single glass quad dropped; side lites and transom glass in GE, door-bay glass in GD; the meeting post only
  // above the door header; the door pulls are gone (sliding leaves)
  {
    const h = { u0: portal.u0, u1: portal.u1, v0: YA(0), v1: YA(3.7) }, dh = YA(2.5), dg = -0.5, P = A.N.P, d0 = portal.u0 + 1, d1 = portal.u1 - 1;
    sash(V, new GB({ color: false }), A.N, h, { dep: 0.5, bar: 0.06, fc: BLK, cols: 1, tr: [dh] });
    for (const u of [d0, d1]) wbox(V, A.N, u - 0.03, u + 0.03, h.v0, h.v1, dg - 0.01, dg + 0.05, BLK, { top: false });
    wbox(V, A.N, (d0 + d1) / 2 - 0.03, (d0 + d1) / 2 + 0.03, dh, h.v1, dg - 0.01, dg + 0.05, BLK, { top: false });
    const gq = (gb, a, b, y0, y1) => qn(gb, P(a, y0, dg), P(b, y0, dg), P(b, y1, dg), P(a, y1, dg), A.N.N, null);
    gq(GE, h.u0, d0, h.v0, h.v1); gq(GE, d1, h.u1, h.v0, h.v1); gq(GE, d0, d1, dh, h.v1); gq(GD, d0, d1, h.v0, dh);
  }
  // sign wall letters
  qn(LT, A.N.P(10.6, YA(1.95), 0.05), A.N.P(4.6, YA(1.95), 0.05), A.N.P(4.6, YA(4.45), 0.05), A.N.P(10.6, YA(4.45), 0.05), A.N.N, null, atlasUV(0, 160, 1024, 427));
  // vertical-ribbed dark metal cladding on the lower volume west of the sign wall (viewer's right in the entrance photo)
  const CLU = 3.7;
  wbox(V, A.N, 0, CLU, YA(-1.4), YA(5.3), 0, 0.2, col(0x26282b), { top: false });
  wallHoles(RB, A.N, -0.2, CLU, YA(-1.4), YA(5.3), [], { color: col(0xd8d8d8), su: 1 / 2.4, sv: 1 / 1.3, d: 0.21 });
  wbox(MT, A.N, -0.24, CLU + 0.04, YA(5.3), YA(5.45), -0.02, 0.26, BLK, {});
  wbox(V, A.W, A.W.L - 1.6, A.W.L, YA(-1.4), YA(5.3), 0, 0.19, col(0x26282b), { top: false });
  wallHoles(RB, A.W, A.W.L - 1.6, A.W.L + 0.21, YA(-1.4), YA(5.3), [], { color: col(0xd8d8d8), su: 1 / 2.4, sv: 1 / 1.3, d: 0.2 });
  wbox(MT, A.W, A.W.L - 1.64, A.W.L + 0.25, YA(5.3), YA(5.45), -0.02, 0.24, BLK, {});
  // planter (entrance photo): a low dark box filled with big broad-leaf plants in four leaf colours (white caladium,
  // chartreuse elephant ear, burgundy coleus / sweet potato, rose caladium), tall at the back and shorter in front, and a
  // dense band of pink flowers along the front that spills over the lip and hangs down the face of the box
  const PL0 = CLU + 0.25, PL1 = portal.u0 - 0.95, PTOP = 0.5;
  wbox(V, A.N, PL0, PL1, YA(-0.17), YA(PTOP), 0, 1.0, col(0x1b1c1e), {});
  wbox(V, A.N, PL0 + 0.06, PL1 - 0.06, YA(PTOP - 0.06), YA(PTOP - 0.04), 0.06, 0.94, col(0x2a1f17), { sides: false });
  {
    const R = rng(7), up = [0, 1, 0];
    const card = (p, w, ht, th, uv) => {
      const c = Math.cos(th) * w / 2, s = Math.sin(th) * w / 2;
      const a = [p[0] - c, p[1], p[2] - s], b = [p[0] + c, p[1], p[2] + s], b2 = [b[0], p[1] + ht, b[2]], a2 = [a[0], p[1] + ht, a[2]];
      qn(PG, a, b, b2, a2, up, null, uv); qn(PG, b, a, a2, b2, up, null, [uv[1], uv[0], uv[3], uv[2]]);
    };
    const CAL = atlasUV(1024, 770, 256, 250), FLW = atlasUV(1290, 770, 256, 250), CHA = atlasUV(1556, 770, 244, 250), SPL = atlasUV(1800, 770, 248, 250);
    const BUR = atlasUV(1544, 510, 250, 250), PNK = atlasUV(1796, 510, 250, 250);
    const pick = () => { const r = R(); return r < 0.32 ? CAL : r < 0.64 ? CHA : r < 0.86 ? BUR : PNK; };
    const ys = YA(PTOP - 0.05);
    // back layer against the wall: tall clumps of big leaves (foliage tops ~1.5 m above the walk, as in the photo)
    for (let u = PL0 + 0.3; u < PL1 - 0.2; u += 0.42 + R() * 0.16) {
      const p = A.N.P(u, ys, 0.26 + R() * 0.1), th = R() * Math.PI, uv = pick(), sz = 1.45 + R() * 0.45;
      for (let k = 0; k < 3; k++) card(p, sz, sz * 0.95, th + k * Math.PI / 3, uv);
    }
    // middle layer: shorter clumps between the back row and the flowers
    for (let u = PL0 + 0.45; u < PL1 - 0.3; u += 0.4 + R() * 0.14) {
      const p = A.N.P(u, ys, 0.55 + (R() - 0.5) * 0.1), th = R() * Math.PI, uv = pick(), sz = 1.0 + R() * 0.35;
      for (let k = 0; k < 3; k++) card(p, sz, sz * 0.9, th + k * Math.PI / 3, uv);
    }
    // front: pink flower mounds (green showing between the flowers), uneven heights, right up to the lip
    for (let u = PL0 + 0.1; u < PL1 - 0.1; u += 0.2 + R() * 0.1) {
      const p = A.N.P(u, ys, (R() < 0.5 ? 0.72 : 0.88) + (R() - 0.5) * 0.06), th = R() * Math.PI, sz = 0.65 + R() * 0.3;
      for (let k = 0; k < 2; k++) card(p, sz, sz * (0.5 + R() * 0.2), th + k * Math.PI / 2, FLW);
    }
    // spill: trailing strands over the lip in loose clumps (gaps where the black box face shows), uneven lengths
    // (photo: most of the lip is hidden; long green runners reach the walk along most of the box, the black face shows
    // only in narrow gaps). Two staggered layers so the face never reads as a dark strip under the flowers.
    for (let layer = 0; layer < 2; layer++) for (let u = PL0 - 0.08 + layer * 0.14; u < PL1 - 0.2; u += 0.24 + R() * 0.18) {
      if (R() < (layer ? 0.35 : 0.06)) continue;
      const long = R() < (layer ? 0.4 : 0.66) || u < PL0 + 0.6, w = 0.45 + R() * 0.3, top = YA(PTOP + 0.12 + R() * 0.1);
      const bot = long ? YA(-0.14 + R() * 0.08) : YA(PTOP - 0.45 - R() * 0.25), d = 1.02 + layer * 0.03 + R() * 0.03;
      qn(PG, A.N.P(u + w, bot, d), A.N.P(u, bot, d), A.N.P(u, top, d), A.N.P(u + w, top, d), A.N.N, null, SPL);
    }
    // ends: runners trailing round the corners of the box
    for (const [F, u0] of [[A.N, PL0 - 0.02]]) {
      const d0 = 0.2;
      for (let k = 0; k < 3; k++) { const dd = d0 + k * 0.28, top = YA(PTOP + 0.1), bot = YA(-0.05 - R() * 0.1); qn(PG, F.P(u0 - 0.03, bot, dd), F.P(u0 - 0.03, bot, dd + 0.4), F.P(u0 - 0.03, top, dd + 0.4), F.P(u0 - 0.03, top, dd), [-1, 0, 0], null, SPL); }
    }
  }
  // canopy (deep, black) over the entrance and the walk east to the TERM gate
  {
    const cx0 = -1483.6, cx1 = -1465.6, cz0 = 1210.1, cz1 = AE.z0, top = YA(4.6), sof = YA(4.0);
    const CF = sides(cx0, cz0, cx1, cz1);
    for (const k of ['N', 'E', 'W']) wbox(V, CF[k], 0, CF[k].L, sof, top, -0.05, 0.02, BLK, { sides: false, top: false });
    V.quad([cx0, top, cz0], [cx0, top, cz1], [cx1, top, cz1], [cx1, top, cz0], col(0x232425));
    V.quad([cx0, sof, cz0], [cx1, sof, cz0], [cx1, sof, cz1], [cx0, sof, cz1], col(0x1d1e20));
    for (const x of [-1482.6, -1475.0, -1466.6]) V.box(x, cz0 + 0.5, 0.11, 0.11, 0, YA(0), sof, BLK);
    for (const x of [-1480.5, -1477, -1470]) V.box(x, cz0 + 2.2, 0.25, 0.25, 0, sof - 0.04, sof, col(0xfff8e8), { top: false, bottom: true });
    // bench + bin under the canopy
    V.box(-1474, AE.z0 - 0.7, 0.9, 0.25, 0, YA(0.42), YA(0.48), col(0x2a2a2a)); V.box(-1474, AE.z0 - 0.55, 0.9, 0.04, 0, YA(0.48), YA(0.9), col(0x2a2a2a));
    V.cyl(-1468.3, AE.z0 - 0.8, 0.28, YA(0), YA(1.0), 8, col(0x1a1a1a));
  }
  // rooftop louvred screen
  {
    const lx0 = -1485.5, lx1 = -1477.0, lz0 = 1217.6, lz1 = 1223.6, y0 = YA(TOP), y1 = YA(TOP + 2.1);
    const LF = sides(lx0, lz0, lx1, lz1);
    for (const k of ['S', 'N', 'E', 'W']) {
      const Fr = LF[k];
      for (const u of [0, Fr.L]) wbox(MT, Fr, u - 0.06, u + 0.06, y0, y1, -0.12, 0, BLK, {});
      for (let u = 1.4; u < Fr.L - 0.4; u += 1.4) wbox(MT, Fr, u - 0.04, u + 0.04, y0, y1, -0.1, 0, BLK, {});
      wbox(MT, Fr, 0, Fr.L, y1 - 0.12, y1, -0.12, 0, BLK, {});
      for (let yy = y0 + 0.15; yy < y1 - 0.12; yy += 0.17) qn(MT, Fr.P(0, yy, -0.02), Fr.P(Fr.L, yy, -0.02), Fr.P(Fr.L, yy + 0.1, -0.1), Fr.P(0, yy + 0.1, -0.1), [Fr.N[0], 0.7, Fr.N[2]], col(0x2e3033));
    }
    V.box((lx0 + lx1) / 2, (lz0 + lz1) / 2, 3.6, 2.4, 0, y0, y0 + 1.6, col(0x8d9094));
  }
  // south (airside): gate-lounge glazing + door; west / east: service doors, a few windows
  const sA = [{ u0: 3.5, u1: 10.6, v0: YA(0.25), v1: YA(3.4) }, { u0: 11.0, u1: 12.8, v0: YA(0), v1: YA(2.6) }, { u0: 13.2, u1: 19.5, v0: YA(0.25), v1: YA(3.4) }];
  panelWall(A.S, sA);
  sash(V, GE, A.S, sA[0], { dep: 0.15, bar: 0.06, fc: BLK, cols: 5, tr: [YA(2.6)] }); sash(V, GE, A.S, sA[2], { dep: 0.15, bar: 0.06, fc: BLK, cols: 4, tr: [YA(2.6)] }); // context: GE
  sash(V, GE, A.S, sA[1], { dep: 0.15, bar: 0.07, fc: BLK, cols: 2, tr: [YA(2.1)] });
  wbox(V, A.S, 2.5, 20.5, YA(3.7), YA(3.95), 0, 2.2, BLK, { bottom: true });
  const wA = [{ u0: 6.0, u1: 7.1, v0: YA(0), v1: YA(2.3) }, { u0: 14, u1: 16.5, v0: YA(1.0), v1: YA(2.6) }, { u0: 24, u1: 26.5, v0: YA(1.0), v1: YA(2.6) }];
  panelWall(A.W, wA); wA.slice(1).forEach((o, i) => sash(V, i ? GL : GE, A.W, o, { dep: 0.15, bar: 0.05, fc: BLK, cols: 2 })); // context: lounge window in GE
  wbox(V, A.W, 6.0, 7.1, YA(0), YA(2.25), -0.2, -0.16, CHAR, { sides: false, top: false });
  const eA = [{ u0: 5.5, u1: 6.6, v0: YA(0), v1: YA(2.3) }, { u0: 20, u1: 21.1, v0: YA(0), v1: YA(2.3) }];
  panelWall(A.E, eA); for (const o of eA) wbox(V, A.E, o.u0, o.u1, YA(0), YA(2.25), -0.2, -0.16, CHAR, { sides: false, top: false });
  RF.quad([AE.x0, YA(TOP - 0.25), AE.z0], [AE.x0, YA(TOP - 0.25), AE.z1], [AE.x1, YA(TOP - 0.25), AE.z1], [AE.x1, YA(TOP - 0.25), AE.z0], DROOF, [0, 0], [0, 4], [3, 4], [3, 0]);
  for (const [x, z] of [[-1490, 1232], [-1480, 1240], [-1488, 1243]]) { V.box(x, z, 1.3, 0.9, 0, YA(TOP - 0.25), YA(TOP + 0.9), col(0xa9acaf)); }
  await y();

  // ================= ground: lot, lane, walks, curbs, paint =================
  const LIFT = 0.07, WL = 0.2;
  drapeRect(GR, S, LOT.x0, LOT.z0, LOT.x1, LOT.z1, LIFT, col(0xffffff));
  drapeRect(GR, S, LANE.x0, LANE.z0, LANE.x1, LANE.z1, LIFT, col(0xf4f4f4));
  drapeRect(GR, S, WALK.x0, WALK.z0, WALK.x1, WALK.z1, WL, col(0xf8f6f0), 2);
  drapeRect(GR, S, -1463, 1187, -1400, 1194, WL, col(0xf8f6f0), 2); // TERM north walk
  drapeRect(GR, S, NLOT.x0, NLOT.z0, NLOT.x1, NLOT.z1, LIFT, col(0x9a9894)); // older asphalt-ish lot
  drapeRect(GR, S, -1500, 1200, -1470, 1207.5, LIFT, col(0xffffff));
  curb(V, S, [WALK.x1, WALK.z0], [WALK.x0, WALK.z0], LIFT - 0.05, WL, col(0xd8d6ce)); // faces north
  curb(V, S, [WALK.x0, WALK.z1], [WALK.x0, WALK.z0], LIFT - 0.05, WL, col(0xd8d6ce)); // faces west
  curb(V, S, [-1400, 1187], [-1463, 1187], LIFT - 0.05, WL, col(0xd8d6ce));
  stripe(GR, S, [WALK.x0 + 0.3, WALK.z0 + 0.34], [WALK.x1, WALK.z0 + 0.34], 0.6, WL + 0.015, col(0x1c1d1f)); // dark tactile band at the curb
  for (let x = WALK.x0 + 0.5; x < WALK.x1; x += 0.6) stripe(GR, S, [x, WALK.z0 + 0.04], [x, WALK.z0 + 0.64], 0.035, WL + 0.02, col(0x101112)); // grooves
  // lane paint (traffic runs east along the curb): north edge line, dashed lane line, solid line by the curb lane, arrows,
  // DROP OFF / ONLY legend in the curb lane (reads for an eastbound driver)
  stripe(PT, S, [LANE.x0 + 30, LANE.z0 + 0.25], [LANE.x1, LANE.z0 + 0.25], 0.12, LIFT + 0.01, WHITE);
  stripe(PT, S, [LANE.x0 + 30, LANE.z1 - 0.45], [LANE.x1 - 2, LANE.z1 - 0.45], 0.15, LIFT + 0.01, WHITE);
  for (let x = LANE.x0 + 32; x < LANE.x1 - 4; x += 9) stripe(PT, S, [x, 1203.75], [x + 3, 1203.75], 0.12, LIFT + 0.01, WHITE);
  const arrow = (x, z) => {
    stripe(PT, S, [x - 3.0, z], [x, z], 0.25, LIFT + 0.01, WHITE);
    PT.tri([x + 1.5, S.at(x + 1.5, z) + LIFT + 0.01, z], [x, S.at(x, z - 0.8) + LIFT + 0.01, z - 0.8], [x, S.at(x, z + 0.8) + LIFT + 0.01, z + 0.8], WHITE);
  };
  arrow(-1528, 1201.9); arrow(-1505, 1201.9); arrow(-1530, 1205.6);
  for (const x0 of [-1497, -1520]) { const x1 = x0 + 4.6, z0 = 1204.25, z1 = 1207.0, ya = S.at(x0, 1205.6) + LIFT + 0.02, yb = S.at(x1, 1205.6) + LIFT + 0.02; qn(SG, [x0, ya, z0], [x0, ya, z1], [x1, yb, z1], [x1, yb, z0], [0, 1, 0], null, atlasUV(1024, 500, 512, 256)); }
  // stalls: three rows in the new lot, two in the north lot
  const cars = [], R = rng(1949);
  const park = (list, p = 0.78) => { for (const s of list) if (R() < p) cars.push({ ...s, flip: R() < 0.5, c: CAR_COLOURS[(R() * CAR_COLOURS.length) | 0], suv: R() < 0.4 }); };
  park(stallRow(PT, S, [LOT.x0 + 3, LOT.z0], [1, 0], 23, 2.75, 5.4, 1, LIFT + 0.01));
  park(stallRow(PT, S, [LOT.x0 + 3, 1192.3], [1, 0], 23, 2.75, 5.4, -1, LIFT + 0.01), 0.7);
  park(stallRow(PT, S, [LOT.x0 + 3, 1192.3], [1, 0], 23, 2.75, 5.4, 1, LIFT + 0.01), 0.65);
  stripe(PT, S, [LOT.x0 + 3, 1192.3], [LOT.x0 + 3 + 23 * 2.75, 1192.3], 0.1, LIFT + 0.01, WHITE);
  park(stallRow(PT, S, [NLOT.x0 + 4, NLOT.z0 + 0.5], [1, 0], 18, 2.75, 5.4, 1, LIFT + 0.01), 0.8);
  park(stallRow(PT, S, [NLOT.x0 + 4, NLOT.z1 - 0.5], [1, 0], 18, 2.75, 5.4, -1, LIFT + 0.01), 0.75);
  // accessible stalls (blue) near the curb in the north lot
  for (let i = 0; i < 3; i++) drapeRect(PT, S, NLOT.x0 + 22 + i * 2.75 + 0.15, NLOT.z1 - 5.9, NLOT.x0 + 22 + i * 2.75 + 2.6, NLOT.z1 - 0.5, LIFT + 0.012, col(0x2a5db0), 3);
  await y();
  // bollards, lights, fences, signs
  for (let x = WALK.x0 + 0.8; x < WALK.x1 - 0.5; x += 1.9) bollard(V, x, S.at(x, WALK.z0 + 0.9) + WL, WALK.z0 + 0.9);
  for (let x = -1462; x < -1401; x += 2.2) if (x < -1451.5 || x > -1437.5) bollard(V, x, S.at(x, 1187.6) + WL, 1187.6);
  for (const [x, z] of [[-1560, 1186.2], [-1540, 1186.2], [-1520, 1186.2], [-1560, 1198.4], [-1535, 1198.4], [-1510, 1198.4], [-1445, 1178], [-1425, 1178], [-1405, 1178]]) lotLight(V, x, S.at(x, z), z, 9.5, Math.PI / 2, true);
  for (const x of [-1497]) lotLight(V, x, S.at(x, 1209) + WL, 1209, 7, -Math.PI / 2);
  fenceRun(FN, V, S, [[-1580, 1214.6], [AE.x0 - 0.1, 1214.6]]);
  fenceRun(FN, V, S, [[AE.x1 + 0.1, 1216.3], [-1468.5, 1216.3]]);
  fenceRun(FN, V, S, [[-1465.6, 1216.3], [TM.x0 - 0.05, 1216.3]]);
  fenceRun(FN, V, S, [[-1468.5, 1216.3], [-1465.6, 1216.3]], 2.1); // gate leaf (taller)
  { const x = -1500.5, z = 1207.0, yy = S.at(x, z) + LIFT; MT.tube([x, yy, z], [x, yy + 2.6, z], 0.035, 5, col(0x8a8a8a)); qn(SG, [x + 0.3, yy + 1.7, z - 0.03], [x - 0.3, yy + 1.7, z - 0.03], [x - 0.3, yy + 2.6, z - 0.03], [x + 0.3, yy + 2.6, z - 0.03], [0, 0, -1], null, atlasUV(1600, 300, 128, 192)); }
  // parked cars (instanced, two body styles)
  for (const suv of [false, true]) {
    const list = cars.filter((c) => c.suv === suv).map((c) => ({ p: [c.x, S.at(c.x, c.z) + LIFT, c.z], yaw: c.yaw + (c.flip ? Math.PI : 0) + (R() - 0.5) * 0.05, c: c.c }));
    if (list.length) group.add(instances(carGeometry(suv), M.vc, list, { colors: true, cast: true }));
  }
  await y();

  // ================= far LOD (merged boxes) =================
  const FAR = new GB();
  FAR.box((TM.x0 + TM.x1) / 2, (TM.z0 + TM.z1) / 2, LW / 2, (TM.z1 - TM.z0) / 2, 0, Y(-1.5), Y(7.25), col(0x8a6a60));
  FAR.box((TM.x0 + TM.x1) / 2, 1251, 23, 1.4, 0, Y(7.2), Y(9.7), col(0x8a6a60));
  for (let i = 0; i < 8; i++) { const x0 = xa + ((xb - xa) * i) / 8, x1 = xa + ((xb - xa) * (i + 1)) / 8; FAR.quad([x0, arch(x0), ZB[0]], [x0, arch(x0), ZB[1]], [x1, arch(x1), ZB[1]], [x1, arch(x1), ZB[0]], col(0xe8e8e6)); qn(FAR, [x0, Y(7.6), ZB[0]], [x1, Y(7.6), ZB[0]], [x1, arch(x1), ZB[0]], [x0, arch(x0), ZB[0]], [0, 0, -1], col(0x4a5452)); }
  FAR.box((AE.x0 + AE.x1) / 2, (AE.z0 + AE.z1) / 2, AW / 2, AD / 2, 0, YA(-1.4), YA(TOP + 0.14), col(0x2c2e31));
  FAR.box(-1474.6, 1212.4, 9, 2.3, 0, YA(4.0), YA(4.6), col(0x1e1f20));
  FAR.box(-1454.5, 1248.5, 0.9, 0.9, 0, Y(7.2), Y(12.2), col(0x7a5a52));
  const far = FAR.mesh(M.vc, { cast: false }); far.visible = false;

  // ================= assemble =================
  const near = new Group(); near.name = ID + '-near';
  const add = (gb, mat, o) => { if (gb.n) { const m = gb.mesh(mat, o); near.add(m); return m; } };
  add(B, M.brick); add(V, M.vc); add(MT, M.met); add(RF, M.roof); add(GL, M.glass, { cast: false });
  // context: Earhart glazing into the interior (see GE / GD above): parallax while hidden, clear while the interior shows
  const geHid = add(GE, M.glass, { cast: false }), geShow = new Mesh(geHid.geometry, int.glass), doorGlass = add(GD, M.glass, { cast: false });
  geShow.name = ID + '-earhart-clear-glass'; geShow.visible = false; near.add(geShow);
  add(PN, panelMat); add(RB, ribMat); add(SG, signMat, { cast: false });
  // brushed-gold letters on the shaded north wall: a little self-light so they read like the photos (metal catching skylight)
  const letterMat = signMat.clone(); letterMat.emissive.set(0xffffff); letterMat.emissiveMap = signMat.map; letterMat.emissiveIntensity = 0.42; letterMat.metalness = 0.35; letterMat.roughness = 0.4;
  add(LT, letterMat, { cast: false });
  const plantMat = signMat.clone(); plantMat.emissive.set(0xffffff); plantMat.emissiveMap = signMat.map; plantMat.emissiveIntensity = 0.2; plantMat.roughness = 0.8; plantMat.metalness = 0;
  add(PG, plantMat, { cast: false }); add(GR, M.ground, { cast: false }); add(PT, M.paint, { cast: false }); add(FN, M.fence);
  group.children.filter((c) => c.isInstancedMesh).forEach((c) => near.add(c));
  group.add(near, far);
  const C = [-1450, 1215], FARD = 300;
  group.add(pump((cam) => { const d = Math.hypot(cam.position.x - C[0], cam.position.z - C[1]); const n = d < FARD; if (near.visible !== n) { near.visible = n; far.visible = !n; } }));

  const sum = (o) => { let t = 0; o.traverse((m) => { if (m.isMesh && m.geometry.attributes.position) t += (m.geometry.index ? m.geometry.index.count : m.geometry.attributes.position.count) / 3 * (m.isInstancedMesh ? m.count : 1); }); return Math.round(t); };
  const stats = { tris: sum(near), trisFar: sum(far), draws: near.children.length, cars: cars.length };
  const solids = [rect(TM), [[-1450, 1190.4], [-1439, 1190.4], [-1439, 1194], [-1450, 1194]]];
  // context: the Earhart footprint prism is now a shell (world y; the interior's own colliders carry the floor, the
  // lobby flank blocks, partition, counters and seating): perimeter walls from below the falling terrain to the parapet
  // with the 2 m door gap in the portal, a lintel over it from the door header, and the roof slab from the deck to the
  // roof (both elevated pieces go into the far proxy)
  {
    const { WX, EX, NZ, SZ, DX0, DX1, DH, DK } = AIRPORT_TERMINAL_INT, wb = YA(-2.2), wt = YA(TOP + 0.14), pf = { proxyFrom: wb };
    const r = (x0, z0, x1, z1) => [[x0, z0], [x1, z0], [x1, z1], [x0, z1]];
    solids.push(
      { poly: r(AE.x0, AE.z0, DX0, NZ), baseY: wb, topY: wt }, { poly: r(DX1, AE.z0, AE.x1, NZ), baseY: wb, topY: wt },
      { poly: r(DX0, AE.z0, DX1, NZ), baseY: YA(DH), topY: wt, noNav: true, ...pf },
      { poly: r(AE.x0, SZ, AE.x1, AE.z1), baseY: wb, topY: wt },
      { poly: r(AE.x0, NZ, WX, SZ), baseY: wb, topY: wt }, { poly: r(EX, NZ, AE.x1, SZ), baseY: wb, topY: wt },
      { poly: r(WX, NZ, EX, SZ), baseY: YA(DK), topY: YA(TOP - 0.25), ...pf },
      ...int.solids,
    );
  }
  const update = () => { int.update(); const s = int.isShown(); if (geShow.visible !== s) { geShow.visible = s; geHid.visible = !s; doorGlass.visible = !s; } };
  return {
    id: ID, group, solids, replaces: lod.replaces, stats, terrainAware: true, clear: CLEAR, view: { x: -1440, z: 1300, yaw: 0 },
    covers: [rect(TM), solids[1], rect(AE)], // context: the split Earhart shell still covers its footprint for street furniture
    boxes: int.boxes, interiorBoxes: int.interiorBoxes, lights: int.lights, navOpen: int.navOpen, interior: int.interior, noGrass: int.noGrass, update,
  };
}
