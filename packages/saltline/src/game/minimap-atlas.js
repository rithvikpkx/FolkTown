// Atlas style for the big map (M view, B cycles 3D / LIGHT / DARK): a flat, crisp 2D vector map in the style of Apple
// Maps (the owner's reference screenshot). LIGHT (default, Apple day mode): cream built-up land, pastel greens, sky-blue
// water, warm grey buildings with travel places tinted by category, white streets with yellow arterials, dark labels on
// white halos. DARK: the same in Apple's dark mode.
// Data: the loaded zone (areas, paths, aeroways, waterways, rails), the minimap's building list (colliders + hero solids,
// so the footprints match the 3D map and picking) and the fast-travel list (POIs, building tints). Nothing hard-coded.
// Drawing: land is baked once into a ~1 px/m bitmap (drawImage under the view transform); buildings, roads, paths and
// rails are Path2D batches in world metres per 500 m grid cell (only visible cells are stroked); water is also kept as
// world-space paths and drawn under the bitmap, so the Wabash shows along its real course past the map's east edge
// (the view may pan there: ctxBounds). Labels and icons are drawn per frame in screen space with collision boxes,
// placed in priority order. Re-drawn only when the view changes.
import { AREA_ORDER, LANDUSE, POI_STYLE, areasByClass, namedStreets, pois as collectPois } from './map-data.js';

// Two palettes: 'light' (Apple Maps day mode, the default) and 'dark' (Apple Maps dark mode). cat: [fill, edge] per travel
// category, for the buildings that are travel places (Apple's POI colouring of footprints).
const DARK = {
  natural: '#1f6a59', slate: '#3e3d4b', slateHi: '#45445a', lawn: '#21705a', park: '#277b55', woods: '#22704d', golf: '#2b8152',
  fairway: '#33895a', green: '#3b9562', pitch: '#2f8a5a', pitchEdge: '#47a473', track: '#2f7d6c', meadow: '#24715a', farmland: '#2a7458', bunker: '#6f7a63',
  water: '#34548f', waterEdge: '#4a6aa6', airport: '#3b4986', apron: '#465590', runway: '#62709f', taxiway: '#56659a',
  bld: '#4d4c5c', bldEdge: '#5e5d70', hero: '#5a5570', heroEdge: '#8a7fa6', parking: '#47465a', plaza: '#4a495c',
  foot: '#575a6e', rail: '#6c6e80', streetText: '#e8ebf2', streetHalo: 'rgba(52,54,68,.95)', halo: 'rgba(30,29,40,.92)', hover: '#ffd36b', out: '#1d3f3c',
  pad: 'rgba(28,27,36,.55)', runLine: 'rgba(240,244,255,.85)', bldText: '#b9b7c9', bldHalo: 'rgba(36,35,46,.9)', waterText: '#a9c2ff', waterHalo: 'rgba(20,32,70,.85)',
  cat: { Academic: ['#625a72', '#9a8cb8'], Libraries: ['#6b6250', '#c2a35e'], 'Residence halls': ['#6a5560', '#b58a9b'], Dining: ['#6e5a4c', '#c58f62'], 'Athletics & Rec': ['#4e6a5c', '#7fb596'], Airport: ['#4c5683', '#8a98d8'], Landmarks: ['#5f5470', '#a491c4'] },
  shield: ['#f4f4f4', '#2b2b33', '#1f1f26'], poiText: null, poiRim: 'rgba(255,255,255,.85)',
  road: {
    major: { fill: '#5f667b', edge: '#a6adbf', min: 3.4, w: 14 },
    mid: { fill: '#585e73', edge: '#979eb1', min: 2.5, w: 11 },
    minor: { fill: '#51576b', edge: '#848ba0', min: 1.4, w: 8 },
    service: { fill: '#4d5265', edge: '#6b7286', min: 0.8, w: 5 },
  },
};
const LIGHT = {
  natural: '#e7edd8', slate: '#f3f0ea', slateHi: '#ece8e1', lawn: '#d9eac3', park: '#c2e2a9', woods: '#b3d89a', golf: '#c5e5ae',
  fairway: '#b2dc96', green: '#a3d585', pitch: '#acd995', pitchEdge: '#ffffff', track: '#e4cdbd', meadow: '#dbeac4', farmland: '#ebe9d1', bunker: '#f0e4c0',
  water: '#9fd3f5', waterEdge: '#7fbfe8', airport: '#e5e2f0', apron: '#d8d4e6', runway: '#c3bed4', taxiway: '#cfcadf',
  bld: '#e3ddd4', bldEdge: '#cbc3b7', hero: '#f0dcbc', heroEdge: '#c9a560', parking: '#e5e3ea', plaza: '#ebe7df',
  foot: '#cfc8bc', rail: '#b4afa8', streetText: '#4d5058', streetHalo: 'rgba(255,255,255,.96)', halo: 'rgba(255,255,255,.94)', hover: '#e09a00', out: '#dde3cc',
  pad: 'rgba(110,112,100,.16)', runLine: 'rgba(255,255,255,.95)', bldText: '#7b756b', bldHalo: 'rgba(255,255,255,.92)', waterText: '#3a7fc2', waterHalo: 'rgba(240,248,255,.92)',
  cat: { Academic: ['#eedcbf', '#c9a56a'], Libraries: ['#f1dfa8', '#c9a03a'], 'Residence halls': ['#f3d7cc', '#cf9a88'], Dining: ['#f8dcc0', '#d9955a'], 'Athletics & Rec': ['#cfe5c6', '#86b878'], Airport: ['#d9ddf3', '#8c98d6'], Landmarks: ['#e9dcef', '#b39ac4'] },
  shield: ['#ffffff', '#6b6b73', '#2a2a30'], poiRim: 'rgba(255,255,255,.95)',
  poiText: { university: '#875634', library: '#875634', dorm: '#875634', landmark: '#875634', food: '#c25a14', shop: '#c42b3e', park: '#2d8443', sport: '#2d8443', golf: '#2d8443', airport: '#2a62c8', books: '#9c720a' },
  road: {
    major: { fill: '#fde596', edge: '#e0bb5c', min: 3.6, w: 14 },
    mid: { fill: '#ffffff', edge: '#d6cdbd', min: 2.7, w: 11 },
    minor: { fill: '#ffffff', edge: '#dbd4c8', min: 1.6, w: 8 },
    service: { fill: '#fbfaf6', edge: '#e1dbd0', min: 0.9, w: 5 },
  },
};
export const PALETTES = { dark: DARK, light: LIGHT };
export let AT = LIGHT;
let ROAD = LIGHT.road;
const usePalette = (name) => { AT = PALETTES[name] || LIGHT; ROAD = AT.road; return AT; };
const roadClass = (hw) => (/^(motorway|trunk|primary)/.test(hw || '') ? 'major' : /^(secondary|tertiary)/.test(hw || '') ? 'mid' : /^(service|track|pedestrian)$/.test(hw || '') ? 'service' : 'minor');
const landFill = () => ({
  residential: AT.slate, commercial: AT.slate, construction: AT.slateHi, cemetery: AT.park, farmland: AT.farmland, golf: AT.golf, park: AT.park,
  meadow: AT.meadow, scrub: AT.woods, woods: AT.woods, lawn: AT.lawn, golf_rough: AT.golf, fairway: AT.fairway, tee: AT.green, golf_green: AT.green,
  bunker: AT.bunker, dirt: AT.slateHi, track: AT.track, pitch: AT.pitch, apron: AT.apron, parking: AT.parking, plaza: AT.plaza, road: AT.slateHi,
  pool: AT.water, water: AT.water,
});
const CELL = 500;
const bbox = (pts) => { let a = Infinity, b = Infinity, c = -Infinity, d = -Infinity; for (const [x, z] of pts) { if (x < a) a = x; if (z < b) b = z; if (x > c) c = x; if (z > d) d = z; } return [a, b, c, d]; };
const inPoly = (poly, x, z) => { let r = false; for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) { const [ax, az] = poly[j], [bx, bz] = poly[i]; if ((az > z) !== (bz > z) && x < ((bx - ax) * (z - az)) / (bz - az) + ax) r = !r; } return r; };

/** abbreviated, upper-case street label (W STADIUM AVE, S RIVER RD) */
export function streetLabel(n) {
  return String(n).replace(/^(North|South|East|West)\s+/, (m, d) => d[0] + ' ')
    .replace(/\b(Street|St\.)$/, 'St').replace(/\bAvenue$/, 'Ave').replace(/\bDrive$/, 'Dr').replace(/\bDr\.$/, 'Dr').replace(/\bRoad$/, 'Rd').replace(/\bBoulevard$/, 'Blvd')
    .replace(/\bLane$/, 'Ln').replace(/\bCourt$/, 'Ct').replace(/\bPlace$/, 'Pl').replace(/\bParkway$/, 'Pkwy').replace(/\bCircle$/, 'Cir').replace(/\bHighway$/, 'Hwy')
    .toUpperCase();
}

/**
 * Build the atlas from the zone and the minimap's baked world ({ bounds, blds }).
 * opts.vps: fast-travel entries (for POIs), opts.categoryOf(v).
 */
export function buildAtlas(zone, world, { vps = [], categoryOf = null, palette = 'light' } = {}) {
  const t0 = performance.now();
  usePalette(palette);
  const LAND_FILL = landFill();
  const b = world.bounds, W = b.maxX - b.minX, H = b.maxZ - b.minZ;
  const ppm = Math.min(1.0, 4096 / Math.max(W, H));
  const TW = Math.ceil(W * ppm), TH = Math.ceil(H * ppm);
  const land = document.createElement('canvas'); land.width = TW; land.height = TH;
  const g = land.getContext('2d');
  const X = (x) => (x - b.minX) * ppm, Z = (z) => (z - b.minZ) * ppm;
  const trace = (pts, close) => { pts.forEach((p, i) => (i ? g.lineTo(X(p[0]), Z(p[1])) : g.moveTo(X(p[0]), Z(p[1])))); if (close) g.closePath(); };
  const roads = ((zone && zone.paths) || []).filter((p) => p.kind === 'road' && p.points && p.points.length > 1);
  const rw = (p) => +p.width || ROAD[roadClass(p.hw)].w;
  g.lineCap = 'round'; g.lineJoin = 'round';
  // 1. open land: teal-green
  g.fillStyle = AT.natural; g.fillRect(0, 0, TW, TH);
  // 2. built-up land: slate around buildings and streets (Apple's urban blocks), and residential / commercial land use
  g.strokeStyle = AT.slate; g.fillStyle = AT.slate;
  g.beginPath(); for (const bl of world.blds) trace(bl.poly, true); g.lineWidth = 34 * ppm; g.stroke(); g.fill();
  for (const p of roads) { if (roadClass(p.hw) === 'service') continue; g.beginPath(); trace(p.points); g.lineWidth = (rw(p) + 30) * ppm; g.stroke(); }
  // 3. areas by class (land use big-first, then detail); green classes paint the open spaces back over the slate
  const classes = areasByClass(zone);
  for (const [cls, list] of classes) {
    if (cls === 'water' || cls === 'pool' || cls === 'apron') continue;
    g.fillStyle = LAND_FILL[cls] || AT.plaza;
    for (const a of list) { g.beginPath(); trace(a.poly, true); for (const h of a.holes || []) trace(h, true); g.fill('evenodd'); }
    if (cls === 'pitch' || cls === 'track') { g.strokeStyle = AT.pitchEdge; g.lineWidth = Math.max(1, 1.2 * ppm); for (const a of list) { g.beginPath(); trace(a.poly, true); g.stroke(); } }
  }
  for (const f of (zone && zone.fields) || []) if (f.poly && f.poly.length > 2) { g.beginPath(); trace(f.poly, true); g.fillStyle = AT.pitch; g.fill(); g.strokeStyle = AT.pitchEdge; g.lineWidth = Math.max(1, 1.2 * ppm); g.stroke(); }
  // 4. airfield: a blue-violet region around the runways and taxiways, aprons, then the paved strips
  const aero = ((zone && zone.aeroways) || []).filter((a) => a.points && a.points.length > 1);
  if (aero.length) {
    g.strokeStyle = AT.airport; g.fillStyle = AT.airport;
    for (const a of aero) { g.beginPath(); trace(a.points); g.lineWidth = ((+a.width || 20) + (a.kind === 'runway' ? 190 : 110)) * ppm; g.stroke(); }
    const ap = classes.find(([c]) => c === 'apron');
    if (ap) for (const a of ap[1]) { g.beginPath(); trace(a.poly, true); g.lineWidth = 50 * ppm; g.stroke(); g.fill(); }
    if (ap) { g.fillStyle = AT.apron; for (const a of ap[1]) { g.beginPath(); trace(a.poly, true); g.fill(); } }
    g.lineCap = 'butt';
    for (const a of aero) { g.beginPath(); trace(a.points); g.strokeStyle = a.kind === 'runway' ? AT.runway : AT.taxiway; g.lineWidth = (+a.width || (a.kind === 'runway' ? 30 : 15)) * ppm; g.stroke(); }
    g.lineCap = 'round';
  }
  // 5. water
  for (const w of (zone && zone.waterways) || []) if (w.points && w.points.length > 1) { g.beginPath(); trace(w.points); g.strokeStyle = AT.water; g.lineWidth = Math.max(1.2, (+w.width || 3) * ppm); g.stroke(); }
  for (const [cls, list] of classes) {
    if (cls !== 'water' && cls !== 'pool') continue;
    for (const a of list) { g.beginPath(); trace(a.poly, true); for (const h of a.holes || []) trace(h, true); g.fillStyle = AT.water; g.fill('evenodd'); g.strokeStyle = AT.waterEdge; g.lineWidth = Math.max(1, 1.5 * ppm); g.stroke(); }
  }
  // 6. buildings (the far-zoom layer; nearer views draw them as vectors on top); travel places tinted by category
  const bcat = buildingCategories(world.blds, vps, categoryOf);
  g.fillStyle = AT.bld; g.beginPath(); for (const bl of world.blds) trace(bl.poly, true); g.fill();
  for (const key of Object.keys(AT.cat)) {
    g.beginPath(); let any = false;
    world.blds.forEach((bl, i) => { if (bcat[i] === key) { trace(bl.poly, true); any = true; } });
    if (any) { g.fillStyle = AT.cat[key][0]; g.fill(); }
  }
  // the 40 m pad outside the zone: darker, "off map"
  {
    const zb = world.zoneBounds; g.fillStyle = AT.pad;
    g.fillRect(0, 0, TW, Z(zb.minZ)); g.fillRect(0, Z(zb.maxZ), TW, TH - Z(zb.maxZ)); g.fillRect(0, Z(zb.minZ), X(zb.minX), Z(zb.maxZ) - Z(zb.minZ)); g.fillRect(X(zb.maxX), Z(zb.minZ), TW - X(zb.maxX), Z(zb.maxZ) - Z(zb.minZ));
  }

  // ---------------- vector layers per grid cell ----------------
  const nx = Math.ceil(W / CELL), nz = Math.ceil(H / CELL);
  const cells = [];
  const cellAt = (x, z) => {
    const i = Math.max(0, Math.min(nx - 1, Math.floor((x - b.minX) / CELL))), j = Math.max(0, Math.min(nz - 1, Math.floor((z - b.minZ) / CELL)));
    const k = j * nx + i;
    return cells[k] || (cells[k] = { bb: [Infinity, Infinity, -Infinity, -Infinity], bld: new Path2D(), hero: new Path2D(), cat: {}, foot: new Path2D(), rail: new Path2D(), roads: { major: [], mid: [], minor: [], service: [] }, bi: [] });
  };
  const grow = (c, bb) => { c.bb[0] = Math.min(c.bb[0], bb[0]); c.bb[1] = Math.min(c.bb[1], bb[1]); c.bb[2] = Math.max(c.bb[2], bb[2]); c.bb[3] = Math.max(c.bb[3], bb[3]); };
  const addPath = (P, pts, close) => { pts.forEach((p, i) => (i ? P.lineTo(p[0], p[1]) : P.moveTo(p[0], p[1]))); if (close) P.closePath(); };
  world.blds.forEach((bl, i) => {
    const bb = bbox(bl.poly), c = cellAt((bb[0] + bb[2]) / 2, (bb[1] + bb[3]) / 2);
    grow(c, bb); c.bi.push(i);
    const key = bcat[i];
    if (key) { const e = c.cat[key] || (c.cat[key] = { P: new Path2D(), H: new Path2D() }); addPath(e.P, bl.poly, true); if (bl.hero) addPath(e.H, bl.poly, true); }
    else addPath(bl.hero ? c.hero : c.bld, bl.poly, true);
  });
  // roads grouped by width so one stroke per (class, width) per cell
  for (const p of roads) {
    const bb = bbox(p.points), c = cellAt((bb[0] + bb[2]) / 2, (bb[1] + bb[3]) / 2), cls = roadClass(p.hw), w = Math.round(rw(p));
    grow(c, bb);
    let e = c.roads[cls].find((q) => q.w === w);
    if (!e) c.roads[cls].push((e = { w, P: new Path2D() }));
    addPath(e.P, p.points);
  }
  for (const p of (zone && zone.paths) || []) {
    if (p.kind === 'road' || !p.points || p.points.length < 2) continue;
    const bb = bbox(p.points), c = cellAt((bb[0] + bb[2]) / 2, (bb[1] + bb[3]) / 2); grow(c, bb); addPath(c.foot, p.points);
  }
  for (const r of (zone && zone.rails) || []) {
    if (!r.points || r.points.length < 2) continue;
    // long rails: split into short pieces so each lands in its own cell
    for (let i = 0; i < r.points.length - 1; i++) { const s = [r.points[i], r.points[i + 1]], bb = bbox(s), c = cellAt((bb[0] + bb[2]) / 2, (bb[1] + bb[3]) / 2); grow(c, bb); addPath(c.rail, s); }
  }
  const list = cells.filter(Boolean);

  // vector water in world metres, drawn under the land bitmap so rivers and lakes carry on past the map's edge
  // (the Wabash runs along campus ~300-800 m east of the zone); the bitmap's own water covers it inside
  const zb = world.zoneBounds;
  const ctxBounds = { minX: zb.minX, minZ: zb.minZ, maxX: zb.maxX, maxZ: zb.maxZ };
  const CTX = 800, inCtx = (x, z) => x > zb.minX - CTX && x < zb.maxX + CTX && z > zb.minZ - 200 && z < zb.maxZ + 200;
  const water = { area: new Path2D(), rivers: [] };
  for (const [cls, list2] of classes) {
    if (cls !== 'water' && cls !== 'pool') continue;
    for (const a of list2) { addPath(water.area, a.poly, true); for (const h of a.holes || []) addPath(water.area, h, true); }
  }
  for (const w of (zone && zone.waterways) || []) {
    if (!w.points || w.points.length < 2) continue;
    const wd = +w.width || 3;
    if (wd < 8 && w.kind !== 'river') continue;
    const P = new Path2D(); addPath(P, w.points); water.rivers.push({ P, w: wd });
    for (const [x, z] of w.points) if (inCtx(x, z)) { ctxBounds.minX = Math.min(ctxBounds.minX, x - 150); ctxBounds.maxX = Math.max(ctxBounds.maxX, x + 150); }
  }
  ctxBounds.minX = Math.max(ctxBounds.minX, zb.minX - CTX); ctxBounds.maxX = Math.min(ctxBounds.maxX, zb.maxX + CTX);

  // labels
  const streets = namedStreets(zone);
  const ps = collectPois(zone, { vps, categoryOf });
  const blabels = world.blds.map((bl, i) => ({ i, bl })).filter(({ bl }) => bl.name && !bl.hero && Math.abs(polyArea2(bl.poly)) > 700);
  return { palette: PALETTES[palette] ? palette : 'light', land, water, ctxBounds, ppm, runways: aero.filter((a) => a.kind === 'runway').map((a) => ({ p: a.points, w: +a.width || 30 })), bounds: b, zoneBounds: world.zoneBounds, cells: list, blds: world.blds, streets, pois: ps, blabels, ms: Math.round(performance.now() - t0) };
}
/** travel category (palette cat key) of each building: the hotspot it is, else a travel spot standing inside it */
function buildingCategories(blds, vps, categoryOf) {
  const out = new Array(blds.length).fill(null);
  const pts = [];
  const byId = new Map();
  for (const v of vps) {
    if (!v || v.aerial || /^props-/.test(v.id || '')) continue;
    const cat = v.catName || v.cat || (categoryOf ? categoryOf(v) : null);
    if (!cat) continue;
    if (v.id && !byId.has(v.id)) byId.set(v.id, cat);
    const c = Array.isArray(v.c) ? v.c : [v.x, v.z];
    if (isFinite(+c[0]) && isFinite(+c[1])) pts.push([+c[0], +c[1], cat]);
  }
  const hit = new Set();
  blds.forEach((bl, i) => {
    if (bl.hot && byId.has(bl.hot)) { out[i] = byId.get(bl.hot); return; }
    const bb = bl._bb || (bl._bb = bbox(bl.poly));
    if ((bb[2] - bb[0]) * (bb[3] - bb[1]) < 300) return;
    for (const p of pts) { const [x, z, cat] = p; if (x >= bb[0] && x <= bb[2] && z >= bb[1] && z <= bb[3] && inPoly(bl.poly, x, z)) { out[i] = cat; hit.add(p); return; } }
  });
  // a travel spot standing just outside its building (a door or forecourt view): the nearest sizeable footprint
  // within 35 m of it, if that one is not already claimed
  for (const p of pts) {
    if (hit.has(p)) continue;
    const [x, z, cat] = p; let best = -1, bd = 35;
    blds.forEach((bl, i) => {
      const bb = bl._bb || (bl._bb = bbox(bl.poly));
      if (x < bb[0] - bd || x > bb[2] + bd || z < bb[1] - bd || z > bb[3] + bd || (bb[2] - bb[0]) * (bb[3] - bb[1]) < 1500) return;
      const d = Math.hypot(Math.max(bb[0] - x, 0, x - bb[2]), Math.max(bb[1] - z, 0, z - bb[3]));
      if (d < bd) { bd = d; best = i; }
    });
    if (best >= 0 && !out[best]) out[best] = cat;
  }
  return out;
}
function polyArea2(poly) { let a = 0; for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) a += poly[j][0] * poly[i][1] - poly[i][0] * poly[j][1]; return a / 2; }

/** view transform: world (x, z) -> css px. V = { cx, cz, half, rot, w, h } (top-down, half = half the view height in m) */
export function atlasXform(V) {
  const s = V.h / (2 * V.half), c = Math.cos(V.rot), n = Math.sin(V.rot);
  const a = s * c, cc = s * n, bb = -s * n, d = s * c;
  return { s, a, b: bb, c: cc, d, e: V.w / 2 - (a * V.cx + cc * V.cz), f: V.h / 2 - (bb * V.cx + d * V.cz) };
}
export const atlasToScreen = (T, x, z, out) => { out.x = T.a * x + T.c * z + T.e; out.y = T.b * x + T.d * z + T.f; out.z = 0; return out; };
/** css px -> world (x, z) */
export function atlasToWorld(T, sx, sy) {
  const det = T.a * T.d - T.b * T.c, px = sx - T.e, py = sy - T.f;
  return [(T.d * px - T.c * py) / det, (-T.b * px + T.a * py) / det];
}

/** draw the map layers onto a 2D context sized w x h css px at dpr. hover: building index to outline */
export function drawAtlas(ctx, A, V, dpr, hover = -1) {
  usePalette(A.palette);
  const T = atlasXform(V), s = T.s;
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  ctx.fillStyle = AT.out; ctx.fillRect(0, 0, V.w, V.h);
  ctx.setTransform(T.a * dpr, T.b * dpr, T.c * dpr, T.d * dpr, T.e * dpr, T.f * dpr);
  ctx.imageSmoothingEnabled = true; ctx.imageSmoothingQuality = 'high';
  const b = A.bounds;
  // context water outside the map (only worth it when the view reaches past the land bitmap)
  if (A.water) {
    const R0 = (Math.hypot(V.w, V.h) / 2) / s;
    if (V.cx - R0 < b.minX || V.cx + R0 > b.maxX || V.cz - R0 < b.minZ || V.cz + R0 > b.maxZ) {
      ctx.lineCap = 'round'; ctx.lineJoin = 'round';
      ctx.fillStyle = AT.water; ctx.fill(A.water.area, 'evenodd');
      ctx.strokeStyle = AT.water; for (const r of A.water.rivers) { ctx.lineWidth = Math.max(r.w, 2 / s); ctx.stroke(r.P); }
      ctx.strokeStyle = AT.waterEdge; ctx.lineWidth = 1.2 / s; ctx.stroke(A.water.area);
    }
  }
  ctx.drawImage(A.land, b.minX, b.minZ, b.maxX - b.minX, b.maxZ - b.minZ);
  // visible world rectangle (rotation-safe: radius around the centre)
  const R = (Math.hypot(V.w, V.h) / 2) / s;
  const vis = A.cells.filter((c) => c.bb[2] > V.cx - R && c.bb[0] < V.cx + R && c.bb[3] > V.cz - R && c.bb[1] < V.cz + R);
  const px = (p) => p / s; // css px -> metres
  ctx.lineCap = 'round'; ctx.lineJoin = 'round';
  const near = V.half < 1300, close = V.half < 520;
  if (near) {
    // buildings
    ctx.fillStyle = AT.bld; for (const c of vis) ctx.fill(c.bld);
    ctx.fillStyle = AT.hero; for (const c of vis) ctx.fill(c.hero);
    for (const key in AT.cat) { ctx.fillStyle = AT.cat[key][0]; for (const c of vis) if (c.cat[key]) ctx.fill(c.cat[key].P); }
    // subtle edges from mid zoom; tinted travel places get their category's darker edge, heroes a heavier one
    if (V.half < 800) {
      ctx.lineWidth = px(close ? 0.8 : 0.6); ctx.strokeStyle = AT.bldEdge; for (const c of vis) ctx.stroke(c.bld);
      ctx.lineWidth = px(1); ctx.strokeStyle = AT.heroEdge; for (const c of vis) ctx.stroke(c.hero);
      for (const key in AT.cat) {
        ctx.strokeStyle = AT.cat[key][1];
        ctx.lineWidth = px(0.9); for (const c of vis) if (c.cat[key]) ctx.stroke(c.cat[key].P);
        ctx.lineWidth = px(1.6); for (const c of vis) if (c.cat[key]) ctx.stroke(c.cat[key].H);
      }
    }
    if (close) {
      ctx.lineWidth = px(1); ctx.strokeStyle = AT.foot; ctx.setLineDash([px(2.5), px(2.5)]);
      for (const c of vis) ctx.stroke(c.foot);
      ctx.setLineDash([]);
    }
  }
  // rails
  ctx.lineWidth = px(1.6); ctx.strokeStyle = AT.rail; ctx.setLineDash([px(5), px(3)]); for (const c of vis) ctx.stroke(c.rail); ctx.setLineDash([]);
  // roads: casings for every class first, then fills (so junctions merge), minor to major
  const order = V.half < 900 ? ['service', 'minor', 'mid', 'major'] : ['minor', 'mid', 'major'];
  for (const pass of ['edge', 'fill']) for (const k of order) {
    const st = ROAD[k];
    ctx.strokeStyle = pass === 'edge' ? st.edge : st.fill;
    for (const c of vis) for (const e of c.roads[k]) {
      const wpx = Math.max(st.min, e.w * s);
      ctx.lineWidth = px(pass === 'edge' ? wpx + (k === 'service' ? 1 : 1.8) : wpx);
      ctx.stroke(e.P);
    }
  }
  // runway centre lines and threshold bars
  if (V.half < 1400 && A.runways) {
    ctx.strokeStyle = AT.runLine; ctx.lineWidth = px(1.4); ctx.setLineDash([Math.max(px(6), 18), Math.max(px(5), 14)]); ctx.lineCap = 'butt';
    for (const r of A.runways) { ctx.beginPath(); r.p.forEach((q, i) => (i ? ctx.lineTo(q[0], q[1]) : ctx.moveTo(q[0], q[1]))); ctx.stroke(); }
    ctx.setLineDash([]); ctx.lineCap = 'round';
  }
  // hovered building
  if (hover >= 0 && A.blds[hover]) {
    const p = A.blds[hover].poly; ctx.beginPath(); p.forEach((q, i) => (i ? ctx.lineTo(q[0], q[1]) : ctx.moveTo(q[0], q[1]))); ctx.closePath();
    ctx.fillStyle = 'rgba(255,211,107,.22)'; ctx.fill(); ctx.lineWidth = px(2); ctx.strokeStyle = AT.hover; ctx.stroke();
  }
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  return T;
}

/** building under world (x, z), or -1 */
export function atlasPick(A, x, z) {
  for (const c of A.cells) {
    if (x < c.bb[0] || x > c.bb[2] || z < c.bb[1] || z > c.bb[3]) continue;
    for (const i of c.bi) { const p = A.blds[i].poly; const bb = A.blds[i]._bb || (A.blds[i]._bb = bbox(p)); if (x >= bb[0] && x <= bb[2] && z >= bb[1] && z <= bb[3] && inPoly(p, x, z)) return i; }
  }
  return -1;
}

// ---------------- labels and icons (screen space, on the overlay canvas) ----------------
const FONT = '"SF Pro Text","Helvetica Neue",system-ui,-apple-system,"Segoe UI",sans-serif';
function glyph(ctx, cls, x, y, r, col) {
  ctx.save(); ctx.translate(x, y); ctx.fillStyle = col; ctx.strokeStyle = col; ctx.lineWidth = r * 0.16; ctx.lineCap = 'round'; ctx.lineJoin = 'round';
  const u = r / 9;
  ctx.beginPath();
  switch (cls) {
    case 'university': // mortarboard
      ctx.moveTo(0, -4.6 * u); ctx.lineTo(6.4 * u, -1.6 * u); ctx.lineTo(0, 1.4 * u); ctx.lineTo(-6.4 * u, -1.6 * u); ctx.closePath(); ctx.fill();
      ctx.beginPath(); ctx.moveTo(-3.6 * u, 0); ctx.lineTo(-3.6 * u, 2.8 * u); ctx.quadraticCurveTo(0, 5 * u, 3.6 * u, 2.8 * u); ctx.lineTo(3.6 * u, 0); ctx.fill();
      ctx.beginPath(); ctx.moveTo(5.4 * u, -1.2 * u); ctx.lineTo(5.4 * u, 3.4 * u); ctx.stroke(); break;
    case 'library': case 'books': // open book
      ctx.moveTo(0, -2.6 * u); ctx.quadraticCurveTo(-3 * u, -4.4 * u, -6 * u, -3.4 * u); ctx.lineTo(-6 * u, 3.8 * u); ctx.quadraticCurveTo(-3 * u, 2.8 * u, 0, 4.4 * u); ctx.closePath(); ctx.fill();
      ctx.beginPath(); ctx.moveTo(0.9 * u, -2.6 * u); ctx.quadraticCurveTo(3.9 * u, -4.4 * u, 6.4 * u, -3.4 * u); ctx.lineTo(6.4 * u, 3.8 * u); ctx.quadraticCurveTo(3.9 * u, 2.8 * u, 0.9 * u, 4.4 * u); ctx.closePath(); ctx.fill(); break;
    case 'dorm': // house
      ctx.moveTo(0, -5.4 * u); ctx.lineTo(6 * u, 0); ctx.lineTo(4.2 * u, 0); ctx.lineTo(4.2 * u, 4.8 * u); ctx.lineTo(1.4 * u, 4.8 * u); ctx.lineTo(1.4 * u, 1.6 * u); ctx.lineTo(-1.4 * u, 1.6 * u); ctx.lineTo(-1.4 * u, 4.8 * u); ctx.lineTo(-4.2 * u, 4.8 * u); ctx.lineTo(-4.2 * u, 0); ctx.lineTo(-6 * u, 0); ctx.closePath(); ctx.fill(); break;
    case 'landmark': // star
      for (let i = 0; i < 10; i++) { const a = -Math.PI / 2 + (i * Math.PI) / 5, rr = (i % 2 ? 2.6 : 6) * u; i ? ctx.lineTo(Math.cos(a) * rr, Math.sin(a) * rr) : ctx.moveTo(Math.cos(a) * rr, Math.sin(a) * rr); }
      ctx.closePath(); ctx.fill(); break;
    case 'food': // fork and knife
      ctx.lineWidth = 1.3 * u;
      ctx.moveTo(-3 * u, -5 * u); ctx.lineTo(-3 * u, 5 * u); ctx.moveTo(-4.8 * u, -5 * u); ctx.lineTo(-4.8 * u, -1.4 * u); ctx.moveTo(-1.2 * u, -5 * u); ctx.lineTo(-1.2 * u, -1.4 * u);
      ctx.moveTo(-4.8 * u, -1.4 * u); ctx.quadraticCurveTo(-3 * u, 0.4 * u, -1.2 * u, -1.4 * u); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(3.4 * u, 5 * u); ctx.lineTo(3.4 * u, -5 * u); ctx.quadraticCurveTo(5.8 * u, -2.5 * u, 4.8 * u, 0.8 * u); ctx.lineTo(3.4 * u, 0.8 * u); ctx.stroke(); break;
    case 'shop': // bag
      ctx.rect(-4.6 * u, -1.6 * u, 9.2 * u, 6.6 * u); ctx.fill();
      ctx.beginPath(); ctx.lineWidth = 1.2 * u; ctx.arc(0, -1.6 * u, 2.6 * u, Math.PI, 0); ctx.stroke(); break;
    case 'park': // tree
      ctx.arc(0, -1.6 * u, 4.2 * u, 0, Math.PI * 2); ctx.fill(); ctx.beginPath(); ctx.lineWidth = 1.6 * u; ctx.moveTo(0, 1 * u); ctx.lineTo(0, 5.4 * u); ctx.stroke(); break;
    case 'golf': // flag
      ctx.lineWidth = 1.2 * u; ctx.moveTo(-2 * u, 5.4 * u); ctx.lineTo(-2 * u, -5.4 * u); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(-2 * u, -5.4 * u); ctx.lineTo(5 * u, -3 * u); ctx.lineTo(-2 * u, -0.6 * u); ctx.closePath(); ctx.fill();
      ctx.beginPath(); ctx.ellipse(-2 * u, 5.4 * u, 3.6 * u, 1.1 * u, 0, 0, Math.PI * 2); ctx.fill(); break;
    case 'sport': // ball
      ctx.lineWidth = 1.1 * u; ctx.arc(0, 0, 5 * u, 0, Math.PI * 2); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(-5 * u, 0); ctx.lineTo(5 * u, 0); ctx.moveTo(0, -5 * u); ctx.lineTo(0, 5 * u);
      ctx.moveTo(-3.4 * u, -3.7 * u); ctx.quadraticCurveTo(0, 0, -3.4 * u, 3.7 * u); ctx.moveTo(3.4 * u, -3.7 * u); ctx.quadraticCurveTo(0, 0, 3.4 * u, 3.7 * u); ctx.stroke(); break;
    case 'airport': // plane, nose up
      ctx.moveTo(0, -6 * u); ctx.quadraticCurveTo(1.2 * u, -5 * u, 1.1 * u, -2 * u); ctx.lineTo(6.2 * u, 1.2 * u); ctx.lineTo(6.2 * u, 2.4 * u); ctx.lineTo(1.1 * u, 1 * u); ctx.lineTo(0.9 * u, 3.8 * u);
      ctx.lineTo(2.6 * u, 5.2 * u); ctx.lineTo(2.6 * u, 6 * u); ctx.lineTo(0, 5.2 * u); ctx.lineTo(-2.6 * u, 6 * u); ctx.lineTo(-2.6 * u, 5.2 * u); ctx.lineTo(-0.9 * u, 3.8 * u); ctx.lineTo(-1.1 * u, 1 * u);
      ctx.lineTo(-6.2 * u, 2.4 * u); ctx.lineTo(-6.2 * u, 1.2 * u); ctx.lineTo(-1.1 * u, -2 * u); ctx.quadraticCurveTo(-1.2 * u, -5 * u, 0, -6 * u); ctx.closePath(); ctx.fill(); break;
    default: ctx.arc(0, 0, 2.6 * u, 0, Math.PI * 2); ctx.fill();
  }
  ctx.restore();
}

/** split a long POI name over two lines near the middle */
function lines(name) {
  const t = String(name).replace(/\s*\([^)]*\)\s*/g, ' ').trim();
  if (t.length <= 18) return [t];
  const w = t.split(/\s+/); let best = 1, bd = 1e9;
  for (let i = 1; i < w.length; i++) { const a = w.slice(0, i).join(' ').length, c = w.slice(i).join(' ').length, d = Math.max(a, c); if (d < bd) { bd = d; best = i; } }
  return [w.slice(0, best).join(' '), w.slice(best).join(' ')];
}

/**
 * Street names, route shields, POIs and building names. free(x, y, w, h) reserves a box (false if taken).
 * Returns the POI boxes drawn ([{ x, y, w, h, poi }]) for hover / click.
 */
export function drawAtlasLabels(ctx, A, V, T, free) {
  usePalette(A.palette);
  const S = { x: 0, y: 0 }, S2 = { x: 0, y: 0 };
  const W = V.w, H = V.h, half = V.half, m = 14;
  const onScreen = (x, y, pad = m) => x > pad && y > pad && x < W - pad && y < H - pad;
  const hits = [];
  // --- POIs (drawn first: they own their spots) ---
  const priMax = half < 300 ? 3 : half < 700 ? 2 : half < 2700 ? 1 : 0;
  const R = 9.5;
  // priority order: lower pri first; within a pri, travel places (built hotspots first) before plain map features
  const rank = (p) => p.pri * 4 + (p.travel ? (p.built ? 0 : 1) : 2);
  const pois = A.pois.filter((p) => p.pri <= priMax).sort((a, b) => rank(a) - rank(b));
  for (const p of pois) {
    atlasToScreen(T, p.x, p.z, S);
    if (!onScreen(S.x, S.y, 20)) continue;
    const st = POI_STYLE[p.cls];
    const ls = lines(p.name);
    if (p.cls === 'water') {
      ctx.font = `italic 600 12px ${FONT}`;
      const w = Math.max(...ls.map((l) => ctx.measureText(l).width)) + 6, h = ls.length * 14 + 2;
      if (!free(S.x - w / 2, S.y - h / 2, w, h)) continue;
      ls.forEach((l, i) => txt(ctx, l, S.x, S.y - (ls.length - 1) * 7 + i * 14, AT.waterText, AT.waterHalo, 'center'));
      continue;
    }
    ctx.font = `600 12px ${FONT}`;
    const tw = Math.max(...ls.map((l) => ctx.measureText(l).width)), th = ls.length * 14;
    // label to the right of the icon, else to the left, else below
    const tries = [[S.x + R + 4, S.y - th / 2, 'left'], [S.x - R - 4 - tw, S.y - th / 2, 'right'], [S.x - tw / 2, S.y + R + 3, 'center']];
    if (!free(S.x - R - 1, S.y - R - 1, 2 * R + 2, 2 * R + 2)) continue;
    let placed = null;
    for (const [lx, ly, al] of tries) if (onScreen(lx, ly, 4) && onScreen(lx + tw, ly + th, 4) && free(lx - 2, ly - 1, tw + 4, th + 2)) { placed = [lx, ly, al]; break; }
    // icon: soft shadow, coloured disc with a light rim, glyph
    ctx.save(); ctx.shadowColor = 'rgba(0,0,0,.45)'; ctx.shadowBlur = 4; ctx.shadowOffsetY = 1;
    ctx.beginPath(); ctx.arc(S.x, S.y, R, 0, Math.PI * 2); ctx.fillStyle = st.fill; ctx.fill(); ctx.restore();
    const gr = ctx.createLinearGradient(0, S.y - R, 0, S.y + R); gr.addColorStop(0, 'rgba(255,255,255,.28)'); gr.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.beginPath(); ctx.arc(S.x, S.y, R, 0, Math.PI * 2); ctx.fillStyle = gr; ctx.fill();
    ctx.lineWidth = 1.2; ctx.strokeStyle = AT.poiRim; ctx.stroke();
    glyph(ctx, p.cls, S.x, S.y, R, st.glyph);
    if (placed) {
      const [lx, ly, al] = placed, ax = al === 'left' ? lx : al === 'right' ? lx + tw : lx + tw / 2;
      ls.forEach((l, i) => txt(ctx, l, ax, ly + 7 + i * 14, (AT.poiText && AT.poiText[p.cls]) || st.text, AT.halo, al));
    }
    hits.push({ x: S.x - R, y: S.y - R, w: 2 * R + (placed ? tw + 6 : 0), h: 2 * R, poi: p });
  }
  // --- street names along the roads ---
  const rankMax = half > 1100 ? 2 : 3;
  ctx.font = `600 10.5px ${FONT}`;
  try { ctx.letterSpacing = '1px'; } catch { /* older browsers */ }
  const shields = new Set();
  const streets = A.streets.filter((r) => r.r <= rankMax).sort((a, b) => a.r - b.r);
  const done = new Map();
  for (const r of streets) {
    const label = streetLabel(r.n);
    const tw = ctx.measureText(label).width + 8;
    // screen polyline
    const pts = r.p.map(([x, z]) => { atlasToScreen(T, x, z, S); return [S.x, S.y]; });
    let acc = 0, next = 60, n = done.get(label) || 0;
    const spacing = Math.max(260, tw * 3.5);
    for (let i = 0; i < pts.length - 1 && n < 3; i++) {
      const seg = Math.hypot(pts[i + 1][0] - pts[i][0], pts[i + 1][1] - pts[i][1]);
      acc += seg;
      if (acc < next) continue;
      // window of length tw centred near this vertex: take points within tw/2 along the line both ways
      const c = pointAt(pts, i, tw);
      if (!c) continue;
      next = acc + 40;
      if (!onScreen(c.x, c.y, tw / 2 + 6)) continue;
      let a = c.a; if (a > Math.PI / 2) a -= Math.PI; if (a < -Math.PI / 2) a += Math.PI;
      const bw = Math.abs(Math.cos(a)) * tw + Math.abs(Math.sin(a)) * 12, bh = Math.abs(Math.sin(a)) * tw + Math.abs(Math.cos(a)) * 12;
      if (!free(c.x - bw / 2, c.y - bh / 2, bw, bh)) continue;
      ctx.save(); ctx.translate(c.x, c.y); ctx.rotate(a);
      ctx.lineJoin = 'round'; ctx.lineWidth = 3; ctx.strokeStyle = AT.streetHalo; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.strokeText(label, 0, 0.5); ctx.fillStyle = AT.streetText; ctx.fillText(label, 0, 0.5);
      ctx.restore();
      n++; done.set(label, n); next = acc + spacing;
    }
    // route shield (IN 26, US 52) once per route on screen
    if (r.ref && r.r === 1) {
      const ref = String(r.ref).split(';')[0].replace(/^SR\s*/, 'IN ').trim(), num = ref.replace(/^\D+/, '');
      if (num && !shields.has(ref)) {
        const mid = pts[Math.floor(pts.length / 2)];
        if (mid && onScreen(mid[0], mid[1], 30)) {
          ctx.save(); try { ctx.letterSpacing = '0px'; } catch { /* */ }
          ctx.font = `700 10px ${FONT}`;
          const w = Math.max(18, ctx.measureText(num).width + 8);
          if (free(mid[0] - w / 2 - 2, mid[1] - 9, w + 4, 18)) {
            shields.add(ref);
            ctx.beginPath(); roundRect(ctx, mid[0] - w / 2, mid[1] - 8, w, 16, 3); ctx.fillStyle = AT.shield[0]; ctx.fill(); ctx.lineWidth = 1.2; ctx.strokeStyle = AT.shield[1]; ctx.stroke();
            ctx.fillStyle = AT.shield[2]; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(num, mid[0], mid[1] + 0.5);
          }
          ctx.restore();
        }
      }
    }
  }
  try { ctx.letterSpacing = '0px'; } catch { /* */ }
  // --- building names, zoomed in ---
  if (half < 330) {
    ctx.font = `500 10.5px ${FONT}`;
    for (const { bl } of A.blabels) {
      atlasToScreen(T, bl.c[0], bl.c[1], S2);
      if (!onScreen(S2.x, S2.y, 30)) continue;
      const t = String(bl.name).replace(/\s*\([^)]*\)\s*/g, ' ').trim(), w = ctx.measureText(t).width + 6;
      if (!free(S2.x - w / 2, S2.y - 7, w, 14)) continue;
      txt(ctx, t, S2.x, S2.y, AT.bldText, AT.bldHalo, 'center');
    }
  }
  return hits;
}
function txt(ctx, t, x, y, fill, halo, align) {
  ctx.textAlign = align; ctx.textBaseline = 'middle'; ctx.lineJoin = 'round';
  ctx.lineWidth = 3; ctx.strokeStyle = halo; ctx.strokeText(t, x, y);
  ctx.fillStyle = fill; ctx.fillText(t, x, y);
}
function roundRect(ctx, x, y, w, h, r) { ctx.moveTo(x + r, y); ctx.arcTo(x + w, y, x + w, y + h, r); ctx.arcTo(x + w, y + h, x, y + h, r); ctx.arcTo(x, y + h, x, y, r); ctx.arcTo(x, y, x + w, y, r); ctx.closePath(); }
/** label anchor around vertex i of a screen polyline: centre and chord angle of a window of length len, if straight enough */
function pointAt(pts, i, len) {
  // walk back and forward len/2 from vertex i
  const walk = (dir) => {
    let left = len / 2, k = i, p = pts[i];
    while (left > 0) {
      const q = pts[k + dir];
      if (!q) return null;
      const d = Math.hypot(q[0] - p[0], q[1] - p[1]);
      if (d >= left) { const t = left / d; return { p: [p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t], k }; }
      left -= d; p = q; k += dir;
    }
    return { p, k };
  };
  const A = walk(-1), B = walk(1);
  if (!A || !B) return null;
  const ax = A.p[0], ay = A.p[1], bx = B.p[0], by = B.p[1], L = Math.hypot(bx - ax, by - ay);
  if (L < len * 0.92) return null; // too curvy
  // max deviation of the in-between vertices from the chord
  for (let k = Math.max(0, A.k); k <= Math.min(pts.length - 1, B.k); k++) {
    const d = Math.abs((bx - ax) * (ay - pts[k][1]) - (ax - pts[k][0]) * (by - ay)) / L;
    if (d > 3.5) return null;
  }
  return { x: (ax + bx) / 2, y: (ay + by) / 2, a: Math.atan2(by - ay, bx - ax) };
}
export { AREA_ORDER, LANDUSE };
