// Shared map data helpers for the HUD minimap (game/minimap3d.js) and the big map's atlas style (game/minimap-atlas.js).
// Everything comes from the loaded zone (data/zones/*.json via the world team's bake), so the maps follow the world data:
//   namedStreets(zone)  named OSM roads merged into long polylines, ranked for labelling (1 major … 3 minor)
//   areaClass(a)        what an OSM area polygon is, for drawing (lawn, park, woods, golf…, water, parking, plaza…)
//   pois(zone, opts)    points of interest with an icon class (university, food, shop, park, sport, airport, water)

const RANK = { motorway: 1, trunk: 1, primary: 1, secondary: 2, tertiary: 2, primary_link: 3, secondary_link: 3, tertiary_link: 3, residential: 3, unclassified: 3, living_street: 3, pedestrian: 3, service: 4 };

/** named roads of the zone joined end to end per name: [{ n, hw, r, ref, p: [[x, z], ...] }] */
export function namedStreets(zone) {
  const by = new Map();
  for (const p of (zone && zone.paths) || []) {
    if (p.kind !== 'road' || !p.name || !p.points || p.points.length < 2) continue;
    const r = RANK[p.hw] || 3;
    if (r > 3) continue;
    let e = by.get(p.name);
    if (!e) by.set(p.name, (e = { n: p.name, hw: p.hw, r, ref: p.ref || '', segs: [] }));
    if (r < e.r) { e.r = r; e.hw = p.hw; }
    if (!e.ref && p.ref) e.ref = p.ref;
    e.segs.push(p.points.map((q) => [+q[0], +q[1]]));
  }
  const key = (q) => `${Math.round(q[0] * 2)},${Math.round(q[1] * 2)}`;
  const out = [];
  for (const e of by.values()) {
    // greedy join of segments that share an end point (OSM splits streets at every junction)
    const segs = e.segs;
    const used = new Uint8Array(segs.length);
    const ends = new Map();
    segs.forEach((s, i) => { for (const k of [key(s[0]), key(s[s.length - 1])]) { if (!ends.has(k)) ends.set(k, []); ends.get(k).push(i); } });
    for (let i = 0; i < segs.length; i++) {
      if (used[i]) continue;
      used[i] = 1;
      let line = segs[i].slice();
      for (let pass = 0; pass < 2; pass++) {
        for (;;) {
          const k = key(line[line.length - 1]);
          const j = (ends.get(k) || []).find((m) => !used[m]);
          if (j == null) break;
          used[j] = 1;
          const s = segs[j];
          line = line.concat((key(s[0]) === k ? s : s.slice().reverse()).slice(1));
        }
        line.reverse();
      }
      out.push({ n: e.n, hw: e.hw, r: e.r, ref: e.ref, p: line });
    }
  }
  return out;
}

export function polyArea(poly) { let a = 0; for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) a += poly[j][0] * poly[i][1] - poly[i][0] * poly[j][1]; return Math.abs(a / 2); }
export function polyCentre(poly) {
  // area-weighted centroid (falls back to the vertex mean for degenerate rings)
  let a = 0, x = 0, z = 0;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) { const f = poly[j][0] * poly[i][1] - poly[i][0] * poly[j][1]; a += f; x += (poly[j][0] + poly[i][0]) * f; z += (poly[j][1] + poly[i][1]) * f; }
  if (Math.abs(a) < 1e-6) { x = 0; z = 0; for (const p of poly) { x += p[0]; z += p[1]; } return [x / poly.length, z / poly.length]; }
  return [x / (3 * a), z / (3 * a)];
}

/**
 * draw class of an area polygon. Returned classes, roughly bottom to top:
 *   landuse: residential, commercial, farmland, construction, cemetery, golf, park, woods, scrub, meadow, lawn
 *   detail:  golf_rough, fairway, golf_green, tee, bunker, dirt, track, pitch, pool, apron, parking, plaza, road, water
 */
export function areaClass(a) {
  const k = a.kind;
  switch (k) {
    case 'grass': case 'garden': case 'village_green': return 'lawn';
    case 'meadow': return 'meadow';
    case 'park': return 'park';
    case 'woods': case 'wood': case 'forest': return 'woods';
    case 'scrub': return 'scrub';
    case 'golf_course': return 'golf';
    case 'golf_rough': return 'golf_rough';
    case 'golf_fairway': return 'fairway';
    case 'golf_green': return 'golf_green';
    case 'golf_tee': return 'tee';
    case 'bunker': case 'sand': return 'bunker';
    case 'farmland': return 'farmland';
    case 'residential': return 'residential';
    case 'commercial': case 'retail': case 'industrial': return 'commercial';
    case 'cemetery': return 'cemetery';
    case 'construction': return 'construction';
    case 'dirt': return 'dirt';
    case 'track': return a.poly && polyArea(a.poly) > 30000 ? 'meadow' : 'track'; // the XC course is tagged as one huge track
    case 'pitch': return 'pitch';
    case 'pool': return 'pool';
    case 'apron': return 'apron';
    case 'parking': return 'parking';
    case 'road': return 'road';
    case 'water': return 'water';
    default: return 'plaza';
  }
}
/** draw order of the classes (lower first) */
export const AREA_ORDER = ['residential', 'commercial', 'farmland', 'construction', 'cemetery', 'golf', 'park', 'meadow', 'scrub', 'woods', 'lawn',
  'golf_rough', 'fairway', 'tee', 'golf_green', 'bunker', 'dirt', 'track', 'pitch', 'apron', 'parking', 'plaza', 'road', 'pool', 'water'];
export const LANDUSE = new Set(['residential', 'commercial', 'farmland', 'construction', 'cemetery', 'golf', 'park', 'meadow', 'scrub', 'woods', 'lawn']);

/** areas grouped by class in draw order, big ones first inside a class: [[cls, [area...]], ...] */
export function areasByClass(zone) {
  const m = new Map(AREA_ORDER.map((c) => [c, []]));
  for (const a of (zone && zone.areas) || []) {
    if (!a.poly || a.poly.length < 3) continue;
    const c = areaClass(a);
    (m.get(c) || m.get('plaza')).push(a);
  }
  for (const [c, l] of m) if (LANDUSE.has(c)) l.sort((p, q) => polyArea(q.poly) - polyArea(p.poly));
  return [...m.entries()].filter(([, l]) => l.length);
}

// ---------------- points of interest ----------------
const FOOD = /^(restaurant|fast_food|cafe|food_court|bar|pub|ice_cream)$/;
const SPORT_NAME = /stadium|arena|field|track|tennis|aquatic|natatorium|golf|fieldhouse|gym|recreation|rec\b|sports|ballpark|softball|baseball|soccer|course/i;
/** icon class -> colours (Apple-Maps-like): circle fill, glyph, label text */
export const POI_STYLE = {
  university: { fill: '#9a6a46', glyph: '#fff3e3', text: '#e9c3a0' },
  library: { fill: '#9a6a46', glyph: '#fff3e3', text: '#e9c3a0' },
  dorm: { fill: '#9a6a46', glyph: '#fff3e3', text: '#e9c3a0' },
  landmark: { fill: '#9a6a46', glyph: '#fff3e3', text: '#e9c3a0' },
  food: { fill: '#e8792e', glyph: '#fff6ee', text: '#ffad73' },
  shop: { fill: '#e2475a', glyph: '#fff1f2', text: '#ff8a96' },
  park: { fill: '#3fae5a', glyph: '#effff2', text: '#7fe08f' },
  sport: { fill: '#3fae5a', glyph: '#effff2', text: '#7fe08f' },
  golf: { fill: '#3fae5a', glyph: '#effff2', text: '#7fe08f' },
  airport: { fill: '#3d7bea', glyph: '#f2f7ff', text: '#8db7ff' },
  books: { fill: '#d9a521', glyph: '#fffaf0', text: '#ffd86a' },
};

/**
 * Points of interest from the zone + the fast-travel list.
 * opts.vps: viewpoints (hotspots + places, each { id, label, c|x,z, cat|catName }), opts.categoryOf(v) -> travel category.
 * Returns [{ id, name, cls, x, z, pri }] where pri 0 = always shown … 3 = only zoomed in.
 */
export function pois(zone, { vps = [], categoryOf = null } = {}) {
  const out = [];
  const seen = [];
  const add = (p) => {
    if (!p.name || !isFinite(p.x) || !isFinite(p.z)) return;
    const n = p.name.toLowerCase();
    if (seen.some((q) => (q.n === n && Math.hypot(q.x - p.x, q.z - p.z) < 400) || Math.hypot(q.x - p.x, q.z - p.z) < 18)) return;
    seen.push({ n, x: p.x, z: p.z });
    out.push(p);
  };
  // 1. fast-travel spots: hero hotspots and context places (named, curated)
  const CAT = { Academic: 'university', Libraries: 'library', 'Residence halls': 'dorm', Dining: 'food', 'Athletics & Rec': 'sport', Airport: 'airport', Landmarks: 'landmark' };
  for (const v of vps) {
    if (!v || v.aerial || /^props-/.test(v.id || '')) continue;
    const cat = v.catName || v.cat || (categoryOf ? categoryOf(v) : 'Academic');
    const c = Array.isArray(v.c) ? v.c : [v.x, v.z];
    add({ id: v.id, name: v.label || v.id, cls: CAT[cat] || 'university', x: +c[0], z: +c[1], pri: v.status === 'built' ? 0 : 1, travel: v.id, built: v.status === 'built' });
  }
  // 2. named areas: parks, golf, sports grounds, water
  for (const a of (zone && zone.areas) || []) {
    if (!a.name || !a.poly || a.poly.length < 3) continue;
    const A = polyArea(a.poly), [x, z] = polyCentre(a.poly);
    const k = a.kind;
    if (k === 'park' || k === 'woods' || k === 'garden') add({ name: a.name, cls: 'park', x, z, pri: A > 40000 ? 1 : 2 });
    else if (k === 'golf_course') add({ name: a.name, cls: 'golf', x, z, pri: 1 });
    else if (k === 'pitch' || k === 'track') add({ name: a.name, cls: 'sport', x, z, pri: A > 20000 ? 1 : 2 });
    else if (k === 'water' && A > 15000) {
      // a river's area centroid usually falls on land: anchor the label on its own centreline instead, at the point
      // nearest the campus (Bell Tower origin); drop it when the centroid is outside and no centreline matches
      if (inside(a, x, z)) add({ name: a.name, cls: 'water', x, z, pri: 1 });
      else {
        let best = null, bd = Infinity;
        for (const w of (zone && zone.waterways) || []) if (w.name === a.name) for (const [px, pz] of w.points || []) { const d = Math.hypot(px, pz); if (d < bd) { bd = d; best = [px, pz]; } }
        if (best) add({ name: a.name, cls: 'water', x: best[0], z: best[1], pri: 1 });
      }
    }
  }
  for (const f of (zone && zone.fields) || []) if (f.name && f.poly && f.poly.length > 2) { const [x, z] = polyCentre(f.poly); add({ name: f.name, cls: 'sport', x, z, pri: 2 }); }
  // 3. tagged buildings: food, shops, sports, libraries, stadiums
  for (const c of (zone && zone.colliders) || []) {
    const t = c.tags || {};
    if (!c.name || !c.poly || c.poly.length < 3) continue;
    const [x, z] = polyCentre(c.poly);
    if (t.amenity && FOOD.test(t.amenity)) add({ name: c.name, cls: 'food', x, z, pri: 2 });
    else if (t.shop === 'books') add({ name: c.name, cls: 'books', x, z, pri: 2 });
    else if (t.shop) add({ name: c.name, cls: 'shop', x, z, pri: 2 });
    else if (t.leisure === 'stadium' || t.leisure === 'sports_centre' || t.building === 'stadium') add({ name: c.name, cls: 'sport', x, z, pri: 1 });
    else if (t.amenity === 'library') add({ name: c.name, cls: 'library', x, z, pri: 1 });
    else if (/dining/i.test(c.name)) add({ name: c.name, cls: 'food', x, z, pri: 2 });
    else if (SPORT_NAME.test(c.name) && polyArea(c.poly) > 2500) add({ name: c.name, cls: 'sport', x, z, pri: 2 });
  }
  // 4. the airport itself (aprons / runways)
  const ap = ((zone && zone.areas) || []).filter((a) => a.kind === 'apron' && a.poly);
  if (ap.length) {
    let best = ap[0]; for (const a of ap) if (polyArea(a.poly) > polyArea(best.poly)) best = a;
    const [x, z] = polyCentre(best.poly);
    add({ name: 'Purdue University Airport', cls: 'airport', x, z: z + 60, pri: 0 });
  }
  return out;
}
function inRing(poly, x, z) { let r = false; for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) { const [ax, az] = poly[j], [bx, bz] = poly[i]; if ((az > z) !== (bz > z) && x < ((bx - ax) * (z - az)) / (bz - az) + ax) r = !r; } return r; }
const inside = (a, x, z) => inRing(a.poly, x, z) && !(a.holes || []).some((h) => inRing(h, x, z));
