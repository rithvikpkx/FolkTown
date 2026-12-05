// Context-tier massing (team `context`): every non-hero building in the hifi map as one-material merged geometry.
// Each building is classified (academic, residence hall, apartments, house, fraternity/sorority, parking garage, retail, church,
// greenhouse, barn, utility plant, shed, hangar) from its OSM tags + name + size, gets a real roof form (flat with parapet,
// coping and rooftop units; hip; gable with overhangs, soffits and gable walls) and a facade program for ctx-material.js
// (floor heights, bays, windows, doors, limestone bands). Walls are one quad per footprint edge; the shader draws the detail.
// Geometry is merged per 512 m super-chunk: ~1 draw call per chunk, frustum culled, no near/far swap.
//
// Inputs per footprint f (campus/index.js loadCampus + terrain.liftFootprint): id, poly, base, top, plinth.
// Per collider c (zone): tags? (extended zone), hip? {rise,color} (topY = eave), hsrc?, holes?, name?; else ctx-buildings.json tags.
import { BufferGeometry, BufferAttribute, Mesh, Group, Color, ShapeUtils, Vector2 } from 'three';
import { facadeMaterial, STYLE } from './ctx-material.js';
import { LAYERS as LY } from './ctx-tex.js';
import OSM_TAGS from './ctx-buildings.json';
import ROOFS from '../roofs.json';
import BSTY from '../building-styles.json';

const SUPER = 512; // draw calls: 256 m was ~90 draws in a campus view
/** ids whose roof (pitched or flat) is drawn here; env/roofs.js addRoofs skips the pitched ones, region.js addHips skips all */
export const ctxRoofed = new Map(); // id -> 'flat' | 'hip' | 'gable'

// ---------------------------------------------------------------- small helpers
function hashStr(s) { let h = 2166136261; for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); } return h >>> 0; }
function rng(seed) { let s = seed >>> 0 || 1; return () => { s ^= s << 13; s >>>= 0; s ^= s >>> 17; s ^= s << 5; s >>>= 0; return s / 4294967296; }; }
const pickOf = (r, arr) => arr[Math.floor(r() * arr.length) % arr.length];
const clamp = (x, a, b) => Math.max(a, Math.min(b, x));
// Color() stores linear (ColorManagement); ctx tints are sRGB bytes (the shader linearises them), so read back the sRGB hex.
// (Was c.r * 255: linear bytes linearised again in the shader, which crushed every generic wall and roof to near black.)
const srgb = (hex) => { const h = new Color(hex).getHex(); return [(h >> 16) & 255, (h >> 8) & 255, h & 255]; };
const rgbHex = (hex) => { const n = parseInt(hex.slice(1), 16); return [(n >> 16) & 255, (n >> 8) & 255, n & 255]; };
/** OSM colour tag -> '#rrggbb' or null (CSS names, with or without '_'; three's Color would warn and give white for unknown names) */
const colourTag = (s) => {
  if (!s) return null;
  const k = String(s).trim().toLowerCase().replace(/[_\s-]/g, '');
  if (/^#[0-9a-f]{6}$/.test(k)) return k;
  if (/^#[0-9a-f]{3}$/.test(k)) return '#' + k[1] + k[1] + k[2] + k[2] + k[3] + k[3];
  return k in Color.NAMES ? '#' + Color.NAMES[k].toString(16).padStart(6, '0') : null;
};

function ringOf(poly) { // flat [x,z,...] or [[x,z]...] -> CCW (positive shoelace) [[x,z]...] without repeats
  const r = [];
  const n = Array.isArray(poly[0]) ? poly.length : poly.length / 2;
  for (let i = 0; i < n; i++) {
    const p = Array.isArray(poly[0]) ? [poly[i][0], poly[i][1]] : [poly[2 * i], poly[2 * i + 1]], q = r[r.length - 1];
    if (!q || Math.hypot(p[0] - q[0], p[1] - q[1]) > 0.05) r.push(p);
  }
  if (r.length > 2 && Math.hypot(r[0][0] - r[r.length - 1][0], r[0][1] - r[r.length - 1][1]) < 0.05) r.pop();
  return areaOf(r) < 0 ? r.reverse() : r;
}
function areaOf(r) { let a = 0; for (let i = 0; i < r.length; i++) { const p = r[i], q = r[(i + 1) % r.length]; a += p[0] * q[1] - q[0] * p[1]; } return a / 2; }
function inPoly(x, z, r) {
  let ins = false;
  for (let i = 0, j = r.length - 1; i < r.length; j = i++) {
    const [xi, zi] = r[i], [xj, zj] = r[j];
    if ((zi > z) !== (zj > z) && x < ((xj - xi) * (z - zi)) / (zj - zi) + xi) ins = !ins;
  }
  return ins;
}
function insetRing(r, d) { // miter inset (d > 0 shrinks a CCW ring)
  const en = (p, q) => { const dx = q[0] - p[0], dz = q[1] - p[1], l = Math.hypot(dx, dz) || 1; return [dz / l, -dx / l]; };
  return r.map((p, i) => {
    const a = en(r[(i + r.length - 1) % r.length], p), b = en(p, r[(i + 1) % r.length]);
    const k = 1 + a[0] * b[0] + a[1] * b[1];
    return k < 0.3 ? [p[0] - b[0] * d, p[1] - b[1] * d] : [p[0] - ((a[0] + b[0]) / k) * d, p[1] - ((a[1] + b[1]) / k) * d];
  });
}

// ---------------------------------------------------------------- classification
const GREEK = /\b(alpha|beta|gamma|delta|epsilon|zeta|eta|theta|iota|kappa|lambda|mu|nu|xi|omicron|pi|rho|sigma|tau|upsilon|phi|chi|psi|omega)\b/g;
const SHOPS = /^(restaurant|cafe|fast_food|bank|pharmacy|bar|pub|ice_cream|fuel|cinema|theatre|post_office|clinic|dentist|doctors|veterinary)$/;
export function classify(tags, name, area, x, z) {
  const b = tags.b || tags.building || 'yes', n = (name || '').toLowerCase(), a = tags.a || tags.amenity || '';
  const greekWords = (n.match(GREEK) || []).length;
  if (b === 'parking' || a === 'parking' || /parking garage|\bgarage \(pg|parking structure|\bpg[a-z]\b/.test(n) || (/garage$/.test(n) && area > 1500)) return 'garage';
  if (b === 'greenhouse' || /greenhouse|\branges\b|conservatory/.test(n)) return 'greenhouse';
  if (/^(church|chapel|cathedral|mosque|temple|synagogue)$/.test(b) || a === 'place_of_worship' || /church|chapel|ministry|ministries|cathedral|parish|synagogue|mosque|temple|lutheran|methodist|presbyterian|baptist/.test(n)) return 'church';
  if (greekWords >= 2 || /fraternity|sorority|farmhouse/.test(n)) return 'greek';
  if (/^(barn|farm_auxiliary|stable|cowshed|sty|agricultural|farm|silo)$/.test(b) || /\bbarn\b|livestock|equine|swine|poultry|dairy|beef|sheep|horse|animal (sciences )?(research|facility)|feed mill|farm\b/.test(n)) return 'barn';
  if (b === 'hangar' || /hangar/.test(n)) return 'hangar';
  if (/^(industrial|warehouse|service|power|transformer_tower|water_tower)$/.test(b) || /utility|chiller|power plant|heating plant|steam|substation|water works|treatment|warehouse|storage|maintenance|physical facilities|service building|motor pool|grounds/.test(n)) return 'utility';
  if (b === 'dormitory' || /residence hall|residence|quadrangle|\bquad\b|hall of residence|honors college|towers?\b.*(hall|residence)|cooperative|co-op/.test(n)) return 'residence';
  if (/^(garage|garages|shed|carport|roof|kiosk|toilets|hut|cabin)$/.test(b)) return area > 600 ? 'utility' : 'shed';
  if (b === 'retail' || b === 'commercial' || b === 'supermarket' || b === 'kiosk' || tags.s || tags.shop || SHOPS.test(a)) return area > 4000 ? 'academic' : 'retail';
  if (/^(house|detached|semidetached_house|terrace|bungalow|parsonage|farmhouse)$/.test(b)) return area > 450 ? 'apartments' : 'house';
  if (b === 'apartments' || b === 'residential') return area < 260 ? 'house' : 'apartments';
  if (/^(university|school|college|office|public|civic|government|hospital|library|museum|train_station|fire_station|stadium|sports_hall|hotel)$/.test(b)) return 'academic';
  // building=yes: by size and name
  if (area < 45) return 'shed';
  if (n) return area < 350 && !/hall|center|centre|building|lab|institute|complex|facility/.test(n) ? 'retail' : 'academic';
  if (area < 330) return 'house';
  if (area < 1100 && (z < -650 || x < -2400 || x > 600 || z > 1700)) return 'apartments'; // residential edges of the map
  return 'academic';
}

// ---------------------------------------------------------------- palettes (sRGB)
// tints are the texture's overall mean (brick + mortar), so lighter and less saturated than a single brick
// Purdue brick: dark red-brown to orange-red, with a few brown and purplish-red runs (sampled from campus photos)
const BRICK = ['#94523b', '#8a4a36', '#9c5a41', '#844734', '#a0603f', '#8f5440', '#7d4433', '#985843', '#a5644a', '#8c4f3c', '#7a4a3a'];
const BRICK_HOUSE = ['#8e4f3c', '#7f4a3e', '#9a604a', '#76574a', '#9a7a64', '#a8785c', '#875444', '#6e4438'];
const SIDING = ['#e8e4d8', '#d9d2bf', '#c9cfd2', '#b8c4c8', '#d6c9a8', '#a9b4a0', '#8f9aa3', '#efe9dc', '#c4b49a', '#7d8b8f', '#9a8a78', '#e0d6c0', '#b9a58a', '#6f7f86', '#a7adb0', '#cbbf9f'];
const PRECAST = ['#cdc6b6', '#bfb8a8', '#d8d2c4', '#c4bdad'];
const LIMESTONE = ['#d8ccb0', '#cfc3a5', '#ddd3bb'];
const SHINGLE = ['#4f4c49', '#5a544f', '#444a4f', '#675748', '#64615c', '#4a5056', '#76665a', '#686b6d', '#574d46'];
const MEMBRANE = ['#8f8b85', '#a19d96', '#7d7a76', '#b5b2aa', '#9a958c'];
const BARN = ['#8a2f22', '#9a3a2a', '#7c2a20', '#d8d4cc', '#b0aca2'];
const METAL_ROOF = ['#6d7276', '#8a8f92', '#5a5f5c', '#7a3b2e', '#3f4a52'];
const SLATE = ['#4b4a4e', '#56535a', '#3e3f44'];
const TERRA = ['#8e4632', '#96503a', '#86402e'];
const AWNING = ['#2f4a3a', '#5a2a2a', '#1f2a3a', '#2a2a2a', '#7a5a2a', '#3a3a46', '#6a1f24', '#c9a14a'];

// facade programs: style, wall height params (fh = floor height, gf = ground floor), bay, window, sill, base band
const PROG = {
  collegiate: { style: STYLE.collegiate, fh: 4.3, gf: 4.8, bay: 3.9, winW: 1.5, winH: 2.4, sill: 0.95, baseH: 1.1, par: 0.9 },
  punched: { style: STYLE.punched, fh: 4.0, gf: 4.4, bay: 3.4, winW: 1.6, winH: 1.9, sill: 0.95, baseH: 0.8, par: 0.8 },
  ribbon: { style: STYLE.ribbon, fh: 4.0, gf: 4.4, bay: 1.6, winW: 1.6, winH: 1.7, sill: 1.0, baseH: 0.5, par: 0.7 },
  curtain: { style: STYLE.curtain, fh: 4.0, gf: 4.6, bay: 1.5, winW: 1.5, winH: 3.0, sill: 0, baseH: 0.3, par: 0.6 },
  residence: { style: STYLE.residence, fh: 2.95, gf: 3.4, bay: 3.0, winW: 1.2, winH: 1.5, sill: 0.9, baseH: 0.8, par: 0.6 },
  house: { style: STYLE.house, fh: 2.7, gf: 2.9, bay: 2.9, winW: 0.95, winH: 1.45, sill: 0.85, baseH: 0.5, par: 0 },
  siding: { style: STYLE.siding, fh: 2.7, gf: 2.9, bay: 2.9, winW: 0.95, winH: 1.45, sill: 0.85, baseH: 0.45, par: 0 },
  garage: { style: STYLE.garage, fh: 3.1, gf: 3.7, bay: 6.0, winW: 5, winH: 2, sill: 1.05, baseH: 0.3, par: 0.15 },
  greenhouse: { style: STYLE.greenhouse, fh: 4, gf: 4, bay: 0.75, winW: 0.7, winH: 3, sill: 0.75, baseH: 0.3, par: 0 },
  retail: { style: STYLE.retail, fh: 3.6, gf: 4.5, bay: 4.4, winW: 1.6, winH: 1.8, sill: 0.95, baseH: 0.35, par: 0.8 },
  church: { style: STYLE.church, fh: 9, gf: 9, bay: 4.2, winW: 1.3, winH: 5, sill: 1.6, baseH: 0.9, par: 0 },
  barn: { style: STYLE.barn, fh: 3.8, gf: 4.2, bay: 5.0, winW: 1.0, winH: 1.0, sill: 1.4, baseH: 0.4, par: 0 },
  utility: { style: STYLE.punched, fh: 6.0, gf: 6.5, bay: 6.0, winW: 2.4, winH: 3.4, sill: 1.4, baseH: 0.9, par: 0.9 },
  plain: { style: STYLE.plain, fh: 4, gf: 4, bay: 4, winW: 1, winH: 1, sill: 1, baseH: 0.3, par: 0.3 },
};

/** everything about how one building looks (deterministic per id) */
function design(f, c, tags, ctx) {
  const r = rng(hashStr(f.id) ^ 0x9e3779b9);
  const ring = f._ring, area = Math.abs(areaOf(ring));
  const name = tags.n || tags.name || c.name || '';
  const cx = (f.minX + f.maxX) / 2, cz = (f.minZ + f.maxZ) / 2;
  const type = classify(tags, name, area, cx, cz);
  const rj = ROOFS.buildings[f.id], own = BSTY.buildings?.[f.id], photo = ctx.photos?.[f.id];
  const D = { type, area, name, seed: r() };
  // ---- facade program + wall material
  let prog, wall = LY.brickA, tint, trim = LY.limestone, glass = 0, upper = null;
  const brick = () => { wall = r() < 0.55 ? LY.brickA : LY.brickB; tint = pickOf(r, BRICK); };
  switch (type) {
    case 'academic': {
      const k = r();
      prog = k < 0.42 ? 'collegiate' : k < 0.72 ? 'punched' : k < 0.92 ? 'ribbon' : 'curtain';
      if (prog === 'ribbon' && r() < 0.45) { wall = LY.precast; tint = pickOf(r, PRECAST); } else brick();
      if (prog === 'curtain') { wall = LY.precast; tint = pickOf(r, PRECAST); glass = 1 + Math.floor(r() * 2); }
      D.k = k;
      break;
    }
    case 'residence': prog = 'residence'; brick(); break;
    case 'apartments': prog = r() < 0.6 ? 'residence' : 'siding'; if (prog === 'siding') { wall = LY.siding; tint = pickOf(r, SIDING); } else { wall = r() < 0.5 ? LY.brickA : LY.brickB; tint = pickOf(r, BRICK_HOUSE); } break;
    case 'house': if (r() < 0.68) { prog = 'siding'; wall = LY.siding; tint = pickOf(r, SIDING); } else { prog = 'house'; wall = r() < 0.5 ? LY.brickA : LY.brickB; tint = pickOf(r, BRICK_HOUSE); } break;
    case 'greek': prog = 'house'; brick(); break;
    case 'garage': prog = 'garage'; wall = LY.precast; tint = pickOf(r, PRECAST); trim = LY.precast; break;
    case 'greenhouse': prog = 'greenhouse'; wall = LY.precast; tint = '#c8c4b8'; glass = 3; break;
    case 'retail': prog = 'retail'; if (r() < 0.7) brick(); else { wall = LY.precast; tint = pickOf(r, PRECAST); } glass = 1; break;
    case 'church': prog = 'church'; if (r() < 0.25) { wall = LY.limestone; tint = pickOf(r, LIMESTONE); } else brick(); break;
    case 'barn': prog = 'barn'; if (r() < 0.55) { wall = LY.siding; tint = pickOf(r, BARN.slice(0, 3)); } else { wall = LY.metal; tint = pickOf(r, BARN.slice(3)); } trim = LY.precast; break;
    case 'utility': prog = r() < 0.6 ? 'utility' : 'punched'; if (r() < 0.6) brick(); else { wall = LY.precast; tint = pickOf(r, PRECAST); } break;
    case 'hangar': prog = 'plain'; wall = LY.metal; tint = pickOf(r, ['#c9ccce', '#b4b8ba', '#dad8d0']); trim = LY.precast; break;
    default: prog = 'plain'; wall = LY.siding; tint = pickOf(r, SIDING); trim = LY.precast;
  }
  // world (round 4) material rules, on their own rng so the picks above (and so the roof pitch, eave and collider top drawn
  // from r() below) stay exactly as before:
  //   university / college / school: Purdue brick (12 % limestone), no precast or curtain wall unless tagged
  //   apartments: mixed cladding, 60 % of the brick ones get siding/fibre-cement panels above the ground floor
  //   houses: siding on 80 % (was 68 %)
  const rt = rng(hashStr(f.id) ^ 0x2545f491);
  const uni = /^(university|college|school)$/.test(tags.b || tags.building || '') || /purdue/i.test(tags.operator || '');
  if (type === 'academic' && uni) {
    prog = D.k < 0.5 ? 'collegiate' : D.k < 0.85 ? 'punched' : 'ribbon'; glass = 0;
    if (rt() < 0.12) { wall = LY.limestone; tint = pickOf(rt, LIMESTONE); } else if (wall !== LY.brickA && wall !== LY.brickB) { wall = rt() < 0.55 ? LY.brickA : LY.brickB; tint = pickOf(rt, BRICK); }
  }
  if (type === 'apartments' && prog === 'residence' && rt() < 0.6) upper = { layer: LY.siding, tint: pickOf(rt, SIDING) };
  if (type === 'house' && prog === 'house' && rt() < 0.375) { prog = 'siding'; wall = LY.siding; tint = pickOf(rt, SIDING); }
  delete D.k;
  // OSM building:material / building:colour first
  const mat = String(tags.m || tags['building:material'] || '').toLowerCase();
  if (mat) {
    const isBrick = wall === LY.brickA || wall === LY.brickB;
    if (/brick/.test(mat)) { if (!isBrick) { wall = rt() < 0.55 ? LY.brickA : LY.brickB; tint = pickOf(rt, type === 'house' || type === 'apartments' ? BRICK_HOUSE : BRICK); } upper = null; if (prog === 'siding') prog = type === 'house' ? 'house' : 'residence'; }
    else if (/stone/.test(mat)) { wall = LY.limestone; tint = pickOf(rt, LIMESTONE); upper = null; }
    else if (/concrete|cement|plaster|stucco/.test(mat)) { wall = LY.precast; tint = pickOf(rt, PRECAST); upper = null; }
    else if (/glass/.test(mat)) { wall = LY.precast; tint = pickOf(rt, PRECAST); glass = Math.max(glass, 2); if (type === 'academic' || type === 'retail') prog = 'curtain'; upper = null; }
    else if (/wood|timber|vinyl|siding|clapboard/.test(mat)) { wall = LY.siding; tint = pickOf(rt, SIDING); upper = null; }
    else if (/metal|steel|alumin/.test(mat)) { wall = LY.metal; tint = pickOf(rt, ['#c9ccce', '#b4b8ba', '#9aa0a4']); upper = null; }
  }
  const bcol = colourTag(tags.bc || tags['building:colour']);
  if (bcol) tint = bcol;
  if (own?.wall?.color && own.wall.mat !== 'glass') tint = own.wall.color; // building-styles.json override (rarely set)
  if (photo?.color && (type === 'academic' || type === 'residence' || type === 'retail' || type === 'utility')) { // measured street-photo colour of this building
    const pc = new Color(photo.color), hsl = {}; pc.getHSL(hsl);
    if (hsl.s > 0.12 && hsl.h < 0.12) { const t = new Color(tint); t.lerp(pc.clone().multiplyScalar(1.2), 0.4); tint = '#' + t.getHexString(); }
  }
  D.P = { ...PROG[prog] };
  D.prog = prog; D.wall = wall; D.trim = trim; D.glass = glass; D.tint = srgb(tint);
  D.upper = upper && { layer: upper.layer, tint: srgb(upper.tint) };
  // ---- roof form
  const rs = tags.r || tags['roof:shape'];
  let form = 'flat', rise = 0, tanP = 0.6, maxRise = 5, eaveKnown = false, over = 0.15, roofTint, roofLayer = LY.shingle;
  const hsh = r();
  if (c.hip) { form = 'hip'; rise = c.hip.rise; eaveKnown = true; tanP = 0.5; }
  else if (rs) form = /flat|skillion/.test(rs) ? 'flat' : /gabl|saltbox|gambrel|mansard|round|sawtooth/.test(rs) ? 'gable' : /hip|pyram|dome|onion|cone/.test(rs) ? 'hip' : 'flat';
  else if (rj) form = rj.cls === 'membrane' ? 'flat' : type === 'church' ? 'gable' : 'hip';
  else switch (type) {
    case 'house': form = hsh < 0.75 ? 'gable' : 'hip'; break;
    case 'greek': form = hsh < 0.5 ? 'hip' : 'gable'; break;
    case 'church': case 'barn': case 'shed': case 'greenhouse': form = 'gable'; break;
    case 'apartments': form = area < 1300 ? (hsh < 0.6 ? 'gable' : 'hip') : 'flat'; break;
    case 'residence': form = area < 1800 && hsh < 0.3 ? 'hip' : 'flat'; break;
    case 'hangar': form = area < 2500 ? 'gable' : 'flat'; break;
    default: form = 'flat';
  }
  switch (type) {
    case 'house': tanP = 0.6 + 0.3 * r(); maxRise = 4.6; over = 0.4; break;
    case 'greek': tanP = 0.55 + 0.2 * r(); maxRise = 5.5; over = 0.45; break;
    case 'church': tanP = 0.95 + 0.4 * r(); maxRise = 10; over = 0.3; break;
    case 'barn': tanP = 0.7 + 0.25 * r(); maxRise = 7; over = 0.35; roofLayer = LY.metal; break;
    case 'shed': tanP = 0.4; maxRise = 2; over = 0.25; break;
    case 'greenhouse': tanP = 0.55; maxRise = 3.5; over = 0.05; break;
    case 'hangar': tanP = 0.25; maxRise = 3; over = 0.3; roofLayer = LY.metal; break;
    case 'apartments': tanP = 0.42 + 0.15 * r(); maxRise = 4; over = 0.45; break;
    default: if (!c.hip) { tanP = 0.5; maxRise = 5; } over = 0.35;
  }
  if (form === 'flat') { roofLayer = LY.membrane; roofTint = rj?.color ? rgbHex(rj.color) : srgb(pickOf(r, MEMBRANE)); }
  else if (type === 'greenhouse') { roofLayer = LY.precast; roofTint = srgb('#d8dcd8'); }
  else if (rj && rj.cls !== 'membrane') {
    roofLayer = rj.cls === 'metal' ? LY.metal : LY.shingle;
    roofTint = rj.cls === 'terracotta' ? srgb(pickOf(r, TERRA)) : rj.cls === 'slate' ? srgb(pickOf(r, SLATE)) : rgbHex(rj.color);
  } else if (c.hip?.color) roofTint = rgbHex(c.hip.color);
  else roofTint = srgb(roofLayer === LY.metal ? pickOf(r, METAL_ROOF) : pickOf(r, SHINGLE));
  const rmat = String(tags['roof:material'] || '').toLowerCase();
  if (rmat && form !== 'flat') {
    if (/metal|steel|copper|zinc|tin/.test(rmat)) { roofLayer = LY.metal; roofTint = srgb(/copper/.test(rmat) ? '#5f8a78' : pickOf(rt, METAL_ROOF)); }
    else if (/tile|clay|terracotta/.test(rmat)) { roofLayer = LY.shingle; roofTint = srgb(pickOf(rt, TERRA)); }
    else if (/slate/.test(rmat)) { roofLayer = LY.shingle; roofTint = srgb(pickOf(rt, SLATE)); }
  }
  { const rc = colourTag(tags.rc || tags['roof:colour']); if (rc) roofTint = srgb(rc); }
  if (c.holes?.length && form !== 'flat') form = 'flat';
  D.roof = { form, rise, tanP, maxRise, eaveKnown, over, layer: roofLayer, tint: roofTint };
  D.porch = (type === 'house' && r() < 0.62) || (type === 'greek' && r() < 0.85);
  D.chimney = (type === 'house' && r() < 0.55) || type === 'greek';
  D.levels = +(tags.l || tags['building:levels']) || 0;
  // extra features (drawn after everything above so the earlier random picks stay stable)
  D.tower = type === 'church' && area > 120 && r() < 0.8 ? { spire: r() < 0.55, h: 4 + r() * 9, end: r() < 0.5 ? -1 : 1 } : null;
  D.canopy = (type === 'academic' || type === 'residence' || type === 'apartments' && area > 900) && r() < 0.65;
  D.awning = type === 'retail' && r() < 0.75 ? srgb(pickOf(r, AWNING)) : null;
  D.portico = type === 'greek' && r() < 0.5;
  return D;
}

// ---------------------------------------------------------------- geometry builder (indexed; packed attributes)
class Geo {
  constructor() { this.p = []; this.n = []; this.uv = []; this.A = []; this.B = []; this.D = []; this.C = []; this.T = []; this.ix = []; this.nv = 0; this.set({}); }
  /** current per-vertex facade program; values in metres (see ctx-material.js for the meaning) */
  set({ bay = 4, fh = 4, winW = 1, winH = 1, sill = 1, gf = 4, L = 0, door = -1, topV = 0, doorW = 1.8, baseH = 0, seed = 0, style = 0, layer = 0, trim = 2, glass = 0, tint = [200, 200, 200] }) {
    this.a = [bay * 20, fh * 20, winW * 20, winH * 20].map((v) => clamp(Math.round(v), 0, 255));
    this.b = [sill * 100, gf * 100, L * 100, (door + 1) * 100].map((v) => clamp(Math.round(v), 0, 65535));
    this.d = [topV * 100, doorW * 100, baseH * 100, seed * 65535].map((v) => clamp(Math.round(v), 0, 65535));
    this.c = [style, layer, trim, glass];
    this.t = tint;
    return this;
  }
  v(x, y, z, nx, ny, nz, u, w) {
    this.p.push(x, y, z); this.n.push(Math.round(nx * 127), Math.round(ny * 127), Math.round(nz * 127)); this.uv.push(u, w);
    this.A.push(...this.a); this.B.push(...this.b); this.D.push(...this.d); this.C.push(...this.c); this.T.push(this.t[0], this.t[1], this.t[2], 255);
    return this.nv++;
  }
  /** convex planar polygon pts [[x,y,z]...] (any winding) facing roughly `want` ([x,y,z]); uv: per-point [u,v] or projection */
  poly(pts, want, uvs) {
    if (pts.length < 3) return;
    let nx = 0, ny = 0, nz = 0; // Newell normal
    for (let i = 0; i < pts.length; i++) { const a = pts[i], b = pts[(i + 1) % pts.length]; nx += (a[1] - b[1]) * (a[2] + b[2]); ny += (a[2] - b[2]) * (a[0] + b[0]); nz += (a[0] - b[0]) * (a[1] + b[1]); }
    const l = Math.hypot(nx, ny, nz); if (l < 1e-6) return;
    nx /= l; ny /= l; nz /= l;
    let flip = false;
    if (want && nx * want[0] + ny * want[1] + nz * want[2] < 0) { nx = -nx; ny = -ny; nz = -nz; flip = true; }
    let T, Bv;
    if (!uvs) {
      const h = Math.hypot(nx, nz);
      T = h > 0.02 ? [nz / h, 0, -nx / h] : [1, 0, 0];
      Bv = [ny * T[2] - nz * T[1], nz * T[0] - nx * T[2], nx * T[1] - ny * T[0]];
    }
    const base = this.nv;
    pts.forEach((q, i) => {
      const [u, w] = uvs ? uvs[i] : [q[0] * T[0] + q[1] * T[1] + q[2] * T[2], q[0] * Bv[0] + q[1] * Bv[1] + q[2] * Bv[2]];
      this.v(q[0], q[1], q[2], nx, ny, nz, u, w);
    });
    for (let i = 1; i < pts.length - 1; i++) flip ? this.ix.push(base, base + i + 1, base + i) : this.ix.push(base, base + i, base + i + 1);
  }
  /** axis-aligned-in-plan box (rotated by angle a about y) from y0 to y1; 5 faces (no bottom) */
  box(cx, cz, hx, hz, a, y0, y1, bottom = false) {
    const c = Math.cos(a), s = Math.sin(a), P = (u, w) => [cx + u * c - w * s, cz + u * s + w * c];
    const k = [P(-hx, -hz), P(hx, -hz), P(hx, hz), P(-hx, hz)];
    for (let i = 0; i < 4; i++) {
      const p = k[i], q = k[(i + 1) % 4], mx = (p[0] + q[0]) / 2 - cx, mz = (p[1] + q[1]) / 2 - cz;
      this.poly([[p[0], y0, p[1]], [q[0], y0, q[1]], [q[0], y1, q[1]], [p[0], y1, p[1]]], [mx, 0, mz]);
    }
    this.poly(k.map((p) => [p[0], y1, p[1]]), [0, 1, 0]);
    if (bottom) this.poly(k.map((p) => [p[0], y0, p[1]]), [0, -1, 0]);
  }
  /** horizontal polygon (ring [[x,z]...], optional holes) at height y */
  cap(ring, y, up = true, holes = []) {
    const pts = ring.map((p) => new Vector2(p[0], p[1])), hv = holes.map((h) => h.map((p) => new Vector2(p[0], p[1])));
    let tri; try { tri = ShapeUtils.triangulateShape(pts, hv); } catch { return; }
    const all = pts.concat(...hv), base = this.nv, ny = up ? 1 : -1;
    for (const q of all) this.v(q.x, y, q.y, 0, ny, 0, q.x, up ? -q.y : q.y);
    for (const [a, b, d] of tri) {
      const A = all[a], B = all[b], C = all[d];
      const cy = (B.y - A.y) * (C.x - A.x) - (B.x - A.x) * (C.y - A.y); // >0: CCW seen from +y
      (cy > 0) === up ? this.ix.push(base + a, base + b, base + d) : this.ix.push(base + a, base + d, base + b);
    }
  }
  mesh(mat) {
    const g = new BufferGeometry();
    g.setAttribute('position', new BufferAttribute(new Float32Array(this.p), 3));
    g.setAttribute('normal', new BufferAttribute(new Int8Array(this.n), 3, true));
    g.setAttribute('uv', new BufferAttribute(new Float32Array(this.uv), 2));
    g.setAttribute('aA', new BufferAttribute(new Uint8Array(this.A), 4));
    g.setAttribute('aB', new BufferAttribute(new Uint16Array(this.B), 4));
    g.setAttribute('aD', new BufferAttribute(new Uint16Array(this.D), 4));
    g.setAttribute('aC', new BufferAttribute(new Uint8Array(this.C), 4));
    g.setAttribute('aTint', new BufferAttribute(new Uint8Array(this.T), 4, true));
    g.setIndex(new BufferAttribute(this.nv > 65535 ? new Uint32Array(this.ix) : new Uint16Array(this.ix), 1));
    g.computeBoundingSphere(); g.computeBoundingBox();
    const m = new Mesh(g, mat);
    m.castShadow = m.receiveShadow = true;
    m.name = 'ctx_massing';
    return m;
  }
  get tris() { return this.ix.length / 3; }
}

// ---------------------------------------------------------------- roof decomposition (dominant axis, maximal rectangles)
function dominantAngle(r) {
  let sx = 0, sy = 0;
  for (let i = 0; i < r.length; i++) {
    const p = r[i], q = r[(i + 1) % r.length], dx = q[0] - p[0], dz = q[1] - p[1], L = Math.hypot(dx, dz), a = Math.atan2(dz, dx) * 4;
    sx += L * Math.cos(a); sy += L * Math.sin(a);
  }
  return Math.atan2(sy, sx) / 4;
}
/** rectangles [u0,w0,u1,w1] in the frame rotated by angle `th` (local = rotate(-th)) that cover most of ring r */
function roofRects(r, th, maxN = 6) {
  const c = Math.cos(th), s = Math.sin(th);
  const L = r.map(([x, z]) => [x * c + z * s, -x * s + z * c]);
  let u0 = Infinity, u1 = -Infinity, w0 = Infinity, w1 = -Infinity;
  for (const [u, w] of L) { u0 = Math.min(u0, u); u1 = Math.max(u1, u); w0 = Math.min(w0, w); w1 = Math.max(w1, w); }
  const A = Math.abs(areaOf(L));
  if (A / ((u1 - u0) * (w1 - w0)) > 0.9) return { rects: [[u0, w0, u1, w1]], cover: 1, L };
  const cell = clamp(Math.max(u1 - u0, w1 - w0) / 44, 0.35, 2);
  const nx = Math.max(1, Math.round((u1 - u0) / cell)), ny = Math.max(1, Math.round((w1 - w0) / cell)), cu = (u1 - u0) / nx, cw = (w1 - w0) / ny;
  const M = new Uint8Array(nx * ny), Cv = new Uint8Array(nx * ny);
  let total = 0;
  for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) if (inPoly(u0 + (i + 0.5) * cu, w0 + (j + 0.5) * cw, L)) { M[j * nx + i] = 1; total++; }
  if (!total) return { rects: [], cover: 0, L };
  const rects = []; let covered = 0;
  const H = new Int32Array(nx);
  for (let k = 0; k < maxN; k++) {
    // largest rectangle of uncovered mask cells (histogram method)
    let best = 0, bi0 = 0, bi1 = 0, bj0 = 0, bj1 = 0;
    H.fill(0);
    for (let j = 0; j < ny; j++) {
      for (let i = 0; i < nx; i++) H[i] = M[j * nx + i] && !Cv[j * nx + i] ? H[i] + 1 : 0;
      const st = [];
      for (let i = 0; i <= nx; i++) {
        const h = i < nx ? H[i] : 0;
        let start = i;
        while (st.length && st[st.length - 1][1] >= h) {
          const [si, sh] = st.pop();
          const ar = sh * (i - si);
          if (ar > best) { best = ar; bi0 = si; bi1 = i; bj1 = j + 1; bj0 = j + 1 - sh; }
          start = si;
        }
        st.push([start, h]);
      }
    }
    if (best * cu * cw < Math.max(14, 0.04 * total * cu * cw) || (bi1 - bi0) * cu < 3 || (bj1 - bj0) * cw < 3) break;
    // grow within the full mask (overlapping maximal rectangle)
    const full = (a0, a1, b0, b1) => { for (let j = b0; j < b1; j++) for (let i = a0; i < a1; i++) if (!M[j * nx + i]) return false; return true; };
    for (let grown = true; grown;) {
      grown = false;
      if (bi0 > 0 && full(bi0 - 1, bi0, bj0, bj1)) { bi0--; grown = true; }
      if (bi1 < nx && full(bi1, bi1 + 1, bj0, bj1)) { bi1++; grown = true; }
      if (bj0 > 0 && full(bi0, bi1, bj0 - 1, bj0)) { bj0--; grown = true; }
      if (bj1 < ny && full(bi0, bi1, bj1, bj1 + 1)) { bj1++; grown = true; }
    }
    for (let j = bj0; j < bj1; j++) for (let i = bi0; i < bi1; i++) if (!Cv[j * nx + i]) { Cv[j * nx + i] = 1; covered++; }
    rects.push([u0 + bi0 * cu, w0 + bj0 * cw, u0 + bi1 * cu, w0 + bj1 * cw]);
    if (covered / total > 0.93) break;
  }
  return { rects, cover: covered / total, L };
}

/** one rectangular pitched roof. R = [u0,w0,u1,w1] in the rotated frame (angle th). Returns nothing; writes into g. */
function pitchedRect(g, R, th, E, form, tanP, maxRise, over, rake, D, roofSet, wallSet) {
  let [u0, w0, u1, w1] = R;
  const c = Math.cos(th), s = Math.sin(th);
  // orient so the ridge runs along local "a"
  const alongU = u1 - u0 >= w1 - w0;
  const ca = alongU ? (u0 + u1) / 2 : (w0 + w1) / 2, cb = alongU ? (w0 + w1) / 2 : (u0 + u1) / 2;
  const ha = (alongU ? u1 - u0 : w1 - w0) / 2, hb = (alongU ? w1 - w0 : u1 - u0) / 2;
  const W = (a, b, y) => { const u = alongU ? ca + a : cb + b, w = alongU ? cb + b : ca + a; return [u * c - w * s, y, u * s + w * c]; };
  const dirA = alongU ? [c, 0, s] : [-s, 0, c], dirB = alongU ? [-s, 0, c] : [c, 0, s];
  const rise = Math.min(hb * tanP, maxRise), d = rise / tanP;
  const ye = E - over * tanP, yt = E + rise;
  const bt = Math.max(0, hb - d), at = form === 'hip' ? Math.max(0, ha - d) : ha + rake; // top extents
  const ae = form === 'hip' ? ha + over : ha + rake, be = hb + over;
  const neg = (v) => [-v[0], -v[1], -v[2]];
  g.set(roofSet);
  // long slopes
  for (const sg of [-1, 1]) {
    const want = [dirB[0] * sg, 1, dirB[2] * sg];
    g.poly([W(-ae, sg * be, ye), W(ae, sg * be, ye), W(at, sg * bt, yt), W(-at, sg * bt, yt)], want);
  }
  if (form === 'hip') for (const sg of [-1, 1]) {
    const want = [dirA[0] * sg, 1, dirA[2] * sg];
    if (bt > 0.02) g.poly([W(sg * ae, -be, ye), W(sg * ae, be, ye), W(sg * at, bt, yt), W(sg * at, -bt, yt)], want);
    else g.poly([W(sg * ae, -be, ye), W(sg * ae, be, ye), W(sg * at, 0, yt)], want);
  }
  if (bt > 0.05 && at > 0.05) g.poly([W(-at, -bt, yt), W(at, -bt, yt), W(at, bt, yt), W(-at, bt, yt)], [0, 1, 0]);
  // soffits (under the overhang) + fascia
  const yf = ye - 0.18;
  for (const sg of [-1, 1]) {
    g.poly([W(-ae, sg * hb, ye), W(ae, sg * hb, ye), W(ae, sg * be, ye), W(-ae, sg * be, ye)], [0, -1, 0]);
    g.poly([W(-ae, sg * be, yf), W(ae, sg * be, yf), W(ae, sg * be, ye), W(-ae, sg * be, ye)], [dirB[0] * sg, 0, dirB[2] * sg]);
    if (form === 'hip') {
      g.poly([W(sg * ha, -hb, ye), W(sg * ha, hb, ye), W(sg * ae, hb, ye), W(sg * ae, -hb, ye)], [0, -1, 0]);
      g.poly([W(sg * ae, -be, yf), W(sg * ae, be, yf), W(sg * ae, be, ye), W(sg * ae, -be, ye)], [dirA[0] * sg, 0, dirA[2] * sg]);
    } else {
      // rake undersides beyond the gable wall
      const ys = (b) => Math.min(yt, ye + (be - Math.abs(b)) * tanP) - 0.02; // just under the slope at offset b
      g.poly([W(sg * ha, -be, ys(-be)), W(sg * ha, -bt, ys(-bt)), W(sg * ae, -bt, ys(-bt)), W(sg * ae, -be, ys(-be))], [0, -1, 0]);
      g.poly([W(sg * ha, be, ys(be)), W(sg * ha, bt, ys(bt)), W(sg * ae, bt, ys(bt)), W(sg * ae, be, ys(be))], [0, -1, 0]);
    }
  }
  // gable walls (wall material, plain)
  if (form === 'gable') {
    g.set(wallSet);
    for (const sg of [-1, 1]) {
      const want = [dirA[0] * sg, 0, dirA[2] * sg];
      const pts = [W(sg * ha, -hb, E - 0.05), W(sg * ha, hb, E - 0.05)];
      if (bt > 0.02) pts.push(W(sg * ha, bt, yt - 0.02), W(sg * ha, -bt, yt - 0.02)); else pts.push(W(sg * ha, 0, yt - 0.02));
      g.poly(pts, want);
    }
  }
  return { rise, ridge: [W(-at, 0, yt), W(at, 0, yt)], ha, hb, dirA, dirB, W };
}

// ---------------------------------------------------------------- one building
function building(g, f, c, D) {
  const ring = f._ring, holes = f._holes, P = D.P, rf = D.roof, r = rng(hashStr(f.id) ^ 0x51ed27);
  // LiDAR P90 over small houses often hits the yard trees: clamp to plausible house heights
  const maxH = { house: 10.5, shed: 5.5, greek: 17, apartments: 22, garage: 30 }[D.type];
  if (maxH && f.top - f.base > maxH) f.top = f.base + (D.type === 'house' ? 8.2 + 2 * D.seed : maxH);
  if (D.type === 'house' && f.top - f.base < 4.2) f.top = f.base + 4.2;
  const base = f.base, top = f.top, plinth = f.plinth || 0;
  let E = top, roofTop = top;
  // ---- pitched-roof decomposition + eave height
  let deco = null, th = 0;
  if (rf.form !== 'flat') {
    th = dominantAngle(ring);
    deco = roofRects(ring, th, D.type === 'house' || D.type === 'shed' ? 3 : 6);
    if (!deco.rects.length || deco.cover < 0.72) { rf.form = 'flat'; deco = null; }
  }
  if (deco) {
    const main = deco.rects.reduce((a, b) => ((b[2] - b[0]) * (b[3] - b[1]) > (a[2] - a[0]) * (a[3] - a[1]) ? b : a));
    const hb = Math.min(main[2] - main[0], main[3] - main[1]) / 2;
    let rise = rf.eaveKnown ? rf.rise : Math.min(hb * rf.tanP, rf.maxRise);
    if (rf.eaveKnown) { rf.tanP = clamp(rise / Math.max(hb, 1), 0.25, 1.4); rf.maxRise = rise; E = top; }
    else {
      const H = top - base, minWall = Math.min(2.5, 0.55 * H);
      E = top - 0.85 * rise;
      if (E - base < minWall) { E = base + minWall; rise = Math.max(0.6, (top - E) / 0.85); rf.maxRise = rise; rf.tanP = Math.min(rf.tanP, rise / Math.max(hb, 1)); }
    }
    roofTop = E + rise;
  }
  // ---- floors
  const wallH = E - base;
  let gf = P.gf, fh = P.fh;
  if (P.style === STYLE.church || P.style === STYLE.greenhouse) { gf = fh = Math.max(wallH, 2); }
  else if (D.levels >= 1 && D.levels < 60) { fh = clamp((wallH - (rf.form === 'flat' ? 0.5 : 0.2)) / D.levels, 2.5, 8); gf = fh; }
  else {
    const n = Math.max(0, Math.round((wallH - gf - 0.5) / fh));
    if (n === 0) gf = Math.min(gf, Math.max(2.4, wallH - 0.4));
    else fh = clamp((wallH - gf - (rf.form === 'flat' ? 0.55 : 0.25)) / n, fh * 0.82, fh * 1.2);
  }
  const par = rf.form === 'flat' ? (D.type === 'house' ? 0.15 : P.par) : 0;
  const wallTop = E + par;
  const seed = D.seed;
  const wallSet = { bay: P.bay, fh, winW: P.winW, winH: P.winH, sill: P.sill, gf, topV: wallH, doorW: D.type === 'house' || D.type === 'greek' ? 1.0 : D.type === 'garage' ? 6 : 2.2, baseH: P.baseH, seed, style: P.style, layer: D.wall, trim: D.trim, glass: D.glass, tint: D.tint };
  // ---- doors: longest edge (+ the longest roughly opposite one on big buildings)
  const edges = ring.map((p, i) => { const q = ring[(i + 1) % ring.length]; return { i, L: Math.hypot(q[0] - p[0], q[1] - p[1]), nx: q[1] - p[1], nz: -(q[0] - p[0]) }; });
  const byL = [...edges].sort((a, b) => b.L - a.L), doors = new Map();
  if (byL[0] && byL[0].L > 3) doors.set(byL[0].i, D.type === 'house' ? byL[0].L * (0.3 + 0.4 * r()) : byL[0].L / 2);
  if (D.area > 1500) {
    const e0 = byL[0], opp = byL.find((e) => e !== e0 && e.L > 8 && (e.nx * e0.nx + e.nz * e0.nz) / (e.L * e0.L) < -0.6);
    if (opp) doors.set(opp.i, opp.L / 2);
    if (D.area > 5000) { const side = byL.find((e) => e.L > 10 && Math.abs((e.nx * e0.nx + e.nz * e0.nz) / (e.L * e0.L)) < 0.4); if (side) doors.set(side.i, side.L / 2); }
  }
  // ---- walls
  const wallRing = (rg, isHole) => {
    // mixed cladding (apartments): ground floor in the base material, the floors above in D.upper, split on the floor line
    const ySplit = D.upper && !isHole && wallTop - base > gf + 2 ? base + gf : null;
    for (let i = 0; i < rg.length; i++) {
      const a = rg[i], b = rg[(i + 1) % rg.length], L = Math.hypot(b[0] - a[0], b[1] - a[1]);
      if (L < 0.05) continue;
      const nx = (b[1] - a[1]) / L, nz = -(b[0] - a[0]) / L;
      g.set({ ...wallSet, L, door: !isHole && doors.has(i) ? doors.get(i) : -1 });
      const yb = base - plinth, vb = -plinth, vt = wallTop - base;
      const y1 = ySplit ?? wallTop, v1 = y1 - base;
      const i0 = g.v(b[0], yb, b[1], nx, 0, nz, 0, vb), i1 = g.v(a[0], yb, a[1], nx, 0, nz, L, vb);
      const i2 = g.v(a[0], y1, a[1], nx, 0, nz, L, v1), i3 = g.v(b[0], y1, b[1], nx, 0, nz, 0, v1);
      g.ix.push(i0, i1, i2, i0, i2, i3);
      if (ySplit == null) continue;
      g.set({ ...wallSet, ...D.upper, L, door: -1 });
      const j0 = g.v(b[0], y1, b[1], nx, 0, nz, 0, v1), j1 = g.v(a[0], y1, a[1], nx, 0, nz, L, v1);
      const j2 = g.v(a[0], wallTop, a[1], nx, 0, nz, L, vt), j3 = g.v(b[0], wallTop, b[1], nx, 0, nz, 0, vt);
      g.ix.push(j0, j1, j2, j0, j2, j3);
    }
  };
  wallRing(ring, false);
  for (const h of holes) wallRing([...h].reverse(), true);
  const plainWall = { ...wallSet, ...(D.upper || {}), style: 0 };
  // ---- roof
  const roofSet = { seed, style: D.type === 'greenhouse' ? STYLE.greenhouse : 0, layer: rf.layer, trim: D.trim, tint: rf.tint, glass: D.glass, bay: 0.75, topV: 1e3, gf: 1e3, fh: 4 };
  if (rf.form === 'flat') {
    const inner = par > 0.05 ? insetRing(ring, 0.3) : ring;
    g.set({ ...roofSet, style: 0 });
    g.cap(inner, E, true, holes.map((h) => [...h].reverse()));
    if (par > 0.05) { // parapet inner face + coping
      g.set(plainWall);
      for (let i = 0; i < inner.length; i++) {
        const a = inner[i], b = inner[(i + 1) % inner.length];
        g.poly([[a[0], E, a[1]], [b[0], E, b[1]], [b[0], wallTop, b[1]], [a[0], wallTop, a[1]]], [-(b[1] - a[1]), 0, b[0] - a[0]]);
      }
      g.set({ ...plainWall, layer: D.trim, tint: D.type === 'garage' ? D.tint : srgb('#d8ccb0') });
      for (let i = 0; i < ring.length; i++) {
        const a = ring[i], b = ring[(i + 1) % ring.length], ai = inner[i], bi = inner[(i + 1) % inner.length];
        g.poly([[a[0], wallTop, a[1]], [b[0], wallTop, b[1]], [bi[0], wallTop, bi[1]], [ai[0], wallTop, ai[1]]], [0, 1, 0]);
      }
    }
    if (par > 0.05 && !D.upper && (D.wall === LY.brickA || D.wall === LY.brickB) && /^(collegiate|punched|residence|retail|utility)$/.test(D.prog) && E - base > 5.5) {
      // projecting limestone cornice band just below the parapet (brick halls; the coping above is limestone too)
      const o = insetRing(ring, -0.28), y0 = E - 0.55, y1 = E - 0.12;
      g.set({ ...plainWall, layer: D.trim, tint: srgb('#d8ccb0') });
      for (let i = 0; i < ring.length; i++) {
        const j = (i + 1) % ring.length, a = ring[i], b = ring[j], oa = o[i], ob = o[j];
        if (Math.hypot(b[0] - a[0], b[1] - a[1]) < 0.3) continue;
        const nx = b[1] - a[1], nz = -(b[0] - a[0]);
        g.poly([[oa[0], y0, oa[1]], [ob[0], y0, ob[1]], [ob[0], y1, ob[1]], [oa[0], y1, oa[1]]], [nx, 0, nz]);
        g.poly([[a[0], y0, a[1]], [b[0], y0, b[1]], [ob[0], y0, ob[1]], [oa[0], y0, oa[1]]], [0, -1, 0]);
        g.poly([[oa[0], y1, oa[1]], [ob[0], y1, ob[1]], [b[0], y1, b[1]], [a[0], y1, a[1]]], [0, 1, 0]);
      }
    }
    rooftop(g, f, D, inner, E, r, plainWall);
  } else {
    g.set({ ...roofSet, style: 0, layer: LY.membrane, tint: srgb('#6f6c68') });
    g.cap(ring, E - 0.02, true); // fills any part of the footprint no rectangle covers
    const rake = D.type === 'house' || D.type === 'greek' || D.type === 'barn' ? rf.over * 0.8 : 0.15;
    let first = null;
    for (const R of deco.rects) {
      const out = pitchedRect(g, R, th, E, rf.form, rf.tanP, rf.maxRise, rf.over, rake, D, roofSet, plainWall);
      if (!first) first = out;
    }
    if (first && D.chimney) { // brick chimney poking through the main roof
      const t = 0.15 + 0.7 * r(), [p, q] = first.ridge, side = (r() < 0.5 ? -1 : 1) * first.hb * 0.35;
      const x = p[0] + (q[0] - p[0]) * t + first.dirB[0] * side, z = p[2] + (q[2] - p[2]) * t + first.dirB[2] * side;
      g.set({ ...plainWall, layer: LY.brickA, tint: srgb(pickOf(r, BRICK_HOUSE)) });
      g.box(x, z, 0.45, 0.35, Math.atan2(first.dirA[2], first.dirA[0]), E, roofTop + 0.9);
    }
    if (first && D.tower) { // church tower at one gable end, with a spire or a low pyramid cap
      const T = D.tower, tw = clamp(first.hb * 0.85, 2.6, 6.5), sg = T.end, ang = Math.atan2(first.dirA[2], first.dirA[0]);
      const ctr = first.W(sg * Math.max(0, first.ha - tw / 2), 0, 0), top = roofTop + T.h;
      g.set({ ...plainWall, layer: D.wall, tint: D.tint });
      g.box(ctr[0], ctr[2], tw / 2, tw / 2, ang, base - plinth, top);
      g.set({ ...plainWall, layer: D.trim, tint: srgb('#d8ccb0') });
      g.box(ctr[0], ctr[2], tw / 2 + 0.12, tw / 2 + 0.12, ang, top - 0.35, top + 0.05); // limestone belt at the top
      g.set({ ...roofSet, style: 0 });
      const ph = T.spire ? tw * 2.6 : tw * 0.55, c0 = Math.cos(ang), s0 = Math.sin(ang), hw = tw / 2 + 0.15;
      const k = [[-hw, -hw], [hw, -hw], [hw, hw], [-hw, hw]].map(([u, w]) => [ctr[0] + u * c0 - w * s0, top + 0.05, ctr[2] + u * s0 + w * c0]);
      const apex = [ctr[0], top + 0.05 + ph, ctr[2]];
      for (let i = 0; i < 4; i++) { const a = k[i], b = k[(i + 1) % 4]; g.poly([a, b, apex], [(a[0] + b[0]) / 2 - ctr[0], 0.3, (a[2] + b[2]) / 2 - ctr[2]]); }
      roofTop = Math.max(roofTop, apex[1]);
    }
  }
  // ---- porch on the door edge (houses, fraternities)
  if (D.porch && byL[0] && byL[0].L > 6) {
    const e = byL[0], a = ring[e.i], b = ring[(e.i + 1) % ring.length], ux = (b[0] - a[0]) / e.L, uz = (b[1] - a[1]) / e.L, nx = e.nx / e.L, nz = e.nz / e.L;
    const w = Math.min(e.L * (D.type === 'greek' ? 0.55 : 0.5 + 0.4 * r()), 14), dep = D.type === 'greek' ? 2.8 : 2.2;
    const ph = D.portico ? Math.min(E - base - 0.3, gf + fh) : Math.min(gf, 3.1) + 0.1;
    const du = doors.get(e.i) ?? e.L / 2, cU = clamp(e.L - du, w / 2 + 0.3, e.L - w / 2 - 0.3); // door u is measured from b
    const cx = a[0] + ux * cU + nx * dep / 2, cz = a[1] + uz * cU + nz * dep / 2, ang = Math.atan2(uz, ux);
    g.set({ ...plainWall, layer: LY.precast, tint: srgb('#e9e6de') });
    g.box(cx, cz, w / 2, dep / 2, ang, base + ph, base + ph + 0.22, true); // porch roof slab
    g.box(cx, cz, w / 2 - 0.1, dep / 2 - 0.1, ang, base - 0.3, base + 0.35); // deck
    const posts = Math.max(2, Math.round(w / 2.6) + 1);
    for (let k = 0; k < posts; k++) {
      const t = -w / 2 + 0.2 + (k * (w - 0.4)) / (posts - 1);
      g.box(cx + ux * t + nx * (dep / 2 - 0.2), cz + uz * t + nz * (dep / 2 - 0.2), D.type === 'greek' ? 0.22 : 0.1, D.type === 'greek' ? 0.22 : 0.1, ang, base + 0.35, base + ph);
    }
    if (D.portico) { // triangular pediment over the portico front
      const fx = cx + nx * dep / 2, fz = cz + nz * dep / 2, y0 = base + ph + 0.22, pk = Math.min(w * 0.2, 2.2);
      const L0 = [fx - ux * w / 2, y0, fz - uz * w / 2], R0 = [fx + ux * w / 2, y0, fz + uz * w / 2], A0 = [fx, y0 + pk, fz];
      const back = (p) => [p[0] - nx * dep, p[1], p[2] - nz * dep];
      g.poly([L0, R0, A0], [nx, 0, nz]);
      g.set({ ...roofSet, style: 0 });
      g.poly([L0, A0, back(A0), back(L0)], [-ux + nx * 0.01, 1, -uz]);
      g.poly([R0, back(R0), back(A0), A0], [ux, 1, uz]);
    }
  }
  // ---- entrance canopies (academic / residence) and storefront awnings (retail) over each door
  if (D.canopy || D.awning) for (const [i, du] of doors) {
    const a = ring[i], b = ring[(i + 1) % ring.length], L = Math.hypot(b[0] - a[0], b[1] - a[1]); if (L < 6) continue;
    const ux = (a[0] - b[0]) / L, uz = (a[1] - b[1]) / L, nx = (b[1] - a[1]) / L, nz = -(b[0] - a[0]) / L, ang = Math.atan2(uz, ux);
    if (D.awning) { // sloped fabric awning across most of the storefront
      const w = Math.min(L - 1, Math.max(6, L * 0.85)), u = clamp(du, w / 2 + 0.3, L - w / 2 - 0.3), y1 = base + Math.min(gf, 4.5) - 0.35, y0 = y1 - 0.75, dp = 1.4;
      const p = (t, o, y) => [b[0] + ux * (u + t) + nx * o, y, b[1] + uz * (u + t) + nz * o];
      g.set({ ...plainWall, layer: LY.siding, tint: D.awning });
      g.poly([p(-w / 2, 0.05, y1), p(w / 2, 0.05, y1), p(w / 2, dp, y0), p(-w / 2, dp, y0)], [nx, 1, nz]);
      g.poly([p(-w / 2, dp, y0), p(w / 2, dp, y0), p(w / 2, dp, y0 - 0.3), p(-w / 2, dp, y0 - 0.3)], [nx, 0, nz]);
      for (const sg of [-1, 1]) g.poly([p(sg * w / 2, 0.05, y1), p(sg * w / 2, dp, y0), p(sg * w / 2, dp, y0 - 0.3), p(sg * w / 2, 0.05, y0 - 0.3)], [ux * sg, 0, uz * sg]);
    } else { // flat precast canopy on two columns
      const w = Math.min(L - 1, 5.5), dp = 2.6, y = base + Math.min(gf, 4.2) - 0.25, u = clamp(du, w / 2 + 0.3, L - w / 2 - 0.3);
      const cx = b[0] + ux * u + nx * dp / 2, cz = b[1] + uz * u + nz * dp / 2;
      g.set({ ...plainWall, layer: D.trim, tint: srgb('#d6cfbf') });
      g.box(cx, cz, w / 2, dp / 2, ang, y, y + 0.45, true);
      for (const sg of [-1, 1]) g.box(cx + ux * sg * (w / 2 - 0.3) + nx * (dp / 2 - 0.3), cz + uz * sg * (w / 2 - 0.3) + nz * (dp / 2 - 0.3), 0.18, 0.18, ang, base, y);
    }
  }
  return { E, roofTop };
}

/** rooftop units, a mechanical penthouse and skylights on flat roofs */
function rooftop(g, f, D, inner, E, r, wallSet) {
  if (D.area < 350 || D.type === 'house' || D.type === 'greenhouse') return;
  const th = dominantAngle(inner), c = Math.cos(th), s = Math.sin(th);
  let u0 = Infinity, u1 = -Infinity, w0 = Infinity, w1 = -Infinity;
  for (const [x, z] of inner) { const u = x * c + z * s, w = -x * s + z * c; u0 = Math.min(u0, u); u1 = Math.max(u1, u); w0 = Math.min(w0, w); w1 = Math.max(w1, w); }
  const toW = (u, w) => [u * c - w * s, u * s + w * c];
  const fits = (u, w, hu, hw) => [[-1, -1], [1, -1], [1, 1], [-1, 1], [0, 0]].every(([a, b]) => { const [x, z] = toW(u + a * (hu + 1), w + b * (hw + 1)); return inPoly(x, z, inner); });
  const place = (hu, hw, y0, y1, set, tries = 12) => {
    for (let t = 0; t < tries; t++) {
      const u = u0 + hu + 1 + r() * Math.max(0, u1 - u0 - 2 * hu - 2), w = w0 + hw + 1 + r() * Math.max(0, w1 - w0 - 2 * hw - 2);
      if (!fits(u, w, hu, hw)) continue;
      const [x, z] = toW(u, w); g.set(set); g.box(x, z, hu, hw, th, y0, y1); return true;
    }
    return false;
  };
  const metal = { ...wallSet, style: 0, layer: LY.metal, tint: srgb(pickOf(r, ['#c4c6c4', '#b3b6b6', '#d0cfca', '#a9aca8'])) };
  if (D.type === 'garage') { // stair/elevator towers
    place(2.6, 2.6, E - 0.1, E + 3.4, { ...wallSet, style: 0 });
    return;
  }
  if (D.area > 1800 && D.type !== 'retail') { // penthouse in the wall material
    const hu = clamp((u1 - u0) * 0.16, 3, 14), hw = clamp((w1 - w0) * 0.2, 3, 9);
    place(hu, hw, E - 0.1, E + 3.2 + r() * 1.5, { ...wallSet, style: 0 }, 16);
  }
  const n = Math.min(10, Math.round(D.area / 700) + 1);
  for (let k = 0; k < n; k++) { const hu = 0.9 + r() * 2.2, hw = 0.8 + r() * 1.4; place(hu, hw, E - 0.05, E + 1.0 + r() * 1.3, metal); }
}

// ---------------------------------------------------------------- everything
/**
 * Build all context buildings into `root`. data = loadCampus(...) (footprints lifted). opts: { skip, photos, zone }.
 * Mutates f.top of pitched-roof buildings to the eave (+40 % of the rise) so collision prisms do not poke through the roof.
 */
export function buildMassing(G, data, root, opts = {}) {
  const t0 = performance.now();
  const zone = data.zone || opts.zone || { colliders: [] };
  const byId = new Map(zone.colliders.map((c) => [c.id, c]));
  const skip = new Set(opts.skip || []);
  const mat = facadeMaterial();
  const chunks = new Map();
  let maxB = 0, n = 0;
  const kinds = {};
  for (const f of data.footprints) {
    if (skip.has(f.id)) continue;
    const c = byId.get(f.id) || {};
    f._ring = ringOf(f.poly);
    if (f._ring.length < 3) continue;
    f._holes = (c.holes || []).map((h) => ringOf(h)).filter((h) => h.length > 2);
    const tags = c.tags || OSM_TAGS[f.id] || {};
    const D = design(f, c, tags, opts);
    const key = `${Math.floor((f.minX + f.maxX) / 2 / SUPER)},${Math.floor((f.minZ + f.maxZ) / 2 / SUPER)}`;
    let g = chunks.get(key); if (!g) chunks.set(key, (g = new Geo()));
    const before = g.tris;
    let res;
    try { res = building(g, f, c, D); } catch (e) { console.warn('[ctx] building', f.id, e); continue; }
    maxB = Math.max(maxB, g.tris - before); n++;
    kinds[D.type] = (kinds[D.type] || 0) + 1;
    ctxRoofed.set(f.id, D.roof.form);
    if (D.roof.form !== 'flat') f.top = res.E + 0.4 * (res.roofTop - res.E);
    f.ctx = { type: D.type, roof: D.roof.form, eave: res.E, ridge: res.roofTop };
    delete f._ring; delete f._holes;
  }
  let tris = 0;
  const group = new Group(); group.name = 'ctx_massing';
  for (const g of chunks.values()) { if (!g.nv) continue; group.add(g.mesh(mat)); tris += g.tris; }
  root.add(group);
  const out = { chunks: chunks.size, tris, trisFar: 0, maxBuilding: maxB, buildings: n, kinds, ms: Math.round(performance.now() - t0), update() {} };
  Object.defineProperty(out, 'lod', { value: [] }); // hifi/farlayer.js: nothing to collapse, the shader does the far LOD
  Object.defineProperty(out, 'group', { value: group });
  return out;
}
