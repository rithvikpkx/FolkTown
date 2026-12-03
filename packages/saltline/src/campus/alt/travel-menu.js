// T fast-travel menu (owner review tool), used by campus/hifi/viewpoints.js in the shooter and in walk mode.
// * every hotspot viewpoint (built / massing / failed; new modules appear automatically, with the module's own
//   view.label / view.category when it gives them), plus "context" places that have no hero module yet (Ross-Ade, the
//   airport, golf, dorms, dining courts; looked up by name in the loaded zone) and aerial overviews that start in fly mode;
// * grouped by category, type to search (letters filter, Backspace deletes), arrows + Enter or click to travel,
//   Left/Right jump between groups, Esc closes (T closes too while the search is empty);
// * a header with the build status of the hotspot modules, distance from the player on each row.
// The panel keeps the id `ft-travel-menu` and uses `hidden`, which fly.js and the tests read.
import { Vector3 } from 'three';

export const CATS = ['Aerial overviews', 'Academic', 'Libraries', 'Residence halls', 'Dining', 'Athletics & Rec', 'Airport', 'Landmarks'];

// readable names for hotspot modules whose centre is not inside a named zone building
const LABEL_OF = {
  aquatic: 'Morgan J. Burke Aquatic Center', owen: 'Owen Hall', tarkington: 'Tarkington Hall', cl50: 'CL50 (Class of 1950)',
  beering: 'Beering Hall', hovde: 'Hovde Hall', krannert: 'Krannert Building', wetherill: 'Wetherill Laboratory of Chemistry',
  'heavilon-site': 'Heavilon Hall', 'university-hall': 'University Hall', 'south-hall': 'South Hall',
  arms: 'Neil Armstrong Hall of Engineering', bhee: 'Brown Family Hall of Electrical Engineering (BHEE)',
  dsai: 'Hall of Data Science and AI (DSAI)', msee: 'Materials Science and Electrical Engineering (MSEE)',
  phys: 'Physics Building', potr: 'Potter Engineering Center', 'stanley-coulter': 'Stanley Coulter Hall',
};

// hotspot module id -> category (anything else: the module's view.category, else rules on the label, else Academic)
const CAT_OF = {
  walc: 'Libraries', hicks: 'Libraries',
  honors: 'Residence halls', windsor: 'Residence halls', wiley: 'Residence halls', tss: 'Residence halls', 'cary-quad': 'Residence halls', 'third-west': 'Residence halls', owen: 'Residence halls', tarkington: 'Residence halls', hillenbrand: 'Residence halls', 'south-hall': 'Residence halls',
  mackey: 'Athletics & Rec', cordova: 'Athletics & Rec', aquatic: 'Athletics & Rec',
  union: 'Landmarks', belltower: 'Landmarks', 'engineering-fountain': 'Landmarks', 'loeb-fountain': 'Landmarks', 'memorial-mall': 'Landmarks', 'stadium-mall': 'Landmarks', slayter: 'Landmarks', bcc: 'Landmarks',
};
const RULES = [
  [/airport|hangar|terminal|aviation|runway|airfield/i, 'Airport'],
  [/dining|food court|café|cafe\b/i, 'Dining'],
  [/librar/i, 'Libraries'],
  [/residen|dorm|quad|towers|suites|apartments|honors college/i, 'Residence halls'],
  [/arena|stadium|fieldhouse|gym|\brec\b|recreation|golf|natatorium|track|pitch|athletic|sports|ballpark|field$/i, 'Athletics & Rec'],
  [/^props-|fountain|statue|\bmall\b|tower|memorial|union|park|gate|drum|hill|tree|plaza|police|bus\b/i, 'Landmarks'],
];
export function categoryOf(v) {
  if (v.cat) return v.cat;
  if (CAT_OF[v.id]) return CAT_OF[v.id];
  // a hero module that took over a context place keeps the place's category
  const pl = PLACES.find((q) => q.id === v.id);
  if (pl && pl.cat) return pl.cat;
  const s = `${v.id} ${v.label || ''}`;
  for (const [re, c] of RULES) if (re.test(s)) return c;
  return 'Academic';
}

// context places: no hero module yet. `name` is matched against zone collider / area names (centre and size from the
// zone, so they follow the world team's data); `at` is the fallback centre; `inside` stands inside the area if walkable.
export const PLACES = [
  { id: 'ross-ade', label: 'Ross-Ade Stadium', cat: 'Athletics & Rec', name: /^Rohrman Field$/, at: [-368, -793], inside: true },
  { id: 'lambert', label: 'Lambert Fieldhouse', cat: 'Athletics & Rec', name: /^Lambert \(Ward L\.\) Fieldhouse/, at: [-154, -541] },
  { id: 'bittinger', label: 'Bittinger Stadium (softball)', cat: 'Athletics & Rec', name: /^Bittinger Stadium$/, at: [-2196, -979], inside: true },
  { id: 'golf', label: 'Ackerman-Allen Golf Course (Pete Dye Clubhouse)', cat: 'Athletics & Rec', name: /^The Pete Dye Clubhouse$/, at: [-1009, -1274] },
  { id: 'slayter-hill', label: 'Slayter Hill', cat: 'Landmarks', name: /^Slayter Hill$/, at: [-762, -547], inside: true },
  { id: 'armstrong', label: 'Neil Armstrong Hall of Engineering', cat: 'Academic', name: /^Neil Armstrong Hall/, at: [-60, -260] },
  { id: 'hillenbrand', label: 'Hillenbrand Hall', cat: 'Residence halls', name: /^Hillenbrand Hall$/, at: [-1066, 66] },
  { id: 'earhart', label: 'Earhart Hall', cat: 'Residence halls', name: /^Earhart Hall$/, at: [-925, 161] },
  { id: 'shreve', label: 'Shreve Hall', cat: 'Residence halls', name: /^Shreve Hall$/, at: [-924, 60] },
  { id: 'meredith', label: 'Meredith Hall', cat: 'Residence halls', name: /^Meredith Hall$/, at: [-780, 105] },
  { id: 'harrison', label: 'Harrison Hall', cat: 'Residence halls', name: /^Harrison Hall$/, at: [-1075, 246] },
  { id: 'mccutcheon', label: 'McCutcheon Hall', cat: 'Residence halls', name: /^McCutcheon Hall$/, at: [-1184, 249] },
  { id: 'first-street', label: 'First Street Towers', cat: 'Residence halls', name: /^First Street Towers, Central/, at: [-888, 255] },
  { id: 'owen', label: 'Owen Hall', cat: 'Residence halls', name: /^Owen \(Richard\)/, at: [-561, -553] },
  { id: 'tarkington', label: 'Tarkington Hall', cat: 'Residence halls', name: /^Tarkington/, at: [-565, -365] },
  { id: 'shealy', label: 'Shealy Hall', cat: 'Residence halls', name: /^Shealy/, at: [-563, 140] },
  { id: 'duhme', label: 'Duhme Hall', cat: 'Residence halls', name: /^Duhme/, at: [-561, 189] },
  { id: 'hawkins', label: 'Hawkins Hall', cat: 'Residence halls', name: /^Hawkins Hall$/, at: [204, 498] },
  { id: 'ford-dining', label: 'Ford Dining Court', cat: 'Dining', name: /^Ford Dining Court$/, at: [-465, -532] },
  { id: 'wiley-dining', label: 'Wiley Dining Court', cat: 'Dining', name: /^Wiley Dining Court/, at: [-579, -138] },
  { id: 'earhart-dining', label: 'Earhart Dining Court', cat: 'Dining', name: /^Earhart Hall$/, at: [-925, 161] },
  { id: 'hillenbrand-dining', label: 'Hillenbrand Dining Court', cat: 'Dining', name: /^Hillenbrand Hall$/, at: [-1066, 66] },
  { id: 'trec', label: 'TREC (Turf Recreation Exercise Center)', cat: 'Athletics & Rec', name: /^Turf Recreation Exercise Center$/, at: [-854, -138] },
  { id: 'schwartz-tennis', label: 'Schwartz Tennis Center', cat: 'Athletics & Rec', name: /^Schwartz Tennis Center$/, at: [-2022, -1036] },
  { id: 'alexander-field', label: 'Alexander Field (baseball)', cat: 'Athletics & Rec', name: /^Ross Alexander Field$/, at: [-2302, -1155], inside: true },
  { id: 'intramural-fields', label: 'Purdue Intramural Fields', cat: 'Athletics & Rec', name: /^Purdue Intramural Fields$/, at: [-1971, -1548], inside: true },
  { id: 'gold-fields', label: 'Purdue Gold Intramural Fields', cat: 'Athletics & Rec', name: /^Purdue Gold Intramural Fields$/, at: [-1163, -195], inside: true },
  { id: 'kampen', label: 'Kampen Golf Course', cat: 'Athletics & Rec', name: /^Kampen Golf Course$/, at: [-1179, -1693], inside: true },
  { id: 'birck', label: 'Birck Nanotechnology Center', cat: 'Academic', name: /^Birck Nanotechnology Center$/, at: [-902, 501] },
  { id: 'dlr', label: 'Discovery Park (Hall for Discovery and Learning Research)', cat: 'Academic', name: /^Hall for Discovery and Learning Research/, at: [-706, 672] },
  { id: 'krannert', label: 'Krannert School of Management', cat: 'Academic', name: /^Krannert School of Management$/, at: [270, 402] },
  { id: 'stewart-center', label: 'Stewart Center', cat: 'Academic', name: /^Stewart Center$/, at: [117, 245] },
  { id: 'elliott', label: 'Elliott Hall of Music', cat: 'Academic', name: /^Edward C\. Elliott Hall of Music$/, at: [-78, -64] },
  { id: 'horticulture-garden', label: 'Jules Janick Horticulture Garden', cat: 'Landmarks', name: /^Purdue Jules Janick Horticulture Garden$/, at: [-19, 659], inside: true, spot: [13, 670.6, -8, 653] },
  { id: 'horticulture-park', label: 'Purdue Horticulture Park', cat: 'Landmarks', name: /^Purdue Horticulture Park$/, at: [-1648, 88], inside: true },
  { id: 'mccormick-woods', label: 'McCormick Woods', cat: 'Landmarks', name: /^McCormick Woods$/, at: [-1473, -1078], inside: true },
  { id: 'pickett-park', label: 'Pickett Park', cat: 'Landmarks', name: /^Pickett Park$/, at: [-1388, -362], inside: true },
  { id: 'happy-hollow', label: 'Happy Hollow Park', cat: 'Landmarks', name: /^Happy Hollow Park$/, at: [710, -1705], inside: true },
  { id: 'celery-bog', label: 'Celery Bog Nature Area', cat: 'Landmarks', name: /^Celery Bog$/, at: [-1570, -2253], spot: [-1683, -2131, -1640, -2160] },
  { id: 'airport-terminal', label: 'Airport Main Terminal', cat: 'Airport', name: /^Main Terminal Building/, at: [-1425, 1231] },
  { id: 'airport-hangars', label: 'Airport hangars (Purdue Aviation)', cat: 'Airport', name: /^Purdue Aviation/, at: [-1750, 1442] },
  { id: 'niswonger', label: 'Niswonger Aviation Technology Building', cat: 'Airport', name: /^Niswonger Aviation/, at: [-1297, 1222] },
];

// aerial overviews: stand-off point (x, z), height above the terrain h, looking at (tx, tz); they start in fly mode
export const AERIALS = [
  { id: 'aerial-campus', label: 'Whole campus', x: -320, z: 1250, h: 430, tx: -320, tz: -150 },
  { id: 'aerial-core', label: 'Memorial Mall and the Union', x: 330, z: 640, h: 190, tx: 20, tz: 150 },
  { id: 'aerial-rossade', label: 'Ross-Ade Stadium and Slayter Hill', x: -150, z: -330, h: 170, tx: -520, tz: -700 },
  { id: 'aerial-west', label: 'West campus dorms', x: -700, z: 600, h: 200, tx: -950, tz: 150 },
  { id: 'aerial-airport', label: 'Purdue Airport', x: -950, z: 760, h: 260, tx: -1600, tz: 1400 },
  { id: 'aerial-golf', label: 'Golf courses and McCormick Woods', x: -650, z: -600, h: 240, tx: -1200, tz: -1300 },
  { id: 'aerial-athletics-west', label: 'West athletics (tennis, softball, baseball)', x: -1650, z: -650, h: 200, tx: -2150, tz: -1150 },
  { id: 'aerial-northeast', label: 'North-east neighbourhoods and Happy Hollow', x: 450, z: -450, h: 230, tx: 400, tz: -1250 },
];

const zoneOf = (level) => { const c = level && level.campus; return (c && (c.zone || (c.bounds ? c : null))) || null; };
const yawTo = (x, z, cx, cz) => Math.atan2(-(cx - x), -(cz - z));
const centre = (poly) => { let x = 0, z = 0; for (const p of poly) { x += p[0]; z += p[1]; } return [x / poly.length, z / poly.length]; };
const radius = (poly, c) => { let r = 0; for (const p of poly) r = Math.max(r, Math.hypot(p[0] - c[0], p[1] - c[1])); return r; };
const inPoly = (poly, x, z) => { let c = false; for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) if ((poly[i][1] > z) !== (poly[j][1] > z) && x < ((poly[j][0] - poly[i][0]) * (z - poly[i][1])) / (poly[j][1] - poly[i][1]) + poly[i][0]) c = !c; return c; };
const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
/** comparable name: lower case, no parenthetical, no "the" / "hall" noise */
const norm = (s) => String(s).toLowerCase().replace(/\([^)]*\)/g, ' ').replace(/\b(the|hall|building|center|centre)\b/g, ' ').replace(/[^a-z0-9]+/g, ' ').trim();
// last resort for a module nobody named: building codes (2-4 letters, e.g. "msee") read as codes, other ids title-cased
const pretty = (id) => /^[a-z]{2,4}\d*$/.test(String(id)) ? String(id).toUpperCase()
  : String(id).replace(/^props-/, '').replace(/(^|-)([a-z])/g, (m, a, c) => (a ? ' ' : '') + c.toUpperCase());

/** resolve the context places against the zone: [{ id, label, cat, status:'context', c, x, z, yaw }] */
export function resolvePlaces(G, zone, nav, list) {
  const walkable = (x, z) => !nav || nav.isWalkable(x, z);
  const gy = (x, z) => (G.terrain ? G.terrain.heightAt(x, z) : 0);
  const los = (x, z, cx, cz) => { try { return !G.physics?.lineOfSight || G.physics.lineOfSight(new Vector3(x, gy(x, z) + 1.7, z), new Vector3(cx, gy(cx, cz) + 4, cz)); } catch { return true; } };
  const named = [];
  if (zone) for (const k of ['colliders', 'areas']) for (const a of zone[k] || []) if (a && a.name && a.poly && a.poly.length > 2) named.push(a);
  const b = zone && zone.bounds, ring = zone && zone.ring;
  const inMap = (x, z) => !b || (x >= (ring || b).minX && x <= (ring || b).maxX && z >= (ring || b).minZ && z <= (ring || b).maxZ);
  const out = [];
  for (const P of PLACES) {
    const hit = named.find((a) => P.name.test(a.name));
    const c = hit ? centre(hit.poly) : P.at, r = hit ? radius(hit.poly, c) : 30;
    if (!inMap(c[0], c[1])) continue;
    // a hero module for the same place (same id, same name, or same spot and category) supersedes it: each place once
    const key = norm(P.label);
    if (list.some((v) => v.id === P.id || (v.label && norm(v.label) === key) || (v.c && Math.hypot(v.c[0] - c[0], v.c[1] - c[1]) < Math.max(35, r * 0.6) && categoryOf(v) === P.cat))) continue;
    let spot = null;
    // spot: [x, z, lookX, lookZ] hand-placed arrival (team context), used when walkable
    if (P.spot && walkable(P.spot[0], P.spot[1])) spot = { x: P.spot[0], z: P.spot[1], yaw: yawTo(P.spot[0], P.spot[1], P.spot[2], P.spot[3]) };
    if (!spot && P.inside && hit && walkable(c[0], c[1]) && walkable(c[0], c[1] + Math.min(25, r * 0.3))) spot = { x: c[0] + 0.01, z: c[1] + Math.min(25, r * 0.3), yaw: yawTo(c[0], c[1] + Math.min(25, r * 0.3), c[0], c[1] - 50) };
    if (!spot) {
      let any = null;
      const R0 = Math.max(22, Math.min(120, 1.15 * r));
      outer: for (const rr of [R0, R0 * 1.3, R0 * 0.85, R0 * 1.7, R0 * 2.3]) for (let k = 0; k < 16; k++) {
        const a = Math.PI / 2 + (k % 2 ? -1 : 1) * Math.ceil(k / 2) * (Math.PI / 8), x = c[0] + Math.cos(a) * rr, z = c[1] + Math.sin(a) * rr;
        if (!walkable(x, z) || (hit && hit.poly && inPoly(hit.poly, x, z) && !P.inside)) continue;
        const v = { x, z, yaw: yawTo(x, z, c[0], c[1]) };
        if (los(x, z, c[0], c[1])) { spot = v; break outer; }
        any = any || v;
      }
      spot = spot || any || { x: c[0], z: c[1] + r + 15, yaw: 0 };
    }
    out.push({ id: P.id, label: P.label, cat: P.cat, status: 'context', c, r, ...spot });
  }
  return out;
}

/** aerial entries: [{ id, label, cat, status:'aerial', aerial:true, x, z, h, yaw, pitch }] */
export function resolveAerials(G) {
  const gy = (x, z) => (G.terrain ? G.terrain.heightAt(x, z) : 0);
  return AERIALS.map((A) => {
    const g = gy(A.x, A.z), y = g + A.h, ty = gy(A.tx, A.tz), d = Math.hypot(A.tx - A.x, A.tz - A.z);
    return { id: A.id, label: A.label, cat: 'Aerial overviews', status: 'aerial', aerial: true, x: A.x, z: A.z, y, yaw: yawTo(A.x, A.z, A.tx, A.tz), pitch: -Math.atan2(y + 1.7 - ty, d) };
  });
}

/**
 * aerial vantage of any entry (used when the menu is opened while flying, or Shift+Enter on the ground): stand off from
 * the place's centre along its ground viewpoint's direction, far and high enough to frame its radius, looking down at it.
 */
export function aerialOf(G, v) {
  const gy = (x, z) => (G.terrain ? G.terrain.heightAt(x, z) : 0);
  const c = v.c || [v.x, v.z], r = Math.max(20, Math.min(260, +v.r || 45));
  let dx = v.x - c[0], dz = v.z - c[1];
  const L = Math.hypot(dx, dz);
  if (L < 1) { dx = 0.45; dz = 0.89; } else { dx /= L; dz /= L; }
  const d = Math.max(110, Math.min(520, 2.2 * r + 70)), h = Math.max(70, 0.72 * d);
  const x = c[0] + dx * d, z = c[1] + dz * d, g = Math.max(gy(x, z), gy(c[0], c[1]));
  const y = g + h, ty = gy(c[0], c[1]) + Math.min(25, r * 0.25);
  return { id: v.id, label: v.label, cat: 'Aerial overviews', status: 'aerial', aerial: true, x, z, y, yaw: yawTo(x, z, c[0], c[1]), pitch: -Math.atan2(y + 1.7 - ty, d) };
}

/** fly an aerial entry: fly mode on, at altitude, facing the target. Falls back to a ground travel without fly.js. */
export function flyAerial(G, v) {
  const p = G.player;
  if (!p) return false;
  if (G.fly && G.fly.flyTo) { G.fly.flyTo(v.x, v.y, v.z, v.yaw, v.pitch); return true; }
  return false;
}

/**
 * Install the menu. getEntries() -> all entries (hotspots + places + aerials); travel(id); walk: walk mode.
 * Returns { open, close, isOpen, el }.
 */
export function installTravelMenu(G, { getEntries, travel, getCurrent }) {
  let menu = null, sel = 0, q = '', rows = [], openedAt = 0;
  const STATUS = {
    built: ['built', '#5fbf6a', '#0e1a10'], massing: ['massing', '#8e8a80', '#14130f'], failed: ['failed', '#e0644f', '#1c0b08'],
    context: ['context', '#6c9fd6', '#0a121b'], aerial: ['fly', '#e6bd55', '#1a1405'],
  };
  const css = `
#ft-travel-menu{position:fixed;left:50%;top:50%;transform:translate(-50%,-50%);z-index:96;width:min(1040px,94vw);max-height:86vh;display:flex;flex-direction:column;
  background:rgba(12,13,15,.94);border:1px solid rgba(207,185,145,.35);border-radius:10px;box-shadow:0 18px 60px rgba(0,0,0,.55);color:#ece7dc;font:13px/1.4 system-ui,sans-serif;user-select:none}
#ft-travel-menu[hidden]{display:none}
#ft-travel-menu .tm-head{display:flex;align-items:baseline;gap:14px;padding:12px 16px 8px;border-bottom:1px solid rgba(255,255,255,.08)}
#ft-travel-menu .tm-title{font:700 15px system-ui,sans-serif;letter-spacing:.14em;text-transform:uppercase;color:#cfb991}
#ft-travel-menu .tm-sum{font-size:12px;opacity:.8}
#ft-travel-menu .tm-sum b{font-weight:700}
#ft-travel-menu .tm-fly{font:700 10px system-ui,sans-serif;letter-spacing:.1em;padding:2px 8px;border-radius:999px;background:#e6bd55;color:#1a1405}
#ft-travel-menu .tm-search{margin-left:auto;min-width:240px;padding:5px 10px;border-radius:6px;background:rgba(255,255,255,.07);border:1px solid rgba(255,255,255,.14);font-size:13px;color:#fff;white-space:nowrap}
#ft-travel-menu .tm-search i{font-style:normal;opacity:.45}
#ft-travel-menu .tm-caret{display:inline-block;width:1px;height:14px;margin-left:1px;vertical-align:-2px;background:#cfb991;animation:tmblink 1s steps(1) infinite}
@keyframes tmblink{50%{opacity:0}}
#ft-travel-menu .tm-body{overflow:auto;padding:8px 12px 10px;column-width:300px;column-gap:18px}
#ft-travel-menu .tm-grp{break-inside:avoid;margin:0 0 10px}
#ft-travel-menu .tm-gh{display:flex;justify-content:space-between;padding:4px 6px 3px;margin-bottom:2px;border-bottom:1px solid rgba(207,185,145,.25);font:700 11px system-ui,sans-serif;letter-spacing:.12em;text-transform:uppercase;color:#cfb991}
#ft-travel-menu .tm-gh span{letter-spacing:0;font-weight:500;opacity:.7;text-transform:none}
#ft-travel-menu .tm-r{display:flex;align-items:center;gap:8px;padding:2px 6px;border-radius:4px;cursor:pointer}
#ft-travel-menu .tm-r:hover{background:rgba(255,255,255,.07)}
#ft-travel-menu .tm-r.sel{background:#cfb991;color:#111}
#ft-travel-menu .tm-l{flex:1;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
#ft-travel-menu .tm-d{font-size:11px;opacity:.55;font-variant-numeric:tabular-nums}
#ft-travel-menu .tm-p{font:700 9.5px system-ui,sans-serif;letter-spacing:.06em;text-transform:uppercase;padding:1px 6px;border-radius:999px}
#ft-travel-menu .tm-r.dim .tm-l{opacity:.62}
#ft-travel-menu .tm-r.sel .tm-l{opacity:1}
#ft-travel-menu .tm-foot{padding:7px 16px 10px;border-top:1px solid rgba(255,255,255,.08);font-size:11px;opacity:.62}
#ft-travel-menu .tm-none{padding:20px;opacity:.6}`;

  const here = () => { const p = G.player; return p && p.pos ? p.pos : null; };
  const flying = () => !!(G.fly && (G.fly.on || G.fly.landing));
  const dist = (v) => { const h = here(); if (!h) return ''; const d = Math.hypot(v.x - h.x, v.z - h.z); return d < 950 ? `${Math.round(d / 10) * 10} m` : `${(d / 1000).toFixed(1)} km`; };
  const match = (v) => {
    if (!q) return true;
    const hay = `${v.label} ${v.id} ${v.catName}`.toLowerCase();
    return q.toLowerCase().split(/\s+/).filter(Boolean).every((w) => hay.includes(w));
  };
  function compute() {
    const all = getEntries().map((v) => ({ ...v, catName: categoryOf(v) }));
    const groups = CATS.map((c) => ({ cat: c, items: all.filter((v) => v.catName === c && match(v)) }));
    for (const g of groups) if (g.cat !== 'Aerial overviews') g.items.sort((a, b) => a.label.localeCompare(b.label));
    rows = groups.flatMap((g) => g.items);
    const hs = all.filter((v) => v.status === 'built' || v.status === 'massing' || v.status === 'failed');
    const n = (s) => hs.filter((v) => v.status === s).length;
    return { groups: groups.filter((g) => g.items.length), all, n, hs };
  }
  function render(keepScroll = false) {
    const { groups, n, hs } = compute();
    sel = Math.max(0, Math.min(rows.length - 1, sel));
    let i = 0;
    const body = groups.map((g) => {
      const b = g.items.filter((v) => v.status === 'built').length, m = g.items.filter((v) => v.status === 'massing' || v.status === 'failed').length;
      const meta = g.cat === 'Aerial overviews' ? 'starts in fly mode' : [b && `${b} built`, m && `${m} massing`, g.items.length - b - m && `${g.items.length - b - m} context`].filter(Boolean).join(' · ');
      return `<div class="tm-grp"><div class="tm-gh">${esc(g.cat)}<span>${meta}</span></div>` + g.items.map((v) => {
        const [t, bg, fg] = STATUS[v.status] || STATUS.massing, k = i++;
        return `<div class="tm-r${k === sel ? ' sel' : ''}${v.status === 'built' || v.status === 'aerial' ? '' : ' dim'}" data-i="${k}" title="${esc(v.id)}"><span class="tm-l">${esc(v.label)}</span><span class="tm-d">${dist(v)}</span><span class="tm-p" style="background:${bg};color:${fg}">${t}</span></div>`;
      }).join('') + '</div>';
    }).join('') || `<div class="tm-none">Nothing matches "${esc(q)}".</div>`;
    const scroll = keepScroll && menu.querySelector('.tm-body') ? menu.querySelector('.tm-body').scrollTop : 0;
    menu.innerHTML = `<div class="tm-head"><div class="tm-title">Fast travel</div>
      <div class="tm-sum">hotspot modules: <b style="color:#7fd08a">${n('built')}</b> built · <b>${n('massing')}</b> massing${n('failed') ? ` · <b style="color:#e8826f">${n('failed')}</b> failed` : ''} <span style="opacity:.6">(of ${hs.length})</span></div>
      ${flying() ? '<div class="tm-fly">FLYING · places open as aerial views</div>' : ''}
      <div class="tm-search">${q ? esc(q) : '<i>type to search</i>'}<span class="tm-caret"></span></div></div>
      <div class="tm-body">${body}</div>
      <div class="tm-foot">type to search · ↑/↓ select · ←/→ group · Enter or click travel · ${flying() ? 'Shift+Enter street level' : 'Shift+Enter aerial view'} · Esc close · [ ] cycle built hotspots · aerial spots start in fly mode (Y lands)</div>`;
    const bd = menu.querySelector('.tm-body');
    if (keepScroll) bd.scrollTop = scroll;
    const s = menu.querySelector('.tm-r.sel');
    if (s && s.scrollIntoView) s.scrollIntoView({ block: 'nearest' });
  }
  const go = (k, shift = false) => {
    const v = rows[k]; if (!v) return;
    close();
    // while flying, places open as aerial views (stay airborne); Shift swaps: street level while flying, aerial on foot
    const aerial = !v.aerial && !!(G.fly && G.fly.flyTo) && flying() !== !!shift;
    travel(v.id, false, { aerial });
  };
  function open() {
    if (!menu) {
      const st = document.createElement('style'); st.textContent = css; document.head.appendChild(st);
      menu = document.createElement('div'); menu.id = 'ft-travel-menu'; menu.hidden = true;
      menu.addEventListener('mousedown', (e) => { e.stopPropagation(); e.preventDefault(); const d = e.target.closest('[data-i]'); if (d) go(+d.dataset.i, e.shiftKey); });
      for (const t of ['click', 'mouseup', 'contextmenu', 'pointerdown']) menu.addEventListener(t, (e) => { e.stopPropagation(); if (t === 'contextmenu') e.preventDefault(); });
      menu.addEventListener('wheel', (e) => e.stopPropagation(), { passive: true });
      (document.getElementById('app') || document.body).appendChild(menu);
    }
    q = ''; menu.hidden = false; openedAt = performance.now();
    compute();
    const cur = getCurrent && getCurrent();
    sel = Math.max(0, cur ? rows.findIndex((v) => v.id === cur) : 0);
    render();
    try { document.exitPointerLock && document.exitPointerLock(); } catch { /* */ }
  }
  function close() { if (menu) menu.hidden = true; }
  const isOpen = () => !!(menu && !menu.hidden);
  const groupStarts = () => { const s = []; let last = null; rows.forEach((v, k) => { if (v.catName !== last) { s.push(k); last = v.catName; } }); return s; };

  const typing = (t) => !!(t && (t.tagName === 'INPUT' || t.tagName === 'TEXTAREA' || t.tagName === 'SELECT' || t.isContentEditable));
  function onKey(e) {
    if (typing(e.target)) return;
    if (!isOpen()) {
      if (e.type === 'keydown' && !e.repeat && e.code === 'KeyT' && !e.ctrlKey && !e.metaKey && !e.altKey && !G.net) { e.preventDefault(); e.stopImmediatePropagation(); open(); } // net: no fast travel online (viewpoints.js says so)
      return;
    }
    e.preventDefault(); e.stopImmediatePropagation(); // the menu owns the keyboard while it is up
    if (e.type !== 'keydown') return;
    const c = e.code;
    if (c === 'Escape' || (c === 'KeyT' && !q && !e.repeat && performance.now() - openedAt > 150)) { close(); return; }
    if (c === 'ArrowDown') { sel = Math.min(rows.length - 1, sel + 1); render(true); }
    else if (c === 'ArrowUp') { sel = Math.max(0, sel - 1); render(true); }
    else if (c === 'ArrowRight' || c === 'ArrowLeft') {
      const s = groupStarts(); let gi = 0; s.forEach((k, j) => { if (k <= sel) gi = j; });
      gi = Math.max(0, Math.min(s.length - 1, gi + (c === 'ArrowRight' ? 1 : -1))); sel = s[gi] || 0; render(true);
    } else if (c === 'PageDown' || c === 'PageUp') { sel = Math.max(0, Math.min(rows.length - 1, sel + (c === 'PageDown' ? 12 : -12))); render(true); }
    else if (c === 'Home' || c === 'End') { sel = c === 'Home' ? 0 : rows.length - 1; render(true); }
    else if (c === 'Enter' || c === 'NumpadEnter') go(sel, e.shiftKey);
    else if (c === 'Backspace') { if (q) { q = e.metaKey || e.ctrlKey ? '' : q.slice(0, -1); sel = 0; render(); } }
    else if (e.key && e.key.length === 1 && !e.ctrlKey && !e.metaKey && (q || e.key !== ' ')) { q += e.key; sel = 0; render(); }
  }
  if (typeof window !== 'undefined') { window.addEventListener('keydown', onKey, true); window.addEventListener('keyup', onKey, true); }
  return { open, close, isOpen, get el() { return menu; }, get rows() { return rows; }, setQuery(s) { q = s; sel = 0; if (isOpen()) render(); } };
}

/** a readable label for hotspot modules the viewpoint table does not know: the module's view.label, else the name of the
 *  zone building under its centre, else the id in title case */
export function labelFor(G, v) {
  if (LABEL_OF[v.id]) return LABEL_OF[v.id];
  // a hero module that took over a context place (ross-ade, hillenbrand, wiley-dining…) keeps the place's full name
  const pl = PLACES.find((q) => q.id === v.id);
  if (pl && pl.label) return pl.label;
  const zone = zoneOf(G.level);
  if (zone && v.c) {
    const named = (zone.colliders || []).filter((a) => a.name && a.poly && a.poly.length > 2 && !/^building$/i.test(a.name));
    for (const a of named) if (inPoly(a.poly, v.c[0], v.c[1])) return a.name;
    // the centre sits in a courtyard / between wings: the nearest named footprint within the module's radius
    let best = null, bd = Math.min(90, Math.max(30, +v.r || 40));
    for (const a of named) { const c = centre(a.poly), d = Math.hypot(c[0] - v.c[0], c[1] - v.c[1]); if (d < bd) { bd = d; best = a; } }
    if (best) return best.name;
  }
  return pretty(v.id);
}
