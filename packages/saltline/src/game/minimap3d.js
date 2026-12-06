// 3D HUD minimap (team ui, high-fidelity-alternate): a small dedicated three.js scene, drawn by its own WebGLRenderer on the
// minimap canvas (never the main scene), with a 2D overlay canvas on top for the player arrow, bots, arena, street and
// building labels, compass and zoom readout.
//
// Built from whatever map is loaded (rebuilt automatically when the level, zone bounds, collider count, hotspot list or
// terrain change), nothing hard-coded:
//   ground   one baked colour texture over the zone bounds (lawn, sports fields with mowing stripes, plazas, parking, water,
//            footways, roads at their real widths with kerbs and lane markings, a soft contact shadow around buildings)
//            draped on a terrain grid whose normals are vertically exaggerated, so the hill shading reads
//   blocks   zone colliders extruded from the terrain to their real tops, per-building wall + roof colours
//            (campus/roofs.json measured roof colours, else the collider style, else from the wall material),
//            walls darken towards the ground (fake AO); hotspot (hero) buildings replace the colliders they cover,
//            with a warm tint and old-gold roof outlines
//   trees    instanced low-poly canopies from zone.props
//   light    hemisphere + sun with soft shadows (shadow camera follows the view)
// Camera: oblique (radar: 48 deg from vertical, rotating with the player, player below centre so more is shown ahead;
// big map: north-up, top-down or tilted). Rendered at ~30 Hz (radar) / ~30 Hz (big map) at a modest resolution.
//
// Keys: + / - (or the wheel over the minimap) zoom; M opens/closes the big map; in the big map: drag or arrows pan, wheel
// or +/- zoom, V toggles top-down / tilted, Q/E rotate, click a building to fast travel there, Esc or M closes.
import {
  AmbientLight, BufferAttribute, BufferGeometry, CanvasTexture, Color, DirectionalLight, Float32BufferAttribute, Group,
  HemisphereLight, IcosahedronGeometry, InstancedMesh, LineBasicMaterial, LineSegments, Matrix4, Mesh, MeshLambertMaterial,
  PCFSoftShadowMap, PerspectiveCamera, Quaternion, Raycaster, SRGBColorSpace, Scene, ShapeUtils, Vector2, Vector3, WebGLRenderer,
  LinearMipmapLinearFilter, LinearFilter, Fog,
} from 'three';
import ROOFS from '../campus/roofs.json';
import STREETS from '../campus/alt/streets.json';
import { areasByClass, namedStreets } from './map-data.js';
import { buildAtlas, drawAtlas, drawAtlasLabels, atlasXform, atlasToScreen, atlasToWorld, atlasPick } from './minimap-atlas.js';
import { categoryOf } from '../campus/alt/travel-menu.js';

const RANGES = [55, 95, 160, 280, 480]; // radar zoom levels: metres from the player to the bottom/top edge region
const BIG_MIN = 60, BIG_MAX = 2600;
const ROAD_W = { motorway: 16, trunk: 15, primary: 14, primary_link: 9, secondary: 12, secondary_link: 8, tertiary: 10, tertiary_link: 8, residential: 8, living_street: 6, unclassified: 7, service: 5, pedestrian: 6, track: 3 };
const PAL = {
  lawn: '#7cc95a', lawn2: '#6dbb4c', field: '#5fc04a', fieldStripe: '#6fd055', plaza: '#ece4d2', plazaEdge: '#d5cab2',
  parking: '#a7adb5', parkingLine: '#d8dce0', foot: '#f6f0e2', footEdge: '#d9cfb8', cycle: '#e7c9a8',
  asphalt: '#59606b', asphaltMajor: '#4f5661', kerb: '#d9d6cf', lane: '#ffffff', centre: '#ffcf3d',
  water: '#3fa2e8', waterEdge: '#2a7fc4', out: '#b4c3a5', edgeLine: 'rgba(255,255,255,.55)',
  hero: '#ffcb57', heroEdge: '#e2a72c', edge: '#2d2a33',
};
const AREA_FILL = {
  residential: '#8fcb66', commercial: '#d9d3c5', farmland: '#c3d67c', construction: '#d8c8a2', cemetery: '#8cc878', golf: '#8ed46a',
  park: '#6cc451', meadow: '#93cf62', scrub: '#69b04c', woods: '#3f9640', lawn: '#7fcc5c', golf_rough: '#7fc95c', fairway: '#9ade74',
  tee: '#a8e480', golf_green: '#b2ea8a', bunker: '#efe2b4', dirt: '#cdb48c', track: '#d0674c', pitch: PAL.field, apron: '#c9cac6',
  parking: PAL.parking, plaza: PAL.plaza, road: PAL.asphalt, pool: '#5cc8f2', water: PAL.water,
};
const AREA_EDGE = { parking: PAL.parkingLine, plaza: PAL.plazaEdge, apron: '#b4b5b0', water: PAL.waterEdge, pool: '#e8f6ff', pitch: 'rgba(255,255,255,.7)', bunker: '#d9c890', golf_green: '#c8f0a4' };
const BRICK = '#c0644c', CONCRETE = '#e4ded2', LIMESTONE = '#eadfc4';

const param = (k) => { try { return new URLSearchParams(location.search).get(k); } catch { return null; } };
const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
const col = new Color(), col2 = new Color();

function zoneOf(level) { const c = level && level.campus; return (c && (c.zone || (c.bounds ? c : null))) || null; }

/** lighten / saturate a hex colour for the bright map style */
function vivid(hex, light = 0.12, sat = 0.15) {
  col.set(hex);
  const hsl = {}; col.getHSL(hsl);
  col.setHSL(hsl.h, clamp(hsl.s + sat, 0, 1), clamp(hsl.l + light * (1 - hsl.l), 0, 1));
  return '#' + col.getHexString();
}
function wallColour(c) {
  const w = c.style && c.style.wall;
  const mat = (w && w.mat) || 'brick';
  if (mat === 'brick') return vivid(w && w.color && w.color !== '#f3d2c4' ? w.color : BRICK, 0.02, 0.05);
  if (mat === 'limestone') return LIMESTONE;
  return vivid((w && w.color) || CONCRETE, 0.08, 0.02);
}
function roofColour(c) {
  const r = c.id && ROOFS.buildings && ROOFS.buildings[c.id];
  if (r && r.color) return vivid(r.color, r.cls === 'membrane' ? 0.45 : 0.22, r.cls === 'terracotta' ? 0.22 : 0.05);
  if (c.style && c.style.roof && c.style.roof.color) return vivid(c.style.roof.color, 0.3, 0.05);
  const mat = (c.style && c.style.wall && c.style.wall.mat) || 'brick';
  return mat === 'brick' ? '#d7cfc6' : '#cfd3d8';
}

/** hero (hotspot) roofs: the measured colour pulled a little towards old gold so they stand out */
function heroRoof(hex) { col.set(hex).lerp(col2.set('#f2c14e'), 0.32); return '#' + col.getHexString(); }
/** short label for the small radar: no "Purdue" prefix / parentheses, long names cut to their last two words */
function shortName(t) {
  t = String(t).replace(/\s*\([^)]*\)\s*/g, ' ').replace(/^Purdue\s+/i, '').trim();
  if (t.length <= 20) return t;
  const w = t.split(/\s+/);
  return /^(of|the|and|&|for)$/i.test(w[1] || '') || /\.$/.test(w[1] || '') ? w[0] : w.slice(0, 2).join(' ');
}
function bboxOf(poly) { let a = Infinity, b = Infinity, c = -Infinity, d = -Infinity; for (const [x, z] of poly) { if (x < a) a = x; if (z < b) b = z; if (x > c) c = x; if (z > d) d = z; } return [a, b, c, d]; }
function inPoly(poly, x, z) { let r = false; for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) { const [ax, az] = poly[j], [bx, bz] = poly[i]; if ((az > z) !== (bz > z) && x < ((bx - ax) * (z - az)) / (bz - az) + ax) r = !r; } return r; }
function area(poly) { let a = 0; for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) a += poly[j][0] * poly[i][1] - poly[i][0] * poly[j][1]; return a / 2; }
function centroid(poly) { let x = 0, z = 0; for (const p of poly) { x += p[0]; z += p[1]; } return [x / poly.length, z / poly.length]; }

/** everything static, from the loaded level; returns { scene parts, bounds, buildings (for picking/labels) } */
// prev: the current world, when only the hotspot list changed (a deferred module came in): its ground texture, terrain mesh,
// skirt and trees are taken over as they are (team world: a full rebuild was ~90 ms in one frame plus a 4096 px re-upload)
function buildWorld(G, renderer, prev = null) {
  const tm = {}; let tl = performance.now(); const lap = (k) => { const n = performance.now(); tm[k] = Math.round(n - tl); tl = n; };
  const keep = { ground: [], trees: [] };
  // per footprint (poly array): its terrain base and its triangles, reused while the poly, heights and colours are the same
  const baseCache = (prev && prev.baseCache) || new Map(), srcCache = (prev && prev.srcCache) || new Map(), triCache = (prev && prev.triCache) || new Map(), triUsed = new Map();
  const level = G.level, zone = zoneOf(level);
  if (!zone || !zone.bounds) return null;
  const T = G.terrain || null;
  const hgt = (x, z) => { try { return T ? T.heightAt(x, z) : 0; } catch { return 0; } };
  const zb = zone.bounds, PAD = 40;
  const b = { minX: zb.minX - PAD, maxX: zb.maxX + PAD, minZ: zb.minZ - PAD, maxZ: zb.maxZ + PAD };
  const W = b.maxX - b.minX, H = b.maxZ - b.minZ;
  const maxTex = Math.min(4096, (renderer.capabilities && renderer.capabilities.maxTextureSize) || 4096);
  const ppm = Math.min(1.6, maxTex / Math.max(W, H));
  const TW = Math.ceil(W * ppm), TH = Math.ceil(H * ppm);
  const group = new Group();

  // ---------------- ground texture ----------------
  const cv = prev ? null : document.createElement('canvas'); if (cv) { cv.width = TW; cv.height = TH; }
  const g = cv ? cv.getContext('2d') : null;
  const X = (x) => (x - b.minX) * ppm, Z = (z) => (z - b.minZ) * ppm;
  const path = (pts) => { g.beginPath(); pts.forEach((p, i) => (i ? g.lineTo(X(p[0]), Z(p[1])) : g.moveTo(X(p[0]), Z(p[1])))); };
  const polyPath = (pts) => { path(pts); g.closePath(); };
  if (g) {
  g.fillStyle = PAL.lawn; g.fillRect(0, 0, TW, TH);
  // lawn variation: soft blotches (deterministic)
  let seed = 7; const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  g.globalAlpha = 0.18;
  for (let i = 0; i < (TW * TH) / 900; i++) { g.fillStyle = rnd() < 0.5 ? PAL.lawn2 : '#8fd66a'; g.beginPath(); g.arc(rnd() * TW, rnd() * TH, (4 + rnd() * 14) * ppm, 0, 6.283); g.fill(); }
  g.globalAlpha = 1;
  // land use and surface areas by class (map-data.js), big land use first, then golf/sport/paved detail, water last
  const inB = (poly) => { const bb = bboxOf(poly); return bb[2] > b.minX && bb[0] < b.maxX && bb[3] > b.minZ && bb[1] < b.maxZ; };
  for (const [cls, list] of areasByClass(zone)) {
    for (const a of list) {
      if (!inB(a.poly)) continue;
      g.save();
      g.beginPath();
      for (const ring of [a.poly, ...(a.holes || [])]) { ring.forEach((p, i) => (i ? g.lineTo(X(p[0]), Z(p[1])) : g.moveTo(X(p[0]), Z(p[1])))); g.closePath(); }
      g.fillStyle = AREA_FILL[cls] || PAL.plaza; g.fill('evenodd');
      if (cls === 'woods' || cls === 'scrub' || cls === 'fairway' || cls === 'track' || cls === 'water') {
        g.clip('evenodd');
        const bb = bboxOf(a.poly);
        if (cls === 'woods' || cls === 'scrub') { // canopy blotches
          const n = Math.min(2500, (bb[2] - bb[0]) * (bb[3] - bb[1]) / (cls === 'woods' ? 110 : 280));
          for (let i = 0; i < n; i++) { g.fillStyle = rnd() < 0.5 ? '#2f7f33' : '#55a948'; g.globalAlpha = 0.55; g.beginPath(); g.arc(X(bb[0] + rnd() * (bb[2] - bb[0])), Z(bb[1] + rnd() * (bb[3] - bb[1])), (2.2 + rnd() * 3.5) * ppm, 0, 6.283); g.fill(); }
          g.globalAlpha = 1;
        } else if (cls === 'fairway') { // mowing stripes
          g.strokeStyle = 'rgba(255,255,255,.13)'; g.lineWidth = 6 * ppm;
          for (let x = bb[0] - 300; x < bb[2] + 300; x += 14) { g.beginPath(); g.moveTo(X(x), Z(bb[1] - 300)); g.lineTo(X(x + 300), Z(bb[3] + 300)); g.stroke(); }
        } else if (cls === 'track') { // lane lines
          g.lineWidth = Math.max(0.6, 0.25 * ppm); g.strokeStyle = 'rgba(255,255,255,.55)'; g.stroke();
        } else if (cls === 'water') { // inner shading towards the shore
          g.lineWidth = 7 * ppm; g.strokeStyle = 'rgba(120,200,255,.35)'; g.stroke();
        }
      }
      g.restore();
      const edge = AREA_EDGE[cls];
      if (edge) { polyPath(a.poly); g.strokeStyle = edge; g.lineWidth = Math.max(1, (cls === 'water' ? 1.2 : 0.5) * ppm); g.stroke(); }
    }
  }
  // sports fields with mowing stripes
  for (const f of zone.fields || []) {
    if (!f.poly || f.poly.length < 3) continue;
    g.save(); polyPath(f.poly); g.fillStyle = PAL.field; g.fill(); g.clip();
    const bb = bboxOf(f.poly); g.strokeStyle = PAL.fieldStripe; g.lineWidth = 5 * ppm;
    for (let x = bb[0] - 200; x < bb[2] + 200; x += 10) { g.beginPath(); g.moveTo(X(x), Z(bb[1] - 200)); g.lineTo(X(x + 200), Z(bb[3] + 200)); g.stroke(); }
    g.restore();
    polyPath(f.poly); g.strokeStyle = 'rgba(255,255,255,.75)'; g.lineWidth = Math.max(1, 0.6 * ppm); g.stroke();
  }
  g.lineCap = 'round'; g.lineJoin = 'round';
  // rivers and streams (lines with a width)
  for (const w of zone.waterways || []) {
    if (!w.points || w.points.length < 2) continue;
    path(w.points); g.strokeStyle = PAL.waterEdge; g.lineWidth = ((+w.width || 3) + 1.5) * ppm; g.stroke();
    path(w.points); g.strokeStyle = PAL.water; g.lineWidth = (+w.width || 3) * ppm; g.stroke();
  }
  // airfield: runways and taxiways (concrete, edge lines, centre dashes / yellow taxi lines)
  for (const a of zone.aeroways || []) {
    if (!a.points || a.points.length < 2) continue;
    const rwY = a.kind === 'runway', w = +a.width || (rwY ? 30 : 15);
    path(a.points); g.strokeStyle = '#7d828b'; g.lineWidth = (w + 2) * ppm; g.lineCap = 'butt'; g.stroke();
    path(a.points); g.strokeStyle = rwY ? '#8f949c' : '#a1a5ab'; g.lineWidth = w * ppm; g.stroke();
    path(a.points);
    if (rwY) { g.setLineDash([18 * ppm, 14 * ppm]); g.strokeStyle = '#ffffff'; g.lineWidth = Math.max(0.8, 0.9 * ppm); }
    else { g.setLineDash([]); g.strokeStyle = '#ffd23f'; g.lineWidth = Math.max(0.7, 0.4 * ppm); }
    g.stroke(); g.setLineDash([]); g.lineCap = 'round';
  }
  const paths = zone.paths || [];
  const isRoad = (p) => p.kind === 'road' || p.kind === 'other';
  // footways / cycleways / paths
  for (const p of paths) {
    if (!p.points || p.points.length < 2 || isRoad(p)) continue;
    const w = p.kind === 'cycleway' ? 2.4 : p.kind === 'path' ? 1.8 : 2.6;
    path(p.points); g.strokeStyle = PAL.footEdge; g.lineWidth = Math.max(1.4, (w + 0.6) * ppm); g.stroke();
  }
  for (const p of paths) {
    if (!p.points || p.points.length < 2 || isRoad(p)) continue;
    const w = p.kind === 'cycleway' ? 2.4 : p.kind === 'path' ? 1.8 : 2.6;
    path(p.points); g.strokeStyle = p.kind === 'cycleway' ? PAL.cycle : PAL.foot; g.lineWidth = Math.max(1, w * ppm); g.stroke();
  }
  // roads: kerb casing, asphalt, then markings (minor first so majors draw over junctions)
  const roads = paths.filter((p) => p.points && p.points.length > 1 && isRoad(p));
  const rw = (p) => ROAD_W[p.hw] || 6;
  const major = (p) => /^(motorway|trunk|primary|secondary|tertiary)/.test(p.hw || '');
  roads.sort((a, c) => rw(a) - rw(c));
  for (const p of roads) { path(p.points); g.strokeStyle = PAL.kerb; g.lineWidth = (rw(p) + 1.4) * ppm; g.stroke(); }
  for (const p of roads) { path(p.points); g.strokeStyle = major(p) ? PAL.asphaltMajor : PAL.asphalt; g.lineWidth = rw(p) * ppm; g.stroke(); }
  for (const p of roads) {
    const w = rw(p);
    if (w < 7 || p.hw === 'service' || p.hw === 'pedestrian') continue;
    path(p.points);
    if (major(p)) { g.setLineDash([]); g.strokeStyle = PAL.centre; g.lineWidth = Math.max(0.8, 0.35 * ppm); g.stroke(); }
    else { g.setLineDash([3 * ppm, 4 * ppm]); g.strokeStyle = 'rgba(255,255,255,.8)'; g.lineWidth = Math.max(0.7, 0.25 * ppm); g.stroke(); }
    g.setLineDash([]);
  }
  // railways: dark bed with light ties
  for (const r of zone.rails || []) {
    if (!r.points || r.points.length < 2) continue;
    path(r.points); g.strokeStyle = '#6b6158'; g.lineWidth = Math.max(1.2, 3 * ppm); g.stroke();
    path(r.points); g.setLineDash([1 * ppm, 2 * ppm]); g.strokeStyle = '#cfc6b8'; g.lineWidth = Math.max(0.8, 2 * ppm); g.lineCap = 'butt'; g.stroke(); g.setLineDash([]); g.lineCap = 'round';
  }
  // the pad outside the playable zone fades to the muted "off map" colour
  {
    const pw = PAD * ppm;
    const fade = (x0, y0, x1, y1, rx, ry, rw, rh) => { const gr = g.createLinearGradient(x0, y0, x1, y1); gr.addColorStop(0, PAL.out); gr.addColorStop(1, 'rgba(180,195,165,0)'); g.fillStyle = gr; g.fillRect(rx, ry, rw, rh); };
    fade(0, 0, pw, 0, 0, 0, pw, TH); fade(TW, 0, TW - pw, 0, TW - pw, 0, pw, TH);
    fade(0, 0, 0, pw, 0, 0, TW, pw); fade(0, TH, 0, TH - pw, 0, TH - pw, TW, pw);
  }

  }
  lap('ground');

  // ---------------- buildings ----------------
  const hot = (level.hifi && level.hifi.hot) || null;
  const replaced = hot && hot.replaced ? new Set(hot.replaced) : new Set();
  const blds = []; // { id, name, poly, base, top, wall, roof, hero, c }
  const vpl = (level.hifi && level.hifi.viewpoints && level.hifi.viewpoints.list) || [];
  const vpLabel = (id) => { const v = vpl.find((q) => q.id === id); return (v && v.label) || String(id).replace(/(^|-)([a-z])/g, (m, a, c) => (a ? ' ' : '') + c.toUpperCase()); };
  for (const c of zone.colliders || []) {
    if (!c.poly || c.poly.length < 3 || replaced.has(c.id)) continue;
    let k = baseCache.get(c.poly); // terrain base, colours and centre per collider footprint (kept across late-module rebuilds)
    if (k === undefined) { k = { base: T ? (T.baseFor ? T.baseFor(c.id, c.poly) : T.footprintBaseY(c.poly)) : 0, wall: wallColour(c), roof: roofColour(c), c: centroid(c.poly) }; baseCache.set(c.poly, k); }
    const base = k.base, h = Math.max(2.5, (+c.topY || 8) - (+c.baseY || 0));
    blds.push({ id: c.id, name: c.name || '', code: c.code || '', poly: c.poly, holes: c.holes || [], base, top: base + h, wall: k.wall, roof: k.roof, hero: false, c: k.c });
  }
  let bestOverlap = () => null;
  if (hot && Array.isArray(hot.list)) {
    // the replaced collider a hero solid stands on (for its name and colours): contains the solid's centre, else the one
    // whose bounding box overlaps the solid's most (U-shaped halls have their centre in the courtyard)
    const reps = (zone.colliders || []).filter((c) => replaced.has(c.id) && c.poly && c.poly.length > 2).map((c) => ({ c, bb: bboxOf(c.poly) }));
    bestOverlap = (poly, cx, cz) => {
      const sb = bboxOf(poly);
      let best = null, bo = 0;
      for (const r of reps) {
        const ox = Math.min(sb[2], r.bb[2]) - Math.max(sb[0], r.bb[0]), oz = Math.min(sb[3], r.bb[3]) - Math.max(sb[1], r.bb[1]);
        if (ox <= 0 || oz <= 0) continue;
        if (inPoly(r.c.poly, cx, cz)) return r.c;
        if (ox * oz > bo) { bo = ox * oz; best = r.c; }
      }
      return best;
    };
  }
  if (hot && Array.isArray(hot.list))
    for (const l of hot.list) {
      if (/^props-/.test(l.name || '')) continue;
      const mine = []; let topMax = -Infinity, baseMin = Infinity;
      for (const s of l.solids || []) {
        if (!s.poly || s.poly.length < 3 || !isFinite(s.top) || s.top - s.base < 2.5 || Math.abs(area(s.poly)) < 12) continue;
        { const [mx, mz] = centroid(s.poly); mine.push([mx, mz, Math.abs(area(s.poly))]); } topMax = Math.max(topMax, s.top); baseMin = Math.min(baseMin, s.base);
        // colours from the collider it replaced, if any overlaps
        let so = srcCache.get(s.poly); // (keyed by the replaced count: a late module can add replaced colliders)
        if (!so || so.n !== replaced.size) { const [cx, cz] = centroid(s.poly); so = { n: replaced.size, cx, cz, src: bestOverlap(s.poly, cx, cz) }; srcCache.set(s.poly, so); }
        const cx = so.cx, cz = so.cz, src = so.src;
        blds.push({ id: l.name, name: (src && src.name) || vpLabel(l.name), code: (src && src.code) || '', poly: s.poly, holes: [], base: s.base, top: s.top, wall: src ? wallColour(src) : vivid(BRICK, 0.02, 0.05), roof: heroRoof(src ? roofColour(src) : '#8d929c'), hero: true, hot: l.name, c: [cx, cz] });
      }
      // a hotspot whose solids are only thin walls / pieces (curved or mesh-only shells, e.g. Mackey's dome): draw its
      // declared footprints as hero buildings where the solids cover little of them, so the map shows no hole
      for (const f of l.footprints || []) {
        const fp = Array.isArray(f) ? f : f && f.poly;
        if (!Array.isArray(fp) || fp.length < 3 || Math.abs(area(fp)) < 150) continue;
        const A = Math.abs(area(fp));
        let cov = 0;
        for (const [mx, mz, a] of mine) if (inPoly(fp, mx, mz)) cov += a;
        if (cov > A * 0.35) continue;
        const [cx, cz] = centroid(fp), src = bestOverlap(fp, cx, cz);
        const base = isFinite(baseMin) ? baseMin : T ? T.footprintBaseY(fp) : 0, top = isFinite(topMax) ? topMax : base + 12;
        blds.push({ id: l.name, name: (src && src.name) || vpLabel(l.name), code: (src && src.code) || '', poly: fp, holes: [], base, top, wall: src ? wallColour(src) : vivid(BRICK, 0.02, 0.05), roof: heroRoof(src ? roofColour(src) : '#8d929c'), hero: true, hot: l.name, c: [cx, cz], fp: true });
      }
    }
  // a replaced collider no hero solid stands on (a hotspot with curved / mesh-only geometry, e.g. Mackey's dome): keep
  // its footprint as a hero building so the map never shows a hole where a landmark is
  if (replaced.size) {
    const heroes = blds.filter((b) => b.hero).map((b) => ({ b, bb: bboxOf(b.poly) }));
    for (const c of zone.colliders || []) {
      if (!replaced.has(c.id) || !c.poly || c.poly.length < 3 || Math.abs(area(c.poly)) < 150) continue;
      const bb = bboxOf(c.poly), A = (bb[2] - bb[0]) * (bb[3] - bb[1]);
      let cov = 0;
      for (const h of heroes) { const ox = Math.min(bb[2], h.bb[2]) - Math.max(bb[0], h.bb[0]), oz = Math.min(bb[3], h.bb[3]) - Math.max(bb[1], h.bb[1]); if (ox > 0 && oz > 0) cov += ox * oz; }
      if (cov > A * 0.2) continue;
      const [cx, cz] = centroid(c.poly);
      const v = vpl.find((q) => Array.isArray(q.c) && inPoly(c.poly, q.c[0], q.c[1]));
      const base = T ? (T.baseFor ? T.baseFor(c.id, c.poly) : T.footprintBaseY(c.poly)) : 0;
      const h = Math.max(2.5, (+c.topY || 8) - (+c.baseY || 0));
      blds.push({ id: v ? v.id : c.id, name: c.name || (v && v.label) || '', code: c.code || '', poly: c.poly, holes: c.holes || [], base, top: base + h, wall: wallColour(c), roof: heroRoof(roofColour(c)), hero: true, hot: v ? v.id : undefined, c: [cx, cz] });
    }
  }
  lap('blds');
  // contact shadow (AO) under every building, blurred once (kept from prev: a late module's own shadow is left out)
  if (g) {
    const sh = document.createElement('canvas'); sh.width = TW; sh.height = TH;
    const s = sh.getContext('2d'); s.fillStyle = '#000';
    for (const bl of blds) { s.beginPath(); bl.poly.forEach((p, i) => (i ? s.lineTo(X(p[0]), Z(p[1])) : s.moveTo(X(p[0]), Z(p[1])))); s.closePath(); s.fill(); }
    g.save(); g.globalAlpha = 0.32; g.filter = `blur(${Math.max(2, 3.5 * ppm)}px)`; g.drawImage(sh, 0, 0); g.restore();
  }
  const tex = prev ? prev.tex : new CanvasTexture(cv);
  if (!prev) {
  tex.colorSpace = SRGBColorSpace; tex.anisotropy = Math.min(8, renderer.capabilities.getMaxAnisotropy ? renderer.capabilities.getMaxAnisotropy() : 4);
  tex.minFilter = LinearMipmapLinearFilter; tex.magFilter = LinearFilter; tex.generateMipmaps = true;
  }
  lap('ao');

  // ---------------- terrain mesh (true heights, exaggerated normals = hill shading) ----------------
  if (prev) for (const o of prev.keep.ground) { group.add(o); keep.ground.push(o); }
  else {
  // ~6 m cells: the ground texture carries the detail, the mesh only the hill shape (keeps tris ~200k)
  const cell = Math.max(6, Math.max(W, H) / 400);
  const nx = Math.ceil(W / cell) + 1, nz = Math.ceil(H / cell) + 1;
  const pos = new Float32Array(nx * nz * 3), nor = new Float32Array(nx * nz * 3), uv = new Float32Array(nx * nz * 2);
  const hs = new Float32Array(nx * nz);
  for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) {
    const x = Math.min(b.maxX, b.minX + i * cell), z = Math.min(b.maxZ, b.minZ + j * cell), k = j * nx + i;
    hs[k] = hgt(x, z);
    pos[k * 3] = x; pos[k * 3 + 1] = hs[k]; pos[k * 3 + 2] = z;
    uv[k * 2] = (x - b.minX) / W; uv[k * 2 + 1] = 1 - (z - b.minZ) / H;
  }
  const EX = 3.2; // normal exaggeration
  for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) {
    const k = j * nx + i;
    const hx = (hs[j * nx + Math.min(nx - 1, i + 1)] - hs[j * nx + Math.max(0, i - 1)]) * EX, hz = (hs[Math.min(nz - 1, j + 1) * nx + i] - hs[Math.max(0, j - 1) * nx + i]) * EX;
    const l = Math.hypot(hx, 2 * cell, hz) || 1;
    nor[k * 3] = -hx / l; nor[k * 3 + 1] = (2 * cell) / l; nor[k * 3 + 2] = -hz / l;
  }
  const idx = new Uint32Array((nx - 1) * (nz - 1) * 6);
  let q = 0;
  for (let j = 0; j < nz - 1; j++) for (let i = 0; i < nx - 1; i++) {
    const a = j * nx + i, c = a + nx;
    idx[q++] = a; idx[q++] = c; idx[q++] = a + 1; idx[q++] = a + 1; idx[q++] = c; idx[q++] = c + 1;
  }
  const tg = new BufferGeometry();
  tg.setAttribute('position', new BufferAttribute(pos, 3)); tg.setAttribute('normal', new BufferAttribute(nor, 3)); tg.setAttribute('uv', new BufferAttribute(uv, 2));
  tg.setIndex(new BufferAttribute(idx, 1));
  tg.computeBoundingSphere();
  const ground = new Mesh(tg, new MeshLambertMaterial({ map: tex }));
  ground.receiveShadow = true; ground.name = 'mm_ground';
  group.add(ground); keep.ground.push(ground);
  // outside the map: a big soft-green skirt slightly below
  {
    const sk = new BufferGeometry(), y = (T ? T.minY : 0) - 1.5, E = 6000;
    sk.setAttribute('position', new Float32BufferAttribute([-E, y, -E, -E, y, E, E, y, -E, E, y, -E, -E, y, E, E, y, E], 3));
    sk.setAttribute('normal', new Float32BufferAttribute([0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1, 0], 3));
    const m = new Mesh(sk, new MeshLambertMaterial({ color: PAL.out })); m.name = 'mm_skirt'; m.receiveShadow = true;
    group.add(m); keep.ground.push(m);
  }
  }
  lap('terrain');

  // ---------------- building mesh ----------------
  // per-footprint triangles/edges as typed arrays, cached by poly (a late module's rebuild reuses all the unchanged ones),
  // then copied into one buffer each; owner: building index per triangle (picking)
  const rgb = (hex, k = 1) => { col2.set(hex); return [col2.r * k, col2.g * k, col2.b * k]; }; // linear-space after Color.set (ColorManagement)
  const parts = new Array(blds.length); let nP = 0, nE = 0, nEH = 0;
  blds.forEach((bl, bi) => {
    const ck = bl.base + '|' + bl.top + '|' + bl.wall + '|' + bl.roof + '|' + bl.hero + '|' + (bl.holes ? bl.holes.length : 0);
    let ce = triCache.get(bl.poly);
    if (!ce || ce.k !== ck) {
      const p = [], n = [], c = [], e = [], v = [];
      emit(bl, p, n, c, e, v);
      ce = { k: ck, P: new Float32Array(p), N: new Float32Array(n), C: new Float32Array(c), E: new Float32Array(e), V: new Float32Array(v) };
    }
    triUsed.set(bl.poly, ce); parts[bi] = ce;
    nP += ce.P.length; nE += ce.V.length; if (bl.hero) nEH += ce.E.length; else nE += ce.E.length;
  });
  const P = new Float32Array(nP), N = new Float32Array(nP), C = new Float32Array(nP), owner = new Uint32Array(nP / 9);
  const E = new Float32Array(nE), EH = new Float32Array(nEH); // edge segments (normal / hero)
  { let o = 0, e = 0, eh = 0;
    parts.forEach((ce, bi) => {
      P.set(ce.P, o); N.set(ce.N, o); C.set(ce.C, o); owner.fill(bi, o / 9, (o + ce.P.length) / 9); o += ce.P.length;
      if (blds[bi].hero) { EH.set(ce.E, eh); eh += ce.E.length; } else { E.set(ce.E, e); e += ce.E.length; }
      E.set(ce.V, e); e += ce.V.length;
    }); }
  function emit(bl, P, N, C, TOP, VERT) {
    const tri = (ax, ay, az, bx, by, bz, cx, cy, cz, nx_, ny_, nz_, ca, cb, cc) => {
      P.push(ax, ay, az, bx, by, bz, cx, cy, cz);
      N.push(nx_, ny_, nz_, nx_, ny_, nz_, nx_, ny_, nz_);
      C.push(ca[0], ca[1], ca[2], cb[0], cb[1], cb[2], cc[0], cc[1], cc[2]);
    };
    let ring = bl.poly.slice();
    if (ring.length > 3 && ring[0][0] === ring[ring.length - 1][0] && ring[0][1] === ring[ring.length - 1][1]) ring.pop();
    if (area(ring) > 0) ring.reverse(); // clockwise in x/z (so outward normals below)
    const y0 = bl.base - 2, y1 = bl.top;
    const wallTop = rgb(bl.wall, bl.hero ? 1.05 : 1), wallBot = rgb(bl.wall, 0.62);
    // walls
    for (let i = 0; i < ring.length; i++) {
      const [ax, az] = ring[i], [bx, bz] = ring[(i + 1) % ring.length];
      const dx = bx - ax, dz = bz - az, L = Math.hypot(dx, dz);
      if (L < 0.05) continue;
      const nx_ = dz / L, nz_ = -dx / L;
      tri(ax, y0, az, bx, y0, bz, bx, y1, bz, nx_, 0, nz_, wallBot, wallBot, wallTop);
      tri(ax, y0, az, bx, y1, bz, ax, y1, az, nx_, 0, nz_, wallBot, wallTop, wallTop);
      TOP.push(ax, y1 + 0.05, az, bx, y1 + 0.05, bz);
      // vertical edge at sharp corners
      const [px, pz] = ring[(i - 1 + ring.length) % ring.length];
      const ex = ax - px, ez = az - pz, el = Math.hypot(ex, ez) || 1;
      if (Math.abs((ex * dx + ez * dz) / (el * L)) < 0.85) VERT.push(ax, bl.base, az, ax, y1, az);
    }
    // roof
    const contour = ring.map((p) => new Vector2(p[0], p[1]));
    const holes = (bl.holes || []).filter((h) => h && h.length > 2).map((h) => h.map((p) => new Vector2(p[0], p[1])));
    let faces = [];
    try { faces = ShapeUtils.triangulateShape(contour, holes); } catch { faces = []; }
    const all = contour.concat(...holes);
    const rc = rgb(bl.roof, 1);
    for (const f of faces) {
      const a = all[f[0]], c = all[f[1]], d = all[f[2]];
      // keep upward winding
      const cr = (c.x - a.x) * (d.y - a.y) - (c.y - a.y) * (d.x - a.x);
      if (cr > 0) tri(a.x, y1, a.y, d.x, y1, d.y, c.x, y1, c.y, 0, 1, 0, rc, rc, rc);
      else tri(a.x, y1, a.y, c.x, y1, c.y, d.x, y1, d.y, 0, 1, 0, rc, rc, rc);
    }
  }
  const bg = new BufferGeometry();
  bg.setAttribute('position', new BufferAttribute(P, 3));
  bg.setAttribute('normal', new BufferAttribute(N, 3));
  bg.setAttribute('color', new BufferAttribute(C, 3));
  bg.computeBoundingSphere();
  const bmesh = new Mesh(bg, new MeshLambertMaterial({ vertexColors: true }));
  bmesh.castShadow = true; bmesh.receiveShadow = true; bmesh.name = 'mm_buildings';
  group.add(bmesh);
  const eg = new BufferGeometry(); eg.setAttribute('position', new BufferAttribute(E, 3));
  const edges = new LineSegments(eg, new LineBasicMaterial({ color: PAL.edge, transparent: true, opacity: 0.42 }));
  group.add(edges);
  const ehg = new BufferGeometry(); ehg.setAttribute('position', new BufferAttribute(EH, 3));
  group.add(new LineSegments(ehg, new LineBasicMaterial({ color: PAL.hero })));

  lap('bmesh');
  // ---------------- trees ----------------
  if (prev) for (const o of prev.keep.trees) { group.add(o); keep.trees.push(o); }
  else {
  const props = (zone.props || []).filter((p) => isFinite(p.x) && isFinite(p.z));
  if (props.length) {
    const geo = new IcosahedronGeometry(1, 1);
    const im = new InstancedMesh(geo, new MeshLambertMaterial({ color: '#ffffff' }), props.length);
    const m = new Matrix4(), qn = new Quaternion(), s = new Vector3(), v = new Vector3();
    const greens = ['#3f9e3a', '#4aa83f', '#58b247', '#3a8f3c', '#66b84a', '#2f8a3a'];
    props.forEach((p, i) => {
      const top = Math.max(4, (+p.topY || 8) - (+p.baseY || 0));
      const r = clamp(top * 0.33, 2.2, 6.5);
      s.set(r, r * 0.82, r); v.set(p.x, hgt(p.x, p.z) + Math.max(r * 0.9, top - r * 0.7), p.z);
      m.compose(v, qn, s); im.setMatrixAt(i, m);
      col.set(greens[i % greens.length]); col.multiplyScalar(0.92 + ((i * 37) % 17) / 100); im.setColorAt(i, col);
    });
    im.castShadow = true; im.receiveShadow = false; im.name = 'mm_trees';
    im.computeBoundingSphere();
    group.add(im); keep.trees.push(im);
  }
  }
  lap('trees');

  // labels: hotspot/viewpoint names + named buildings
  const vlist = (level.hifi && level.hifi.viewpoints && level.hifi.viewpoints.list) || [];
  const labels = [];
  for (const v of vlist) {
    if (!v || /^props-/.test(v.id || '')) continue;
    const c = Array.isArray(v.c) ? v.c : [v.x, v.z];
    if (isFinite(c[0])) labels.push({ id: v.id, text: v.label || v.id, x: +c[0], z: +c[1], vp: true, y: hgt(+c[0], +c[1]) + 12 });
  }
  // unnamed footprints that hold a fast-travel place (e.g. Ross-Ade's stands) take the place's name
  const vplaces = (level.hifi && level.hifi.viewpoints && level.hifi.viewpoints.places) || [];
  for (const pl of vplaces) {
    if (!pl || !Array.isArray(pl.c)) continue;
    let hit = null, ha = 0;
    for (const bl of blds) { if (bl.name) continue; const bb = bl.bb || (bl.bb = bboxOf(bl.poly)); if (pl.c[0] < bb[0] - 60 || pl.c[0] > bb[2] + 60 || pl.c[1] < bb[1] - 60 || pl.c[1] > bb[3] + 60) continue; const A = Math.abs(area(bl.poly)); if (A > ha && (inPoly(bl.poly, pl.c[0], pl.c[1]) || Math.hypot(bl.c[0] - pl.c[0], bl.c[1] - pl.c[1]) < 70)) { hit = bl; ha = A; } }
    if (hit && ha > 800) hit.name = pl.label;
  }
  for (const bl of blds) if (bl.name && !bl.hero && Math.abs(area(bl.poly)) > 500) labels.push({ id: bl.id, text: bl.name.replace(/\s*\([^)]*\)\s*/g, ' ').trim(), x: bl.c[0], z: bl.c[1], vp: false, y: bl.top });

  // streets (named OSM roads) within the map
  const zs = namedStreets(zone);
  const streets = (zs.length ? zs : STREETS.roads || []).filter((r) => r.p.some(([x, z]) => x > b.minX && x < b.maxX && z > b.minZ && z < b.maxZ))
    .map((r) => ({ ...r, y: r.p.map(([x, z]) => hgt(x, z)) }));

  lap('labels');
  return { group, bounds: b, zoneBounds: zb, blds, owner, bmesh, labels, streets, tex, hgt, ppm, keep, ms: tm, reused: !!prev, baseCache, srcCache, triCache: triUsed };
}

/** dispose every geometry/material/texture under a group */
function disposeGroup(o) {
  o.traverse((n) => {
    if (n.geometry) n.geometry.dispose();
    if (n.material) for (const m of [].concat(n.material)) { if (m.map) m.map.dispose(); m.dispose(); }
  });
}

export function createMinimap3D(G, opts = {}) {
  const dpr = Math.min(2, devicePixelRatio || 1);
  const RES = +param('mmres') || 1; // render-scale knob
  // DOM
  const el = document.createElement('div');
  el.className = 'ft-mm';
  const wrap = document.createElement('div'); wrap.className = 'ft-mm-w';
  const canvas = document.createElement('canvas'); canvas.className = 'ft-mm-c';
  const atlasCv = document.createElement('canvas'); atlasCv.className = 'ft-mm-a';
  const over = document.createElement('canvas'); over.className = 'ft-mm-o';
  const tag = document.createElement('div'); tag.className = 'ft-mm-k';
  wrap.append(canvas, atlasCv, over); el.append(wrap, tag);
  if (!document.getElementById('ft-mm-css')) {
    const st = document.createElement('style'); st.id = 'ft-mm-css';
    st.textContent = `
.ft-mm{position:absolute;top:calc(14px + var(--sat,0px));left:var(--gl,18px);z-index:1;transition:opacity .2s;pointer-events:auto;user-select:none}
.ft-mm.off{opacity:0;pointer-events:none}
.ft-mm-w{position:relative;width:var(--mm,200px);height:var(--mm,200px);border-radius:18px;overflow:hidden;box-shadow:0 0 0 2px rgba(207,185,145,.95),0 0 0 3.5px rgba(10,9,8,.8),0 6px 18px rgba(0,0,0,.45);background:#a9cf8f}
.ft-mm-c,.ft-mm-o,.ft-mm-a{position:absolute;inset:0;width:100%;height:100%;display:block}
.ft-mm-a{display:none}
.ft-mm.big.atlas .ft-mm-a{display:block}
.ft-mm.big.atlas .ft-mm-c{visibility:hidden}
.ft-mm.big.atlas .ft-mm-w{background:#dde3cc}
.ft-mm.big.atlas.dark .ft-mm-w{background:#1d3f3c}
.ft-mm-k{margin-top:6px;text-align:center;font:600 9px/1 ui-monospace,Menlo,monospace;letter-spacing:.16em;text-transform:uppercase;color:rgba(232,220,190,.9);text-shadow:0 1px 2px rgba(0,0,0,.8)}
.ft-mm-k kbd{font:inherit;font-size:8px;padding:1px 3px;border:1px solid rgba(207,185,145,.6);border-radius:3px;color:#ffe2a6}
.ft-mm.big{position:fixed;left:50%;top:50%;transform:translate(-50%,-50%);z-index:60}
.ft-mm.big .ft-mm-w{width:min(92vw,1180px);height:min(84vh,780px);border-radius:14px;box-shadow:0 0 0 2px rgba(207,185,145,.95),0 0 0 4px rgba(10,9,8,.85),0 18px 60px rgba(0,0,0,.6)}
.ft-mm.big .ft-mm-k{font-size:10px;margin-top:8px}
.is-touch .ft-mm:not(.big){transform:scale(.72);transform-origin:0 0}
:root:has(.ft-mm) .h-obj{top:calc(240px + var(--sat,0px))}
:root:has(.ft-mm) .is-touch .h-obj,.is-touch:has(.ft-mm) .h-obj{top:calc(178px + var(--sat,0px))}
@media (max-width:760px){.ft-mm:not(.big){transform:scale(.72);transform-origin:0 0}:root:has(.ft-mm) .h-obj{top:calc(178px + var(--sat,0px))}}`;
    document.head.appendChild(st);
  }
  if (opts.root) opts.root.appendChild(el); else document.body.appendChild(el);

  let renderer;
  try {
    renderer = new WebGLRenderer({ canvas, antialias: true, alpha: false, powerPreference: 'low-power', preserveDrawingBuffer: false, stencil: false });
  } catch (e) { el.remove(); throw e; }
  renderer.outputColorSpace = SRGBColorSpace;
  renderer.shadowMap.enabled = true; renderer.shadowMap.type = PCFSoftShadowMap;
  renderer.setClearColor(PAL.out);
  const scene = new Scene();
  scene.background = new Color(PAL.out);
  scene.fog = new Fog(PAL.out, 900, 2600);
  const cam = new PerspectiveCamera(32, 1, 2, 9000);
  const hemi = new HemisphereLight('#eaf6ff', '#5f8f45', 1.25);
  const amb = new AmbientLight('#ffffff', 0.35);
  const sun = new DirectionalLight('#fff3dc', 2.1);
  sun.castShadow = true; sun.shadow.mapSize.set(1024, 1024); sun.shadow.bias = -0.0008; sun.shadow.normalBias = 0.6; sun.shadow.radius = 3;
  scene.add(hemi, amb, sun, sun.target);
  const SUN = new Vector3(-0.45, 0.78, 0.42).normalize(); // from the south-west-ish, high

  const ctx = over.getContext('2d');
  let world = null, sig = '', visible = true, big = false, zi = 1, acc = 1, lastBuildTry = -1e9, frame = 0;
  const bigView = { x: 0, z: 0, half: 500, rot: 0, tilt: false, cursor: null, drag: null, moved: 0, hover: null };
  let cssW = 200, cssH = 200, pxW = 0, pxH = 0, stats = { ms: 0, n: 0, last: 0 };
  // big-map style: '3d' (default, the vibrant baked model), 'atlas' (flat Apple Maps style street atlas in day colours:
  // pastel land use, white streets, category-tinted buildings) or 'dark' (the same atlas in Apple Maps dark mode, the
  // owner's screenshot). B cycles; the switch picks.
  const STYLES = ['3d', 'atlas', 'dark'], STYLE_NAMES = { '3d': '3D', atlas: 'LIGHT', dark: 'DARK' };
  const lsGet = (k) => { try { return localStorage.getItem(k); } catch { return null; } };
  const styleAlias = (s) => (s === 'light' ? 'atlas' : s);
  let style = STYLES.find((s) => s === styleAlias(param('mmstyle') || lsGet('ft-mm-style'))) || '3d';
  let atlas = null, AT = null, atlasKey = '', poiHits = [], switchBox = null;
  const atlasCache = {}; // palette -> { world, A }
  const flat = () => style !== '3d';
  const isAtlas = () => big && flat() && !!atlas;
  const nextStyle = () => STYLES[(STYLES.indexOf(style) + 1) % STYLES.length];
  const applyClasses = () => { el.classList.toggle('atlas', flat()); el.classList.toggle('dark', style === 'dark'); };
  applyClasses();
  function ensureAtlas() {
    if (!world || !flat()) return null;
    const pal = style === 'dark' ? 'dark' : 'light', c = atlasCache[pal];
    if (c && c.world === world && c.A) { if (atlas !== c.A) { atlas = c.A; atlasKey = ''; } return atlas; }
    atlas = null; atlasKey = '';
    try {
      const vp = (G.level && G.level.hifi && G.level.hifi.viewpoints) || {};
      const vps = [...(vp.list || []), ...(vp.places || [])];
      atlas = buildAtlas(zoneOf(G.level), world, { vps, categoryOf, palette: pal });
      atlasCache[pal] = { world, A: atlas };
      if (typeof window !== 'undefined') window.__minimapAtlas = { palette: pal, ms: atlas.ms, pois: atlas.pois.length, streets: atlas.streets.length, ppm: atlas.ppm };
    } catch (e) { console.warn('[minimap3d] atlas build failed', e); }
    return atlas;
  }
  function setStyle(s) {
    s = styleAlias(s); style = STYLES.includes(s) ? s : '3d';
    try { localStorage.setItem('ft-mm-style', style); } catch { /* */ }
    applyClasses();
    if (flat()) ensureAtlas(); else atlas = null;
    atlasKey = ''; bigView.hover = null; applyTag(); acc = 1;
    return style;
  }

  function signature() {
    const level = G.level, zone = zoneOf(level);
    if (!zone || !zone.bounds) return '';
    const b = zone.bounds, hot = level.hifi && level.hifi.hot;
    return [b.minX, b.maxX, b.minZ, b.maxZ, (zone.colliders || []).length, (zone.paths || []).length, (zone.props || []).length, hot && hot.list ? hot.list.length : 0, G.terrain ? (G.terrain.nx || 0) + ':' + (G.terrain.x0 || 0) : 'flat'].join('|') + '|' + (level.__mmId || (level.__mmId = Math.random().toString(36).slice(2)));
  }
  function ensureWorld(force) {
    const s = signature();
    if (!s) return;
    if (!force && s === sig && world) return;
    if (!force && performance.now() - lastBuildTry < 1500) return;
    lastBuildTry = performance.now();
    const t0 = performance.now();
    let w = null;
    // only the hotspot count changed (signature field 7: a deferred module was built): keep the ground and the trees
    const gs = (x) => { const a = x.split('|'); a[7] = ''; return a.join('|'); };
    const prev = !force && world && sig && gs(sig) === gs(s) ? world : null;
    try { w = buildWorld(G, renderer, prev); } catch (e) { console.warn('[minimap3d] build failed', e); }
    if (!w) return;
    if (world) { scene.remove(world.group); disposeGroup(world.group); } // (what w took over has left world.group)
    world = w; sig = s;
    scene.add(world.group);
    world.buildMs = Math.round(performance.now() - t0);
    if (typeof window !== 'undefined') window.__minimapBuild = { ms: world.buildMs, parts: world.ms, reused: world.reused, buildings: world.blds.length, streets: world.streets.length };
  }

  function resize() {
    const r = wrap.getBoundingClientRect();
    const w = Math.max(64, Math.round(r.width || cssW)), h = Math.max(64, Math.round(r.height || cssH));
    const k = (big ? Math.min(dpr, 1.5) : dpr) * RES;
    const pw = Math.round(w * k), ph = Math.round(h * k);
    if (pw === pxW && ph === pxH) return;
    cssW = w; cssH = h; pxW = pw; pxH = ph;
    renderer.setPixelRatio(1); renderer.setSize(pw, ph, false);
    over.width = Math.round(w * dpr); over.height = Math.round(h * dpr);
    if (big) { const ak = Math.min(dpr, 1.5); atlasCv.width = Math.round(w * ak); atlasCv.height = Math.round(h * ak); } else { atlasCv.width = atlasCv.height = 1; }
    atlasKey = '';
    cam.aspect = w / h; cam.updateProjectionMatrix();
  }

  const P = () => G.player || { pos: new Vector3(), yaw: 0 };
  const tmp = new Vector3(), tmp2 = new Vector3();
  function groundAt(x, z) { return world ? world.hgt(x, z) : 0; }

  function placeCamera() {
    const p = P(), pos = p.pos || tmp2.set(0, 0, 0);
    if (!big) {
      const R = RANGES[zi], yaw = +p.yaw || 0;
      const fx = -Math.sin(yaw), fz = -Math.cos(yaw);
      const tilt = (48 * Math.PI) / 180; // from vertical
      const gy = groundAt(pos.x, pos.z);
      const tx = pos.x + fx * R * 0.32, tz = pos.z + fz * R * 0.32;
      const D = (R * 1.25) / Math.tan((cam.fov * Math.PI) / 360);
      cam.position.set(tx - fx * D * Math.sin(tilt), gy + D * Math.cos(tilt), tz - fz * D * Math.sin(tilt));
      cam.up.set(fx, 0, fz);
      cam.lookAt(tx, gy, tz);
      cam.up.set(0, 1, 0);
      cam.far = D * 3 + 600; cam.near = Math.max(1, D * 0.05); cam.updateProjectionMatrix();
      scene.fog.near = D * 1.6; scene.fog.far = D * 3.2;
      return { tx, tz, gy, R };
    }
    const v = bigView, gy = groundAt(v.x, v.z);
    const D = v.half / Math.tan((cam.fov * Math.PI) / 360);
    const fx = Math.sin(v.rot), fz = -Math.cos(v.rot); // rot 0 = north-up (forward = -z)
    if (v.tilt) {
      const tilt = (42 * Math.PI) / 180;
      cam.position.set(v.x - fx * D * Math.sin(tilt), gy + D * Math.cos(tilt), v.z - fz * D * Math.sin(tilt));
      cam.up.set(0, 1, 0); cam.lookAt(v.x, gy, v.z);
    } else {
      cam.position.set(v.x, gy + D, v.z + 0.001);
      cam.up.set(fx, 0, fz); cam.lookAt(v.x, gy, v.z);
    }
    cam.far = D * 3 + 1000; cam.near = Math.max(1, D * 0.03); cam.updateProjectionMatrix();
    scene.fog.near = D * 2.5; scene.fog.far = D * 5;
    return { tx: v.x, tz: v.z, gy, R: v.half };
  }

  function placeSun(view) {
    const R = Math.max(80, view.R * (big ? 1.6 : 1.9));
    sun.target.position.set(view.tx, view.gy, view.tz);
    sun.position.copy(sun.target.position).addScaledVector(SUN, 900);
    const c = sun.shadow.camera;
    c.left = -R; c.right = R; c.top = R; c.bottom = -R; c.near = 200; c.far = 1700;
    c.updateProjectionMatrix();
    sun.target.updateMatrixWorld(); sun.updateMatrixWorld();
    sun.shadow.mapSize.width !== (big ? 2048 : 1024) && (sun.shadow.mapSize.set(big ? 2048 : 1024, big ? 2048 : 1024), sun.shadow.map && (sun.shadow.map.dispose(), (sun.shadow.map = null)));
  }

  // project world -> overlay css px
  function toScreen(x, y, z, out) {
    if (AT && isAtlas()) return atlasToScreen(AT, x, z, out);
    tmp.set(x, y, z).project(cam);
    out.x = (tmp.x * 0.5 + 0.5) * cssW; out.y = (-tmp.y * 0.5 + 0.5) * cssH; out.z = tmp.z;
    return out;
  }

  // ---------------- overlay ----------------
  const S1 = { x: 0, y: 0, z: 0 }, S2 = { x: 0, y: 0, z: 0 };
  function text(t, x, y, px, fill, halo = 'rgba(20,24,28,.85)', weight = 700, rot = 0) {
    ctx.save(); ctx.translate(x, y); if (rot) ctx.rotate(rot);
    ctx.font = `${weight} ${px}px "Saira Condensed","Arial Narrow",system-ui,sans-serif`;
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.lineJoin = 'round'; ctx.lineWidth = Math.max(2.5, px * 0.28); ctx.strokeStyle = halo; ctx.strokeText(t, 0, 0);
    ctx.fillStyle = fill; ctx.fillText(t, 0, 0);
    ctx.restore();
  }
  /** hover tooltip: a dark rounded pill above the cursor, so it reads over the map labels */
  function tip(t, x, y) {
    ctx.save();
    ctx.font = `700 13px "Saira Condensed","Arial Narrow",system-ui,sans-serif`;
    const w = ctx.measureText(t).width + 18, h = 22, cx = clamp(x, w / 2 + 6, cssW - w / 2 - 6), cy = clamp(y, h / 2 + 40, cssH - h / 2 - 30);
    ctx.shadowColor = 'rgba(0,0,0,.35)'; ctx.shadowBlur = 6; ctx.shadowOffsetY = 1;
    ctx.beginPath(); ctx.roundRect ? ctx.roundRect(cx - w / 2, cy - h / 2, w, h, h / 2) : ctx.rect(cx - w / 2, cy - h / 2, w, h);
    ctx.fillStyle = 'rgba(18,20,26,.92)'; ctx.fill(); ctx.shadowColor = 'transparent';
    ctx.lineWidth = 1; ctx.strokeStyle = 'rgba(207,185,145,.8)'; ctx.stroke();
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillStyle = '#ffffff'; ctx.fillText(t, cx, cy + 0.5);
    ctx.restore();
  }
  function sideOf(e) {
    if (G.net && e && e.side) return e.side; // net: online dots carry their side (net/match-ui.js)
    const st = G.modes && G.modes.state;
    if (e && e.bot && st && st.id === 'tdm' && st.player && e.bot.team === st.player.team) return 'friend';
    return 'hostile';
  }
  function arena() {
    const a = G.level && G.level.hifi && G.level.hifi.arena && G.level.hifi.arena.current;
    return a && isFinite(a.x) ? { x: +a.x, z: +a.z, r: +a.radius || 110, label: a.label || a.id || '' } : null;
  }
  const boxes = [];
  const free = (x, y, w, h) => { for (const b of boxes) if (x < b[0] + b[2] && x + w > b[0] && y < b[1] + b[3] && y + h > b[1]) return false; boxes.push([x, y, w, h]); return true; };

  function drawStreets(view) {
    if (!world) return;
    const rankMax = big ? (view.R > 900 ? 1 : view.R > 450 ? 2 : 3) : (view.R > 200 ? 2 : 3);
    const px = big ? 12 : 10;
    const done = new Set();
    ctx.font = `600 ${px}px "Saira Condensed","Arial Narrow",system-ui,sans-serif`;
    const cands = [];
    for (const r of world.streets) {
      if (r.r > rankMax) continue;
      for (let i = 0; i < r.p.length - 1; i++) {
        const [ax, az] = r.p[i], [bx, bz] = r.p[i + 1];
        const L = Math.hypot(bx - ax, bz - az);
        if (L < 25) continue;
        const mx = (ax + bx) / 2, mz = (az + bz) / 2;
        toScreen(ax, r.y[i], az, S1); toScreen(bx, r.y[i + 1], bz, S2);
        const sx = (S1.x + S2.x) / 2, sy = (S1.y + S2.y) / 2;
        if (S1.z > 1 || S2.z > 1 || sx < 18 || sy < 18 || sx > cssW - 18 || sy > cssH - 18) continue;
        const sl = Math.hypot(S2.x - S1.x, S2.y - S1.y);
        cands.push({ r, sx, sy, sl, ang: Math.atan2(S2.y - S1.y, S2.x - S1.x), d: Math.hypot(sx - cssW / 2, sy - cssH * 0.6), mx, mz });
      }
    }
    cands.sort((a, b) => a.r.r - b.r.r || a.d - b.d);
    for (const c of cands) {
      if (done.has(c.r.n)) continue;
      const t = c.r.n.replace(/^(North|South|East|West) /, (m) => m[0] + '. ').replace(/ Street$/, ' St').replace(/ Avenue$/, ' Ave').replace(/ Drive$/, ' Dr').replace(/ Boulevard$/, ' Blvd').replace(/ Road$/, ' Rd');
      const w = ctx.measureText(t).width + 6;
      if (c.sl < w * 0.8) continue;
      let a = c.ang; if (a > Math.PI / 2) a -= Math.PI; if (a < -Math.PI / 2) a += Math.PI;
      const bw = Math.abs(Math.cos(a)) * w + Math.abs(Math.sin(a)) * px, bh = Math.abs(Math.sin(a)) * w + Math.abs(Math.cos(a)) * px;
      if (!free(c.sx - bw / 2, c.sy - bh / 2, bw, bh)) continue;
      done.add(c.r.n);
      text(t, c.sx, c.sy, px, '#ffffff', 'rgba(52,58,68,.9)', 600, a);
      if (done.size > (big ? 40 : 4)) break;
    }
  }

  function drawLabels(view) {
    if (!world) return;
    const list = world.labels;
    const px = big ? 12 : 9.5;
    for (const l of list) {
      if (!big && !l.vp) continue;
      if (big && !l.vp && view.R > 700) continue;
      toScreen(l.x, l.y, l.z, S1);
      if (S1.z > 1 || S1.x < 10 || S1.y < 10 || S1.x > cssW - 10 || S1.y > cssH - 10) continue;
      const t = big ? l.text : shortName(l.text);
      ctx.font = `700 ${px}px "Saira Condensed","Arial Narrow",system-ui,sans-serif`;
      const w = ctx.measureText(t).width + 6;
      if (!free(S1.x - w / 2, S1.y - px / 2 - 2, w, px + 4)) continue;
      text(t, S1.x, S1.y, px, l.vp ? '#fff1c9' : '#ffffff', l.vp ? 'rgba(92,62,10,.92)' : 'rgba(40,40,48,.85)');
    }
  }

  function chevron(x, y, rot, sc) {
    ctx.save(); ctx.translate(x, y); ctx.rotate(rot); ctx.scale(sc, sc);
    ctx.shadowColor = 'rgba(0,0,0,.45)'; ctx.shadowBlur = 5; ctx.shadowOffsetY = 1.5;
    ctx.beginPath(); ctx.moveTo(0, -11); ctx.lineTo(8, 8); ctx.lineTo(0, 4); ctx.lineTo(-8, 8); ctx.closePath();
    ctx.fillStyle = '#ffffff'; ctx.fill();
    ctx.shadowColor = 'transparent';
    ctx.lineWidth = 2; ctx.strokeStyle = '#1d6fe0'; ctx.stroke();
    ctx.beginPath(); ctx.moveTo(0, -6); ctx.lineTo(4.2, 5); ctx.lineTo(0, 2.6); ctx.lineTo(-4.2, 5); ctx.closePath();
    ctx.fillStyle = '#2b86ff'; ctx.fill();
    ctx.restore();
  }

  function drawOverlay(view) {
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, cssW, cssH);
    boxes.length = 0;
    const p = P(), pos = p.pos || tmp2.set(0, 0, 0), yaw = +p.yaw || 0;
    // player first (labels avoid it)
    toScreen(pos.x, groundAt(pos.x, pos.z), pos.z, S1);
    const ppx = S1.x, ppy = S1.y;
    boxes.push([ppx - 14, ppy - 14, 28, 28]);
    if (big) boxes.push([0, cssH - 26, cssW, 26], [cssW / 2 - 70, 4, 140, 28], [cssW - 204, 4, 200, 36]); // help line, title, style switch
    else boxes.push([0, cssH - 20, 48, 20]); // scale readout
    // arena ring
    const a = arena();
    if (a) {
      ctx.beginPath();
      for (let i = 0; i <= 64; i++) { const t = (i / 64) * Math.PI * 2, x = a.x + Math.cos(t) * a.r, z = a.z + Math.sin(t) * a.r; toScreen(x, groundAt(x, z) + 1, z, S2); i ? ctx.lineTo(S2.x, S2.y) : ctx.moveTo(S2.x, S2.y); }
      ctx.setLineDash([7, 5]); ctx.lineWidth = 2.2; ctx.strokeStyle = 'rgba(255,196,64,.95)'; ctx.stroke(); ctx.setLineDash([]);
      ctx.fillStyle = 'rgba(255,196,64,.10)'; ctx.fill();
    }
    if (isAtlas()) poiHits = drawAtlasLabels(ctx, atlas, atlasView(), AT, free);
    else { poiHits = []; drawStreets(view); drawLabels(view); }
    // bots / teammates
    const list = G.net ? (G.netMatch && G.netMatch.dots && G.netMatch.dots()) || [] : (G.enemies && G.enemies.list) || []; // net: online dots from net/match-ui.js
    for (const e of list) {
      if (!e || !e.alive || !e.pos) continue;
      toScreen(e.pos.x, e.pos.y || groundAt(e.pos.x, e.pos.z), e.pos.z, S2);
      const side = sideOf(e), c = side === 'friend' ? '#3d9bff' : '#ff3b30';
      let x = S2.x, y = S2.y, edge = false;
      const m = 7;
      if (S2.z > 1 || x < m || y < m || x > cssW - m || y > cssH - m) {
        if (side === 'hostile' && !big && Math.hypot(e.pos.x - pos.x, e.pos.z - pos.z) > view.R * 2.5) continue;
        if (S2.z > 1) { x = cssW - x; y = cssH - y; }
        x = clamp(x, m, cssW - m); y = clamp(y, m, cssH - m); edge = true;
      }
      ctx.globalAlpha = edge ? 0.6 : 1;
      ctx.beginPath(); ctx.arc(x, y, edge ? 3 : big ? 4.5 : 4, 0, Math.PI * 2);
      ctx.fillStyle = c; ctx.fill(); ctx.lineWidth = 1.5; ctx.strokeStyle = '#ffffff'; ctx.stroke();
      ctx.globalAlpha = 1;
    }
    // player arrow + view cone
    const camYaw = big ? -bigView.rot : yaw; // screen-up direction yaw
    const rel = big ? bigView.tilt ? -(yaw - camYaw) : -(yaw - camYaw) : 0;
    ctx.save(); ctx.translate(ppx, ppy); ctx.rotate(rel);
    const g = ctx.createRadialGradient(0, 0, 0, 0, 0, big ? 46 : 38);
    g.addColorStop(0, 'rgba(43,134,255,.38)'); g.addColorStop(1, 'rgba(43,134,255,0)');
    ctx.beginPath(); ctx.moveTo(0, 0); ctx.arc(0, 0, big ? 46 : 38, -Math.PI / 2 - 0.55, -Math.PI / 2 + 0.55); ctx.closePath(); ctx.fillStyle = g; ctx.fill();
    ctx.restore();
    chevron(ppx, ppy, rel, big ? 1.15 : 0.95);
    if (G.player && G.player.flying) text('FLY', ppx, ppy + 18, 9, '#ffe2a6');
    // compass: N marker on the rim
    const north = (() => { // screen direction of world north (-z) from the view centre
      const cx = view.tx, cz = view.tz;
      toScreen(cx, view.gy, cz, S1); toScreen(cx, view.gy, cz - 50, S2);
      return Math.atan2(S2.y - S1.y, S2.x - S1.x);
    })();
    {
      const cx = cssW / 2, cy = cssH / 2, rx = cssW / 2 - 13, ry = cssH / 2 - 13;
      const dx = Math.cos(north), dy = Math.sin(north);
      const k = Math.min(Math.abs(dx) > 1e-6 ? rx / Math.abs(dx) : 1e9, Math.abs(dy) > 1e-6 ? ry / Math.abs(dy) : 1e9);
      const nx = cx + dx * k, ny = cy + dy * k;
      ctx.beginPath(); ctx.arc(nx, ny, big ? 12 : 9.5, 0, Math.PI * 2); ctx.fillStyle = '#e9c46a'; ctx.fill();
      ctx.lineWidth = 1.6; ctx.strokeStyle = 'rgba(25,20,10,.9)'; ctx.stroke();
      text('N', nx, ny + 0.5, big ? 14 : 12, '#1d1a14', 'rgba(0,0,0,0)', 800);
    }
    // zoom / scale readout
    const scale = big ? Math.round(bigView.half * 2) : RANGES[zi];
    text(big ? `${scale} m · ${isAtlas() ? 'atlas' : bigView.tilt ? 'tilted' : 'top-down'}` : `${scale} m`, big ? 70 : 24, cssH - 11, big ? 11 : 9, '#ffffff', 'rgba(20,24,28,.75)', 600);
    if (big) drawBigUi();
  }

  function drawBigUi() {
    const v = bigView;
    text('CAMPUS MAP', cssW / 2, 18, 15, '#ffe2a6', 'rgba(20,16,8,.85)', 800);
    text(`drag / arrows pan · wheel or +/- zoom · ${isAtlas() ? '' : 'V tilt · '}Q/E rotate · B ${STYLE_NAMES[nextStyle()].toLowerCase()} style · click a building or icon to travel · M / Esc close`, cssW / 2, cssH - 12, 11, '#ffffff', 'rgba(20,24,28,.8)', 500);
    drawSwitch();
    if (v.hoverPoi) {
      const p = v.hoverPoi.poi;
      const t = p.name + (p.travel && canTravel() ? '  ·  click to travel' : '');
      tip(t, v.hoverPoi.x + 10, v.hoverPoi.y - 24);
    } else if (v.hover) {
      const b = world && world.blds[v.hover.bi];
      if (b) {
        const t = (b.name || b.code || 'Building') + (canTravel() ? '  ·  click to travel' : '');
        tip(t, v.hover.x, v.hover.y - 24);
      }
    }
    if (v.cursor && document.pointerLockElement) {
      ctx.save(); ctx.translate(v.cursor.x, v.cursor.y);
      ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(0, 15); ctx.lineTo(4, 11); ctx.lineTo(7.5, 18); ctx.lineTo(9.5, 17); ctx.lineTo(6.2, 10.4); ctx.lineTo(11, 10.4); ctx.closePath();
      ctx.fillStyle = '#fff'; ctx.fill(); ctx.lineWidth = 1.2; ctx.strokeStyle = '#111'; ctx.stroke(); ctx.restore();
    }
  }

  function drawSwitch() {
    const seg = 56, w = seg * STYLES.length + 4, h = 24, x = cssW - w - 14, y = 10;
    switchBox = [x, y, w, h];
    ctx.save();
    const rr = (x0, y0, w0, h0, r) => { ctx.beginPath(); ctx.roundRect ? ctx.roundRect(x0, y0, w0, h0, r) : ctx.rect(x0, y0, w0, h0); };
    rr(x, y, w, h, h / 2); ctx.fillStyle = 'rgba(16,20,26,.78)'; ctx.fill(); ctx.lineWidth = 1; ctx.strokeStyle = 'rgba(207,185,145,.75)'; ctx.stroke();
    const on = STYLES.indexOf(style), ON = ['#e9c46a', '#f2efe6', '#3d7bea'], ONT = ['#1d1a14', '#23262d', '#ffffff'];
    rr(x + 2 + on * seg, y + 2, seg, h - 4, (h - 4) / 2); ctx.fillStyle = ON[on]; ctx.fill();
    ctx.font = `700 11px "Saira Condensed","Arial Narrow",system-ui,sans-serif`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    STYLES.forEach((s, i) => { ctx.fillStyle = i === on ? ONT[i] : 'rgba(255,255,255,.75)'; ctx.fillText(STYLE_NAMES[s], x + 2 + seg * (i + 0.5), y + h / 2 + 0.5); });
    ctx.font = `600 9px ui-monospace,Menlo,monospace`; ctx.fillStyle = 'rgba(232,220,190,.85)'; ctx.fillText('B', x - 9, y + h / 2 + 0.5);
    ctx.restore();
  }
  /** style under a click on the switch */
  const switchPick = (cx) => STYLES[clamp(Math.floor((cx - switchBox[0] - 2) / 56), 0, STYLES.length - 1)];
  const inBox = (b, x, y) => b && x >= b[0] && y >= b[1] && x <= b[0] + b[2] && y <= b[1] + b[3];
  function atlasView() { return { cx: bigView.x, cz: bigView.z, half: bigView.half, rot: bigView.rot, w: cssW, h: cssH }; }
  function poiAt(x, y) { for (let i = poiHits.length - 1; i >= 0; i--) { const h = poiHits[i]; if (inBox([h.x, h.y, h.w, h.h], x, y)) return { poi: h.poi, x, y }; } return null; }

  // ---------------- big map interaction ----------------
  const ray = new Raycaster(), ndc = new Vector2();
  const canTravel = () => typeof window !== 'undefined' && (typeof window.__travel === 'function' || !!G.player);
  function pick(x, y) {
    if (!world) return null;
    if (isAtlas()) {
      if (!AT) return null;
      const [wx, wz] = atlasToWorld(AT, x, y), i = atlasPick(atlas, wx, wz);
      return i >= 0 ? { bi: i, x, y } : null;
    }
    ndc.set((x / cssW) * 2 - 1, -(y / cssH) * 2 + 1);
    ray.setFromCamera(ndc, cam);
    const hit = ray.intersectObject(world.bmesh, false)[0];
    if (!hit || hit.faceIndex == null) return null;
    return { bi: world.owner[hit.faceIndex], x, y };
  }
  function travelTo(bi) {
    const b = world && world.blds[bi];
    if (!b) return false;
    const vps = (G.level && G.level.hifi && G.level.hifi.viewpoints && G.level.hifi.viewpoints.list) || [];
    let best = null, bd = Infinity;
    for (const v of vps) {
      const c = Array.isArray(v.c) ? v.c : [v.x, v.z];
      const d = inPoly(b.poly, c[0], c[1]) ? 0 : Math.hypot(c[0] - b.c[0], c[1] - b.c[1]);
      if (b.hot && v.id === b.hot) { best = v; bd = -1; break; }
      if (d < bd) { bd = d; best = v; }
    }
    if (best && bd < 45 && typeof window.__travel === 'function') { window.__travel(best.id); return true; }
    // no viewpoint: nearest free walkable spot beside the building, facing it
    const p = G.player;
    if (!p) return false;
    const bb = bboxOf(b.poly), r = Math.max(bb[2] - bb[0], bb[3] - bb[1]) / 2 + 8;
    const yawTo = (x, z) => Math.atan2(-(b.c[0] - x), -(b.c[1] - z));
    let spot = null;
    for (const k of [0, 1, 2, 3, 4, 5, 6, 7]) {
      const a = Math.PI / 2 + k * (Math.PI / 4), x = b.c[0] + Math.cos(a) * r, z = b.c[1] + Math.sin(a) * r;
      const L = G.fly && G.fly.findLanding ? G.fly.findLanding(x, 1e4, z) : { x, y: groundAt(x, z), z };
      if (L) { spot = L; break; }
    }
    if (!spot) return false;
    const yaw = yawTo(spot.x, spot.z);
    if (p.reset && !G.params.walk) { const h = p.health, alive = p.alive; p.reset({ pos: p.pos.clone().set(spot.x, spot.y, spot.z), yaw }); if (alive && isFinite(h)) p.health = h; }
    else { p.pos.set(spot.x, spot.y, spot.z); p.yaw = yaw; p.pitch = 0; p.vel && p.vel.set(0, 0, 0); }
    try { G.hud && G.hud.message && G.hud.message(b.name || 'Travelled', 3); } catch { /* */ }
    return true;
  }
  function openBig(on) {
    if (on === big) return;
    big = on;
    el.classList.toggle('big', big);
    if (big) {
      const p = P(), pos = p.pos || tmp2.set(0, 0, 0);
      bigView.x = pos.x; bigView.z = pos.z; bigView.half = clamp(bigView.half || 500, BIG_MIN, BIG_MAX); bigView.rot = 0; bigView.hover = null;
      bigView.cursor = { x: 0, y: 0 }; // centred after resize
      pxW = pxH = 0; resize();
      bigView.cursor.x = cssW / 2; bigView.cursor.y = cssH / 2;
      clampView();
    } else { pxW = pxH = 0; resize(); }
    applyTag(); acc = 1;
  }
  function panBy(dxPx, dyPx) {
    const mpp = (bigView.half * 2) / cssH; // metres per css px (approx, top-down)
    const c = Math.cos(bigView.rot), s = Math.sin(bigView.rot);
    // screen right = (cos rot, sin rot) in x/z, screen down = (-sin rot, cos rot)
    bigView.x -= (dxPx * c - dyPx * s) * mpp;
    bigView.z -= (dxPx * s + dyPx * c) * mpp;
    clampView();
  }
  /** keep the map filling the big view where it can (north-up; rotated views only clamp the centre to the map) */
  function clampView() {
    // the atlas also shows the context just outside the map (the Wabash along its real course): let it pan there
    const b = (isAtlas() && atlas.ctxBounds) || (world && world.zoneBounds);
    if (!b) return;
    const v = bigView, hz = v.half, hx = v.half * (cssW / Math.max(1, cssH));
    const rotated = Math.abs(Math.sin(v.rot)) > 0.02 || v.tilt;
    const cl = (c, lo, hi, h) => (rotated ? clamp(c, lo, hi) : hi - lo <= 2 * h ? (lo + hi) / 2 : clamp(c, lo + h, hi - h));
    v.x = cl(v.x, b.minX, b.maxX, hx); v.z = cl(v.z, b.minZ, b.maxZ, hz);
  }
  const zoomBig = (k) => { bigView.half = clamp(bigView.half * k, BIG_MIN, BIG_MAX); clampView(); };
  const zoomRadar = (d) => { zi = clamp(zi + d, 0, RANGES.length - 1); applyTag(); acc = 1; };

  const localXY = (e) => { const r = wrap.getBoundingClientRect(); return { x: e.clientX - r.left, y: e.clientY - r.top }; };
  const swallow = (e) => { e.preventDefault(); e.stopImmediatePropagation(); };
  // capture-phase listeners on window run before the game's own (look, fire, weapon wheel)
  addEventListener('mousemove', (e) => {
    if (!big) return;
    swallow(e);
    const v = bigView;
    if (document.pointerLockElement) { v.cursor.x = clamp(v.cursor.x + e.movementX, 0, cssW); v.cursor.y = clamp(v.cursor.y + e.movementY, 0, cssH); }
    else v.cursor = localXY(e);
    if (v.drag) { const dx = v.cursor.x - v.drag.x, dy = v.cursor.y - v.drag.y; v.moved += Math.abs(dx) + Math.abs(dy); panBy(dx, dy); v.drag = { x: v.cursor.x, y: v.cursor.y }; acc = 1; }
  }, true);
  addEventListener('mousedown', (e) => {
    if (!big) return;
    swallow(e);
    if (!document.pointerLockElement) bigView.cursor = localXY(e);
    bigView.drag = { x: bigView.cursor.x, y: bigView.cursor.y }; bigView.moved = 0;
  }, true);
  addEventListener('mouseup', (e) => {
    if (!big) return;
    swallow(e);
    const v = bigView, was = v.drag; v.drag = null;
    if (was && v.moved < 5 && e.button === 0) {
      const c = v.cursor;
      if (inBox(switchBox, c.x, c.y)) { setStyle(switchPick(c.x)); return; }
      const ph = isAtlas() ? poiAt(c.x, c.y) : null;
      if (ph && ph.poi.travel && typeof window.__travel === 'function') { window.__travel(ph.poi.travel); openBig(false); return; }
      if (c.x >= 0 && c.y >= 0 && c.x <= cssW && c.y <= cssH) { const h = pick(c.x, c.y); if (h && travelTo(h.bi)) openBig(false); }
    }
  }, true);
  addEventListener('click', (e) => { if (big) swallow(e); }, true);
  addEventListener('wheel', (e) => {
    if (big) { swallow(e); zoomBig(e.deltaY > 0 ? 1.15 : 1 / 1.15); acc = 1; return; }
    if (!visible || document.pointerLockElement) return;
    if (!el.contains(e.target)) return;
    swallow(e); zoomRadar(e.deltaY > 0 ? 1 : -1);
  }, { capture: true, passive: false });
  const typing = (e) => { const t = e.target; return !!(t && (t.tagName === 'INPUT' || t.tagName === 'TEXTAREA' || t.tagName === 'SELECT' || t.isContentEditable)); };
  const held = new Set();
  addEventListener('keydown', (e) => {
    if (typing(e) || e.ctrlKey || e.metaKey || e.altKey) return;
    const c = e.code;
    if (big) {
      if (c === 'KeyM' || c === 'Escape') { swallow(e); if (!e.repeat) openBig(false); return; }
      if (c === 'Equal' || c === 'NumpadAdd') { swallow(e); zoomBig(1 / 1.25); acc = 1; return; }
      if (c === 'Minus' || c === 'NumpadSubtract') { swallow(e); zoomBig(1.25); acc = 1; return; }
      if (c === 'KeyB' && !e.repeat) { swallow(e); setStyle(nextStyle()); return; }
      if (c === 'KeyV' && !e.repeat) { swallow(e); bigView.tilt = !bigView.tilt; acc = 1; applyTag(); return; }
      if (/^Arrow/.test(c) || c === 'KeyQ' || c === 'KeyE') { swallow(e); held.add(c); return; }
      return;
    }
    if (!visible) return;
    if (c === 'Equal' || c === 'NumpadAdd') { zoomRadar(-1); e.preventDefault(); }
    else if (c === 'Minus' || c === 'NumpadSubtract') { zoomRadar(1); e.preventDefault(); }
  }, true);
  addEventListener('keyup', (e) => { held.delete(e.code); }, true);
  addEventListener('blur', () => held.clear());
  function bigKeys(dt) {
    if (!held.size) return;
    const sp = 900 * dt; // px/s equivalent
    let dx = 0, dy = 0;
    if (held.has('ArrowLeft')) dx += sp; if (held.has('ArrowRight')) dx -= sp;
    if (held.has('ArrowUp')) dy += sp; if (held.has('ArrowDown')) dy -= sp;
    if (dx || dy) panBy(dx, dy);
    if (held.has('KeyQ')) bigView.rot -= 1.6 * dt;
    if (held.has('KeyE')) bigView.rot += 1.6 * dt;
    acc = 1;
  }

  function applyTag() {
    tag.innerHTML = big ? '<b>Campus map</b> · <kbd>M</kbd> close · <kbd>B</kbd> ' + STYLE_NAMES[nextStyle()].toLowerCase() + ' map' + (flat() ? '' : ' · <kbd>V</kbd> ' + (bigView.tilt ? 'top-down' : 'tilt')) : `${RANGES[zi]} m · <kbd>+</kbd><kbd>−</kbd> zoom · <kbd>M</kbd> map`;
  }
  applyTag();

  const api = {
    is3d: true,
    canvas,
    renderer,
    get el() { return el; },
    get mode() { return big ? 'map' : 'radar'; },
    get range() { return big ? 0 : RANGES[zi]; },
    get zoom() { return zi; },
    get baked() { return world; },
    get labels() { return world ? world.labels : []; },
    get big() { return bigView; },
    get style() { return style; },
    get atlas() { return atlas; },
    setStyle,
    get stats() { return { ...stats, build: world && world.buildMs, px: [pxW, pxH] }; },
    cycle() { openBig(!big); api.update(0, true); return api.mode; },
    setMode(id) { openBig(id === 'map'); },
    setZoom(i) { zi = clamp(i | 0, 0, RANGES.length - 1); applyTag(); acc = 1; },
    zoomIn() { zoomRadar(-1); }, zoomOut() { zoomRadar(1); },
    setVisible(v) { visible = !!v; el.classList.toggle('off', !visible); if (!visible && big) openBig(false); },
    get visible() { return visible; },
    pick, travelTo, openBig,
    update(dt, force) {
      if (!visible && !force) return false;
      frame++;
      if (frame % 90 === 1 || !world) ensureWorld(false);
      if (big) bigKeys(dt || 0);
      acc += dt || 0;
      const hz = big ? 30 : 30;
      if (!force && acc < 1 / hz) return false;
      acc = 0;
      const t0 = performance.now();
      resize();
      const view = placeCamera();
      if (world) placeSun(view);
      if (big && flat()) ensureAtlas();
      if (isAtlas()) {
        const V = atlasView();
        AT = atlasXform(V);
        if (bigView.cursor && !bigView.drag) { bigView.hoverPoi = poiAt(bigView.cursor.x, bigView.cursor.y); bigView.hover = bigView.hoverPoi ? null : pick(bigView.cursor.x, bigView.cursor.y); }
        const hb = bigView.hover ? bigView.hover.bi : -1;
        const key = [V.cx, V.cz, V.half, V.rot, V.w, V.h, hb].join(',');
        if (key !== atlasKey) { atlasKey = key; drawAtlas(atlasCv.getContext('2d'), atlas, V, atlasCv.width / Math.max(1, cssW), hb); }
      } else {
        AT = null; bigView.hoverPoi = null;
        if (big && bigView.cursor && !bigView.drag) { const h = pick(bigView.cursor.x, bigView.cursor.y); bigView.hover = h; }
        renderer.render(scene, cam);
      }
      drawOverlay(view);
      const ms = performance.now() - t0;
      stats.n++; stats.ms = stats.ms ? stats.ms * 0.9 + ms * 0.1 : ms; stats.last = ms;
      return true;
    },
    rebake() { ensureWorld(true); return world; },
    dispose() { if (world) disposeGroup(world.group); renderer.dispose(); el.remove(); },
  };
  if (typeof window !== 'undefined') window.__minimap = api;
  return api;
}
